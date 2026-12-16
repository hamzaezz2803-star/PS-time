"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { peutAccederPage } from "@/lib/actions/droits";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_POINTAGES_MANUELS } from "@/lib/constantes";
import { peutAcceder } from "@/lib/metier/droits";
import { employesExistent } from "@/lib/donnees/groupes";
import { evaluerPointages, groupesDesEmployes } from "@/lib/donnees/planning";
import { insererJourneeManuelle, insererPointagesManuels, supprimerPointageManuel } from "@/lib/donnees/pointages";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { bilanPointages } from "@/lib/metier/pointages";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { TEXTES_NOTIFICATIONS } from "@/lib/textes/notifications";
import { libelleService, libelleStatut, resumerStatuts } from "@/lib/textes/statut-pointage";
import { controlerJourneeEmploye, deciderEtats } from "@/lib/donnees/sequence-pointages";
import type { Incoherence } from "@/lib/metier/sequence-pointages";
import { ETAT_AUTOMATIQUE, validerJourneePointages, validerPointages, type EtatPointage } from "@/lib/validation/pointage";
import type { EtatFormulaire } from "@/types";

const textes = TEXTES_EXCEPTIONS.pointages;
const identifiant = z.uuid();

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'un pointage manuel`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/**
 * Résultat du pointage d'après le planning, annoncé tout de suite (c'est l'objet du test) :
 * détaillé pour un employé, résumé pour plusieurs.
 */
async function resultatDuTest(horodatage: Date, parEtat: Map<EtatPointage, string[]>): Promise<string> {
  const etatDe = new Map([...parEtat].flatMap(([etat, ids]) => ids.map((id) => [id, etat] as const)));
  const employes = await groupesDesEmployes([...etatDe.keys()]);
  const statuts = await evaluerPointages(employes.map((employe) => ({ employeId: employe.id, groupeId: employe.groupeId, horodatage, etat: etatDe.get(employe.id) ?? "entree" })));
  if (statuts.length === 1) {
    const service = libelleService(statuts[0]);
    return textes.resultatUn(libelleStatut(statuts[0]), service);
  }
  return textes.resultatPlusieurs(resumerStatuts(statuts));
}

/** Séquence refusée : sous l'heure pour un seul employé, sous la liste des employés sinon (nommés). */
function refusSequence(employeIds: string[], refus: { raison: Incoherence; noms: string[] }): EtatFormulaire {
  const message = textes.erreurs.sequence[refus.raison];
  return { erreursChamps: employeIds.length === 1 ? { heure: message } : { employeIds: textes.erreurs.sequencePour(message, refus.noms) } };
}

/**
 * Ajoute le même pointage (date, heure, état) à chaque employé coché. État « auto » : Entrée ou
 * Sortie selon le pointage précédent de chacun. Deux entrées ou deux sorties de suite sont refusées.
 */
export async function creerPointagesManuels(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  // Les droits et l'auteur viennent de la session, jamais du formulaire.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "pointages_manuels")) return { message: textes.droits };

  const validation = validerPointages(formulaire, new Date());
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  const { donnees } = validation;

  try {
    if (!(await employesExistent(donnees.employeIds))) return { erreursChamps: { employeIds: textes.erreurs.employeIntrouvable } };
    const decision = await deciderEtats(donnees.employeIds, donnees.horodatage, donnees.etat);
    if (!decision.ok) return refusSequence(donnees.employeIds, decision);
    let enregistres = 0;
    for (const [etat, employeIds] of decision.parEtat) {
      enregistres += await insererPointagesManuels({ ...donnees, employeIds, etat }, utilisateur.id);
    }
    const etats = [...decision.parEtat.keys()];
    // Journal d'audit : qui, combien, quels états. Aucune donnée d'employé.
    console.info("Pointages manuels ajoutés", { utilisateurId: utilisateur.id, etats, employes: donnees.employeIds.length, enregistres });
    if (enregistres > 0) {
      await notifier("pointage", "creation", TEXTES_NOTIFICATIONS.libellePointages(etats.map((etat) => textes.etats[etat]).join(" / "), enregistres), CHEMIN_POINTAGES_MANUELS);
    }
    refresh();
    const bilan = bilanPointages(donnees.employeIds.length, enregistres);
    const annonce = etats.length === 1 && donnees.etat === ETAT_AUTOMATIQUE ? `${textes.etatEnregistre(textes.etats[etats[0]])} ` : "";
    return { succes: { message: `${annonce}${textes.cree(bilan.enregistres, bilan.doublons)} ${await resultatDuTest(donnees.horodatage, decision.parEtat)}`, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

export async function supprimerPointage(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  if (!(await peutAccederPage("pointages_manuels"))) return { message: textes.droits };

  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.erreurs.introuvable };
  try {
    const existait = await supprimerPointageManuel(id.data);
    refresh();
    if (!existait) return { message: textes.erreurs.introuvable };
    await notifier("pointage", "suppression", null, CHEMIN_POINTAGES_MANUELS);
  } catch (erreur) {
    journaliserEchec("de la suppression", erreur);
    return { message: textes.erreurs.echecSuppression };
  }
  return { succes: { message: textes.supprime, idSelectionne: null } };
}

/**
 * Journée d'un employé saisie d'un coup depuis le Détail jour : Entrée, Sortie (pause), Retour,
 * Sortie, cases vides ignorées. Tout ou rien : heures dans l'ordre, même journée de service et
 * séquence cohérente avec les pointages déjà là, sinon rien n'est enregistré (erreur sous la case).
 */
export async function saisirJourneePointages(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "pointages_manuels")) return { message: textes.droits };

  const validation = validerJourneePointages(formulaire, new Date());
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  const { donnees } = validation;

  try {
    if (!(await employesExistent([donnees.employeId]))) return { erreursChamps: { employeIds: textes.erreurs.employeIntrouvable } };
    const refus = await controlerJourneeEmploye(donnees.employeId, donnees.pointages);
    if (refus) return { erreursChamps: { [`heure-${donnees.pointages[refus.index].caseIndex}`]: textes.erreurs.sequence[refus.raison] } };
    const enregistres = await insererJourneeManuelle(donnees, utilisateur.id);
    console.info("Journée de pointages manuels ajoutée", { utilisateurId: utilisateur.id, saisis: donnees.pointages.length, enregistres });
    if (enregistres > 0) {
      await notifier("pointage", "creation", TEXTES_NOTIFICATIONS.libellePointages(`${textes.etats.entree} / ${textes.etats.sortie}`, 1), CHEMIN_POINTAGES_MANUELS);
    }
    refresh();
    return { succes: { message: textes.cree(enregistres, donnees.pointages.length - enregistres), idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}
