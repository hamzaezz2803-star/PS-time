import "server-only";

import { and, asc, eq, gte, lt } from "drizzle-orm";
import { DETAIL_POINTAGES_MAX, FUSEAU_HORAIRE, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { calculerJours, debutDuChargement, type CacheFormules, type Calcul, type ValeurCompteur } from "@/lib/metier/compteurs/calcul";
import { estJourDeRepos } from "@/lib/metier/compteurs/variables";
import { jourEtMinuteLocaux } from "@/lib/metier/dates";
import { jourDeService } from "@/lib/metier/planning-jour";
import { MINUTES_PAR_JOUR } from "@/lib/metier/programme";
import { messageErreurFormule } from "@/lib/textes/formules";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { estAppliqueLeJour, estConcerne } from "@/lib/metier/ciblage";
import { evenementRetenu } from "@/lib/metier/evenements";
import type { DetailJour, EvenementDuJour, NombreAffiche, ValeurAffichee } from "@/types";
import { evenementsDuJour } from "./absences";
import { reglesDesCompteurs } from "./affectations-compteurs";
import { obtenirBase } from "./base";
import { lireSituationEmploye } from "./cibles";
import { aujourdhuiLocal, chargerJoursService, estJourValide } from "./compteurs-calcul";
import { chargerContexteEmploye } from "./compteurs-contexte";
import { listerCompteursActifs } from "./compteurs";
import { lirePremierJourMois } from "./entreprise";
import { chargerPlanning, evaluerPointages } from "./planning";
import { departements, employes, photosPointages, pointages } from "./schema";

// Formules compilées gardées d'une demande à l'autre (la clé contient la version : jamais périmées).
const cache: CacheFormules = new Map();

// Un droit aux congés couvre 366 jours au plus : on remonte d'autant pour trouver son début.
const JOURS_DROIT_MAX = 366;

function nombreAffiche(calcul: Calcul): NombreAffiche {
  if (calcul.ok) return { valeur: calcul.valeur, message: null };
  if ("erreur" in calcul) return { valeur: null, message: messageErreurFormule(calcul.erreur) };
  return { valeur: null, message: TEXTES_DETAIL_JOUR.compteurs.raisons[calcul.raison], estNonApplique: calcul.raison === "non_applique" };
}

const versAffichee = (valeur: ValeurCompteur): ValeurAffichee => ({
  idCompteur: valeur.idCompteur,
  variation: nombreAffiche(valeur.variation),
  cumul: nombreAffiche(valeur.cumul),
  debutCumul: valeur.debutCumul,
});

async function employeDuDetail(employeId: string) {
  const [employe] = await obtenirBase()
    .select({ id: employes.id, prenom: employes.prenom, nom: employes.nom, matricule: employes.matricule, groupeId: employes.groupeId, departement: departements.nom })
    .from(employes)
    .innerJoin(departements, eq(departements.id, employes.departementId))
    .where(eq(employes.id, employeId))
    .limit(1);
  return employe;
}

/** Pointages du jour de service (Casablanca ; le lendemain matin compris pour un service de nuit), avec leur résultat d'après le planning. */
async function pointagesDuJour(employe: { id: string; groupeId: string | null }, date: string): Promise<DetailJour["pointages"]> {
  const depuis = new Date(Date.parse(`${date}T00:00:00Z`) - UN_JOUR_MILLISECONDES);
  const jusqua = new Date(Date.parse(`${date}T00:00:00Z`) + 2 * UN_JOUR_MILLISECONDES);
  const lignes = await obtenirBase()
    .select({
      id: pointages.id,
      horodatage: pointages.horodatage,
      etat: pointages.etat,
      source: pointages.source,
      moyen: pointages.moyen,
      remarque: pointages.remarque,
      // Pointage à distance : appareil, position et présence d'une photo (servie à part).
      appareil: pointages.appareil,
      latitude: pointages.latitude,
      longitude: pointages.longitude,
      photoId: photosPointages.pointageId,
    })
    .from(pointages)
    .leftJoin(photosPointages, eq(photosPointages.pointageId, pointages.id))
    .where(and(eq(pointages.employeId, employe.id), gte(pointages.horodatage, depuis), lt(pointages.horodatage, jusqua)))
    .orderBy(asc(pointages.horodatage))
    .limit(DETAIL_POINTAGES_MAX * 3);
  const planning = await chargerPlanning([employe]);
  const duJour = lignes
    .map((ligne) => ({ ...ligne, service: jourDeService(employe, jourEtMinuteLocaux(ligne.horodatage, FUSEAU_HORAIRE), planning) }))
    .filter((ligne) => ligne.service.jour === date)
    .slice(0, DETAIL_POINTAGES_MAX);
  const statuts = await evaluerPointages(duJour.map((ligne) => ({ employeId: employe.id, groupeId: employe.groupeId, horodatage: ligne.horodatage, etat: ligne.etat })));
  return duJour.map(({ photoId, latitude, longitude, service, ...ligne }, index) => ({
    ...ligne,
    minutesService: service.minutes,
    horodatage: ligne.horodatage.toISOString(),
    position: latitude !== null && longitude !== null ? { latitude, longitude } : null,
    aPhoto: photoId !== null,
    statut: statuts[index],
  }));
}

/** Marque l'événement retenu parmi ceux de la journée entière ; les autres sont « non validés ». */
function validerEvenements(evenementsJour: Omit<EvenementDuJour, "estValide">[], aPointe: boolean, estRepos: boolean): EvenementDuJour[] {
  const retenu = evenementRetenu(evenementsJour.filter((evenement) => evenement.debutMinutes === null), aPointe, estRepos);
  return evenementsJour.map((evenement) => ({ ...evenement, estValide: evenement.debutMinutes === null ? evenement === retenu : null }));
}

export type ResultatDetailJour = { ok: true; detail: DetailJour } | { ok: false; erreur: "date" | "futur" | "employe" };

/**
 * Détail d'un employé pour une date : identité, horaire prévu et réel, pointages du jour, et pour
 * la date la variation (V) et le
 * cumul (C) de chaque compteur actif. Les journées sont lues depuis le plus ancien début de cumul.
 */
export async function chargerDetailJour(employeId: string, date: string): Promise<ResultatDetailJour> {
  if (!estJourValide(date)) return { ok: false, erreur: "date" };
  if (date > aujourdhuiLocal()) return { ok: false, erreur: "futur" };

  const [employe, situation, actifs, regles, premierJourMois] = await Promise.all([
    employeDuDetail(employeId),
    lireSituationEmploye(employeId),
    listerCompteursActifs(),
    reglesDesCompteurs(),
    lirePremierJourMois(),
  ]);
  if (!employe || !situation) return { ok: false, erreur: "employe" };
  // Un compteur affecté à d'autres employés ne s'affiche pas.
  const compteurs = actifs.filter((compteur) => estConcerne(regles.get(compteur.id) ?? [], situation, date));

  const debut = debutDuChargement(compteurs, date, JOURS_DROIT_MAX, premierJourMois);
  const fin = date;
  const [chargement, pointagesJour, evenementsJour, contexteEmploye] = await Promise.all([
    chargerJoursService(employeId, debut, fin),
    pointagesDuJour(employe, date),
    evenementsDuJour(employeId, date),
    chargerContexteEmploye(employeId, debut, fin, aujourdhuiLocal()),
  ]);
  if (!chargement.ok) return { ok: false, erreur: chargement.erreur === "employe" ? "employe" : "date" };

  // Événements et droits aux congés de l'employé : variables JOURS_, MIN_, PRIS_, SOLDE_ des formules.
  const estApplique = (idCompteur: string, jour: string) => estAppliqueLeJour(regles.get(idCompteur) ?? [], situation, jour);
  const contexte = { ...contexteEmploye.contexte, premierJourMois, estApplique };
  const joursCalcul = contexteEmploye.avecEvenements(chargement.jours);
  // V et C de chaque compteur pour la date.
  const valeurs = (calculerJours(compteurs, joursCalcul, date, cache, contexte).at(-1)?.valeurs ?? []).map(versAffichee);
  const jourDetail = chargement.jours.find((jour) => jour.jour === date);
  const tries = jourDetail ? [...jourDetail.pointages].sort((a, b) => a - b) : [];

  return {
    ok: true,
    detail: {
      date,
      employe: { id: employe.id, nomComplet: `${employe.prenom} ${employe.nom}`, matricule: employe.matricule, departement: employe.departement },
      horaire:
        jourDetail?.horaire && jourDetail.profil
          ? {
              profilCode: jourDetail.profil.code,
              profilNom: jourDetail.profil.nom,
              estDynamique: jourDetail.profil.estDynamique,
              debutPrevu: jourDetail.horaire.debutPrevu,
              finPrevue: jourDetail.horaire.finPrevue,
              dureePrevue: jourDetail.horaire.dureePrevue,
              entree: tries[0] ?? null,
              sortie: tries.length >= 2 && tries[tries.length - 1] > tries[0] ? tries[tries.length - 1] : null,
            }
          : null,
      pointages: pointagesJour,
      // Service de nuit d'un jour passé : minuit est dépassé, la coupure automatique s'applique.
      nuitEntamee: (jourDetail?.horaire?.finPrevue ?? 0) > MINUTES_PAR_JOUR && date < aujourdhuiLocal(),
      evenements: validerEvenements(evenementsJour, tries.length > 0, jourDetail ? estJourDeRepos(jourDetail) : false),
      compteurs,
      valeurs,
    },
  };
}
