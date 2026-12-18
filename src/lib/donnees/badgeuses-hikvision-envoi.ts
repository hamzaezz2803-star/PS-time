import "server-only";

import { and, asc, eq, isNotNull } from "drizzle-orm";
import { EMPLOYES_PAR_BADGEUSE_MAX, FUSEAU_HORAIRE } from "@/lib/constantes";
import { attribuerNumeros, nomPourBadgeuse, numeroSurBadgeuse } from "@/lib/metier/badgeuses/envoi-employes";
import { VALIDITE_BLOQUEE, validiteSurAppareil, type PersonneHikvision } from "@/lib/metier/badgeuses/hikvision";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { Resultat } from "@/types";
import { obtenirBase } from "./base";
import { periodesSurBadgeuse } from "./badgeuses-autorisations";
import { noterContactBadgeuse, noterIdentifiantsRefuses } from "./badgeuses-decouverte";
import { envoyerPersonnesHikvision } from "./badgeuses-hikvision";
import { dechiffrerMotDePasseAppareil } from "./badgeuses-identifiants-appareil";
import { ErreurBadgeuse } from "./badgeuses-liaison";
import { badgeuses, employes, envoisBadgeuses } from "./schema";

const textes = TEXTES_APPAREILS.connues.envoi;
type Badgeuse = typeof badgeuses.$inferSelect;
type Employe = { id: string; prenom: string; nom: string; numeroBadge: string; groupeId: string | null; departementId: string };

/**
 * Qui l'appareil doit accepter, et quand : employés en poste autorisés (validité = leurs autorisations),
 * et employés de PS Time à bloquer s'ils sont sur l'appareil (non autorisés ou partis). Les personnes
 * de l'appareil inconnues de PS Time ne sont jamais touchées.
 */
async function personnesVoulues(badgeuseId: string) {
  const aujourdhui = jourDansFuseau(new Date(), FUSEAU_HORAIRE);
  const tous = await obtenirBase()
    .select({ id: employes.id, prenom: employes.prenom, nom: employes.nom, numeroBadge: employes.numeroBadge, groupeId: employes.groupeId, departementId: employes.departementId, fin: employes.dateFinEmploi })
    .from(employes)
    .orderBy(asc(employes.matricule))
    .limit(EMPLOYES_PAR_BADGEUSE_MAX + 1);
  if (tous.length > EMPLOYES_PAR_BADGEUSE_MAX) return null;
  const enPoste = tous.filter(({ fin }) => fin === null || fin >= aujourdhui);
  const periodes = await periodesSurBadgeuse(badgeuseId, enPoste);
  const { aEnvoyer, refuses } = attribuerNumeros(enPoste.filter(({ id }) => periodes === null || periodes.has(id)));
  const voulues = aEnvoyer.map((employe) => ({
    employe,
    personne: { numero: numeroSurBadgeuse(employe.numeroBadge) ?? "", nom: nomPourBadgeuse(employe.prenom, employe.nom), validite: validiteSurAppareil(periodes === null ? null : (periodes.get(employe.id) ?? [])) },
  }));
  const numerosVoulus = new Set(voulues.map(({ personne }) => personne.numero));
  const bloquees: PersonneHikvision[] = tous.flatMap((employe) => {
    const numero = numeroSurBadgeuse(employe.numeroBadge);
    return numero && !numerosVoulus.has(numero) ? [{ numero, nom: nomPourBadgeuse(employe.prenom, employe.nom), validite: VALIDITE_BLOQUEE }] : [];
  });
  return { voulues, bloquees, refuses: refuses.map((employe: Employe) => `${employe.prenom} ${employe.nom}`) };
}

/** Compte de l'appareil, déchiffré ; une erreur si manquant ou déjà refusé (un nouvel essai bloquerait le compte). */
function identifiantsDe(badgeuse: Badgeuse): Resultat<{ utilisateur: string; motDePasse: string }> {
  const motDePasse = badgeuse.motDePasseChiffre ? dechiffrerMotDePasseAppareil(badgeuse.motDePasseChiffre) : null;
  if (!badgeuse.identifiantAppareil || motDePasse === null) return { ok: false, erreur: textes.identifiantsManquants };
  if (badgeuse.identifiantsRefusesLe) return { ok: false, erreur: textes.identifiantsRefuses };
  return { ok: true, donnees: { utilisateur: badgeuse.identifiantAppareil, motDePasse } };
}

