import { EN_LIGNE_MINUTES } from "../constantes.ts";

/** Vrai si la dernière activité date de moins de `EN_LIGNE_MINUTES` (jamais pour une date future ou absente). */
export function estEnLigne(derniereActivite: Date | null, maintenant: Date): boolean {
  if (!derniereActivite) return false;
  const ecart = maintenant.getTime() - derniereActivite.getTime();
  return ecart >= 0 && ecart < EN_LIGNE_MINUTES * 60_000;
}
