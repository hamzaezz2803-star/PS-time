/**
 * Protocole C3 (« pull ») des badgeuses ZKTeco en contrôle d'accès, port TCP 4370 : le serveur lit
 * des champs choisis d'une table. Fonctions pures, testées dans protocole-c3.test.ts.
 */

const DEBUT = 0xaa;
const FIN = 0x55;
const VERSION = 0x01;
const TAILLE_ENTETE = 5;
const TAILLE_PIED = 3;
/** Session et numéro de requête, en tête du contenu une fois connecté. */
const TAILLE_SESSION = 4;

/** Numéro attendu pour la première requête : un autre reçoit une réponse vide. */
const PREMIERE_REQUETE = 0xfefe;

export const COMMANDES_C3 = { connecter: 0x76, deconnecter: 0x02, parametres: 0x04, configuration: 0x06, lire: 0x08 } as const;
export const REPONSE_C3_OK = 0xc8;

export type ReponseC3 = { commande: number; contenu: Uint8Array };
export type SessionC3 = { numero: number; requete: number };

function crc16(octets: Uint8Array): number {
  let crc = 0;
  for (const octet of octets) {
    crc ^= octet;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
  }
  return crc;
}

const deuxOctets = (valeur: number): number[] => [valeur & 0xff, (valeur >> 8) & 0xff];

export function construireTrame(commande: number, donnees: readonly number[], session: SessionC3 | null): Uint8Array {
  const contenu = session ? [...deuxOctets(session.numero), ...deuxOctets(session.requete), ...donnees] : [...donnees];
  const corps = Uint8Array.from([VERSION, commande, ...deuxOctets(contenu.length), ...contenu]);
  return Uint8Array.from([DEBUT, ...corps, ...deuxOctets(crc16(corps)), FIN]);
}

/** Trame reçue : « incomplet » tant qu'il manque des octets, null si ce n'est pas du C3. */
export function lireTrame(octets: Uint8Array): ReponseC3 | "incomplet" | null {
  if (octets.length > 0 && octets[0] !== DEBUT) return null;
  if (octets.length < TAILLE_ENTETE) return "incomplet";
  const taille = octets[3] | (octets[4] << 8);
  if (octets.length < TAILLE_ENTETE + taille + TAILLE_PIED) return "incomplet";
  const fin = TAILLE_ENTETE + taille;
  const crc = octets[fin] | (octets[fin + 1] << 8);
  if (octets[fin + 2] !== FIN || crc !== crc16(octets.subarray(1, fin))) return null;
  return { commande: octets[2], contenu: octets.subarray(TAILLE_ENTETE, fin) };
}

/** Numéro de session donné à la connexion. */
export const lireSession = (contenu: Uint8Array): SessionC3 | null => (contenu.length >= 2 ? { numero: contenu[0] | (contenu[1] << 8), requete: PREMIERE_REQUETE } : null);

export type TableC3 = { numero: number; champs: ReadonlyMap<string, { numero: number; estEntier: boolean }> };

const texteDe = (octets: Uint8Array): string => String.fromCharCode(...octets);

/** « transaction=27,index=i1,Pin=s3 » : numéro de la table et de ses champs (clés en minuscules). */
export function lireConfiguration(contenu: Uint8Array): Map<string, TableC3> {
  const tables = new Map<string, TableC3>();
  for (const ligne of texteDe(contenu.subarray(TAILLE_SESSION)).split(/\r?\n/)) {
    const [table, ...definitions] = ligne.split(",").map((morceau) => /^(\w+)=([a-zA-Z]?)(\d+)$/.exec(morceau.trim()));
    if (!table) continue;
    const champs = definitions.flatMap((champ) => (champ ? [[champ[1].toLowerCase(), { numero: Number(champ[3]), estEntier: champ[2] === "i" }] as const] : []));
    tables.set(table[1].toLowerCase(), { numero: Number(table[3]), champs: new Map(champs) });
  }
  return tables;
}

/** Demande de paramètres de l'appareil (« ~SerialNumber,~DeviceName,FirmVer »). */
export const demanderParametres = (noms: readonly string[]): number[] => Array.from(new TextEncoder().encode(noms.join(",")));

/** « ~SerialNumber=ABC,~DeviceName=F22 » : valeurs par nom (sans « ~ », en minuscules), texte imprimable seulement. */
export function lireParametres(contenu: Uint8Array): Map<string, string> {
  const parametres = new Map<string, string>();
  for (const morceau of texteDe(contenu.subarray(TAILLE_SESSION)).split(",")) {
    const position = morceau.indexOf("=");
    const valeur = morceau.slice(position + 1).replace(/[^\x20-\x7e]/g, "").trim().slice(0, 60);
    if (position > 0 && valeur) parametres.set(morceau.slice(0, position).trim().replace(/^~/, "").toLowerCase(), valeur);
  }
  return parametres;
}

/** Demande de toutes les lignes d'une table, champs choisis seulement ; null si un champ manque. */
export function demanderLignes(table: TableC3, champs: readonly string[]): number[] | null {
  const numeros = champs.flatMap((champ) => table.champs.get(champ)?.numero ?? []);
  return numeros.length === champs.length ? [table.numero, numeros.length, ...numeros, 0, 0] : null;
}

const entier = (octets: Uint8Array): string => String(octets.reduceRight((total, octet) => total * 256 + octet, 0));

/** Lignes reçues, par nom de champ ; null si la réponse n'est pas celle attendue (trop grosse, par exemple). */
export function lireLignes(contenu: Uint8Array, table: TableC3, champs: readonly string[]): Record<string, string>[] | null {
  const octets = contenu.subarray(TAILLE_SESSION);
  if (octets.length === 0) return [];
  if (octets[0] !== table.numero || octets[1] !== champs.length) return null;
  const lignes: Record<string, string>[] = [];
  let position = 2 + champs.length;
  while (position < octets.length) {
    const ligne: Record<string, string> = {};
    for (const champ of champs) {
      const taille = octets[position];
      const valeur = octets.subarray(position + 1, position + 1 + taille);
      if (taille === undefined || valeur.length !== taille) return null;
      ligne[champ] = table.champs.get(champ)?.estEntier ? entier(valeur) : texteDe(valeur);
      position += 1 + taille;
    }
    lignes.push(ligne);
  }
  return lignes;
}
