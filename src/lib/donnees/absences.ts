import "server-only";

import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, ilike, lte, ne, or, type SQL } from "drizzle-orm";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { lireEffet, saisiesSeChevauchent, type EvenementCandidat, type SaisieAPlacer, type SaisieEvenement } from "@/lib/metier/evenements";
import { motifContient } from "@/lib/metier/recherche";
import type { EvenementPeriode, EvenementResume } from "@/lib/metier/resume-jour";
import type { DonneesAbsences, DonneesModificationAbsence, RechercheAbsences } from "@/lib/validation/absence";
import type { AbsenceListe, EvenementDuJour, EvenementSaisissable } from "@/types";
import { obtenirBase } from "./base";
import { employesAuSoldeInsuffisant } from "./droits-conges-soldes";
import { placerSaisie } from "./placement-saisies";
import { departements, employes, evenements, evenementsEmployes, photosEmployes, utilisateurs } from "./schema";
import type { Transaction } from "./utilisateurs";

const typeEvenement = (type: string): "absence" | "presence" => (type === "presence" ? "presence" : "absence");

/** Condition SQL des filtres (paramétrée) : employé par nom ou matricule, jour compris dans la saisie, période touchée. */
function conditionRecherche(recherche: RechercheAbsences): SQL | undefined {
  const conditions: (SQL | undefined)[] = [];
  if (recherche.employe) {
    const motif = motifContient(recherche.employe);
    conditions.push(or(ilike(employes.nom, motif), ilike(employes.prenom, motif), ilike(employes.matricule, motif)));
  }
  if (recherche.jour) conditions.push(lte(evenementsEmployes.dateDebut, recherche.jour), gte(evenementsEmployes.dateFin, recherche.jour));
  // Période : toute saisie qui la touche.
  if (recherche.du) conditions.push(gte(evenementsEmployes.dateFin, recherche.du));
  if (recherche.au) conditions.push(lte(evenementsEmployes.dateDebut, recherche.au));
  return and(...conditions);
}

/** Une page des absences, de la plus récente à la plus ancienne. */
export async function listerAbsences(page: number, parPage: number, recherche: RechercheAbsences): Promise<AbsenceListe[]> {
  const lignes = await obtenirBase()
    .select({
      id: evenementsEmployes.id,
      employeId: employes.id,
      prenom: employes.prenom,
      nom: employes.nom,
      matricule: employes.matricule,
      departement: departements.nom,
      photoModifieeLe: photosEmployes.modifieLe,
      evenementCode: evenements.code,
      evenementNom: evenements.nom,
      evenementType: evenements.type,
      evenementId: evenementsEmployes.evenementId,
      debut: evenementsEmployes.dateDebut,
      fin: evenementsEmployes.dateFin,
      debutMinutes: evenementsEmployes.debutMinutes,
      finMinutes: evenementsEmployes.finMinutes,
      estDemiJournee: evenementsEmployes.estDemiJournee,
      remarque: evenementsEmployes.remarque,
      saisiPar: utilisateurs.nom,
      estJustification: evenementsEmployes.estJustification,
    })
    .from(evenementsEmployes)
    .innerJoin(employes, eq(employes.id, evenementsEmployes.employeId))
    .innerJoin(departements, eq(departements.id, employes.departementId))
    .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
    .leftJoin(photosEmployes, eq(photosEmployes.employeId, employes.id))
    .leftJoin(utilisateurs, eq(utilisateurs.id, evenementsEmployes.saisiPar))
    .where(conditionRecherche(recherche))
    .orderBy(desc(evenementsEmployes.dateDebut), asc(employes.nom), asc(employes.prenom))
    .limit(parPage)
    .offset((page - 1) * parPage);
  return lignes.map((ligne) => ({ ...ligne, evenementType: typeEvenement(ligne.evenementType) }));
}

export async function compterAbsences(recherche: RechercheAbsences): Promise<number> {
  const [resultat] = await obtenirBase()
    .select({ total: count() })
    .from(evenementsEmployes)
    .innerJoin(employes, eq(employes.id, evenementsEmployes.employeId))
    .where(conditionRecherche(recherche));
  return resultat?.total ?? 0;
}

