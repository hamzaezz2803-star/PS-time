/** Dates dans le fuseau de l'entreprise. Fonctions pures, testées dans dates.test.ts. */

const formateurs = new WeakMap<Intl.DateTimeFormatOptions, Map<string, Intl.DateTimeFormat>>();

/**
 * Formateur de dates gardé en mémoire, un par jeu d'options (constante du module appelant) et par
 * fuseau : en créer un coûte environ 100 fois plus que s'en servir, et les statistiques convertissent
 * des centaines de milliers de pointages (voir docs/audit-performances-base.md).
 */
export function formateurDates(langue: string, fuseau: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  let parFuseau = formateurs.get(options);
  if (!parFuseau) {
    parFuseau = new Map();
    formateurs.set(options, parFuseau);
  }
  const cle = `${langue}|${fuseau}`;
  let formateur = parFuseau.get(cle);
  if (!formateur) {
    formateur = new Intl.DateTimeFormat(langue, { ...options, timeZone: fuseau });
    parFuseau.set(cle, formateur);
  }
  return formateur;
}

const OPTIONS_JOUR: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
const OPTIONS_HEURE: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

/** Jour (AAAA-MM-JJ) d'un instant dans un fuseau donné (nom de fichier, valeur d'un champ date). */
export function jourDansFuseau(date: Date, fuseau: string): string {
  // Le format suédois donne directement AAAA-MM-JJ.
  return formateurDates("sv-SE", fuseau, OPTIONS_JOUR).format(date);
}

const MINUTES_PAR_HEURE = 60;

/** Jour local (AAAA-MM-JJ) et minute depuis minuit locale d'un instant (ex. 09:57 donne 597). */
export function jourEtMinuteLocaux(date: Date, fuseau: string): { jour: string; minutes: number } {
  const heure = formateurDates("en-GB", fuseau, OPTIONS_HEURE).format(date);
  const [heures, minutes] = heure.split(":").map(Number);
  return { jour: jourDansFuseau(date, fuseau), minutes: heures * MINUTES_PAR_HEURE + minutes };
}

function decalerJour(jour: string, decalage: number): string {
  const date = new Date(`${jour}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + decalage);
  return date.toISOString().slice(0, 10);
}

/** Veille d'un jour du calendrier (AAAA-MM-JJ), sans effet de fuseau. */
export function jourPrecedent(jour: string): string {
  return decalerJour(jour, -1);
}

/** Lendemain d'un jour du calendrier (AAAA-MM-JJ), sans effet de fuseau. */
export function jourSuivant(jour: string): string {
  return decalerJour(jour, 1);
}
