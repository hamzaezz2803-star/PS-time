import { z } from "zod";
import { LIMITE_EMPLOYES_SELECTION } from "@/lib/constantes";
import type { Cible, Periode } from "@/lib/metier/ciblage";
import { TEXTES_CIBLES } from "@/lib/textes/cibles";
import { lireTexte } from "./commun";

const { erreurs } = TEXTES_CIBLES;

/** Jour du calendrier AAAA-MM-JJ réellement existant (refuse le 31 février). */
const jourValide = z.iso.date({ error: erreurs.date });

const schemaPeriode = z
  .object({ dateDebut: jourValide, dateFin: z.union([z.literal("").transform(() => null), jourValide], { error: erreurs.date }) })
  .refine((periode) => periode.dateFin === null || periode.dateFin >= periode.dateDebut, { error: erreurs.dates, path: ["dateFin"] });

const schemaCibles = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("personne"), ids: z.array(z.uuid({ error: erreurs.personne })).min(1, { error: erreurs.personne }).max(LIMITE_EMPLOYES_SELECTION) }),
  z.object({ mode: z.literal("groupe"), id: z.uuid({ error: erreurs.groupe }) }),
  z.object({ mode: z.literal("departement"), id: z.uuid({ error: erreurs.departement }) }),
], { error: erreurs.personne });

type Lecture<T> = { ok: true; donnees: T } | { ok: false; erreurs: Record<string, string> };

/** Erreurs sous le nom du premier champ du chemin (ou `defaut` pour une liste). */
const parChamp = (erreur: z.ZodError, defaut?: string): Record<string, string> => Object.fromEntries(erreur.issues.toReversed().map((probleme) => [defaut ?? String(probleme.path[0]), probleme.message]));

export function lirePeriode(formulaire: FormData): Lecture<Periode> {
  const analyse = schemaPeriode.safeParse({ dateDebut: lireTexte(formulaire.get("dateDebut")), dateFin: lireTexte(formulaire.get("dateFin")) });
  return analyse.success ? { ok: true, donnees: analyse.data } : { ok: false, erreurs: parChamp(analyse.error) };
}

/** Cibles choisies dans ChoixCibleEmployes (champ « cible ») : des employés, un groupe ou un département. */
export function lireCibles(formulaire: FormData): Lecture<Cible[]> {
  const mode = lireTexte(formulaire.get("mode-cible"));
  const analyse = schemaCibles.safeParse({ mode, ids: formulaire.getAll("cible").map(lireTexte), id: lireTexte(formulaire.get(`${mode}-cible`)) });
  if (!analyse.success) return { ok: false, erreurs: parChamp(analyse.error, "cible") };
  const aucune: Cible = { employeId: null, groupeId: null, departementId: null };
  const choix = analyse.data;
  if (choix.mode === "groupe") return { ok: true, donnees: [{ ...aucune, groupeId: choix.id }] };
  if (choix.mode === "departement") return { ok: true, donnees: [{ ...aucune, departementId: choix.id }] };
  return { ok: true, donnees: [...new Set(choix.ids)].map((employeId) => ({ ...aucune, employeId })) };
}

/**
 * Cibles mêlées (Autorisations de pointage) : départements (`cible-departement`), groupes
 * (`cible-groupe`) et employés (`cible`) cochés ensemble, au moins un, sans doublon.
 */
export function lireCiblesMelangees(formulaire: FormData): Lecture<Cible[]> {
  const ids = (champ: string) => [...new Set(formulaire.getAll(champ).map(lireTexte))];
  const liste = z.array(z.uuid({ error: erreurs.introuvable })).max(LIMITE_EMPLOYES_SELECTION);
  const analyse = z
    .object({ departements: liste, groupes: liste, employes: liste })
    .refine(({ departements, groupes, employes }) => departements.length + groupes.length + employes.length > 0, { error: erreurs.aucuneCible })
    .safeParse({ departements: ids("cible-departement"), groupes: ids("cible-groupe"), employes: ids("cible") });
  if (!analyse.success) return { ok: false, erreurs: parChamp(analyse.error, "cible") };
  const aucune: Cible = { employeId: null, groupeId: null, departementId: null };
  const { departements, groupes, employes } = analyse.data;
  return {
    ok: true,
    donnees: [
      ...departements.map((departementId) => ({ ...aucune, departementId })),
      ...groupes.map((groupeId) => ({ ...aucune, groupeId })),
      ...employes.map((employeId) => ({ ...aucune, employeId })),
    ],
  };
}

/** Identifiants cochés (compteurs, badgeuses), sans doublon. */
export function lireIdentifiants(formulaire: FormData, champ: string, erreur: string): Lecture<string[]> {
  const analyse = z.array(z.uuid({ error: erreur })).min(1, { error: erreur }).safeParse([...new Set(formulaire.getAll(champ).map(lireTexte))]);
  return analyse.success ? { ok: true, donnees: analyse.data } : { ok: false, erreurs: { [champ]: erreur } };
}