/** Événements proposés dans la saisie : ceux affichés dans le planning seulement. */
export async function listerEvenementsSaisissables(absencesSeulement = false): Promise<EvenementSaisissable[]> {
  const lignes = await obtenirBase()
    .select({ id: evenements.id, code: evenements.code, nom: evenements.nom, uniteSaisie: evenements.uniteSaisie, dureeMinutes: evenements.dureeMinutes })
    .from(evenements)
    .where(and(eq(evenements.estVisiblePlanning, true), absencesSeulement ? eq(evenements.type, "absence") : undefined))
    .orderBy(asc(evenements.code));
  return lignes.map(({ uniteSaisie, ...evenement }) => ({ ...evenement, estSaisiEnHeures: uniteSaisie === "heures", estDemiJourneeParDefaut: uniteSaisie === "demi_journee" }));
}

export type ResultatEnregistrement =
  | { ok: true; nombre: number; evenementNom: string; ids: string[] }
  | { ok: false; erreur: "evenement" | "pas_en_heures" | "employe" }
  | { ok: false; erreur: "chevauchement" | "solde_insuffisant"; noms: string[] };

/**
 * Attribue l'événement à chaque employé, dans une transaction qui verrouille les employés :
 * deux saisies simultanées ne peuvent pas créer de chevauchement du même événement (deux
 * événements différents le même jour sont permis : la priorité les départage). Les règles de l'événement
 * (affiché dans le planning, saisie en heures) sont revérifiées ici.
 */
export async function enregistrerAbsences(donneesRecues: DonneesAbsences, saisiPar: string): Promise<ResultatEnregistrement> {
  return obtenirBase().transaction((transaction) => enregistrerAbsencesDans(transaction, donneesRecues, saisiPar));
}

/** Même saisie, dans une transaction déjà ouverte (validation finale d'une demande de congé). */
export async function enregistrerAbsencesDans(transaction: Transaction, donneesRecues: DonneesAbsences, saisiPar: string): Promise<ResultatEnregistrement> {
  const { saisie } = donneesRecues;
  const [evenement] = await transaction
    .select({ nom: evenements.nom, uniteSaisie: evenements.uniteSaisie, estVisiblePlanning: evenements.estVisiblePlanning })
    .from(evenements)
    .where(eq(evenements.id, donneesRecues.evenementId));
  if (!evenement || !evenement.estVisiblePlanning) return { ok: false, erreur: "evenement" };
  if (saisie.debutMinutes !== null && !saisie.estDemiJournee && evenement.uniteSaisie !== "heures") return { ok: false, erreur: "pas_en_heures" };
  const concernes = await transaction
    .select({ id: employes.id, prenom: employes.prenom, nom: employes.nom })
    .from(employes)
    .where(inArray(employes.id, donneesRecues.employeIds))
    .for("update");
  if (concernes.length === 0 || concernes.length !== donneesRecues.employeIds.length) return { ok: false, erreur: "employe" };
  const donnees = donneesRecues;
  // Demi-journée : ses heures dépendent de l'horaire prévu de chaque employé.
  const places = await placerSaisie(donnees.employeIds, saisie);

  const existantes = await transaction
    .select({
      employeId: evenementsEmployes.employeId,
      debut: evenementsEmployes.dateDebut,
      fin: evenementsEmployes.dateFin,
      debutMinutes: evenementsEmployes.debutMinutes,
      finMinutes: evenementsEmployes.finMinutes,
      estDemiJournee: evenementsEmployes.estDemiJournee,
    })
    .from(evenementsEmployes)
    .where(and(inArray(evenementsEmployes.employeId, donnees.employeIds), eq(evenementsEmployes.evenementId, donnees.evenementId), lte(evenementsEmployes.dateDebut, saisie.fin), gte(evenementsEmployes.dateFin, saisie.debut)));
  const enConflit = new Set(existantes.filter((existante) => saisiesSeChevauchent(existante, places.get(existante.employeId) ?? saisie)).map((existante) => existante.employeId));
  if (enConflit.size > 0) {
    return { ok: false, erreur: "chevauchement", noms: concernes.filter((employe) => enConflit.has(employe.id)).map((employe) => `${employe.prenom} ${employe.nom}`) };
  }
  // Droit aux congés « bloquant » : l'absence ne doit pas rendre le solde négatif.
  const soldeInsuffisant = new Set(await employesAuSoldeInsuffisant(donnees.employeIds, donnees.evenementId, saisie, jourDansFuseau(new Date(), FUSEAU_HORAIRE)));
  if (soldeInsuffisant.size > 0) {
    return { ok: false, erreur: "solde_insuffisant", noms: concernes.filter((employe) => soldeInsuffisant.has(employe.id)).map((employe) => `${employe.prenom} ${employe.nom}`) };
  }

  const inserees = await transaction.insert(evenementsEmployes).values(
    donnees.employeIds.map((employeId) => ({
      id: crypto.randomUUID(),
      employeId,
      evenementId: donnees.evenementId,
      ...colonnesPeriode(places.get(employeId) ?? saisie),
      remarque: donnees.remarque,
      saisiPar,
    })),
  ).returning({ id: evenementsEmployes.id });
  return { ok: true, nombre: donnees.employeIds.length, evenementNom: evenement.nom, ids: inserees.map(({ id }) => id) };
}

