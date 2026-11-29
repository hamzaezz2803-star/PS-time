import "server-only";

import type { ChangementPhoto } from "@/lib/donnees/photos-employes";
import { verifierPhoto } from "@/lib/metier/photo";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";

const { erreurs } = TEXTES_PERSONNES;

/**
 * Photo de profil envoyée avec un formulaire (champ « photo ») : vérifiée par sa signature et sa
 * taille, jamais d'après le nom ou le type annoncé. Sans fichier : on garde la photo, sauf « retirerPhoto ».
 */
export async function lirePhotoEnvoyee(formulaire: FormData): Promise<{ ok: true; changement: ChangementPhoto } | { ok: false; erreur: string }> {
  const fichier = formulaire.get("photo");
  if (fichier instanceof File && fichier.size > 0) {
    const octets = Buffer.from(await fichier.arrayBuffer());
    const verification = verifierPhoto(octets);
    if (!verification.ok) return { ok: false, erreur: verification.erreur === "taille" ? erreurs.photoTaille : erreurs.photoFormat };
    return { ok: true, changement: { action: "remplacer", photo: { type: verification.type, octets } } };
  }
  return { ok: true, changement: { action: formulaire.get("retirerPhoto") === "oui" ? "retirer" : "garder" } };
}
