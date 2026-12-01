/**
 * Badges et empreintes présents sur une badgeuse ADMS : demande, lecture et état affiché.
 * L'appareil envoie ses lignes entières, empreinte comprise : seuls le numéro de l'employé, le doigt
 * et la présence d'une carte en sont extraits. Fonctions pures, testées dans identifiants.test.ts.
 */
import { lireReponses, numeroSurBadgeuse, PREMIER_NUMERO_LECTURE, type StatutEnrolement } from "./envoi-employes.ts";

/** Ce que l'appareil a en mémoire : une carte, ou un doigt (0 à 9). */
export type ElementBadgeuse = "badge" | `${number}`;
export type IdentifiantLu = { numero: string; element: ElementBadgeuse };

const LECTURES = [
  { partie: "badges", commande: "DATA QUERY tablename=user,fielddesc=Pin\tCardNo,filter=*" },
  { partie: "empreintes", commande: "DATA QUERY tablename=templatev10,fielddesc=Pin\tFingerID,filter=*" },
] as const;

export type PartieLecture = (typeof LECTURES)[number]["partie"];

export const commandesLecture = (): string[] => LECTURES.map(({ commande }, rang) => `C:${PREMIER_NUMERO_LECTURE + rang}:${commande}`);

export type FinLecture = { partie: PartieLecture; nombre: number };

/** Parties que la badgeuse a fini de lire, avec leur nombre de lignes ; un refus (code négatif) est écarté. */
export const lireRetoursLecture = (corps: string): FinLecture[] =>
  lireReponses(corps).flatMap(({ id, code }) => {
    const lecture = LECTURES[id - PREMIER_NUMERO_LECTURE];
    return lecture && code >= 0 ? [{ partie: lecture.partie, nombre: code }] : [];
  });

// Champs précédés d'une tabulation ou du nom de la table : rien d'autre n'est extrait de la ligne.
const NUMERO = /(?:^\w+ |\t|^)pin=([A-Za-z0-9]{1,30})(?=\t|$)/i;
const CARTE = /(?:^\w+ |\t|^)cardno=0*[1-9A-Za-z]/i;
const DOIGT = /(?:^\w+ |\t|^)fingerid=([0-9])(?=\t|$)/i;
const EFFACE = /\tvalid=0(?=\t|$)/i;

/** Identifiants d'un envoi de la table « user » ou « templatev10 » ; les autres tables sont ignorées. */
export function lireIdentifiants(table: string, corps: string): IdentifiantLu[] {
  if (table !== "user" && table !== "templatev10") return [];
  return corps.split(/\r?\n/).flatMap((ligne): IdentifiantLu[] => {
    const numero = NUMERO.exec(ligne)?.[1];
    if (!numero) return [];
    if (table === "user") return CARTE.test(ligne) ? [{ numero, element: "badge" }] : [];
    const doigt = DOIGT.exec(ligne)?.[1];
    return doigt && !EFFACE.test(ligne) ? [{ numero, element: doigt as ElementBadgeuse }] : [];
  });
}

/**
 * Employé d'un numéro de la badgeuse : celui dont c'est exactement le badge, sinon le seul dont les
 * chiffres du badge donnent ce numéro. Rien n'est deviné si plusieurs.
 */
export function rapprocherNumeros(employes: readonly { id: string; numeroBadge: string }[]): (numero: string) => string | null {
  const exacts = new Map(employes.map((employe) => [employe.numeroBadge.toLowerCase(), employe.id]));
  const parChiffres = new Map<string, string | null>();
  for (const employe of employes) {
    const numero = numeroSurBadgeuse(employe.numeroBadge);
    if (numero) parChiffres.set(numero, parChiffres.has(numero) ? null : employe.id);
  }
  return (numero) => exacts.get(numero.toLowerCase()) ?? parChiffres.get(numero) ?? null;
}

export type StatutDoigt = StatutEnrolement | "absent";

/** État d'un doigt : présent sur l'appareil, sinon sa demande ; une réussite absente de l'appareil y a été effacée. */
export function statutDoigt(estPresent: boolean, estLue: boolean, demande: StatutEnrolement | undefined): StatutDoigt | null {
  if (estPresent) return "reussi";
  if (demande && !(demande === "reussi" && estLue)) return demande;
  return estLue ? "absent" : null;
}
