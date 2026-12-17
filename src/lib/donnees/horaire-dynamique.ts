import "server-only";

import { and, asc, eq, gte, inArray, isNotNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { COULEUR_REGLE_DEFAUT, COULEURS_REGLE, FUSEAU_HORAIRE, LIMITE_LISTE_PROGRAMME, UN_JOUR_MILLISECONDES, type CouleurRegle } from "@/lib/constantes";
import { jourEtMinuteLocaux } from "@/lib/metier/dates";
import { joursVersTexte, premiersPointages, texteVersJours, type PlageDynamique } from "@/lib/metier/horaire-dynamique";
import type { DonneesHoraireDynamique } from "@/lib/metier/planning-jour";
import type { DonneesRegleHoraire } from "@/lib/validation/regle-horaire";
import type { PlageRegleListe, RegleHoraireListe } from "@/types";
import { obtenirBase } from "./base";
import { employes, plagesReglesHoraires, pointages, profilsHoraires, reglesHoraires } from "./schema";

/** Couleur lue en base, ramenée à la palette (la contrainte `check` la garantit déjà). */
const lireCouleurRegle = (valeur: string): CouleurRegle => COULEURS_REGLE.find((couleur) => couleur === valeur) ?? COULEUR_REGLE_DEFAUT;

/** Règles triées par code, avec leurs plages (par heure de début) et leur nombre d'employés. */
export async function listerRegles(): Promise<RegleHoraireListe[]> {
  const base = obtenirBase();
  const [regles, plages, comptes] = await Promise.all([
    base
      .select({ id: reglesHoraires.id, code: reglesHoraires.code, libelle: reglesHoraires.libelle, estActif: reglesHoraires.estActif })
      .from(reglesHoraires)
      .orderBy(asc(reglesHoraires.code))
      .limit(LIMITE_LISTE_PROGRAMME),
    base
      .select({
        id: plagesReglesHoraires.id,
        regleId: plagesReglesHoraires.regleId,
        debut: plagesReglesHoraires.debutMinutes,
        fin: plagesReglesHoraires.finMinutes,
        joursSemaine: plagesReglesHoraires.joursSemaine,
        profilId: plagesReglesHoraires.profilId,
        couleur: plagesReglesHoraires.couleur,
        profilNom: profilsHoraires.nom,
        profilCode: profilsHoraires.code,
      })
      .from(plagesReglesHoraires)
      .innerJoin(profilsHoraires, eq(profilsHoraires.id, plagesReglesHoraires.profilId))
      .orderBy(asc(plagesReglesHoraires.debutMinutes), asc(plagesReglesHoraires.finMinutes)),
    base
      .select({ regleId: employes.regleHoraireId, nombre: sql<number>`count(*)::int` })
      .from(employes)
      .where(isNotNull(employes.regleHoraireId))
      .groupBy(employes.regleHoraireId),
  ]);
  const parRegle = new Map<string, PlageRegleListe[]>();
  for (const { regleId, joursSemaine, couleur, ...plage } of plages) {
    const liste = parRegle.get(regleId) ?? [];
    liste.push({ ...plage, jours: texteVersJours(joursSemaine), couleur: lireCouleurRegle(couleur) });
    parRegle.set(regleId, liste);
  }
  const nombres = new Map(comptes.map((ligne) => [ligne.regleId, ligne.nombre]));
  return regles.map((regle) => ({
    ...regle,
    nom: `${regle.code} · ${regle.libelle}`,
    plages: parRegle.get(regle.id) ?? [],
    nombreEmployes: nombres.get(regle.id) ?? 0,
  }));
}

/** Couleur de chaque plage, par identifiant (pastilles du rapport des présences). */
export async function couleursDesPlages(): Promise<Map<string, CouleurRegle>> {
  const lignes = await obtenirBase().select({ id: plagesReglesHoraires.id, couleur: plagesReglesHoraires.couleur }).from(plagesReglesHoraires);
  return new Map(lignes.map((ligne) => [ligne.id, lireCouleurRegle(ligne.couleur)]));
}

export type ResultatRegle = { ok: true; id: string } | { ok: false; erreur: "introuvable" | "profil" | "code" | "libelle" };

/**
 * Crée (sans `id`) ou modifie une règle et remplace toutes ses plages, dans une transaction :
 * code et libellé libres, chaque profil existant et de travail.
 */
export async function enregistrerRegle(id: string | null, donnees: DonneesRegleHoraire): Promise<ResultatRegle> {
  return obtenirBase().transaction(async (transaction) => {
    const idsProfils = [...new Set(donnees.plages.map((plage) => plage.profilId))];
    const profils = await transaction
      .select({ id: profilsHoraires.id })
      .from(profilsHoraires)
      .where(and(inArray(profilsHoraires.id, idsProfils), eq(profilsHoraires.type, "travail")))
      .for("share");
    if (profils.length !== idsProfils.length) return { ok: false, erreur: "profil" };

    if (id) {
      const [existante] = await transaction.select({ id: reglesHoraires.id }).from(reglesHoraires).where(eq(reglesHoraires.id, id)).for("update");
      if (!existante) return { ok: false, erreur: "introuvable" };
    }
    // Verrou de table court : deux enregistrements simultanés ne prennent pas le même code ou libellé.
    await transaction.execute(sql`LOCK TABLE ${reglesHoraires} IN SHARE ROW EXCLUSIVE MODE`);
    const memeNom = await transaction
      .select({ code: reglesHoraires.code })
      .from(reglesHoraires)
      .where(and(id ? ne(reglesHoraires.id, id) : undefined, or(eq(reglesHoraires.code, donnees.code), sql`lower(${reglesHoraires.libelle}) = lower(${donnees.libelle})`)));
    if (memeNom.some((ligne) => ligne.code === donnees.code)) return { ok: false, erreur: "code" };
    if (memeNom.length > 0) return { ok: false, erreur: "libelle" };

    const idRegle = id ?? crypto.randomUUID();
    const valeurs = { code: donnees.code, libelle: donnees.libelle, estActif: donnees.estActif };
    if (id) {
      await transaction.update(reglesHoraires).set(valeurs).where(eq(reglesHoraires.id, id));
      await transaction.delete(plagesReglesHoraires).where(eq(plagesReglesHoraires.regleId, id));
    } else {
      await transaction.insert(reglesHoraires).values({ id: idRegle, ...valeurs });
    }
    await transaction.insert(plagesReglesHoraires).values(
      donnees.plages.map((plage) => ({
        regleId: idRegle,
        debutMinutes: plage.debut,
        finMinutes: plage.fin,
        joursSemaine: joursVersTexte(plage.jours),
        profilId: plage.profilId,
        couleur: plage.couleur,
      })),
    );
    return { ok: true, id: idRegle };
  });
}

/** Active ou désactive une règle. Faux si elle n'existe plus. */
export async function changerEtatRegle(id: string, estActif: boolean): Promise<boolean> {
  const lignes = await obtenirBase().update(reglesHoraires).set({ estActif }).where(eq(reglesHoraires.id, id)).returning({ id: reglesHoraires.id });
  return lignes.length > 0;
}

/** Supprime une règle ; ses plages partent avec elle, ses employés reprennent leur rotation. */
export async function supprimerRegleParId(id: string): Promise<void> {
  await obtenirBase().delete(reglesHoraires).where(eq(reglesHoraires.id, id));
}

/** Plages des règles actives (celles qui reconnaissent un horaire). */
export async function listerPlagesActives(): Promise<PlageDynamique[]> {
  const lignes = await obtenirBase()
    .select({
      id: plagesReglesHoraires.id,
      regleId: plagesReglesHoraires.regleId,
      debut: plagesReglesHoraires.debutMinutes,
      fin: plagesReglesHoraires.finMinutes,
      joursSemaine: plagesReglesHoraires.joursSemaine,
      profilId: plagesReglesHoraires.profilId,
    })
    .from(plagesReglesHoraires)
    .innerJoin(reglesHoraires, eq(reglesHoraires.id, plagesReglesHoraires.regleId))
    .where(eq(reglesHoraires.estActif, true));
  return lignes.map(({ joursSemaine, ...plage }) => ({ ...plage, jours: texteVersJours(joursSemaine), estActif: true }));
}

/** Règle de chaque employé qui en a une (employé vers règle). */
export async function listerReglesEmployes(): Promise<Record<string, string>> {
  const lignes = await obtenirBase()
    .select({ id: employes.id, regleId: employes.regleHoraireId })
    .from(employes)
    .where(isNotNull(employes.regleHoraireId));
  return Object.fromEntries(lignes.flatMap((ligne) => (ligne.regleId ? [[ligne.id, ligne.regleId]] : [])));
}

export type ResultatEmployes = "ok" | "regle" | "employes";

/**
 * Fixe les employés d'une règle : ceux donnés la reçoivent (et quittent leur ancienne règle), les
 * autres qui l'avaient reprennent leur rotation. Dans une transaction ; rien n'est modifié si la
 * règle ou un des employés n'existe pas.
 */
export async function enregistrerEmployesRegle(regleId: string, ids: string[]): Promise<ResultatEmployes> {
  return obtenirBase().transaction(async (transaction) => {
    const [regle] = await transaction.select({ id: reglesHoraires.id }).from(reglesHoraires).where(eq(reglesHoraires.id, regleId)).for("share");
    if (!regle) return "regle";
    if (ids.length > 0) {
      const trouves = await transaction.select({ id: employes.id }).from(employes).where(inArray(employes.id, ids)).for("update");
      if (trouves.length !== ids.length) return "employes";
      await transaction.update(employes).set({ regleHoraireId: regleId }).where(inArray(employes.id, ids));
    }
    await transaction
      .update(employes)
      .set({ regleHoraireId: null })
      .where(and(eq(employes.regleHoraireId, regleId), ids.length > 0 ? notInArray(employes.id, ids) : undefined));
    return "ok";
  });
}

/**
 * Ce qu'il faut à l'horaire dynamique pour évaluer ces pointages : les plages actives, la règle et
 * le premier pointage du jour (heure de Casablanca) de chaque employé concerné qui en a une. Les
 * instants donnés comptent aussi (un pointage en cours d'enregistrement peut être le premier du jour).
 */
export async function chargerHoraireDynamique(
  instants: { employeId: string; horodatage: Date }[],
): Promise<DonneesHoraireDynamique | undefined> {
  const ids = [...new Set(instants.map((instant) => instant.employeId))];
  if (ids.length === 0) return undefined;
  const base = obtenirBase();
  const [actifs, plages] = await Promise.all([
    base
      .select({ id: employes.id, regleId: employes.regleHoraireId })
      .from(employes)
      .where(and(inArray(employes.id, ids), isNotNull(employes.regleHoraireId))),
    listerPlagesActives(),
  ]);
  if (actifs.length === 0 || plages.length === 0) return undefined;

  const reglesEmployes = new Map(actifs.flatMap((actif) => (actif.regleId ? [[actif.id, actif.regleId] as const] : [])));
  const idsActifs = [...reglesEmployes.keys()];
  const concernes = instants.filter((instant) => reglesEmployes.has(instant.employeId));
  // Boucle plutôt que Math.min(...) : au-delà d'environ 150 000 valeurs, l'étalement dépasse la pile.
  let premier = Infinity;
  let dernier = -Infinity;
  for (const instant of concernes) {
    const temps = instant.horodatage.getTime();
    if (temps < premier) premier = temps;
    if (temps > dernier) dernier = temps;
  }
  // Un jour de marge de chaque côté couvre le décalage entre UTC et l'heure locale.
  const debut = new Date(premier - UN_JOUR_MILLISECONDES);
  const fin = new Date(dernier + UN_JOUR_MILLISECONDES);
  const enBase = await base
    .select({ employeId: pointages.employeId, horodatage: pointages.horodatage })
    .from(pointages)
    .where(and(inArray(pointages.employeId, idsActifs), gte(pointages.horodatage, debut), lt(pointages.horodatage, fin)));

  const locaux = [...enBase, ...concernes].map((pointage) => ({ employeId: pointage.employeId, ...jourEtMinuteLocaux(pointage.horodatage, FUSEAU_HORAIRE) }));
  return { plages, reglesEmployes, premiersPointages: premiersPointages(locaux) };
}
