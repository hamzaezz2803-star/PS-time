/**
 * QR code (norme ISO/IEC 18004), sans dépendance : texte court en UTF-8, correction d'erreurs M
 * (15 %), versions 1 à 6 (106 octets au plus, largement assez pour une adresse).
 * Fonctions pures, testées dans qr-code.test.ts.
 */

export type MatriceQr = boolean[][];
type Version = { numero: number; octetsDonnees: number; blocs: number; octetsCorrection: number };

/** Niveau M : octets de données au total, nombre de blocs (égaux), octets de correction par bloc. */
const VERSIONS: readonly Version[] = [
  { numero: 1, octetsDonnees: 16, blocs: 1, octetsCorrection: 10 },
  { numero: 2, octetsDonnees: 28, blocs: 1, octetsCorrection: 16 },
  { numero: 3, octetsDonnees: 44, blocs: 1, octetsCorrection: 26 },
  { numero: 4, octetsDonnees: 64, blocs: 2, octetsCorrection: 18 },
  { numero: 5, octetsDonnees: 86, blocs: 2, octetsCorrection: 24 },
  { numero: 6, octetsDonnees: 108, blocs: 4, octetsCorrection: 16 },
];
/** Mode (4 bits), longueur (8 bits) et fin (4 bits). */
const OCTETS_ENTETE = 2;
const MODE_OCTETS = 0b0100;
const REMPLISSAGE = [0xec, 0x11];

/** Produit dans le corps GF(256) du QR code (polynôme 0x11d). */
function multiplier(a: number, b: number): number {
  let produit = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    produit = (produit << 1) ^ ((produit >>> 7) * 0x11d);
    if ((b >>> bit) & 1) produit ^= a;
  }
  return produit;
}

/** Octets de correction de Reed-Solomon d'un bloc de données. */
export function correctionReedSolomon(donnees: readonly number[], nombre: number): number[] {
  const diviseur = [...Array<number>(nombre - 1).fill(0), 1];
  let racine = 1;
  for (let tour = 0; tour < nombre; tour += 1) {
    for (let rang = 0; rang < nombre; rang += 1) {
      diviseur[rang] = multiplier(diviseur[rang], racine) ^ (diviseur[rang + 1] ?? 0);
    }
    racine = multiplier(racine, 2);
  }
  const reste = Array<number>(nombre).fill(0);
  for (const octet of donnees) {
    const facteur = octet ^ (reste.shift() ?? 0);
    reste.push(0);
    diviseur.forEach((coefficient, rang) => (reste[rang] ^= multiplier(coefficient, facteur)));
  }
  return reste;
}

/** Données (mode, longueur, texte, remplissage) puis correction, blocs entrelacés. */
function motsDeCode(octets: Uint8Array, { octetsDonnees, blocs, octetsCorrection }: Version): number[] {
  const donnees = [(MODE_OCTETS << 4) | (octets.length >> 4)];
  octets.forEach((octet, rang) => donnees.push((((rang === 0 ? octets.length : octets[rang - 1]) & 15) << 4) | (octet >> 4)));
  donnees.push(((octets.at(-1) ?? 0) & 15) << 4);
  for (let rang = 0; donnees.length < octetsDonnees; rang += 1) donnees.push(REMPLISSAGE[rang % 2]);

  const taille = octetsDonnees / blocs;
  const parBloc = Array.from({ length: blocs }, (_, bloc) => donnees.slice(bloc * taille, (bloc + 1) * taille));
  const corrections = parBloc.map((bloc) => correctionReedSolomon(bloc, octetsCorrection));
  const entrelacer = (groupes: number[][]) => groupes[0].flatMap((_, rang) => groupes.map((groupe) => groupe[rang]));
  return [...entrelacer(parBloc), ...entrelacer(corrections)];
}

/** 15 bits de format : niveau M (00), masque, correction BCH. */
export function bitsDeFormat(masque: number): number {
  let reste = masque;
  for (let tour = 0; tour < 10; tour += 1) reste = (reste << 1) ^ ((reste >>> 9) * 0x537);
  return ((masque << 10) | reste) ^ 0x5412;
}

