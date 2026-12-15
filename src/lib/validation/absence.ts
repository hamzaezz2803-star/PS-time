import { z } from "zod";
import { DUREE_MAX_ABSENCE_JOURS, LIMITE_EMPLOYES_POINTAGE, LONGUEUR_MAX_RECHERCHE, LONGUEUR_MAX_REMARQUE_ABSENCE } from "@/lib/constantes";
import { demiJourneeAPlacer, heuresEnMinutes, nombreDeJours, type SaisieAPlacer } from "@/lib/metier/evenements";
import { TEXTES_ABSENCES } from "@/lib/textes/absences";
import { lireTexte, premieresErreurs, texteFacultatif } from "./commun";

const { erreurs } = TEXTES_ABSENCES;
const FORMAT_JOUR = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Jour du calendrier AAAA-MM-JJ réellement existant (refuse le 31 février). */
const jourValide = z
  .string()
  .regex(FORMAT_JOUR, { error: erreurs.dateInvalide })
  .refine((jour) => new Date(`${jour}T00:00:00Z`).toISOString().startsWith(jour), { error: erreurs.dateInvalide });

const enMinutes = (heure: string) => Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3, 5));

export const schemaEvenement = z.object({
  evenementId: z.uuid({ error: erreurs.evenementVide }),
  remarque: texteFacultatif.pipe(
    z.string().max(LONGUEUR_MAX_REMARQUE_ABSENCE, { error: erreurs.remarqueTropLongue(LONGUEUR_MAX_REMARQUE_ABSENCE) }).nullable(),
  ),
});

const schemaCommun = schemaEvenement.extend({
  employeIds: z
    .array(z.uuid({ error: erreurs.employeIntrouvable }))
    .min(1, { error: erreurs.employesVides })
    .max(LIMITE_EMPLOYES_POINTAGE, { error: erreurs.tropDEmployes(LIMITE_EMPLOYES_POINTAGE) })
    .transform((ids) => [...new Set(ids)]),
});

export const schemaJournees = z
  .object({ du: jourValide, au: jourValide })
  .refine((saisie) => saisie.au >= saisie.du, { path: ["au"], error: erreurs.datesIncoherentes })
  .refine((saisie) => nombreDeJours({ debut: saisie.du, fin: saisie.au }) <= DUREE_MAX_ABSENCE_JOURS, { path: ["au"], error: erreurs.tropLong(DUREE_MAX_ABSENCE_JOURS) });

const schemaJour = z.object({ jour: jourValide });

const schemaHeures = z
  .object({
    jour: jourValide,
    de: z.string().regex(FORMAT_HEURE, { error: erreurs.heureInvalide }),
    // 24:00 accepté en fin : jusqu'à minuit.
    a: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, { error: erreurs.heureInvalide }),
  })
  .refine((saisie) => enMinutes(saisie.a) > enMinutes(saisie.de), { path: ["a"], error: erreurs.heuresIncoherentes });

export type DonneesAbsences = { employeIds: string[]; evenementId: string; remarque: string | null; saisie: SaisieAPlacer };

type Validation = { ok: true; donnees: DonneesAbsences } | { ok: false; erreursChamps: Record<string, string> };

/** Nombre d'heures sur un jour (Détail jour) : placées par le serveur au début de l'horaire prévu. */
function validerNombreHeures(formulaire: FormData): Periode {
  const jour = schemaJour.safeParse({ jour: lireTexte(formulaire.get("jour")) });
  const minutes = heuresEnMinutes(lireTexte(formulaire.get("nombreHeures")));
  if (!jour.success) return { ok: false, erreurs: premieresErreurs(jour.error) };
  if (minutes === null) return { ok: false, erreurs: { nombreHeures: erreurs.nombreHeures } };
  return { ok: true, saisie: { debut: jour.data.jour, fin: jour.data.jour, debutMinutes: 0, finMinutes: minutes, estAPlacer: true } };
}

type Periode = { ok: true; saisie: SaisieAPlacer } | { ok: false; erreurs: Record<string, string> };

