"use server";

import { refresh } from "next/cache";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_UTILISATEURS } from "@/lib/constantes";
import { indexEnDoublon } from "@/lib/donnees/erreurs";
import { enregistrerProfil } from "@/lib/donnees/profil";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { TEXTES_PROFIL as textes } from "@/lib/textes/profil";
import { lirePhotoEnvoyee } from "@/lib/validation/photo";
import { validerProfil } from "@/lib/validation/profil";
import type { EtatFormulaire } from "@/types";

/** Enregistre le profil du compte connecté : le compte modifié est toujours lu dans la session. */
export async function modifierProfil(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurPourEspace();

  const validation = validerProfil(formulaire);
  const photo = await lirePhotoEnvoyee(formulaire);
  if (!validation.ok || !photo.ok) {
    return { erreursChamps: { ...(validation.ok ? {} : validation.erreursChamps), ...(photo.ok ? {} : { photo: photo.erreur }) } };
  }

  try {
    await enregistrerProfil(utilisateur.id, utilisateur.identifiant, validation.donnees, photo.changement);
  } catch (erreur) {
    if (indexEnDoublon(erreur) === "utilisateurs_email_idx") return { erreursChamps: { email: textes.erreurs.emailDejaPris } };
    console.error("Échec de l'enregistrement du profil", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { message: textes.echec };
  }
  console.info("Profil modifié", { par: utilisateur.identifiant, photo: photo.changement.action });
  await notifier("utilisateur", "modification", validation.donnees.nom, CHEMIN_UTILISATEURS);
  refresh();
  return { succes: { message: textes.enregistre, idSelectionne: null } };
}
