import "server-only";

import { and, count, eq, gt, gte, isNotNull, isNull, max, sql } from "drizzle-orm";
import { FUSEAU_HORAIRE, MODULES_HISTORIQUE, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { estModuleHistorique, type ModuleHistorique } from "@/lib/metier/historique";
import { obtenirBase } from "./base";
import { historique, sessions, utilisateurs } from "./schema";

/** Activité d'un compte, lue dans l'historique (connexions et actions). */
export type ActiviteCompte = { derniereConnexion: Date | null; derniereAction: Date | null; actionsPeriode: number };

export const ACTIVITE_VIDE: ActiviteCompte = { derniereConnexion: null, derniereAction: null, actionsPeriode: 0 };

const depuisJours = (jours: number) => new Date(Date.now() - jours * UN_JOUR_MILLISECONDES);

/** Activité de chaque compte (une seule lecture groupée), avec le nombre d'actions des `jours` derniers jours. */
export async function chargerActiviteComptes(jours: number): Promise<Map<string, ActiviteCompte>> {
  const depuis = depuisJours(jours).toISOString();
  const lignes = await obtenirBase()
    .select({
      auteurId: historique.auteurId,
      derniereConnexion: sql<Date | null>`max(${historique.creeLe}) filter (where ${historique.action} = 'connexion')`.mapWith(historique.creeLe),
      derniereAction: max(historique.creeLe),
      actionsPeriode: sql<number>`count(*) filter (where ${historique.creeLe} >= ${depuis})`.mapWith(Number),
    })
    .from(historique)
    .where(isNotNull(historique.auteurId))
    .groupBy(historique.auteurId);
  return new Map(lignes.flatMap(({ auteurId, ...activite }) => (auteurId ? [[auteurId, activite] as const] : [])));
}

export type SuiviCompte = {
  compte: {
    id: string;
    identifiant: string;
    nomComplet: string;
    estSuperAdmin: boolean;
    estActif: boolean;
    doitChangerMotDePasse: boolean;
    creeLe: Date;
  };
  activite: ActiviteCompte;
  /** Sessions encore valables (navigateurs où le compte est connecté). */
  sessionsOuvertes: number;
  /** Jours (heure de Casablanca) où le compte a fait au moins une action sur la période. */
  joursActifs: number;
  parModule: Record<ModuleHistorique, number>;
};

/** Suivi d'un compte d'administration (jamais un compte d'employé) ; null s'il n'existe pas. */
export async function chargerSuiviCompte(id: string, jours: number): Promise<SuiviCompte | null> {
  const base = obtenirBase();
  const depuis = depuisJours(jours);
  const dansPeriode = and(eq(historique.auteurId, id), gte(historique.creeLe, depuis));
  const [[compte], [sessionsLigne], [joursLigne], modules, activites] = await Promise.all([
    base
      .select({
        id: utilisateurs.id,
        identifiant: utilisateurs.identifiant,
        nomComplet: utilisateurs.nom,
        estSuperAdmin: utilisateurs.estSuperAdmin,
        estActif: utilisateurs.estActif,
        doitChangerMotDePasse: utilisateurs.doitChangerMotDePasse,
        creeLe: utilisateurs.creeLe,
      })
      .from(utilisateurs)
      .where(and(eq(utilisateurs.id, id), isNull(utilisateurs.employeId))),
    base.select({ total: count() }).from(sessions).where(and(eq(sessions.utilisateurId, id), gt(sessions.expireLe, new Date()))),
    base
      .select({ total: sql<number>`count(distinct (${historique.creeLe} at time zone ${FUSEAU_HORAIRE})::date)`.mapWith(Number) })
      .from(historique)
      .where(dansPeriode),
    base.select({ module: historique.module, total: count() }).from(historique).where(dansPeriode).groupBy(historique.module),
    chargerActiviteCompte(id, depuis),
  ]);
  if (!compte) return null;
  const parModule = Object.fromEntries(MODULES_HISTORIQUE.map((module) => [module, 0])) as Record<ModuleHistorique, number>;
  for (const ligne of modules) if (estModuleHistorique(ligne.module)) parModule[ligne.module] = ligne.total;
  return { compte, activite: activites, sessionsOuvertes: sessionsLigne?.total ?? 0, joursActifs: joursLigne?.total ?? 0, parModule };
}

async function chargerActiviteCompte(id: string, depuis: Date): Promise<ActiviteCompte> {
  const [ligne] = await obtenirBase()
    .select({
      derniereConnexion: sql<Date | null>`max(${historique.creeLe}) filter (where ${historique.action} = 'connexion')`.mapWith(historique.creeLe),
      derniereAction: max(historique.creeLe),
      actionsPeriode: sql<number>`count(*) filter (where ${historique.creeLe} >= ${depuis.toISOString()})`.mapWith(Number),
    })
    .from(historique)
    .where(eq(historique.auteurId, id));
  return ligne ?? ACTIVITE_VIDE;
}
