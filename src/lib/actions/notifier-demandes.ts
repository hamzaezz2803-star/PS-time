import "server-only";

import { CHEMIN_MES_DEMANDES, CHEMIN_VALIDATION_DEMANDES } from "@/lib/constantes";
import { compteDeLEmploye } from "@/lib/donnees/comptes-employes";
import { enregistrerNotification } from "@/lib/donnees/notifications";
import { lireAttenteDeSignature } from "@/lib/donnees/signatures-demandes";
import type { ActionNotification, ObjetPersonnel } from "@/lib/metier/notifications";
import { journaliserEchec } from "./notifier-badgeuse";

type Auteur = { id: string; nom: string };

/** Notification personnelle à chacun de ces comptes ; un échec est journalisé mais n'annule jamais l'action. */
async function prevenir(objet: ObjetPersonnel, action: ActionNotification, libelle: string, lien: string, auteur: Auteur, lireDestinataires: () => Promise<string[]>): Promise<void> {
  try {
    const destinataires = await lireDestinataires();
    if (destinataires.length > 0) await enregistrerNotification({ objet, action, libelle, lien, auteur: { id: auteur.id, nom: auteur.nom }, destinataires });
  } catch (erreur) {
    journaliserEchec("d'une notification personnelle", erreur);
  }
}

/** Prévient ceux qui peuvent signer l'étape que la demande attend maintenant. */
export const prevenirSignataires = (demandeId: string, libelle: string, auteur: Auteur) =>
  prevenir("demande_a_signer", "creation", libelle, CHEMIN_VALIDATION_DEMANDES, auteur, () => lireAttenteDeSignature(demandeId));

/** Prévient l'employé, s'il a un compte, que sa demande est validée ou refusée. */
export const prevenirEmploye = (employeId: string, estValidee: boolean, libelle: string, auteur: Auteur) =>
  prevenir("reponse_demande", estValidee ? "modification" : "suppression", libelle, CHEMIN_MES_DEMANDES, auteur, () => compteDeLEmploye(employeId));

/** Prévient le remplaçant choisi, avec les jours. */
export const prevenirRemplacant = (remplacantId: string, periode: string, auteur: Auteur) =>
  prevenir("remplacement_recu", "creation", periode, CHEMIN_VALIDATION_DEMANDES, auteur, async () => [remplacantId]);
