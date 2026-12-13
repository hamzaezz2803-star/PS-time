"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_COMPTEURS, REGLES_CIBLEES_PAR_ENVOI_MAX } from "@/lib/constantes";
import { creerAffectationsCompteurs, modifierAffectationCompteurParId, supprimerAffectationCompteurParId } from "@/lib/donnees/affectations-compteurs";
import { estEncoreReference } from "@/lib/donnees/erreurs";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import type { Periode } from "@/lib/metier/ciblage";
import { peutAcceder } from "@/lib/metier/droits";
import { JOURS_ISO } from "@/lib/metier/horaire-dynamique";
import { TEXTES_AFFECTATIONS_COMPTEURS as textes } from "@/lib/textes/affectations-compteurs";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { lireCibles, lireIdentifiants, lirePeriode } from "@/lib/validation/cible";
import { lireTexte } from "@/lib/validation/commun";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

/** Compte connecté s'il a la page Compteurs, sinon null. */
async function auteurAutorise() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return peutAcceder(utilisateur, "compteurs") ? utilisateur : null;
}

function echec(operation: string, erreur: unknown): EtatFormulaire {
  console.error(`Échec ${operation} d'une affectation de compteur`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
  return { message: estEncoreReference(erreur) ? TEXTES_CIBLES.erreurs.introuvable : TEXTES_COMPTEURS.echec };
}

type Regle = { ok: true; donnees: Periode & { jours: number[] } } | { ok: false; erreurs: Record<string, string> };

/** Jours d'application cochés (1 = lundi à 7 = dimanche) et période. */
function lireRegle(formulaire: FormData): Regle {
  const periode = lirePeriode(formulaire);
  const coches = new Set(formulaire.getAll("jours").map(lireTexte));
  const jours = JOURS_ISO.filter((jour) => coches.has(String(jour)));
  if (periode.ok && jours.length > 0) return { ok: true, donnees: { ...periode.donnees, jours } };
  return { ok: false, erreurs: { ...(periode.ok ? {} : periode.erreurs), ...(jours.length > 0 ? {} : { jours: textes.erreurs.jours }) } };
}

/** Affecte des compteurs à des cibles (sans `id`), ou change les jours et la période d'une affectation. */
export async function enregistrerAffectationCompteur(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const auteur = await auteurAutorise();
  if (!auteur) return { message: TEXTES_COMPTEURS.droits };
  const regle = lireRegle(formulaire);
  const id = formulaire.get("id");
  if (id !== null) return modifier(id, regle);

  const compteurs = lireIdentifiants(formulaire, "compteurs", textes.erreurs.compteurs);
  const cibles = lireCibles(formulaire);
  if (!regle.ok || !compteurs.ok || !cibles.ok) {
    return { erreursChamps: { ...(regle.ok ? {} : regle.erreurs), ...(compteurs.ok ? {} : compteurs.erreurs), ...(cibles.ok ? {} : cibles.erreurs) } };
  }
  if (compteurs.donnees.length * cibles.donnees.length > REGLES_CIBLEES_PAR_ENVOI_MAX) return { message: TEXTES_CIBLES.erreurs.tropNombreux(REGLES_CIBLEES_PAR_ENVOI_MAX) };
  try {
    const nombre = await creerAffectationsCompteurs(compteurs.donnees, cibles.donnees, regle.donnees, auteur.id);
    refresh();
    if (nombre > 0) await notifier("compteur", "modification", textes.historique(nombre), CHEMIN_COMPTEURS);
    return { succes: { message: textes.cree(nombre), idSelectionne: null } };
  } catch (erreur) {
    return echec("de la création", erreur);
  }
}

async function modifier(id: unknown, regle: Regle): Promise<EtatFormulaire> {
  const lu = identifiant.safeParse(id);
  if (!lu.success) return { message: textes.introuvable };
  if (!regle.ok) return { erreursChamps: regle.erreurs };
  try {
    const libelle = await modifierAffectationCompteurParId(lu.data, regle.donnees);
    refresh();
    if (libelle === null) return { message: textes.introuvable };
    await notifier("compteur", "modification", libelle, CHEMIN_COMPTEURS);
    return { succes: { message: textes.modifie, idSelectionne: lu.data } };
  } catch (erreur) {
    return echec("de la modification", erreur);
  }
}

export async function supprimerAffectationCompteur(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await auteurAutorise())) return { message: TEXTES_COMPTEURS.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.introuvable };
  try {
    const libelle = await supprimerAffectationCompteurParId(id.data);
    refresh();
    if (libelle === null) return { message: textes.introuvable };
    await notifier("compteur", "modification", libelle, CHEMIN_COMPTEURS);
    return { succes: { message: textes.supprime, idSelectionne: null } };
  } catch (erreur) {
    return echec("de la suppression", erreur);
  }
}
