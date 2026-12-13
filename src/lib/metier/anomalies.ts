/**
 * Anomalies à corriger (tableau de bord) : pour chaque employé et chaque jour de la période,
 * les mêmes anomalies que l'étoile du Planning (`anomaliesDuJour`) : absence non justifiée,
 * retard, sortie manquante. Calculées à l'affichage, jamais stockées. Testées dans anomalies.test.ts.
 */
import { anomaliesDuJour, type Anomalie } from "./planning-consultation.ts";
import { resumerJour } from "./resume-jour.ts";
import { estEnPoste, type EmployeStatistiques } from "./statistiques-presence.ts";

export type EmployeAnomalies = EmployeStatistiques & { matricule: string; nomComplet: string };

export type LigneAnomalie = {
  employeId: string;
  nomComplet: string;
  matricule: string;
  departement: string;
  jour: string;
  anomalie: Anomalie;
  /** Minutes de retard (anomalie « retard » seulement). */
  retardMinutes: number | null;
};

/** Ordre d'une même journée : d'abord ce qui manque le plus (absence), puis la sortie, puis le retard. */
const RANG: Record<Anomalie, number> = { absence: 0, sortie_manquante: 1, retard: 2 };

/** Une ligne par anomalie, de la plus récente à la plus ancienne, puis par nom. */
export function lignesAnomalies(employes: readonly EmployeAnomalies[], aujourdhui: string): LigneAnomalie[] {
  const lignes: LigneAnomalie[] = [];
  for (const employe of employes) {
    const evenements = (employe.evenements ?? []).map((evenement) => ({ ...evenement, code: evenement.code ?? "", nom: evenement.nom ?? "" }));
    for (const journee of employe.jours) {
      if (!estEnPoste(employe, journee.jour)) continue;
      const resume = resumerJour(journee, evenements);
      for (const anomalie of anomaliesDuJour(journee, resume, aujourdhui, employe.joursPartiels?.has(journee.jour))) {
        lignes.push({
          employeId: employe.id,
          nomComplet: employe.nomComplet,
          matricule: employe.matricule,
          departement: employe.departement,
          jour: journee.jour,
          anomalie,
          retardMinutes: anomalie === "retard" ? resume.retardMinutes : null,
        });
      }
    }
  }
  return lignes.sort((a, b) => b.jour.localeCompare(a.jour) || a.nomComplet.localeCompare(b.nomComplet, "fr") || RANG[a.anomalie] - RANG[b.anomalie]);
}

/** Anomalies d'un même employé (une ligne dépliable dans le tableau de bord). */
export type AnomaliesEmploye = Pick<LigneAnomalie, "employeId" | "nomComplet" | "matricule" | "departement"> & { lignes: LigneAnomalie[] };

/**
 * Regroupe les anomalies par employé, dans l'ordre des lignes reçues (déjà triées) : l'employé
 * dont l'anomalie est la plus récente vient d'abord.
 */
export function regrouperParEmploye(lignes: readonly LigneAnomalie[]): AnomaliesEmploye[] {
  const groupes = new Map<string, AnomaliesEmploye>();
  for (const ligne of lignes) {
    const groupe = groupes.get(ligne.employeId);
    if (groupe) groupe.lignes.push(ligne);
    else groupes.set(ligne.employeId, { employeId: ligne.employeId, nomComplet: ligne.nomComplet, matricule: ligne.matricule, departement: ligne.departement, lignes: [ligne] });
  }
  return [...groupes.values()];
}

/** Nombre d'anomalies de chaque sorte (résumé au-dessus de la liste). */
export function compterAnomalies(lignes: readonly LigneAnomalie[]): Record<Anomalie, number> {
  const totaux: Record<Anomalie, number> = { absence: 0, retard: 0, sortie_manquante: 0 };
  for (const ligne of lignes) totaux[ligne.anomalie] += 1;
  return totaux;
}