/** Repères fixes ; une case encore `undefined` est libre pour les données. */
function dessinerReperes(taille: number): (boolean | undefined)[][] {
  const cases: (boolean | undefined)[][] = Array.from({ length: taille }, () => Array<boolean | undefined>(taille).fill(undefined));
  for (let rang = 0; rang < taille; rang += 1) cases[6][rang] = cases[rang][6] = rang % 2 === 0;
  const carre = (x: number, y: number, rayon: number, estNoir: (distance: number) => boolean) => {
    for (let dy = -rayon; dy <= rayon; dy += 1) {
      for (let dx = -rayon; dx <= rayon; dx += 1) {
        if (cases[y + dy] && x + dx >= 0 && x + dx < taille) cases[y + dy][x + dx] = estNoir(Math.max(Math.abs(dx), Math.abs(dy)));
      }
    }
  };
  for (const [x, y] of [[3, 3], [taille - 4, 3], [3, taille - 4]]) carre(x, y, 4, (distance) => distance !== 2 && distance !== 4);
  if (taille > 21) carre(taille - 7, taille - 7, 2, (distance) => distance !== 1);
  return cases;
}

/** Les 15 bits de format, écrits deux fois autour des repères, et le point toujours noir. */
function dessinerFormat(cases: (boolean | undefined)[][], masque: number): void {
  const taille = cases.length;
  const bits = bitsDeFormat(masque);
  for (let rang = 0; rang < 15; rang += 1) {
    const estNoir = ((bits >>> rang) & 1) === 1;
    if (rang < 8) cases[rang < 6 ? rang : rang + 1][8] = estNoir;
    else cases[8][rang === 8 ? 7 : 14 - rang] = estNoir;
    if (rang < 8) cases[8][taille - 1 - rang] = estNoir;
    else cases[taille - 15 + rang][8] = estNoir;
  }
  cases[taille - 8][8] = true;
}

const MASQUES: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Données posées en zigzag depuis le coin en bas à droite, par colonnes doubles (colonne 6 sautée). */
function dessinerDonnees(cases: (boolean | undefined)[][], mots: readonly number[], masque: number): MatriceQr {
  const taille = cases.length;
  let bit = 0;
  for (let colonne = taille - 1; colonne >= 1; colonne -= 2) {
    if (colonne === 6) colonne = 5;
    const versLeHaut = ((colonne + 1) & 2) === 0;
    for (let pas = 0; pas < taille; pas += 1) {
      const y = versLeHaut ? taille - 1 - pas : pas;
      for (const x of [colonne, colonne - 1]) {
        if (cases[y][x] !== undefined) continue;
        const estNoir = (((mots[bit >>> 3] ?? 0) >>> (7 - (bit & 7))) & 1) === 1;
        cases[y][x] = estNoir !== MASQUES[masque](x, y);
        bit += 1;
      }
    }
  }
  return cases.map((ligne) => ligne.map(Boolean));
}

/** Pénalité de la norme : plus elle est basse, plus le code est facile à lire. */
function penalite(matrice: MatriceQr): number {
  const colonnes = matrice.map((_, x) => matrice.map((ligne) => ligne[x]));
  let total = 0;
  for (const ligne of [...matrice, ...colonnes]) {
    const texte = ligne.map(Number).join("");
    for (const suite of texte.match(/0{5,}|1{5,}/g) ?? []) total += suite.length - 2;
    total += 40 * (texte.match(/(?=00001011101|10111010000)/g) ?? []).length;
  }
  matrice.slice(1).forEach((ligne, y) =>
    ligne.slice(1).forEach((valeur, x) => {
      if (valeur === ligne[x] && valeur === matrice[y][x] && valeur === matrice[y][x + 1]) total += 3;
    }),
  );
  const part = matrice.flat().filter(Boolean).length / matrice.length ** 2;
  return total + 10 * Math.floor(Math.abs(part - 0.5) * 20);
}

/** Cases noires (true) et blanches du QR code, sans la marge. null si le texte est trop long. */
export function creerQrCode(texte: string): MatriceQr | null {
  const octets = new TextEncoder().encode(texte);
  const version = VERSIONS.find(({ octetsDonnees }) => octets.length <= octetsDonnees - OCTETS_ENTETE);
  if (!version || octets.length === 0) return null;
  const mots = motsDeCode(octets, version);
  const essais = MASQUES.map((_, masque) => {
    const cases = dessinerReperes(17 + 4 * version.numero);
    dessinerFormat(cases, masque);
    return dessinerDonnees(cases, mots, masque);
  });
  return essais.reduce((meilleur, essai) => (penalite(essai) < penalite(meilleur) ? essai : meilleur));
}

/** Tracé SVG (attribut d) : un rectangle par suite de cases noires d'une ligne. */
export function traceQr(matrice: MatriceQr): string {
  return matrice
    .flatMap((ligne, y) => [...ligne.map(Number).join("").matchAll(/1+/g)].map((suite) => `M${suite.index} ${y}h${suite[0].length}v1h-${suite[0].length}z`))
    .join("");
}
