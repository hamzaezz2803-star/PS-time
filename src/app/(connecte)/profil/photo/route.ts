import { obtenirPhotoUtilisateur } from "@/lib/donnees/profil";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";

/**
 * Photo de profil du compte connecté, lu dans la session : on ne peut jamais demander celle
 * d'un autre compte. Jamais gardée dans un cache partagé.
 */
export async function GET() {
  const utilisateur = await obtenirUtilisateurPourEspace();
  const photo = await obtenirPhotoUtilisateur(utilisateur.id);
  if (!photo) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(photo.contenu), {
    headers: {
      "Content-Type": photo.typeMime,
      // L'adresse change avec la photo (?v=…) : le navigateur peut la garder, pour lui seul.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
