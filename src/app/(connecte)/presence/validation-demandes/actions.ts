"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { prevenirRemplacant } from "@/lib/actions/notifier-demandes";
import { CHEMIN_VALIDATION_DEMANDES } from "@/lib/constantes";
import { creerRemplacement, supprimerRemplacement } from "@/lib/donnees/remplacements";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import { TEXTES_REMPLACEMENTS as textes } from "@/lib/textes/remplacements";
import { validerRemplacement } from "@/lib/validation/remplacement";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

export type ResultatRetrait = { ok: boolean; message: string };

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'un remplacement`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Choisit un remplaçant. Le titulaire est toujours le compte de la session : on ne délègue que ses propres signatures. */
export async function choisirRemplacant(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.signeDesDemandes) return { message: TEXTES_DEMANDES.droitsValidation };
  const validation = validerRemplacement(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  try {
    const resultat = await creerRemplacement(utilisateur.id, validation.donnees);
    if (!resultat.ok) return { erreursChamps: resultat.erreur === "chevauchement" ? { au: textes.erreurs.chevauchement } : { remplacantId: textes.erreurs[resultat.erreur] } };
    const { debut, fin } = validation.donnees;
    console.info("Remplacement créé", { utilisateurId: utilisateur.id, debut, fin });
    await Promise.all([
      notifier("remplacement", "creation", textes.libelleNotification(utilisateur.nom, resultat.nom, debut, fin), CHEMIN_VALIDATION_DEMANDES),
      prevenirRemplacant(validation.donnees.remplacantId, textes.periode(debut, fin), utilisateur),
    ]);
    refresh();
    return { succes: { message: textes.cree(resultat.nom), idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

/** Retire un remplacement du compte connecté (jamais celui d'un autre). */
export async function retirerRemplacement(entree: unknown): Promise<ResultatRetrait> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  const id = identifiant.safeParse(entree);
  if (!id.success) return { ok: false, message: textes.erreurs.introuvable };
  try {
    const supprime = await supprimerRemplacement(utilisateur.id, id.data);
    refresh();
    if (!supprime) return { ok: false, message: textes.erreurs.introuvable };
    console.info("Remplacement retiré", { utilisateurId: utilisateur.id });
    await notifier("remplacement", "suppression", `${utilisateur.nom} → ${supprime.nom}`, CHEMIN_VALIDATION_DEMANDES);
    return { ok: true, message: textes.supprime };
  } catch (erreur) {
    journaliserEchec("de la suppression", erreur);
    return { ok: false, message: textes.erreurs.echec };
  }
}
