/**
 * Badges et empreintes présents sur une badgeuse, lus directement (protocole-c3.ts) : seuls le
 * numéro de l'employé, le doigt et la présence d'une carte. Fonctions pures, testées dans identifiants.test.ts.
 */
import { numeroSurBadgeuse, type StatutEnrolement } from "./envoi-employes.ts";

/**
 * Ce que l'appareil a en mémoire : une carte, un doigt (0 à 9, ZKTeco) ; sur une Hikvision, le visage
 * et des empreintes comptées sans savoir quel doigt (e1, e2...).
 */
export type ElementBadgeuse = "badge" | "visage" | `${number}` | `e${number}`;
export type IdentifiantLu = { numero: string; element: ElementBadgeuse };

/** Lignes des tables « user » (pin, cardno) et « templatev10 » (pin, fingerid, valid). */
export function identifiantsDeTables(personnes: readonly Record<string, string>[], empreintes: readonly Record<string, string>[]): IdentifiantLu[] {
  const badges = personnes.filter(({ cardno }) => /[1-9a-z]/i.test(cardno));
  const doigts = empreintes.filter(({ fingerid, valid }) => /^[0-9]$/.test(fingerid) && valid !== "0");
  return [...badges.map(({ pin }): IdentifiantLu => ({ numero: pin, element: "badge" })), ...doigts.map(({ pin, fingerid }): IdentifiantLu => ({ numero: pin, element: fingerid as ElementBadgeuse }))];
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
