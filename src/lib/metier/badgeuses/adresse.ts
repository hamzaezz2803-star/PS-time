/**
 * Changement de l'adresse IP d'une badgeuse ADMS : contrôle, commande et suivi.
 * Fonctions pures, testées dans adresse.test.ts.
 */
import { lireReponses, PREMIER_NUMERO_RESERVE } from "./envoi-employes.ts";
import { estAdressePrivee } from "./reseau.ts";

const NUMERO_COMMANDE = PREMIER_NUMERO_RESERVE + 100;

export type RefusAdresse = "invalide" | "identique" | "autre_reseau" | "prise";

const reseau = (adresse: string): string => adresse.slice(0, adresse.lastIndexOf("."));

/**
 * La passerelle et le masque de l'appareil ne changent pas : la nouvelle adresse reste dans le même
 * réseau (trois premiers nombres), sinon la badgeuse ne pourrait plus appeler le serveur.
 */
export function refusAdresse(actuelle: string, nouvelle: string, prises: readonly string[]): RefusAdresse | null {
  const dernier = Number(nouvelle.split(".")[3]);
  if (!estAdressePrivee(nouvelle) || dernier === 0 || dernier === 255) return "invalide";
  if (nouvelle === actuelle) return "identique";
  if (reseau(nouvelle) !== reseau(actuelle)) return "autre_reseau";
  return prises.includes(nouvelle) ? "prise" : null;
}

export const commandeAdresse = (adresse: string): string => `C:${NUMERO_COMMANDE}:SET OPTIONS IPAddress=${adresse}`;

/** Réponse de la badgeuse au changement d'adresse, null si elle n'y répond pas dans cet envoi. */
export const lireRetourAdresse = (corps: string): number | null => lireReponses(corps).find(({ id }) => id === NUMERO_COMMANDE)?.code ?? null;

/** Échec si l'appareil refuse, ou s'il n'a pas rappelé avec sa nouvelle adresse à temps. */
export function statutAdresse(demande: { demandeeLe: Date; code: number | null }, maintenant: Date, delaiMs: number): "en_attente" | "echec" {
  if (demande.code !== null && demande.code < 0) return "echec";
  return maintenant.getTime() - demande.demandeeLe.getTime() <= delaiMs ? "en_attente" : "echec";
}
