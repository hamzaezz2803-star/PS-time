"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { tracer } from "@/lib/actions/notifier";
import { CHEMIN_AUTORISATIONS_BADGEUSES, REGLES_CIBLEES_PAR_ENVOI_MAX } from "@/lib/constantes";
import { appliquerAutorisationsHikvision } from "@/lib/donnees/badgeuses-hikvision-envoi";
import { creerAutorisations, modifierAutorisationParId, supprimerAutorisationParId } from "@/lib/donnees/badgeuses-autorisations";
import { estEncoreReference } from "@/lib/donnees/erreurs";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_AUTORISATIONS as textes } from "@/lib/textes/autorisations";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { lireCiblesMelangees, lireIdentifiants, lirePeriode } from "@/lib/validation/cible";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

/** Super administrateur seulement : vérifié dans chaque action, jamais seulement dans la page. */
async function auteurAutorise() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return utilisateur.estSuperAdmin ? utilisateur : null;
}

function echec(operation: string, erreur: unknown): EtatFormulaire {
  console.error(`Échec ${operation} d'une autorisation de pointage`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
  return { message: estEncoreReference(erreur) ? TEXTES_CIBLES.erreurs.introuvable : textes.echec };
}

/**
 * Fait respecter les autorisations par les Hikvision elles-mêmes (l'appareil refuse un employé non
 * autorisé) ; un appareil injoignable n'annule pas l'enregistrement, il est signalé dans le message.
 */
async function messageApresAppareils(message: string): Promise<string> {
  try {
    const echecs = await appliquerAutorisationsHikvision();
    return echecs > 0 ? textes.appareilsNonMisAJour(message, echecs) : message;
  } catch (erreur) {
    console.error("Échec de l'application des autorisations sur les badgeuses", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return textes.appareilsNonMisAJour(message, 1);
  }
}

/** Autorise des départements, des groupes et des employés, cochés ensemble, à pointer sur les badgeuses cochées. */
export async function enregistrerAutorisations(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const auteur = await auteurAutorise();
  if (!auteur) return { message: textes.droits };
  const periode = lirePeriode(formulaire);
  const badgeuses = lireIdentifiants(formulaire, "badgeuses", textes.erreurs.badgeuses);
  const cibles = lireCiblesMelangees(formulaire);
  if (!periode.ok || !badgeuses.ok || !cibles.ok) {
    return { erreursChamps: { ...(periode.ok ? {} : periode.erreurs), ...(badgeuses.ok ? {} : badgeuses.erreurs), ...(cibles.ok ? {} : cibles.erreurs) } };
  }
  if (badgeuses.donnees.length * cibles.donnees.length > REGLES_CIBLEES_PAR_ENVOI_MAX) return { message: TEXTES_CIBLES.erreurs.tropNombreux(REGLES_CIBLEES_PAR_ENVOI_MAX) };
  try {
    const nombre = await creerAutorisations(badgeuses.donnees, cibles.donnees, periode.donnees, auteur.id);
    refresh();
    if (nombre > 0) await tracer("creation", "badgeuse", textes.historique(nombre), CHEMIN_AUTORISATIONS_BADGEUSES);
    return { succes: { message: nombre > 0 ? await messageApresAppareils(textes.cree(nombre)) : textes.cree(nombre), idSelectionne: null } };
  } catch (erreur) {
    return echec("de la création", erreur);
  }
}

/** Change la période d'une autorisation. */
export async function modifierAutorisation(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await auteurAutorise())) return { message: textes.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.introuvable };
  const periode = lirePeriode(formulaire);
  if (!periode.ok) return { erreursChamps: periode.erreurs };
  try {
    const badgeuse = await modifierAutorisationParId(id.data, periode.donnees);
    refresh();
    if (badgeuse === null) return { message: textes.introuvable };
    await tracer("modification", "badgeuse", textes.historiqueUne(badgeuse), CHEMIN_AUTORISATIONS_BADGEUSES);
    return { succes: { message: await messageApresAppareils(textes.modifie), idSelectionne: id.data } };
  } catch (erreur) {
    return echec("de la modification", erreur);
  }
}

export async function supprimerAutorisation(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await auteurAutorise())) return { message: textes.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.introuvable };
  try {
    const badgeuse = await supprimerAutorisationParId(id.data);
    refresh();
    if (badgeuse === null) return { message: textes.introuvable };
    await tracer("suppression", "badgeuse", textes.historiqueUne(badgeuse), CHEMIN_AUTORISATIONS_BADGEUSES);
    return { succes: { message: await messageApresAppareils(textes.supprime), idSelectionne: null } };
  } catch (erreur) {
    return echec("de la suppression", erreur);
  }
}
