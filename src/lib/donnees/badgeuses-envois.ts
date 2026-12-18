import "server-only";

import { and, asc, eq, gte, inArray, isNull, lt, max, or, sql } from "drizzle-orm";
import {
  DELAI_REPONSE_ENVOI_BADGEUSE_MS,
  EMPLOYES_PAR_APPEL_BADGEUSE,
  EMPLOYES_PAR_BADGEUSE_MAX,
  FUSEAU_HORAIRE,
  TENTATIVES_ENVOI_BADGEUSE,
} from "@/lib/constantes";
import { attribuerNumeros, commandesEnvoi, nomPourBadgeuse, numeroSurBadgeuse, statutEnvoi, type RetourCommande } from "@/lib/metier/badgeuses/envoi-employes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { EnvoiEmployes, Resultat } from "@/types";
import { obtenirBase } from "./base";
import { employesAutorises } from "./badgeuses-autorisations";
import { noterIdentifiantsRefuses } from "./badgeuses-decouverte";
import { envoyerPersonnesHikvision } from "./badgeuses-hikvision";
import { dechiffrerMotDePasseAppareil } from "./badgeuses-identifiants-appareil";
import { ErreurBadgeuse } from "./badgeuses-liaison";
import { badgeuses, employes, envoisBadgeuses } from "./schema";

const textes = TEXTES_APPAREILS.connues;

/** Réponse encore attendue : au moins une des deux manque et aucune n'est un refus. */
const reponseAttendue = and(
  or(isNull(envoisBadgeuses.codeFiche), isNull(envoisBadgeuses.codePermission)),
  sql`coalesce(${envoisBadgeuses.codeFiche}, 0) >= 0 AND coalesce(${envoisBadgeuses.codePermission}, 0) >= 0`,
);

const limiteReponse = () => new Date(Date.now() - DELAI_REPONSE_ENVOI_BADGEUSE_MS);

/** Met en attente l'envoi des employés en poste autorisés sur la badgeuse (tous si elle est ouverte) ; un envoi déjà fait est refait. */
export type EnvoiDemande = { nombre: number; refuses: string[]; badgeuse: string; /** Hikvision : envoi déjà fait, personnes que l'appareil a refusées. */ direct: { echecs: string[] } | null };

export async function demanderEnvoiEmployes(badgeuseId: string): Promise<Resultat<EnvoiDemande>> {
  const base = obtenirBase();
  const [badgeuse] = await base.select().from(badgeuses).where(eq(badgeuses.id, badgeuseId)).limit(1);
  if (!badgeuse) return { ok: false, erreur: textes.introuvable };
  if (!badgeuse.estAutorisee) return { ok: false, erreur: textes.envoi.nonAutorisee };

  const aujourdhui = jourDansFuseau(new Date(), FUSEAU_HORAIRE);
  const enPoste = await base
    .select({ id: employes.id, prenom: employes.prenom, nom: employes.nom, numeroBadge: employes.numeroBadge, groupeId: employes.groupeId, departementId: employes.departementId })
    .from(employes)
    .where(or(isNull(employes.dateFinEmploi), gte(employes.dateFinEmploi, aujourdhui)))
    .orderBy(asc(employes.matricule))
    .limit(EMPLOYES_PAR_BADGEUSE_MAX + 1);
  if (enPoste.length > EMPLOYES_PAR_BADGEUSE_MAX) return { ok: false, erreur: textes.envoi.tropNombreux(EMPLOYES_PAR_BADGEUSE_MAX) };
  const { aEnvoyer, refuses } = attribuerNumeros(await employesAutorises(badgeuseId, enPoste));
  if (aEnvoyer.length === 0) return { ok: false, erreur: textes.envoi.aucun };
  const nomBadgeuse = [badgeuse.modele, `n° ${badgeuse.numeroSerie}`].filter(Boolean).join(" · ");
  const nomsRefuses = refuses.map((employe) => `${employe.prenom} ${employe.nom}`);
  if (badgeuse.marque === "hikvision") {
    const envoi = await envoyerDirectement(badgeuse, aEnvoyer);
    return envoi.ok ? { ok: true, donnees: { nombre: aEnvoyer.length, refuses: nomsRefuses, badgeuse: nomBadgeuse, direct: { echecs: envoi.donnees } } } : envoi;
  }

  await base.transaction(async (transaction) => {
    // Nouveaux numéros de commande : une réponse tardive d'un envoi précédent ne compte plus.
    await transaction.select({ id: badgeuses.id }).from(badgeuses).where(eq(badgeuses.id, badgeuseId)).for("update");
    const [{ dernier }] = await transaction.select({ dernier: max(envoisBadgeuses.numero) }).from(envoisBadgeuses).where(eq(envoisBadgeuses.badgeuseId, badgeuseId));
    await transaction.delete(envoisBadgeuses).where(eq(envoisBadgeuses.badgeuseId, badgeuseId));
    await transaction.insert(envoisBadgeuses).values(aEnvoyer.map((employe, rang) => ({ badgeuseId, employeId: employe.id, numero: (dernier ?? 0) + rang + 1 })));
  });
  return {
    ok: true,
    donnees: {
      nombre: aEnvoyer.length,
      refuses: nomsRefuses,
      badgeuse: nomBadgeuse,
      direct: null,
    },
  };
}

