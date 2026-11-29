import "server-only";

import { eq } from "drizzle-orm";
import { CHEMIN_PHOTO_PROFIL, DOMAINE_EMAIL_INTERNE } from "@/lib/constantes";
import type { DonneesProfil } from "@/lib/validation/profil";
import { obtenirBase } from "./base";
import type { ChangementPhoto } from "./photos-employes";
import { photosUtilisateurs, utilisateurs } from "./schema";

/** Informations affichées dans Mon profil. L'e-mail interne (exigé par Better Auth) est vu comme vide. */
export type Profil = {
  nom: string;
  email: string | null;
  telephone: string | null;
  identifiant: string;
  estSuperAdmin: boolean;
  /** Adresse versionnée de la photo, ou null sans photo. */
  photo: string | null;
};

const estEmailInterne = (email: string) => email.endsWith(`@${DOMAINE_EMAIL_INTERNE}`);

export async function lireProfil(utilisateurId: string): Promise<Profil | null> {
  const [ligne] = await obtenirBase()
    .select({
      nom: utilisateurs.nom,
      email: utilisateurs.email,
      telephone: utilisateurs.telephone,
      identifiant: utilisateurs.identifiant,
      estSuperAdmin: utilisateurs.estSuperAdmin,
      photo: utilisateurs.image,
    })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, utilisateurId))
    .limit(1);
  if (!ligne) return null;
  return { ...ligne, email: estEmailInterne(ligne.email) ? null : ligne.email };
}

/**
 * Enregistre le profil et la photo du compte, dans une transaction. Sans e-mail saisi, le compte
 * reprend son e-mail interne. La colonne `image` garde l'adresse versionnée de la photo : la barre
 * du haut l'affiche sans autre lecture.
 */
export async function enregistrerProfil(utilisateurId: string, identifiant: string, donnees: DonneesProfil, photo: ChangementPhoto): Promise<void> {
  await obtenirBase().transaction(async (transaction) => {
    const modification: Partial<typeof utilisateurs.$inferInsert> = {
      nom: donnees.nom,
      email: donnees.email ?? `${identifiant}@${DOMAINE_EMAIL_INTERNE}`,
      telephone: donnees.telephone,
    };
    if (photo.action !== "garder") {
      await transaction.delete(photosUtilisateurs).where(eq(photosUtilisateurs.utilisateurId, utilisateurId));
      modification.image = null;
    }
    if (photo.action === "remplacer") {
      const { type, octets } = photo.photo;
      await transaction.insert(photosUtilisateurs).values({ utilisateurId, typeMime: type, contenu: octets, tailleOctets: octets.length });
      modification.image = `${CHEMIN_PHOTO_PROFIL}?v=${Date.now()}`;
    }
    await transaction.update(utilisateurs).set(modification).where(eq(utilisateurs.id, utilisateurId));
  });
}

/** Photo de profil d'un compte (octets et type), ou null s'il n'en a pas. */
export async function obtenirPhotoUtilisateur(utilisateurId: string): Promise<{ typeMime: string; contenu: Buffer } | null> {
  const [photo] = await obtenirBase()
    .select({ typeMime: photosUtilisateurs.typeMime, contenu: photosUtilisateurs.contenu })
    .from(photosUtilisateurs)
    .where(eq(photosUtilisateurs.utilisateurId, utilisateurId))
    .limit(1);
  return photo ?? null;
}
