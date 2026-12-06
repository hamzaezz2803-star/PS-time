/**
 * Journal des pointages d'une badgeuse ZKTeco en mode pointage (MB360, K40, iFace, uFace...), lu par
 * le protocole ZK standard (TCP, port 4370) : demande des données en tampon, puis lecture par morceaux.
 * Les pointages sont rendus comme les lignes de la table « transaction » des badgeuses en contrôle
 * d'accès (protocole C3), pour suivre exactement le même chemin (fichier du jour, base, notifications).
 * Fonctions pures, testées dans journal-zk.test.ts. Aucune donnée biométrique n'est lue.
 */
import { decoderHeure } from "./protocole-zk.ts";

export const COMMANDES_TAMPON_ZK = {
  journalPointages: 13,
  preparerDonnees: 1500,
  donnees: 1501,
  liberer: 1502,
  preparerTampon: 1503,
  lireTampon: 1504,
} as const;

/** Plus grand morceau demandé d'un coup en TCP (valeur des appareils ZKTeco). */
export const TAILLE_MORCEAU_ZK = 0xffc0;

/** Demande de mise en tampon d'une table (ici le journal des pointages). */
export function demandeTampon(commande: number): Uint8Array {
  const octets = new Uint8Array(11);
  const vue = new DataView(octets.buffer);
  vue.setInt8(0, 1);
  vue.setUint16(1, commande, true);
  return octets;
}

/** Demande d'un morceau du tampon : position et taille. */
export function demandeMorceau(debut: number, taille: number): Uint8Array {
  const octets = new Uint8Array(8);
  const vue = new DataView(octets.buffer);
  vue.setInt32(0, debut, true);
  vue.setInt32(4, taille, true);
  return octets;
}

/** Positions et tailles des morceaux à lire pour un tampon de « total » octets. */
export function morceaux(total: number): { debut: number; taille: number }[] {
  const liste: { debut: number; taille: number }[] = [];
  for (let debut = 0; debut < total; debut += TAILLE_MORCEAU_ZK) liste.push({ debut, taille: Math.min(TAILLE_MORCEAU_ZK, total - debut) });
  return liste;
}

/** Taille annoncée du tampon (réponse à la mise en tampon : un octet, puis la taille sur 4 octets). */
export function tailleDuTampon(donnees: Uint8Array): number | null {
  if (donnees.length < 5) return null;
  return new DataView(donnees.buffer, donnees.byteOffset, donnees.byteLength).getUint32(1, true);
}

/**
 * Code de vérification ZK (0 mot de passe, 1 empreinte, 2 ou 4 badge, 15 visage) traduit dans celui
 * du contrôle d'accès, que lit le reste de PS Time ; un autre code reste inconnu (rien n'est deviné).
 */
const VERIFICATIONS_ZK: ReadonlyMap<number, string> = new Map([
  [0, "3"],
  [1, "1"],
  [2, "4"],
  [4, "4"],
  [15, "15"],
]);
/** « Ouverture normale » du contrôle d'accès : tout pointage enregistré par la badgeuse est accepté. */
const EVENEMENT_REUSSI = "0";

/** Au-delà, l'heure est illisible (mémoire abîmée) : le format ne compte que les années 2000 à 2099. */
const ANNEE_MAX = 2099;
const TEXTE_IDENTIFIANT = /^[A-Za-z0-9]{1,30}$/;

function texteNul(octets: Uint8Array): string {
  const fin = octets.indexOf(0);
  return new TextDecoder("latin1").decode(fin === -1 ? octets : octets.subarray(0, fin)).trim();
}

type Enregistrement = { pin: string; verification: number; heure: number };

/** Un enregistrement selon sa taille : 8 octets (anciens appareils), 16, ou 40 (appareils récents). */
function lireEnregistrement(vue: DataView, octets: Uint8Array, debut: number, taille: number): Enregistrement {
  if (taille === 8) return { pin: String(vue.getUint16(debut, true)), verification: vue.getUint8(debut + 2), heure: vue.getUint32(debut + 3, true) };
  if (taille === 16) return { pin: String(vue.getUint32(debut, true)), heure: vue.getUint32(debut + 4, true), verification: vue.getUint8(debut + 8) };
  const identifiant = texteNul(octets.subarray(debut + 2, debut + 26));
  return { pin: identifiant || String(vue.getUint16(debut, true)), verification: vue.getUint8(debut + 26), heure: vue.getUint32(debut + 27, true) };
}

const TAILLES_CONNUES: readonly number[] = [40, 16, 8];
/** Pointages faits entre la lecture du nombre et celle du tampon : le nombre peut avoir un peu bougé. */
const ECART_NOMBRE_TOLERE = 20;

/** Taille d'un enregistrement : celle qui découpe exactement le tampon au plus près de « nombre » pointages. */
function tailleEnregistrement(total: number, nombre: number): number | null {
  const ecart = (taille: number) => Math.abs(total / taille - nombre);
  const possibles = TAILLES_CONNUES.filter((taille) => total % taille === 0 && ecart(taille) <= ECART_NOMBRE_TOLERE);
  return possibles.sort((a, b) => ecart(a) - ecart(b))[0] ?? null;
}

/**
 * Pointages du tampon lu (4 octets de taille, puis les enregistrements), dans l'ordre de la mémoire :
 * « index » est leur rang, qui ne fait que croître tant que la mémoire n'est pas vidée.
 * Un enregistrement illisible (identifiant ou heure) est sauté ; null si le tampon est illisible
 * (taille d'enregistrement inconnue) : à ne pas confondre avec une mémoire vide.
 */
export function pointagesDuTampon(tampon: Uint8Array, nombreAnnonce: number): Record<string, string>[] | null {
  if (nombreAnnonce <= 0) return [];
  if (tampon.length < 4) return null;
  const vue = new DataView(tampon.buffer, tampon.byteOffset, tampon.byteLength);
  const total = Math.min(vue.getUint32(0, true), tampon.length - 4);
  const taille = tailleEnregistrement(total, nombreAnnonce);
  if (taille === null) return null;
  const nombre = total / taille;
  const lignes: Record<string, string>[] = [];
  for (let rang = 0; rang < nombre; rang += 1) {
    const { pin, verification, heure } = lireEnregistrement(vue, tampon, 4 + rang * taille, taille);
    if (!TEXTE_IDENTIFIANT.test(pin) || decoderHeure(heure).annee > ANNEE_MAX) continue;
    lignes.push({
      index: String(rang + 1),
      pin,
      verified: VERIFICATIONS_ZK.get(verification) ?? "",
      eventtype: EVENEMENT_REUSSI,
      time_second: String(heure),
    });
  }
  return lignes;
}
