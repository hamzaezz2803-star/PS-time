import "server-only";

import { eq } from "drizzle-orm";
import { notifierPointagesBadgeuse } from "@/lib/actions/notifier-badgeuse";
import { PERIODE_RECHERCHE_BADGEUSES_MS } from "@/lib/constantes";
import { instantDuPassage, type Passage, passagesDeTransactions } from "@/lib/metier/badgeuses/adms";
import {
  employeDuNumeroLocal,
  type IssueBase,
  ligneDuPassage,
  type LignePointage,
  statutAEcrire,
  transactionsAReprendre,
} from "@/lib/metier/badgeuses/fichier-pointages";
import { cleIdentifiants, doitReessayer } from "@/lib/metier/badgeuses/refus-identifiants";
import { etatDetecte } from "@/lib/metier/pointage-distance";
import type { EtatPointage } from "@/lib/validation/pointage";
import type { CopieLocale, EtatService } from "@/lib/validation/service-pointages";
import { enregistrerPassageBadgeuse, type IssuePassage, type PointageBadgeuse } from "./badgeuses-adms";
import { rechercherBadgeuses } from "./badgeuses";
import { enregistrerBadgeusesTrouvees, noterContactBadgeuse, noterIdentifiantsRefuses } from "./badgeuses-decouverte";
import type { IdentifiantsAppareil } from "./badgeuses-hikvision";
import { dechiffrerMotDePasseAppareil } from "./badgeuses-identifiants-appareil";
import { ErreurBadgeuse } from "./badgeuses-liaison";
import { lireMemoireBadgeuse, type ProtocoleBadgeuse } from "./badgeuses-memoire";
import { obtenirBase } from "./base";
import { ajouterAuxFichiersDuJour, enregistrerCopieLocale, enregistrerEtatService, lireCopieLocale, lireEtatService } from "./fichiers-pointages";
import { badgeuses, employes } from "./schema";

/**
 * Service de synchronisation des pointages (scripts/service-pointages.mts) : à chaque cycle, relit
 * la mémoire de chaque badgeuse autorisée (contrôle d'accès ou pointage, voir badgeuses-memoire.ts), enregistre les nouveaux passages en base et les ajoute
 * au fichier texte du jour. Le fichier est écrit même si la base est injoignable ; les passages
 * restent alors dans la mémoire de la badgeuse et sont repris au cycle suivant.
 */

/**
 * Cause d'une erreur, pour le journal : code système ou PostgreSQL (ECONNREFUSED, 28P01...) ou
 * raison de la badgeuse. Jamais le message d'une requête, qui porte ses paramètres (données personnelles).
 */
export function typeErreur(erreur: unknown): string {
  if (erreur instanceof ErreurBadgeuse) return erreur.raison;
  const cause = erreur instanceof Error && erreur.cause !== undefined ? erreur.cause : erreur;
  const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : null;
  if (typeof code === "string") return code;
  return cause instanceof Error ? cause.name : "inconnu";
}

export type ReglagesSynchro ={ dossierPointages: string; dossierEtat: string };
type Badgeuse = CopieLocale["badgeuses"][number];
type Employe = CopieLocale["employes"][number];

async function lireCopieDepuisBase(): Promise<CopieLocale> {
  const base = obtenirBase();
  const [listeBadgeuses, listeEmployes] = await Promise.all([
    base
      .select({
        id: badgeuses.id,
        numeroSerie: badgeuses.numeroSerie,
        modele: badgeuses.modele,
        libelle: badgeuses.libelle,
        adresse: badgeuses.adresse,
        marque: badgeuses.marque,
        identifiant: badgeuses.identifiantAppareil,
        motDePasseChiffre: badgeuses.motDePasseChiffre,
      })
      .from(badgeuses)
      .where(eq(badgeuses.estAutorisee, true)),
    base.select({ matricule: employes.matricule, prenom: employes.prenom, nom: employes.nom, numeroBadge: employes.numeroBadge }).from(employes),
  ]);
  return {
    // Nom affiché dans les notifications : le libellé choisi, sinon le modèle.
    badgeuses: listeBadgeuses.map(({ libelle, ...badgeuse }) => ({ ...badgeuse, modele: libelle ?? badgeuse.modele })),
    employes: listeEmployes.map(({ matricule, prenom, nom, numeroBadge }) => ({ matricule, nomPrenom: `${prenom} ${nom}`, numeroBadge })),
  };
}

/** Entrée ou sortie quand la base ne répond pas : d'après le dernier pointage du même jour connu du service. */
function etatSansBase(etat: EtatService, employe: Employe, jour: string): EtatPointage {
  const dernier = etat.derniersEtats[employe.matricule];
  return etatDetecte("presence", dernier?.jour === jour ? [dernier.etat] : []);
}

function etatDeLIssue(issue: IssuePassage | null): EtatPointage | null {
  if (issue?.resultat === "enregistre") return issue.pointage.etat;
  return issue?.resultat === "double" ? issue.etat : null;
}