/** Période d'une saisie, en colonnes de la table. */
const colonnesPeriode = (saisie: SaisieEvenement) => ({
  dateDebut: saisie.debut,
  dateFin: saisie.fin,
  debutMinutes: saisie.debutMinutes,
  finMinutes: saisie.finMinutes,
  estDemiJournee: saisie.estDemiJournee ?? false,
});

const dureeSaisie = (saisie: Pick<SaisieEvenement, "debutMinutes" | "finMinutes">) => (saisie.finMinutes ?? 0) - (saisie.debutMinutes ?? 0);

/** Période d'une saisie modifiée : les heures enregistrées sont gardées si le jour et le nombre d'heures ne changent pas. */
async function periodeModifiee(actuelle: SaisieActuelle, saisie: SaisieAPlacer): Promise<SaisieEvenement> {
  const estMemeDuree =
    saisie.estAPlacer && !saisie.estDemiJournee && !actuelle.estDemiJournee && actuelle.debutMinutes !== null && actuelle.debut === saisie.debut && dureeSaisie(actuelle) === dureeSaisie(saisie);
  if (estMemeDuree) return { debut: saisie.debut, fin: saisie.fin, debutMinutes: actuelle.debutMinutes, finMinutes: actuelle.finMinutes };
  return (await placerSaisie([actuelle.employeId], saisie)).get(actuelle.employeId) ?? saisie;
}

type SaisieActuelle = { employeId: string; debut: string; debutMinutes: number | null; finMinutes: number | null; estDemiJournee: boolean };

export type ResultatModification =
  | { ok: true; evenementNom: string; nomEmploye: string }
  | { ok: false; erreur: "introuvable" | "justification" | "evenement" | "pas_en_heures" | "chevauchement" | "solde_insuffisant" };

/**
 * Modifie une saisie (événement, période, remarque ; l'employé ne change pas), avec les mêmes
 * contrôles que la création, la saisie elle-même mise à part. Transaction qui verrouille
 * l'employé. Une journée affectée depuis le Planning n'est pas modifiée ici.
 */