type EmployeAEnvoyer = { id: string; prenom: string; nom: string; numeroBadge: string };

/**
 * Hikvision : l'appareil ne vient pas chercher les employés, PS Time les lui envoie tout de suite
 * avec son compte (fiche de la badgeuse). Le résultat est noté comme une réponse d'une ZKTeco
 * (0 : enregistré, -1 : refusé) pour que le tableau montre l'avancement de la même façon.
 * Renvoie les noms refusés par l'appareil.
 */
async function envoyerDirectement(badgeuse: typeof badgeuses.$inferSelect, aEnvoyer: readonly EmployeAEnvoyer[]): Promise<Resultat<string[]>> {
  const motDePasse = badgeuse.motDePasseChiffre ? dechiffrerMotDePasseAppareil(badgeuse.motDePasseChiffre) : null;
  if (!badgeuse.identifiantAppareil || motDePasse === null) return { ok: false, erreur: textes.envoi.identifiantsManquants };
  // Des identifiants déjà refusés bloqueraient le compte de l'appareil : on attend qu'ils changent.
  if (badgeuse.identifiantsRefusesLe) return { ok: false, erreur: textes.envoi.identifiantsRefuses };
  const personnes = aEnvoyer.map((employe) => ({ employe, personne: { numero: numeroSurBadgeuse(employe.numeroBadge) ?? "", nom: nomPourBadgeuse(employe.prenom, employe.nom) } }));
  let bilan;
  try {
    bilan = await envoyerPersonnesHikvision(badgeuse.adresse, { utilisateur: badgeuse.identifiantAppareil, motDePasse }, personnes.map(({ personne }) => personne));
  } catch (erreur) {
    if (!(erreur instanceof ErreurBadgeuse)) throw erreur;
    if (erreur.raison === "identifiants_refuses") await noterIdentifiantsRefuses(badgeuse.id);
    return { ok: false, erreur: erreur.raison === "identifiants_refuses" ? textes.envoi.identifiantsRefuses : textes.envoi.injoignable };
  }
  const echecs = new Set(bilan.echecs.map((personne) => personne.numero));
  const maintenant = new Date();
  await obtenirBase().transaction(async (transaction) => {
    await transaction.delete(envoisBadgeuses).where(eq(envoisBadgeuses.badgeuseId, badgeuse.id));
    await transaction.insert(envoisBadgeuses).values(
      personnes.map(({ employe, personne }, rang) => {
        const code = echecs.has(personne.numero) ? -1 : 0;
        return { badgeuseId: badgeuse.id, employeId: employe.id, numero: rang + 1, codeFiche: code, codePermission: code, tentatives: 1, envoyeLe: maintenant };
      }),
    );
  });
  return { ok: true, donnees: personnes.filter(({ personne }) => echecs.has(personne.numero)).map(({ employe }) => `${employe.prenom} ${employe.nom}`) };
}

