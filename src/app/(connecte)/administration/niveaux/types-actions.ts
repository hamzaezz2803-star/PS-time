"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { peutAccederPage } from "@/lib/actions/droits";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_DEPARTEMENTS } from "@/lib/constantes";
import { estEncoreReference, indexEnDoublon } from "@/lib/donnees/erreurs";
import { deplacerNiveau as deplacerEnBase, enregistrerNiveau as enregistrerEnBase, supprimerNiveauParId } from "@/lib/donnees/niveaux";
import { TEXTES_NIVEAUX as textes } from "@/lib/textes/niveaux";
import { schemaDeplacement, validerNiveau } from "@/lib/validation/niveau";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'un niveau`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Crée un type de niveau (sans `id`) ou le modifie (avec `id`). */
export async function enregistrerNiveau(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("departements"))) return { message: textes.droits };
  const id = formulaire.get("id") ? identifiant.safeParse(formulaire.get("id")) : null;
  if (id && !id.success) return { message: textes.erreurs.introuvable };
  const validation = validerNiveau(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };

  try {
    const resultat = await enregistrerEnBase(id ? id.data : null, validation.donnees);
    refresh();
    if (!resultat.ok) return { message: textes.erreurs[resultat.erreur] };
    await notifier("niveau", id ? "modification" : "creation", validation.donnees.libelle, CHEMIN_DEPARTEMENTS);
    return { succes: { message: id ? textes.modifie : textes.cree, idSelectionne: resultat.id } };
  } catch (erreur) {
    if (indexEnDoublon(erreur) !== null) return { erreursChamps: { libelle: textes.erreurs.libelleDejaPris } };
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

/** Monte ou descend un niveau d'un rang. Renvoie le message d'erreur, ou null si c'est fait. */
export async function deplacerNiveau(entree: unknown): Promise<string | null> {
  if (!(await peutAccederPage("departements"))) return textes.droits;
  const analyse = schemaDeplacement.safeParse(entree);
  if (!analyse.success) return textes.erreurs.introuvable;
  try {
    const resultat = await deplacerEnBase(analyse.data.id, analyse.data.sens);
    refresh();
    if (!resultat.ok) return textes.erreurs[resultat.erreur];
    await notifier("niveau", "modification", resultat.libelle, CHEMIN_DEPARTEMENTS);
    return null;
  } catch (erreur) {
    journaliserEchec("du déplacement", erreur);
    return textes.erreurs.echec;
  }
}

export async function supprimerNiveau(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("departements"))) return { message: textes.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.erreurs.introuvable };
  try {
    const libelle = await supprimerNiveauParId(id.data);
    refresh();
    if (!libelle) return { message: textes.erreurs.introuvable };
    await notifier("niveau", "suppression", libelle, CHEMIN_DEPARTEMENTS);
    return { succes: { message: textes.supprime, idSelectionne: null } };
  } catch (erreur) {
    if (estEncoreReference(erreur)) return { message: textes.erreurs.utilise };
    journaliserEchec("de la suppression", erreur);
    return { message: textes.erreurs.echec };
  }
}
