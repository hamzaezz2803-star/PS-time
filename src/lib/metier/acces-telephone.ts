/**
 * Adresses par lesquelles un téléphone peut ouvrir PS Time (QR codes de la page À propos).
 * HTTPS seulement : sans lui, la connexion, la position et la caméra sont refusées.
 * Fonction pure, testée dans acces-telephone.test.ts.
 */
import { comparerAdresses, estAdresseIPv4, estAdressePrivee } from "./badgeuses/reseau.ts";

export const CHEMIN_CERTIFICAT = "/certificat-ps-time.crt";
const PORT_HTTPS = 443;
const PORT_HTTP = 80;

export type SituationServeur = {
  /** Adresse déclarée de l'application (BETTER_AUTH_URL). */
  urlPublique: string | undefined;
  /** Adresse ouverte dans le navigateur, seulement si elle est à la fois en HTTPS et en développement. */
  origineDeveloppement: string | null;
  /** Adresses IPv4 du PC qui héberge PS Time. */
  adressesReseau: readonly string[];
  /** Ports de PS Time installé sur Windows, null hors d'une installation. */
  ports: { https: number; http: number } | null;
};

/** `certificat` : fichier à installer d'abord sur le téléphone, null si l'adresse a un certificat reconnu. */
export type AdresseTelephone = { hote: string; application: string; certificat: string | null; estReseauLocal: boolean };

const suffixe = (port: number, parDefaut: number): string => (port === parDefaut ? "" : `:${port}`);

/** Réseaux d'un Wi-Fi courant d'abord : 172.16/12 sert surtout aux cartes virtuelles (WSL, Hyper-V). */
function rangReseau(adresse: string): number {
  if (adresse.startsWith("192.")) return 0;
  return adresse.startsWith("10.") ? 1 : 2;
}

/** Vrai nom de domaine en HTTPS (ex. Tailscale) : joignable d'ailleurs, sans certificat à installer. */
function domainePublic(url: string | undefined): AdresseTelephone | null {
  const adresse = URL.parse(url ?? "");
  if (adresse?.protocol !== "https:") return null;
  const { hostname } = adresse;
  const estDomaine = hostname.includes(".") && !estAdresseIPv4(hostname) && !/\.(local|localhost)$/.test(hostname);
  return estDomaine ? { hote: adresse.host, application: adresse.origin, certificat: null, estReseauLocal: false } : null;
}

/** Adresses proposées, la plus probable d'abord ; vide si aucun téléphone ne peut se connecter. */
export function adressesTelephone({ urlPublique, origineDeveloppement, adressesReseau, ports }: SituationServeur): AdresseTelephone[] {
  const domaine = domainePublic(urlPublique);
  const privees = adressesReseau.filter(estAdressePrivee).sort((a, b) => rangReseau(a) - rangReseau(b) || comparerAdresses(a, b));
  const portDeveloppement = URL.parse(origineDeveloppement ?? "")?.port;
  const locales = privees.flatMap((hote): AdresseTelephone[] => {
    if (ports) {
      return [{
        hote,
        application: `https://${hote}${suffixe(ports.https, PORT_HTTPS)}`,
        certificat: `http://${hote}${suffixe(ports.http, PORT_HTTP)}${CHEMIN_CERTIFICAT}`,
        estReseauLocal: true,
      }];
    }
    if (portDeveloppement === undefined) return [];
    return [{ hote, application: `https://${hote}${portDeveloppement && `:${portDeveloppement}`}`, certificat: null, estReseauLocal: true }];
  });
  return domaine ? [domaine, ...locales] : locales;
}