export async function modifierAbsence(donnees: DonneesModificationAbsence, saisiPar: string): Promise<ResultatModification> {
  return obtenirBase().transaction(async (transaction) => {
    const [actuelle] = await transaction
      .select({
        employeId: evenementsEmployes.employeId,
        estJustification: evenementsEmployes.estJustification,
        debut: evenementsEmployes.dateDebut,
        debutMinutes: evenementsEmployes.debutMinutes,
        finMinutes: evenementsEmployes.finMinutes,
        estDemiJournee: evenementsEmployes.estDemiJournee,
      })
      .from(evenementsEmployes)
      .where(eq(evenementsEmployes.id, donnees.id));
    if (!actuelle) return { ok: false, erreur: "introuvable" };
    if (actuelle.estJustification) return { ok: false, erreur: "justification" };
    const saisie = await periodeModifiee(actuelle, donnees.saisie);

    const [evenement] = await transaction
      .select({ nom: evenements.nom, uniteSaisie: evenements.uniteSaisie, estVisiblePlanning: evenements.estVisiblePlanning })
      .from(evenements)
      .where(eq(evenements.id, donnees.evenementId));
    if (!evenement || !evenement.estVisiblePlanning) return { ok: false, erreur: "evenement" };
    if (saisie.debutMinutes !== null && !saisie.estDemiJournee && evenement.uniteSaisie !== "heures") return { ok: false, erreur: "pas_en_heures" };

    const [employe] = await transaction
      .select({ prenom: employes.prenom, nom: employes.nom })
      .from(employes)
      .where(eq(employes.id, actuelle.employeId))
      .for("update");
    if (!employe) return { ok: false, erreur: "introuvable" };

    const existantes = await transaction
      .select({ debut: evenementsEmployes.dateDebut, fin: evenementsEmployes.dateFin, debutMinutes: evenementsEmployes.debutMinutes, finMinutes: evenementsEmployes.finMinutes })
      .from(evenementsEmployes)
      .where(
        and(
          eq(evenementsEmployes.employeId, actuelle.employeId),
          eq(evenementsEmployes.evenementId, donnees.evenementId),
          ne(evenementsEmployes.id, donnees.id),
          lte(evenementsEmployes.dateDebut, saisie.fin),
          gte(evenementsEmployes.dateFin, saisie.debut),
        ),
      );
    if (existantes.some((existante) => saisiesSeChevauchent(existante, saisie))) return { ok: false, erreur: "chevauchement" };
    const insuffisant = await employesAuSoldeInsuffisant([actuelle.employeId], donnees.evenementId, saisie, jourDansFuseau(new Date(), FUSEAU_HORAIRE), false, donnees.id);
    if (insuffisant.length > 0) return { ok: false, erreur: "solde_insuffisant" };

    await transaction
      .update(evenementsEmployes)
      .set({
        evenementId: donnees.evenementId,
        ...colonnesPeriode(saisie),
        remarque: donnees.remarque,
        saisiPar,
      })
      .where(eq(evenementsEmployes.id, donnees.id));
    return { ok: true, evenementNom: evenement.nom, nomEmploye: `${employe.prenom} ${employe.nom}` };
  });
}

/** Supprime une absence. Renvoie false si elle n'existe plus. */
export async function supprimerAbsence(id: string): Promise<boolean> {
  const resultat = await obtenirBase().delete(evenementsEmployes).where(eq(evenementsEmployes.id, id));
  return (resultat.rowCount ?? 0) > 0;
}

/** Vrai si l'événement est attribué à au moins un employé (sa suppression serait refusée par la base). */
export async function evenementEstUtilise(evenementId: string): Promise<boolean> {
  const [ligne] = await obtenirBase().select({ id: evenementsEmployes.id }).from(evenementsEmployes).where(eq(evenementsEmployes.evenementId, evenementId)).limit(1);
  return ligne !== undefined;
}

/** Événements d'un employé qui touchent ce jour (journées entières ou heures), dans l'ordre de la journée. */
export async function evenementsDuJour(employeId: string, jour: string): Promise<Omit<EvenementDuJour, "estValide">[]> {
  const lignes = await obtenirBase()
    .select({
      id: evenementsEmployes.id,
      evenementId: evenementsEmployes.evenementId,
      code: evenements.code,
      nom: evenements.nom,
      type: evenements.type,
      priorite: evenements.priorite,
      neutralisePointage: evenements.estPrioritaireSurPointages,
      effet: evenements.effet,
      estJustification: evenementsEmployes.estJustification,
      debut: evenementsEmployes.dateDebut,
      fin: evenementsEmployes.dateFin,
      debutMinutes: evenementsEmployes.debutMinutes,
      finMinutes: evenementsEmployes.finMinutes,
      estDemiJournee: evenementsEmployes.estDemiJournee,
      remarque: evenementsEmployes.remarque,
    })
    .from(evenementsEmployes)
    .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
    .where(and(eq(evenementsEmployes.employeId, employeId), lte(evenementsEmployes.dateDebut, jour), gte(evenementsEmployes.dateFin, jour)))
    .orderBy(asc(evenementsEmployes.debutMinutes), asc(evenements.code));
  return lignes.map((ligne) => ({ ...ligne, type: typeEvenement(ligne.type), effet: lireEffet(ligne.effet) }));
}

