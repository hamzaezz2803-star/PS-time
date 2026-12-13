"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { peutAccederPage } from "@/lib/actions/droits";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_CIRCUITS } from "@/lib/constantes";
import { enregistrerCircuit as enregistrerEnBase, listerCircuits, supprimerCircuitParId } from "@/lib/donnees/circuits";
import { estEncoreReference, indexEnDoublon } from "@/lib/donnees/erreurs";
import { nomDuCircuit, TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import { validerCircuit } from "@/lib/validation/circuit";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'un circuit`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Nom affiché d'un circuit, pour la cloche et l'historique. */
async function lireNom(id: string): Promise<string | null> {
  const circuit = (await listerCircuits()).find((element) => element.id === id);
  return circuit ? nomDuCircuit(circuit) : null;
}

/** Crée un circuit (sans `id`) ou le modifie (avec `id`), étapes comprises. */
export async function enregistrerCircuit(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("circuits_validation"))) return { message: textes.droits };
  const id = formulaire.get("id") ? identifiant.safeParse(formulaire.get("id")) : null;
  if (id && !id.success) return { message: textes.erreurs.introuvable };
  const validation = validerCircuit(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };

  try {
    const resultat = await enregistrerEnBase(id ? id.data : null, validation.donnees);
    refresh();
    if (!resultat.ok) return { message: textes.erreurs[resultat.erreur] };
    await notifier("circuit", id ? "modification" : "creation", (await lireNom(resultat.id)) ?? "", CHEMIN_CIRCUITS);
    return { succes: { message: id ? textes.modifie : textes.cree, idSelectionne: resultat.id } };
  } catch (erreur) {
    if (indexEnDoublon(erreur) !== null) return { message: textes.erreurs.dejaPris };
    if (estEncoreReference(erreur)) return { message: textes.erreurs.disparu };
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

export async function supprimerCircuit(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("circuits_validation"))) return { message: textes.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.erreurs.introuvable };
  try {
    const nom = await lireNom(id.data);
    const estSupprime = await supprimerCircuitParId(id.data);
    refresh();
    if (!estSupprime) return { message: textes.erreurs.parDefaut };
    await notifier("circuit", "suppression", nom ?? "", CHEMIN_CIRCUITS);
    return { succes: { message: textes.supprime, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de la suppression", erreur);
    return { message: textes.erreurs.echec };
  }
}