/** Envoi, en traduisant les erreurs de l'appareil en messages. */
async function envoyer(badgeuse: Badgeuse, voulues: PersonneHikvision[], bloquees: PersonneHikvision[], ajouter: boolean) {
  const identifiants = identifiantsDe(badgeuse);
  if (!identifiants.ok) return identifiants;
  try {
    const bilan = await envoyerPersonnesHikvision(badgeuse.adresse, identifiants.donnees, voulues, bloquees, { ajouter });
    await noterContactBadgeuse(badgeuse.id);
    return { ok: true as const, donnees: bilan };
  } catch (erreur) {
    if (!(erreur instanceof ErreurBadgeuse)) throw erreur;
    if (erreur.raison === "identifiants_refuses") await noterIdentifiantsRefuses(badgeuse.id);
    return { ok: false as const, erreur: erreur.raison === "identifiants_refuses" ? textes.identifiantsRefuses : textes.injoignable };
  }
}

/**
 * « Envoyer les employés » vers une Hikvision : PS Time ajoute ou met à jour les employés autorisés
 * (validité = période autorisée) et bloque sur l'appareil les employés non autorisés. Le résultat est
 * noté comme une réponse d'une ZKTeco (0 : enregistré, -1 : refusé) pour l'avancement du tableau.
 */
export async function envoyerVersHikvision(badgeuse: Badgeuse): Promise<Resultat<{ nombre: number; refuses: string[]; echecs: string[] }>> {
  const liste = await personnesVoulues(badgeuse.id);
  if (liste === null) return { ok: false, erreur: textes.tropNombreux(EMPLOYES_PAR_BADGEUSE_MAX) };
  if (liste.voulues.length === 0 && liste.bloquees.length === 0) return { ok: false, erreur: textes.aucun };
  const envoi = await envoyer(badgeuse, liste.voulues.map(({ personne }) => personne), liste.bloquees, true);
  if (!envoi.ok) return envoi;
  const echecs = new Set(envoi.donnees.echecs.map(({ numero }) => numero));
  const maintenant = new Date();
  await obtenirBase().transaction(async (transaction) => {
    await transaction.delete(envoisBadgeuses).where(eq(envoisBadgeuses.badgeuseId, badgeuse.id));
    if (liste.voulues.length === 0) return;
    await transaction.insert(envoisBadgeuses).values(
      liste.voulues.map(({ employe, personne }, rang) => {
        const code = echecs.has(personne.numero) ? -1 : 0;
        return { badgeuseId: badgeuse.id, employeId: employe.id, numero: rang + 1, codeFiche: code, codePermission: code, tentatives: 1, envoyeLe: maintenant };
      }),
    );
  });
  return {
    ok: true,
    donnees: {
      nombre: liste.voulues.length,
      refuses: liste.refuses,
      echecs: liste.voulues.filter(({ personne }) => echecs.has(personne.numero)).map(({ employe }) => `${employe.prenom} ${employe.nom}`),
    },
  };
}

/**
 * Après un changement d'autorisations : met à jour la validité des employés déjà présents sur chaque
 * Hikvision autorisée (autorisés : leur période ; non autorisés : bloqués). N'ajoute personne.
 * Ne fait jamais échouer l'enregistrement : renvoie seulement le nombre d'appareils non mis à jour.
 */
export async function appliquerAutorisationsHikvision(): Promise<number> {
  const appareils = await obtenirBase()
    .select()
    .from(badgeuses)
    .where(and(eq(badgeuses.marque, "hikvision"), eq(badgeuses.estAutorisee, true), isNotNull(badgeuses.identifiantAppareil)));
  let echecs = 0;
  for (const badgeuse of appareils) {
    try {
      const liste = await personnesVoulues(badgeuse.id);
      const envoi = liste && (await envoyer(badgeuse, liste.voulues.map(({ personne }) => personne), liste.bloquees, false));
      if (!envoi?.ok || envoi.donnees.echecs.length > 0) echecs += 1;
    } catch (erreur) {
      echecs += 1;
      console.error("Échec de l'application des autorisations sur une badgeuse Hikvision", { badgeuse: badgeuse.id, type: erreur instanceof Error ? erreur.name : "inconnu" });
    }
  }
  return echecs;
}