export type JourneesEvenement = SaisieEvenement & EvenementCandidat & { id: string; employeId: string; code: string; nom: string; type: "absence" | "presence" };

/** Événements en journées entières qui touchent la période, pour tous les employés (statistiques). */
export async function evenementsEnJourneesDeLaPeriode(debut: string, fin: string): Promise<JourneesEvenement[]> {
  const lignes = await obtenirBase()
    .select({
      id: evenementsEmployes.id,
      employeId: evenementsEmployes.employeId,
      code: evenements.code,
      nom: evenements.nom,
      type: evenements.type,
      priorite: evenements.priorite,
      neutralisePointage: evenements.estPrioritaireSurPointages,
      effet: evenements.effet,
      estJustification: evenementsEmployes.estJustification,
      debut: evenementsEmployes.dateDebut,
      fin: evenementsEmployes.dateFin,
      debutMinutes: evenementsEmployes.debutMinutes,
      finMinutes: evenementsEmployes.finMinutes,
      estDemiJournee: evenementsEmployes.estDemiJournee,
    })
    .from(evenementsEmployes)
    .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
    .where(and(isNull(evenementsEmployes.debutMinutes), lte(evenementsEmployes.dateDebut, fin), gte(evenementsEmployes.dateFin, debut)))
    .orderBy(asc(evenements.code));
  return lignes.map((ligne) => ({ ...ligne, type: typeEvenement(ligne.type), effet: lireEffet(ligne.effet) }));
}

/**
 * Par employé (ou pour un seul), l'événement en heures ou en demi-journée de chaque jour touché
 * (un seul jour par saisie) : le plus prioritaire s'il y en a plusieurs.
 */
export async function joursPartielsParEmploye(debut: string, fin: string, employeId?: string): Promise<Map<string, Map<string, EvenementResume>>> {
  const lignes = await obtenirBase()
    .select({ employeId: evenementsEmployes.employeId, jour: evenementsEmployes.dateDebut, code: evenements.code, nom: evenements.nom, type: evenements.type, effet: evenements.effet })
    .from(evenementsEmployes)
    .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
    .where(and(employeId ? eq(evenementsEmployes.employeId, employeId) : undefined, isNotNull(evenementsEmployes.debutMinutes), gte(evenementsEmployes.dateDebut, debut), lte(evenementsEmployes.dateDebut, fin)))
    .orderBy(desc(evenements.priorite), asc(evenements.code));
  const parEmploye = new Map<string, Map<string, EvenementResume>>();
  for (const { employeId: id, jour, code, nom, type, effet } of lignes) {
    const jours = parEmploye.get(id) ?? new Map<string, EvenementResume>();
    if (!jours.has(jour)) jours.set(jour, { code, nom, type: typeEvenement(type), effet: lireEffet(effet), justification: null });
    parEmploye.set(id, jours);
  }
  return parEmploye;
}

/** Événements en journées entières d'un employé qui touchent la période (Détail jour), par code. */
export async function evenementsEnJourneesDeLEmploye(employeId: string, debut: string, fin: string): Promise<EvenementPeriode[]> {
  const lignes = await obtenirBase()
    .select({
      saisieId: evenementsEmployes.id,
      code: evenements.code,
      nom: evenements.nom,
      type: evenements.type,
      priorite: evenements.priorite,
      neutralisePointage: evenements.estPrioritaireSurPointages,
      effet: evenements.effet,
      estJustification: evenementsEmployes.estJustification,
      debut: evenementsEmployes.dateDebut,
      fin: evenementsEmployes.dateFin,
    })
    .from(evenementsEmployes)
    .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
    .where(and(eq(evenementsEmployes.employeId, employeId), isNull(evenementsEmployes.debutMinutes), lte(evenementsEmployes.dateDebut, fin), gte(evenementsEmployes.dateFin, debut)))
    .orderBy(asc(evenements.code));
  return lignes.map((ligne) => ({ ...ligne, type: typeEvenement(ligne.type), effet: lireEffet(ligne.effet) }));
}