/** Période saisie : journées entières (du, au), demi-journée, ou quelques heures sur un jour. */
function validerPeriode(formulaire: FormData): Periode {
  if (formulaire.get("duree") === "demi_journee") {
    const demi = schemaJour.safeParse({ jour: lireTexte(formulaire.get("jour")) });
    return demi.success ? { ok: true, saisie: demiJourneeAPlacer(demi.data.jour) } : { ok: false, erreurs: premieresErreurs(demi.error) };
  }
  if (formulaire.get("duree") === "heures" && formulaire.has("nombreHeures")) return validerNombreHeures(formulaire);
  const enHeures = formulaire.get("duree") === "heures";
  const periode = enHeures
    ? schemaHeures.safeParse({ jour: lireTexte(formulaire.get("jour")), de: lireTexte(formulaire.get("de")), a: lireTexte(formulaire.get("a")) })
    : schemaJournees.safeParse({ du: lireTexte(formulaire.get("du")), au: lireTexte(formulaire.get("au")) });
  if (!periode.success) return { ok: false as const, erreurs: premieresErreurs(periode.error) };
  const donnees = periode.data;
  const saisie: SaisieAPlacer =
    "jour" in donnees
      ? { debut: donnees.jour, fin: donnees.jour, debutMinutes: enMinutes(donnees.de), finMinutes: enMinutes(donnees.a) }
      : { debut: donnees.du, fin: donnees.au, debutMinutes: null, finMinutes: null };
  return { ok: true as const, saisie };
}

/** Valide la saisie d'une absence : employés, événement, journées entières (du, au), demi-journée ou heures sur un jour, remarque. */
export function validerAbsences(formulaire: FormData): Validation {
  const commun = schemaCommun.safeParse({
    evenementId: lireTexte(formulaire.get("evenementId")),
    remarque: lireTexte(formulaire.get("remarque")),
    employeIds: formulaire.getAll("employes").map(lireTexte),
  });
  const periode = validerPeriode(formulaire);
  if (!commun.success || !periode.ok) {
    return { ok: false, erreursChamps: { ...(commun.success ? {} : premieresErreurs(commun.error)), ...(periode.ok ? {} : periode.erreurs) } };
  }
  return { ok: true, donnees: { ...commun.data, saisie: periode.saisie } };
}

export type DonneesModificationAbsence = { id: string; evenementId: string; remarque: string | null; saisie: SaisieAPlacer };

/** Valide la modification d'une saisie : son identifiant, l'événement, la période et la remarque (l'employé ne change pas). */
export function validerModificationAbsence(
  formulaire: FormData,
): { ok: true; donnees: DonneesModificationAbsence } | { ok: false; erreursChamps: Record<string, string> } {
  const id = z.uuid().safeParse(lireTexte(formulaire.get("id")));
  if (!id.success) return { ok: false, erreursChamps: { evenementId: erreurs.introuvable } };
  const evenement = schemaEvenement.safeParse({ evenementId: lireTexte(formulaire.get("evenementId")), remarque: lireTexte(formulaire.get("remarque")) });
  const periode = validerPeriode(formulaire);
  if (!evenement.success || !periode.ok) {
    return { ok: false, erreursChamps: { ...(evenement.success ? {} : premieresErreurs(evenement.error)), ...(periode.ok ? {} : periode.erreurs) } };
  }
  return { ok: true, donnees: { id: id.data, ...evenement.data, saisie: periode.saisie } };
}

/**
 * Critères de la liste, lus dans l'URL (une valeur invalide est ignorée) : employé, jour compris
 * dans la saisie (Saisie des événements) ou période du ... au ... (Consultation des événements).
 */
export type RechercheAbsences = { employe: string; jour: string | null; du?: string | null; au?: string | null };

const jourOuRien = z.string().regex(FORMAT_JOUR).nullable().catch(null);
const schemaRecherche = z.object({
  employe: z.string().trim().max(LONGUEUR_MAX_RECHERCHE).catch(""),
  jour: jourOuRien,
  du: jourOuRien,
  au: jourOuRien,
});

export function lireRechercheAbsences(parametres: Record<string, string | string[] | undefined>): RechercheAbsences {
  const brut = (cle: string) => (typeof parametres[cle] === "string" ? parametres[cle] : undefined);
  return schemaRecherche.parse({ employe: brut("employe") ?? "", jour: brut("jour") || null, du: brut("du") || null, au: brut("au") || null });
}
