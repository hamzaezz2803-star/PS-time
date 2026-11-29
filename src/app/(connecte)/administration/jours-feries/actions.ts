"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_JOURS_FERIES } from "@/lib/constantes";
import { indexEnDoublon } from "@/lib/donnees/erreurs";
import { ajouterFeriesNationaux, enregistrerJourFerie as enregistrerEnBase, supprimerJourFerieParId } from "@/lib/donnees/jours-feries";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_JOURS_FERIES as textes } from "@/lib/textes/jours-feries";
import { validerJourFerie } from "@/lib/validation/jour-ferie";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();
const annee = z.coerce.number().int().min(2000).max(2100);

const estSuperAdmin = async () => (await obtenirUtilisateurPourEspace()).estSuperAdmin;

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'un jour férié`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Crée un jour férié (sans `id`) ou le modifie (avec `id`). Super administrateur seulement. */
export async function enregistrerJourFerie(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await estSuperAdmin())) return { message: textes.droits };

  const id = formulaire.get("id") ? identifiant.safeParse(formulaire.get("id")) : null;
  if (id && !id.success) return { message: textes.introuvable };
  const validation = validerJourFerie(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };

  try {
    const idFerie = await enregistrerEnBase(id ? id.data : null, validation.donnees);
    refresh();
    if (!idFerie) return { message: textes.introuvable };
    await notifier("jour_ferie", id ? "modification" : "creation", validation.donnees.nom, CHEMIN_JOURS_FERIES);
    return { succes: { message: id ? textes.modifie : textes.cree, idSelectionne: idFerie } };
  } catch (erreur) {
    if (indexEnDoublon(erreur) !== null) return { erreursChamps: { jour: textes.erreurs.jourDejaPris } };
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.echec };
  }
}

export async function supprimerJourFerie(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await estSuperAdmin())) return { message: textes.droits };

  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.introuvable };
  let nom: string | null;
  try {
    nom = await supprimerJourFerieParId(id.data);
  } catch (erreur) {
    journaliserEchec("de la suppression", erreur);
    return { message: textes.echec };
  }
  if (!nom) return { message: textes.introuvable };
  await notifier("jour_ferie", "suppression", nom, CHEMIN_JOURS_FERIES);
  refresh();
  return { succes: { message: textes.supprime, idSelectionne: null } };
}

/** Ajoute les fêtes nationales manquantes de l'année (un jour déjà saisi est gardé). */
export async function ajouterNationaux(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await estSuperAdmin())) return { message: textes.droits };

  const choix = annee.safeParse(formulaire.get("annee"));
  if (!choix.success) return { message: textes.echec };
  let nombre: number;
  try {
    nombre = await ajouterFeriesNationaux(choix.data);
  } catch (erreur) {
    journaliserEchec("de l'ajout des fêtes nationales", erreur);
    return { message: textes.echec };
  }
  if (nombre > 0) await notifier("jour_ferie", "creation", textes.nationauxAjoutes(nombre), CHEMIN_JOURS_FERIES);
  refresh();
  return { succes: { message: textes.nationauxAjoutes(nombre), idSelectionne: null } };
}
