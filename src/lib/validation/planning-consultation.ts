import { z } from "zod";
import { CIBLES_PLANNING, VUES_PLANNING } from "@/lib/constantes";
import { estJourValide } from "@/lib/metier/calendrier";
import { lundiDe } from "@/lib/metier/planning-consultation";

/** Affichage lu dans l'adresse (segment), ou null s'il est inconnu. */
export const lireVuePlanning = (segment: string): VuePlanning | null => {
  const analyse = z.enum(VUES_PLANNING).safeParse(segment);
  return analyse.success ? analyse.data : null;
};

export type VuePlanning = (typeof VUES_PLANNING)[number];
export type CiblePlanning = (typeof CIBLES_PLANNING)[number];

/** Tout l'état de l'écran Planning est dans l'URL : /consultation/planning/<vue>?par=…&employe|departement|groupe=…&semaine=AAAA-MM-JJ&mois=AAAA-MM&annee=AAAA. */
export type SelectionPlanning = {
  par: CiblePlanning;
  employe: string | null;
  departement: string | null;
  groupe: string | null;
  vue: VuePlanning;
  /** Lundi de la semaine affichée. */
  semaine: string;
  mois: string;
  annee: number;
};

const ANNEE_MIN = 2000;
const ANNEE_MAX = 2100;
const estAnneeValide = (annee: number) => Number.isInteger(annee) && annee >= ANNEE_MIN && annee <= ANNEE_MAX;

/** Sélection lue dans l'URL ; une valeur invalide reprend sa valeur par défaut (employé, période en cours). */
export function lireSelectionPlanning(vue: VuePlanning, parametres: Record<string, string | string[] | undefined>, aujourdhui: string): SelectionPlanning {
  const texte = (nom: string) => (typeof parametres[nom] === "string" ? (parametres[nom] as string) : "");
  const identifiant = (nom: string) => z.uuid().safeParse(texte(nom)).data ?? null;
  const mois = /^\d{4}-(0[1-9]|1[0-2])$/.test(texte("mois")) ? texte("mois") : aujourdhui.slice(0, 7);
  const semaine = estJourValide(texte("semaine")) && estAnneeValide(Number(texte("semaine").slice(0, 4))) ? texte("semaine") : aujourdhui;
  const annee = Number(texte("annee"));
  return {
    par: z.enum(CIBLES_PLANNING).safeParse(texte("par")).data ?? "employe",
    employe: identifiant("employe"),
    departement: identifiant("departement"),
    groupe: identifiant("groupe"),
    vue,
    semaine: lundiDe(semaine),
    mois: estAnneeValide(Number(mois.slice(0, 4))) ? mois : aujourdhui.slice(0, 7),
    annee: estAnneeValide(annee) ? annee : Number(aujourdhui.slice(0, 4)),
  };
}
