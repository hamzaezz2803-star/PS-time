/**
 * Un terminal Hikvision bloque son compte après quelques mots de passe faux : le service des
 * pointages ne réessaie pas des identifiants déjà refusés, seulement des identifiants changés.
 * Les refus sont gardés par badgeuse avec le mot de passe chiffré (jamais en clair).
 */
export function doitReessayer(refus: ReadonlyMap<string, string>, badgeuseId: string, motDePasseChiffre: string | null): boolean {
  return refus.get(badgeuseId) !== motDePasseChiffre;
}

/** Ce qui a été refusé : l'identifiant et le mot de passe chiffré ensemble (corriger l'un ou l'autre permet un nouvel essai). */
export const cleIdentifiants = (identifiant: string | null, motDePasseChiffre: string | null): string => `${identifiant ?? ""}\u0000${motDePasseChiffre ?? ""}`;