type Bilan = { lignes: LignePointage[]; crees: PointageBadgeuse[]; curseurs: EtatService["curseurs"][string]; baseEnEchec: boolean };

/** Reprend les passages d'une badgeuse ; la base n'est plus essayée après un premier échec. */
async function traiterPassages(badgeuse: Badgeuse, lignesMemoire: Record<string, string>[], contexte: { etat: EtatService; copie: CopieLocale; baseEnEchec: boolean }): Promise<Bilan> {
  const { aReprendre, curseurs } = transactionsAReprendre(lignesMemoire, contexte.etat.curseurs[badgeuse.numeroSerie] ?? { fichier: -1, base: -1 });
  const bilan: Bilan = { lignes: [], crees: [], curseurs: { ...curseurs }, baseEnEchec: contexte.baseEnEchec };
  const maintenant = new Date();
  for (const ligne of aReprendre) {
    const index = Number(ligne.index);
    const [passage]: (Passage | undefined)[] = passagesDeTransactions([ligne]);
    // Ouverture refusée, porte, heure invraisemblable : ni pointage ni ligne.
    const estRetenu = passage !== undefined && instantDuPassage(passage, maintenant) !== null;
    let issue: IssuePassage | null = null;
    if (estRetenu && !bilan.baseEnEchec) {
      issue = await enregistrerPassageBadgeuse(badgeuse.id, passage, maintenant).catch((erreur: unknown) => {
        console.error("Échec de l'enregistrement d'un passage en base", { badgeuse: badgeuse.id, type: typeErreur(erreur) });
        return null;
      });
      bilan.baseEnEchec = issue === null;
    }
    if (estRetenu && issue?.resultat !== "ignore") ajouterLigne(bilan, badgeuse, passage, issue, index <= curseurs.fichier, contexte);
    if (!bilan.baseEnEchec) bilan.curseurs.base = index;
    bilan.curseurs.fichier = Math.max(bilan.curseurs.fichier, index);
  }
  return bilan;
}

function issueEnBase(issue: IssuePassage | null): IssueBase {
  if (!issue) return "echec";
  return issue.resultat === "inconnu" || issue.resultat === "non_autorise" ? issue.resultat : "ok";
}

function ajouterLigne(bilan: Bilan, badgeuse: Badgeuse, passage: Passage, issue: IssuePassage | null, dejaDansFichier: boolean, contexte: { etat: EtatService; copie: CopieLocale }): void {
  const issueBase = issueEnBase(issue);
  const statut = statutAEcrire(dejaDansFichier, issueBase);
  const employe = issueBase === "inconnu" ? null : employeDuNumeroLocal(contexte.copie.employes, passage.numeroBadge);
  const etat = etatDeLIssue(issue) ?? (employe && issueBase !== "non_autorise" ? etatSansBase(contexte.etat, employe, passage.jour) : null);
  if (employe && etat) contexte.etat.derniersEtats[employe.matricule] = { jour: passage.jour, etat };
  if (issue?.resultat === "enregistre") bilan.crees.push(issue.pointage);
  if (statut) bilan.lignes.push(ligneDuPassage(passage, employe, etat, badgeuse.numeroSerie, statut));
}

export type Service = { cycle: () => Promise<void> };

