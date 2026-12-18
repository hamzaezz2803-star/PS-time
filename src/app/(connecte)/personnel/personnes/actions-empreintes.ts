"use server";

import { z } from "zod";
import { tracer } from "@/lib/actions/notifier";
import { ACTIONS_BADGEUSE_PAR_MINUTE, CHEMIN_PERSONNES, DOIGTS, type Doigt } from "@/lib/constantes";
import { demanderEnrolement, lireEnrolements } from "@/lib/donnees/badgeuses-enrolements";
import { demanderLecture } from "@/lib/donnees/badgeuses-identifiants";
import { obtenirEmploye } from "@/lib/donnees/employes";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutAcceder } from "@/lib/metier/droits";
import { creerLimiteur } from "@/lib/metier/limiteur";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { EnrolementsEmploye, Resultat } from "@/types";

const { erreurs, acces } = TEXTES_PERSONNES;
const schemaDemande = z.object({
  employeId: z.uuid(),
  badgeuseId: z.uuid(),
  doigt: z.number().refine((valeur): valeur is Doigt => (DOIGTS as readonly number[]).includes(valeur)),
});
const limite = creerLimiteur(ACTIONS_BADGEUSE_PAR_MINUTE, 60_000);

/** Page Personnes, revérifiée à chaque action. */
async function utilisateurAutorise() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return peutAcceder(utilisateur, "personnes") ? utilisateur : null;
}

/** Ouvre, sur la badgeuse, l'enregistrement d'un doigt choisi sur la fiche de l'employé. */
export async function enregistrerDoigt(employeId: unknown, badgeuseId: unknown, doigt: unknown): Promise<Resultat<{ message: string }>> {
  const utilisateur = await utilisateurAutorise();
  if (!utilisateur) return { ok: false, erreur: erreurs.droits };
  const demande = schemaDemande.safeParse({ employeId, badgeuseId, doigt });
  if (!demande.success) return { ok: false, erreur: erreurs.introuvable };
  if (!limite.autoriser(utilisateur.id, Date.now())) return { ok: false, erreur: acces.enrolement.tropRapide };
  try {
    const employe = await obtenirEmploye(demande.data.employeId);
    if (!employe?.acces.doigts.includes(demande.data.doigt)) return { ok: false, erreur: acces.enrolement.introuvable };
    const resultat = await demanderEnrolement(employe.id, demande.data.badgeuseId, [demande.data.doigt]);
    if (!resultat.ok) return resultat;
    await tracer("modification", "badgeuse", acces.enrolement.historique(`${employe.prenom} ${employe.nom}`, resultat.donnees.modele), CHEMIN_PERSONNES);
    return { ok: true, donnees: { message: acces.enrolement.demande } };
  } catch (erreur) {
    console.error("Échec d'une demande d'enregistrement de doigt", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, erreur: erreurs.echec };
  }
}

/** Fait relire les badges et les empreintes présents sur une badgeuse. */
export async function relireBadgeuse(badgeuseId: unknown): Promise<Resultat<null>> {
  const utilisateur = await utilisateurAutorise();
  if (!utilisateur) return { ok: false, erreur: erreurs.droits };
  const id = z.uuid().safeParse(badgeuseId);
  if (!id.success) return { ok: false, erreur: erreurs.introuvable };
  if (!limite.autoriser(utilisateur.id, Date.now())) return { ok: false, erreur: acces.enrolement.tropRapide };
  try {
    const resultat = await demanderLecture(id.data);
    return resultat.ok ? { ok: true, donnees: null } : resultat;
  } catch (erreur) {
    console.error("Échec d'une demande de lecture d'une badgeuse", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, erreur: erreurs.echec };
  }
}

/** Badge et doigts de l'employé sur les badgeuses. */
export async function lireEnrolementsEmploye(employeId: unknown): Promise<Resultat<EnrolementsEmploye>> {
  if (!(await utilisateurAutorise())) return { ok: false, erreur: erreurs.droits };
  const id = z.uuid().safeParse(employeId);
  if (!id.success) return { ok: false, erreur: erreurs.introuvable };
  try {
    return { ok: true, donnees: await lireEnrolements(id.data) };
  } catch (erreur) {
    console.error("Échec de la lecture des doigts sur les badgeuses", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, erreur: erreurs.echec };
  }
}
