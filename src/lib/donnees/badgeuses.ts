import "server-only";

import { networkInterfaces } from "node:os";
import { DELAI_SONDAGE_BADGEUSE_MS, FUSEAU_HORAIRE, PORTS_AUTRES_MARQUES, RESEAUX_PARCOURUS_MAX, SONDAGES_SIMULTANES } from "@/lib/constantes";
import { lireParametresC3 } from "@/lib/donnees/badgeuses-c3";
import { completerHeuresHikvision } from "@/lib/donnees/badgeuses-decouverte";
import { rechercherSadp } from "@/lib/donnees/badgeuses-sadp";
import { avecBadgeuse, ErreurBadgeuse, portOuvert, type LiaisonBadgeuse } from "@/lib/donnees/badgeuses-liaison";
import { estAAfficher, fusionnerRecherches, heureLocale, heureVraisemblable, texteHeureLocale, trierBadgeuses, type EtatBadgeuse, type MarqueDetectee } from "@/lib/metier/badgeuses/etat";
import { COMMANDES_ZK, decoderHeure, demandeOption, ecartSecondes, encoderHeure, entier32, lireEntier32, lireOption, lireTailles, lireTexte } from "@/lib/metier/badgeuses/protocole-zk";
import { adressesDuReseau, reseauAParcourir, type ReseauLocal } from "@/lib/metier/badgeuses/reseau";

/** Réseaux privés des cartes réseau du serveur (boucle locale, Internet et VPN exclus). */
export function reseauxDuServeur(): ReseauLocal[] {
  const reseaux = new Map<string, ReseauLocal>();
  for (const adresses of Object.values(networkInterfaces())) {
    for (const carte of adresses ?? []) {
      if (carte.family !== "IPv4" || carte.internal) continue;
      const reseau = reseauAParcourir(carte.address, carte.netmask);
      if (reseau && !reseaux.has(reseau.reseau)) reseaux.set(reseau.reseau, reseau);
    }
  }
  return [...reseaux.values()].slice(0, RESEAUX_PARCOURUS_MAX);
}

const etatVide = (adresse: string, statut: EtatBadgeuse["statut"]): EtatBadgeuse => ({
  adresse,
  statut,
  marque: "zkteco",
  nom: null,
  numeroSerie: null,
  version: null,
  heureAppareil: null,
  ecartSecondes: null,
  utilisateurs: null,
  pointages: null,
  verifieLe: new Date().toISOString(),
});

/** Lit l'identité et l'état de la badgeuse ; une information qu'un modèle ne donne pas reste vide. */
async function lireInformations(adresse: string, liaison: LiaisonBadgeuse): Promise<EtatBadgeuse> {
  const option = async (nom: string) => {
    const donnees = await liaison.commander(COMMANDES_ZK.lireOption, demandeOption(nom));
    return donnees ? lireOption(donnees) : null;
  };
  const numeroSerie = await option("~SerialNumber");
  const nom = await option("~DeviceName");
  const versionLue = await liaison.commander(COMMANDES_ZK.lireVersion);
  const taillesLues = await liaison.commander(COMMANDES_ZK.lireTailles);
  const heureLue = await liaison.commander(COMMANDES_ZK.lireHeure);
  const tailles = taillesLues ? lireTailles(taillesLues) : null;

  const valeurHeure = heureLue ? lireEntier32(heureLue) : null;
  const heure = valeurHeure === null ? null : decoderHeure(valeurHeure);
  const heureValable = heure && heureVraisemblable(heure) ? heure : null;
  return {
    ...etatVide(adresse, "en_ligne"),
    nom,
    numeroSerie,
    version: versionLue ? lireTexte(versionLue) : null,
    heureAppareil: heureValable ? texteHeureLocale(heureValable) : null,
    ecartSecondes: heureValable ? ecartSecondes(heureValable, heureLocale(new Date(), FUSEAU_HORAIRE)) : null,
    utilisateurs: tailles?.utilisateurs ?? null,
    pointages: tailles?.pointages ?? null,
  };
}

