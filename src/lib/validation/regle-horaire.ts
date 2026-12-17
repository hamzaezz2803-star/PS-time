import { z } from "zod";
import { COULEUR_REGLE_DEFAUT, COULEURS_REGLE, PLAGES_REGLE_MAX, type CouleurRegle } from "@/lib/constantes";
import { normaliserJours, plageEnConflit } from "@/lib/metier/horaire-dynamique";
import { TEXTES_HORAIRE_DYNAMIQUE } from "@/lib/textes/horaire-dynamique";
import type { Resultat } from "@/types";
import { lireTexte, premieresErreurs } from "./commun";
import { heureDePlage } from "./profil-horaire";

const { erreurs } = TEXTES_HORAIRE_DYNAMIQUE;

/** Heure « HH:MM » en minutes depuis minuit. */
const heure = z.string().transform((saisie, contexte) => {
  const minutes = heureDePlage(saisie);
  if (minutes === null) {
    contexte.addIssue({ code: "custom", message: erreurs.heureInvalide });
    return z.NEVER;
  }
  return minutes;
});

const schemaEntete = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,3}$/, { error: erreurs.codeInvalide }),
  libelle: z.string().trim().min(1, { error: erreurs.libelleVide }).max(100, { error: erreurs.libelleLong }),
  estActif: z.boolean(),
});

const schemaPlage = z
  .object({
    debut: heure,
    fin: heure,
    profilId: z.uuid({ error: erreurs.profilVide }),
    jours: z.array(z.string()),
    couleur: z.enum(COULEURS_REGLE, { error: erreurs.couleurInvalide }),
  })
  .refine((plage) => plage.fin > plage.debut, { error: erreurs.fenetreInvalide, path: ["fin"] });

/** Clé d'une ligne de plage dans le formulaire (choisie par le navigateur, seulement lettres et chiffres). */
const cleLigne = z.string().regex(/^[a-z0-9]{1,12}$/);

export type DonneesPlageRegle = { debut: number; fin: number; profilId: string; jours: number[]; couleur: CouleurRegle };
export type DonneesRegleHoraire = { code: string; libelle: string; estActif: boolean; plages: DonneesPlageRegle[] };

type Validation = Resultat<DonneesRegleHoraire> & { erreursChamps?: Record<string, string> };

/**
 * Valide le formulaire d'une règle : code, libellé, active ou non, et ses plages (`plage` donne la
 * clé de chaque ligne, puis `debut-<clé>`, `fin-<clé>`, `profilId-<clé>`, `couleur-<clé>`,
 * `jours-<clé>`). Les erreurs reviennent sous le nom du champ fautif.
 */
export function validerRegleHoraire(formulaire: FormData): Validation {
  const entete = schemaEntete.safeParse({
    code: lireTexte(formulaire.get("code")),
    libelle: lireTexte(formulaire.get("libelle")),
    estActif: formulaire.get("estActif") === "oui",
  });
  const erreursChamps: Record<string, string> = entete.success ? {} : premieresErreurs(entete.error);

  const cles = [...new Set(formulaire.getAll("plage").map(lireTexte))];
  if (cles.length === 0) erreursChamps.plages = erreurs.aucunePlage;
  if (cles.length > PLAGES_REGLE_MAX || !cles.every((cle) => cleLigne.safeParse(cle).success)) return { ok: false, erreur: "validation", erreursChamps: { plages: erreurs.tropDePlages(PLAGES_REGLE_MAX) } };

  const plages: { cle: string; donnees: DonneesPlageRegle }[] = [];
  for (const cle of cles) {
    const analyse = schemaPlage.safeParse({
      debut: lireTexte(formulaire.get(`debut-${cle}`)),
      fin: lireTexte(formulaire.get(`fin-${cle}`)),
      profilId: lireTexte(formulaire.get(`profilId-${cle}`)),
      jours: formulaire.getAll(`jours-${cle}`).map(lireTexte),
      couleur: lireTexte(formulaire.get(`couleur-${cle}`)) || COULEUR_REGLE_DEFAUT,
    });
    if (!analyse.success) {
      for (const [champ, message] of Object.entries(premieresErreurs(analyse.error))) erreursChamps[`${champ}-${cle}`] = message;
      continue;
    }
    const { jours, ...reste } = analyse.data;
    plages.push({ cle, donnees: { ...reste, jours: normaliserJours(jours.map(Number)) } });
  }

  // Dans une règle, un premier pointage ne mène qu'à un seul profil.
  const conflit = plages.length === cles.length ? plageEnConflit(plages.map((plage) => plage.donnees)) : null;
  if (conflit !== null) erreursChamps[`debut-${plages[conflit].cle}`] = erreurs.chevauchement;

  if (!entete.success || Object.keys(erreursChamps).length > 0) return { ok: false, erreur: "validation", erreursChamps };
  return { ok: true, donnees: { ...entete.data, plages: plages.map((plage) => plage.donnees) } };
}