/** Commandes à remettre à la badgeuse qui vient les chercher : quelques employés par appel. */
export async function commandesAEnvoyer(badgeuseId: string): Promise<string[]> {
  const base = obtenirBase();
  const lignes = await base
    .select({ id: envoisBadgeuses.id, numero: envoisBadgeuses.numero, prenom: employes.prenom, nom: employes.nom, numeroBadge: employes.numeroBadge })
    .from(envoisBadgeuses)
    .innerJoin(employes, eq(employes.id, envoisBadgeuses.employeId))
    .where(
      and(
        eq(envoisBadgeuses.badgeuseId, badgeuseId),
        reponseAttendue,
        lt(envoisBadgeuses.tentatives, TENTATIVES_ENVOI_BADGEUSE),
        or(isNull(envoisBadgeuses.envoyeLe), lt(envoisBadgeuses.envoyeLe, limiteReponse())),
      ),
    )
    .orderBy(asc(envoisBadgeuses.numero))
    .limit(EMPLOYES_PAR_APPEL_BADGEUSE);
  if (lignes.length === 0) return [];
  await base
    .update(envoisBadgeuses)
    .set({ envoyeLe: new Date(), tentatives: sql`${envoisBadgeuses.tentatives} + 1` })
    .where(inArray(envoisBadgeuses.id, lignes.map((ligne) => ligne.id)));
  return lignes.flatMap((ligne) => {
    const numero = numeroSurBadgeuse(ligne.numeroBadge);
    return numero ? commandesEnvoi(ligne.numero, numero, nomPourBadgeuse(ligne.prenom, ligne.nom)) : [];
  });
}

/** Note les réponses de la badgeuse à ses propres commandes. */
export async function noterRetours(badgeuseId: string, retours: readonly RetourCommande[]): Promise<void> {
  for (const retour of retours) {
    await obtenirBase()
      .update(envoisBadgeuses)
      .set(retour.partie === "fiche" ? { codeFiche: retour.code } : { codePermission: retour.code })
      .where(and(eq(envoisBadgeuses.badgeuseId, badgeuseId), eq(envoisBadgeuses.numero, retour.numeroEnvoi)));
    if (retour.code < 0) console.warn("Envoi d'un employé refusé par une badgeuse", { badgeuse: badgeuseId, envoi: retour.numeroEnvoi, partie: retour.partie, code: retour.code });
  }
}

/** Avancement des envois, par badgeuse. */
export async function avancementEnvois(): Promise<Map<string, EnvoiEmployes>> {
  const lignes = await obtenirBase()
    .select({
      badgeuseId: envoisBadgeuses.badgeuseId,
      codeFiche: envoisBadgeuses.codeFiche,
      codePermission: envoisBadgeuses.codePermission,
      tentatives: envoisBadgeuses.tentatives,
      envoyeLe: envoisBadgeuses.envoyeLe,
      prenom: employes.prenom,
      nom: employes.nom,
    })
    .from(envoisBadgeuses)
    .innerJoin(employes, eq(employes.id, envoisBadgeuses.employeId))
    .orderBy(asc(employes.matricule));
  const limite = limiteReponse();
  const parBadgeuse = new Map<string, EnvoiEmployes>();
  for (const ligne of lignes) {
    const envoi = parBadgeuse.get(ligne.badgeuseId) ?? { total: 0, reussis: 0, enCours: 0, echecs: [] };
    const estAbandonne = ligne.tentatives >= TENTATIVES_ENVOI_BADGEUSE && ligne.envoyeLe !== null && ligne.envoyeLe < limite;
    const statut = statutEnvoi({ ...ligne, estAbandonne });
    envoi.total += 1;
    if (statut === "reussi") envoi.reussis += 1;
    else if (statut === "en_cours") envoi.enCours += 1;
    else envoi.echecs.push(`${ligne.prenom} ${ligne.nom}`);
    parBadgeuse.set(ligne.badgeuseId, envoi);
  }
  return parBadgeuse;
}