/** Prépare le service : état et copie locale relus une fois, puis gardés en mémoire. */
export async function ouvrirService(reglages: ReglagesSynchro): Promise<Service> {
  const etat = await lireEtatService(reglages.dossierEtat);
  let copie = await lireCopieLocale(reglages.dossierEtat);
  // Badgeuses injoignables : signalées une fois, pas à chaque cycle.
  const injoignables = new Set<string>();
  // Protocole qui a répondu, par badgeuse : essayé seul aux cycles suivants.
  const protocoles = new Map<string, ProtocoleBadgeuse>();
  // Identifiants refusés, par badgeuse (mot de passe chiffré) : pas de nouvel essai avant un changement.
  const refusIdentifiants = new Map<string, string>();
  let derniereRecherche = 0;
  let baseSignalee = false;

  async function rafraichirCopie(): Promise<boolean> {
    try {
      const nouvelle = await lireCopieDepuisBase();
      if (JSON.stringify(nouvelle) !== JSON.stringify(copie)) await enregistrerCopieLocale(reglages.dossierEtat, nouvelle);
      copie = nouvelle;
      if (baseSignalee) console.info("Base de données de nouveau joignable");
      baseSignalee = false;
      return true;
    } catch (erreur) {
      if (!baseSignalee) console.error("Base de données injoignable : pointages écrits dans les fichiers, repris plus tard", { type: typeErreur(erreur) });
      baseSignalee = true;
      return false;
    }
  }

  /** Identifiants de l'appareil, déchiffrés au dernier moment ; illisibles (autre installation) : absents. */
  function identifiantsDe(badgeuse: Badgeuse): IdentifiantsAppareil | null {
    if (!badgeuse.identifiant || !badgeuse.motDePasseChiffre) return null;
    const motDePasse = dechiffrerMotDePasseAppareil(badgeuse.motDePasseChiffre);
    return motDePasse === null ? null : { utilisateur: badgeuse.identifiant, motDePasse };
  }

  async function signalerRefus(badgeuse: Badgeuse, baseEnEchec: boolean): Promise<void> {
    refusIdentifiants.set(badgeuse.id, cleIdentifiants(badgeuse.identifiant, badgeuse.motDePasseChiffre));
    console.error("Identifiants refusés par la badgeuse : plus d'essai tant qu'ils ne changent pas", { badgeuse: badgeuse.id, type: "identifiants_refuses" });
    if (!baseEnEchec) await noterIdentifiantsRefuses(badgeuse.id).catch(() => undefined);
  }

  async function lireMemoire(badgeuse: Badgeuse, baseEnEchec: boolean): Promise<Record<string, string>[] | null> {
    if (badgeuse.marque !== "zkteco" && !doitReessayer(refusIdentifiants, badgeuse.id, cleIdentifiants(badgeuse.identifiant, badgeuse.motDePasseChiffre))) return null;
    try {
      const curseurs = etat.curseurs[badgeuse.numeroSerie] ?? { fichier: -1, base: -1 };
      const aRelire = { adresse: badgeuse.adresse, marque: badgeuse.marque, identifiants: identifiantsDe(badgeuse), curseurs };
      const { lignes, protocole } = await lireMemoireBadgeuse(aRelire, protocoles.get(badgeuse.id) ?? null);
      protocoles.set(badgeuse.id, protocole);
      refusIdentifiants.delete(badgeuse.id);
      if (injoignables.delete(badgeuse.id)) console.info("Badgeuse de nouveau joignable", { badgeuse: badgeuse.id });
      return lignes;
    } catch (erreur) {
      if (erreur instanceof ErreurBadgeuse && erreur.raison === "identifiants_manquants") return null;
      if (erreur instanceof ErreurBadgeuse && erreur.raison === "identifiants_refuses") {
        await signalerRefus(badgeuse, baseEnEchec);
        return null;
      }
      // Réponse inattendue : les deux protocoles seront réessayés au prochain cycle.
      if (!(erreur instanceof ErreurBadgeuse && erreur.raison === "injoignable")) protocoles.delete(badgeuse.id);
      if (!injoignables.has(badgeuse.id)) console.error("Badgeuse injoignable, nouvel essai au prochain cycle", { badgeuse: badgeuse.id, type: typeErreur(erreur) });
      injoignables.add(badgeuse.id);
      return null;
    }
  }

  /**
   * Recherche des badgeuses sur le réseau, au démarrage puis régulièrement : une nouvelle badgeuse
   * apparaît « À autoriser », une badgeuse dont l'adresse a changé est retrouvée par son numéro de série.
   * Vrai si la liste des badgeuses a changé.
   */
  async function rechercherSurLeReseau(): Promise<boolean> {
    if (Date.now() - derniereRecherche < PERIODE_RECHERCHE_BADGEUSES_MS) return false;
    derniereRecherche = Date.now();
    try {
      const { badgeuses: trouvees } = await rechercherBadgeuses();
      const { ajoutees, deplacees } = await enregistrerBadgeusesTrouvees(trouvees);
      if (ajoutees + deplacees === 0) return false;
      console.info("Badgeuses trouvées sur le réseau", { ajoutees, deplacees });
      return true;
    } catch (erreur) {
      console.error("Échec de la recherche des badgeuses sur le réseau", { type: typeErreur(erreur) });
      return false;
    }
  }

  return {
    async cycle() {
      let baseEnEchec = !(await rafraichirCopie());
      if (!baseEnEchec && (await rechercherSurLeReseau())) baseEnEchec = !(await rafraichirCopie());
      for (const badgeuse of copie.badgeuses) {
        const lignesMemoire = await lireMemoire(badgeuse, baseEnEchec);
        if (!lignesMemoire) continue;
        if (!baseEnEchec) await noterContactBadgeuse(badgeuse.id).catch(() => undefined);
        const bilan = await traiterPassages(badgeuse, lignesMemoire, { etat, copie, baseEnEchec });
        // Le fichier d'abord : si son écriture échoue, les curseurs ne bougent pas et tout est repris.
        await ajouterAuxFichiersDuJour(reglages.dossierPointages, bilan.lignes);
        etat.curseurs[badgeuse.numeroSerie] = bilan.curseurs;
        await enregistrerEtatService(reglages.dossierEtat, etat);
        baseEnEchec = bilan.baseEnEchec;
        if (bilan.lignes.length > 0) console.info("Pointages synchronisés", { badgeuse: badgeuse.id, lignes: bilan.lignes.length, crees: bilan.crees.length, baseEnEchec });
        await notifierPointagesBadgeuse(badgeuse.modele, bilan.crees);
      }
    },
  };
}
