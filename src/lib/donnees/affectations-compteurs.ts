import "server-only";

import { asc, desc, eq, inArray } from "drizzle-orm";
import { LIMITE_REGLES_CIBLEES } from "@/lib/constantes";
import { estDejaCouverte, type Cible, type Periode, type RegleCiblee } from "@/lib/metier/ciblage";
import { nomCourt } from "@/lib/metier/compteurs/format";
import { joursVersTexte, texteVersJours } from "@/lib/metier/horaire-dynamique";
import type { AffectationCompteur } from "@/types";
import { obtenirBase } from "./base";
import { colonnesCible, croiser, jointuresCible, LIGNES_PAR_INSERTION, nommerCible } from "./cibles";
import { affectationsCompteurs as table, compteurs, departements, employes, groupes } from "./schema";

const colonnesRegle = { employeId: table.employeId, groupeId: table.groupeId, departementId: table.departementId, dateDebut: table.dateDebut, dateFin: table.dateFin, joursApplication: table.joursApplication };

export async function listerAffectationsCompteurs(): Promise<AffectationCompteur[]> {
  const jointures = jointuresCible(table);
  const lignes = await obtenirBase()
    .select({ id: table.id, libelle: compteurs.libelle, nomCourt: compteurs.nomCourt, joursApplication: table.joursApplication, dateDebut: table.dateDebut, dateFin: table.dateFin, ...colonnesCible })
    .from(table)
    .innerJoin(compteurs, eq(compteurs.id, table.compteurId))
    .leftJoin(employes, jointures.employe)
    .leftJoin(groupes, jointures.groupe)
    .leftJoin(departements, jointures.departement)
    .orderBy(asc(compteurs.nomCourt), desc(table.dateDebut), asc(table.id))
    .limit(LIMITE_REGLES_CIBLEES);
  return lignes.map((ligne) => {
    const cible = nommerCible(ligne);
    return {
      id: ligne.id,
      nom: `${nomCourt(ligne.nomCourt, "V")} ${ligne.libelle} · ${cible.cible}`,
      compteur: ligne.libelle,
      nomCourt: ligne.nomCourt,
      jours: texteVersJours(ligne.joursApplication),
      dateDebut: ligne.dateDebut,
      dateFin: ligne.dateFin,
      ...cible,
    };
  });
}

/** Règles de chaque compteur qui en a (un compteur absent s'applique à tous). */
export async function reglesDesCompteurs(): Promise<Map<string, RegleCiblee[]>> {
  const lignes = await obtenirBase().select({ compteurId: table.compteurId, ...colonnesRegle }).from(table);
  const parCompteur = new Map<string, RegleCiblee[]>();
  for (const { compteurId, ...regle } of lignes) parCompteur.set(compteurId, [...(parCompteur.get(compteurId) ?? []), regle]);
  return parCompteur;
}

/** Affecte des compteurs à des cibles ; ce qui est déjà couvert n'est pas répété. Renvoie le nombre de lignes créées. */
export async function creerAffectationsCompteurs(compteurIds: readonly string[], cibles: readonly Cible[], regle: Periode & { jours: number[] }, auteurId: string): Promise<number> {
  const { jours, ...periode } = regle;
  return obtenirBase().transaction(async (transaction) => {
    // Compteurs verrouillés : deux enregistrements simultanés ne créent pas deux fois la même ligne.
    await transaction.select({ id: compteurs.id }).from(compteurs).where(inArray(compteurs.id, [...compteurIds])).orderBy(asc(compteurs.id)).for("update");
    const existantes = await transaction.select({ compteurId: table.compteurId, ...colonnesRegle }).from(table).where(inArray(table.compteurId, [...compteurIds]));
    const nouvelles = croiser(compteurIds, cibles, (compteurId, cible) => ({ compteurId, ...cible, ...periode, joursApplication: joursVersTexte(jours), saisiPar: auteurId })).filter(
      (nouvelle) => !estDejaCouverte(nouvelle, existantes.filter((existante) => existante.compteurId === nouvelle.compteurId)),
    );
    for (let debut = 0; debut < nouvelles.length; debut += LIGNES_PAR_INSERTION) await transaction.insert(table).values(nouvelles.slice(debut, debut + LIGNES_PAR_INSERTION));
    return nouvelles.length;
  });
}

/** Change les jours et la période d'une affectation ; null si elle n'existe plus. */
export async function modifierAffectationCompteurParId(id: string, regle: Periode & { jours: number[] }): Promise<string | null> {
  const [modifiee] = await obtenirBase()
    .update(table)
    .set({ dateDebut: regle.dateDebut, dateFin: regle.dateFin, joursApplication: joursVersTexte(regle.jours) })
    .where(eq(table.id, id))
    .returning({ compteurId: table.compteurId });
  return modifiee ? libelleCompteur(modifiee.compteurId) : null;
}

export async function supprimerAffectationCompteurParId(id: string): Promise<string | null> {
  const [supprimee] = await obtenirBase().delete(table).where(eq(table.id, id)).returning({ compteurId: table.compteurId });
  return supprimee ? libelleCompteur(supprimee.compteurId) : null;
}

async function libelleCompteur(id: string): Promise<string> {
  const [compteur] = await obtenirBase().select({ libelle: compteurs.libelle }).from(compteurs).where(eq(compteurs.id, id)).limit(1);
  return compteur?.libelle ?? "";
}
