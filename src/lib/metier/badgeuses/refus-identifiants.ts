/**
 * Un terminal Hikvision bloque son compte après quelques mots de passe faux : le service des
 * pointages ne réessaie pas des identifiants déjà refusés, seulement des identifiants changés.
 * Les refus sont gardés par badgeuse avec le mot de passe chiffré (jamais en clair).
 */
export function doitReessayer(refus: ReadonlyMap<string, string>, badgeuseId: string, motDePasseChiffre: string | null): boolean {
  return refus.get(badgeuseId) !== motDePasseChiffre;
}