/** Exécute un travail sur la badgeuse ; un échec devient un statut, jamais une exception. */
async function interroger(adresse: string, avant?: (liaison: LiaisonBadgeuse) => Promise<boolean>): Promise<{ etat: EtatBadgeuse; avantReussi: boolean }> {
  try {
    return await avecBadgeuse(adresse, async (liaison) => {
      const avantReussi = avant ? await avant(liaison) : true;
      return { etat: await lireInformations(adresse, liaison), avantReussi };
    });
  } catch (erreur) {
    // Les raisons d'identifiants ne concernent que les Hikvision, jamais interrogées ici.
    if (erreur instanceof ErreurBadgeuse) return { etat: etatVide(adresse, erreur.raison.startsWith("identifiants") ? "non_reconnue" : (erreur.raison as EtatBadgeuse["statut"])), avantReussi: false };
    console.error("Échec de la liaison avec une badgeuse", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { etat: etatVide(adresse, "injoignable"), avantReussi: false };
  }
}

/** Badgeuse en contrôle d'accès (F22...) : muette en protocole ZK, elle donne son identité en C3. */
async function identifierEnC3(adresse: string): Promise<EtatBadgeuse | null> {
  try {
    const parametres = await lireParametresC3(adresse, ["~SerialNumber", "~DeviceName", "FirmVer"]);
    const numeroSerie = parametres.get("serialnumber") ?? null;
    if (!numeroSerie) return null;
    return { ...etatVide(adresse, "en_ligne"), numeroSerie, nom: parametres.get("devicename") ?? null, version: parametres.get("firmver") ?? null };
  } catch {
    return null;
  }
}

/** État d'une badgeuse, en mode pointage (protocole ZK) ou en contrôle d'accès (protocole C3). */
export async function lireEtatBadgeuse(adresse: string): Promise<EtatBadgeuse> {
  const { etat } = await interroger(adresse);
  if (etat.statut !== "muette" && etat.statut !== "non_reconnue") return etat;
  return (await identifierEnC3(adresse)) ?? etat;
}

/**
 * Synchronisation : règle l'heure de la badgeuse sur celle du serveur (heure de Casablanca)
 * et la remet en service pour qu'elle accepte les pointages, puis relit son état.
 */
export async function synchroniserBadgeuse(adresse: string): Promise<{ etat: EtatBadgeuse; heureReglee: boolean }> {
  const { etat, avantReussi } = await interroger(adresse, async (liaison) => {
    const heure = encoderHeure(heureLocale(new Date(), FUSEAU_HORAIRE));
    const reglee = await liaison.commander(COMMANDES_ZK.reglerHeure, entier32(heure));
    await liaison.commander(COMMANDES_ZK.activer);
    return reglee !== null;
  });
  return { etat, heureReglee: avantReussi };
}

/** Applique une fonction à chaque élément, au plus « simultanes » à la fois. */
async function parLots<T, R>(elements: readonly T[], simultanes: number, travail: (element: T) => Promise<R>): Promise<R[]> {
  const resultats: R[] = new Array(elements.length);
  let suivant = 0;
  const ouvrier = async () => {
    while (suivant < elements.length) {
      const rang = suivant;
      suivant += 1;
      resultats[rang] = await travail(elements[rang]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(simultanes, elements.length) }, ouvrier));
  return resultats;
}

/** Ports ouverts à une adresse : celui des ZKTeco et ceux d'autres marques, essayés ensemble. */
async function portsOuverts(adresse: string): Promise<{ adresse: string; zkteco: boolean; autre: MarqueDetectee | null }> {
  const autres = [...PORTS_AUTRES_MARQUES];
  const [zkteco, ...resultats] = await Promise.all([portOuvert(adresse, DELAI_SONDAGE_BADGEUSE_MS), ...autres.map(([port]) => portOuvert(adresse, DELAI_SONDAGE_BADGEUSE_MS, port))]);
  const rang = resultats.indexOf(true);
  return { adresse, zkteco, autre: rang === -1 ? null : autres[rang][1] };
}

/**
 * Recherche les badgeuses des réseaux du serveur :
 * - ZKTeco : port 4370 ouvert, puis échange avec l'appareil (un appareil qui répond sans être une badgeuse est écarté) ;
 * - Hikvision : réponse à la sonde SADP (modèle et n° de série, sans mot de passe) ;
 * - Dahua, Suprema, Anviz : port connu ouvert, montrées « Non prise en charge ».
 * Une seule fiche par adresse, la mieux reconnue.
 */
export async function rechercherBadgeuses(): Promise<{ reseaux: ReseauLocal[]; badgeuses: EtatBadgeuse[] }> {
  const reseaux = reseauxDuServeur();
  const adresses = reseaux.flatMap(adressesDuReseau);
  const [ports, sadp] = await Promise.all([parLots(adresses, SONDAGES_SIMULTANES, portsOuverts), rechercherSadp(reseaux)]);
  const hikvision = await completerHeuresHikvision(sadp);
  const zkteco = await parLots(
    ports.filter((port) => port.zkteco).map((port) => port.adresse),
    SONDAGES_SIMULTANES,
    lireEtatBadgeuse,
  );
  const autres = ports.flatMap((port) => (port.autre ? [{ ...etatVide(port.adresse, "non_prise_en_charge"), marque: port.autre }] : []));
  const badgeuses = fusionnerRecherches(zkteco, hikvision, autres).filter((etat) => estAAfficher(etat.statut));
  return { reseaux, badgeuses: trierBadgeuses(badgeuses) };
}
