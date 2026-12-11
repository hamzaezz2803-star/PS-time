"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_DEMANDES_CONGES, CHEMIN_VALIDATION_DEMANDES } from "@/lib/constantes";
import { annulerDemande, creerDemande, deciderDemande } from "@/lib/donnees/demandes-conges";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { peutValiderDesDemandes } from "@/lib/metier/demandes-conges";
import { peutAcceder } from "@/lib/metier/droits";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import { validerDecision, validerDemande } from "@/lib/validation/demande-conge";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();

export type ResultatDecisionDemande = { ok: boolean; message: string };

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'une demande de congé`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** Nouvelle demande de congé, pour un employé, en attente du niveau 1. */
export async function creerDemandeConge(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  // Droits et auteur lus dans la session, jamais dans le formulaire.
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "demandes_conges")) return { message: textes.droits };
  const validation = validerDemande(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  const { donnees } = validation;

  try {
    const resultat = await creerDemande(donnees, utilisateur.id);
    if (!resultat.ok) {
      const erreurs = {
        employe: { employeId: textes.erreurs.employeIntrouvable },
        evenement: { evenementId: textes.erreurs.evenementIntrouvable },
        chevauchement: { au: textes.erreurs.chevauchement },
        solde_insuffisant: { au: textes.erreurs.soldeInsuffisant },
      } satisfies Record<typeof resultat.erreur, Record<string, string>>;
      return { erreursChamps: erreurs[resultat.erreur] };
    }
    console.info("Demande de congé créée", { utilisateurId: utilisateur.id, debut: donnees.debut, fin: donnees.fin });
    await notifier("demande_conge", "creation", textes.libelleNotification(resultat.code, resultat.employeNom, donnees.debut, donnees.fin), CHEMIN_DEMANDES_CONGES);
    refresh();
    return { succes: { message: textes.cree, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

/** Annule une demande encore en attente (fenêtre de suppression commune). */
export async function annulerDemandeConge(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutAcceder(utilisateur, "demandes_conges")) return { message: textes.droits };
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.erreurs.introuvable };
  try {
    const resultat = await annulerDemande(id.data);
    refresh();
    if (!resultat.ok) return { message: resultat.erreur === "introuvable" ? textes.erreurs.introuvable : textes.erreurs.nonAnnulable };
    console.info("Demande de congé annulée", { utilisateurId: utilisateur.id });
    await notifier("demande_conge", "suppression", null, CHEMIN_DEMANDES_CONGES);
    return { succes: { message: textes.supprime, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'annulation", erreur);
    return { message: textes.erreurs.echec };
  }
}

/**
 * Accord ou refus d'un validateur, au niveau que la demande attend. Le niveau est revérifié
 * d'après les pages du compte (session) ; accordée au niveau 3, la demande devient une saisie.
 */
export async function deciderDemandeConge(entree: unknown): Promise<ResultatDecisionDemande> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!peutValiderDesDemandes(utilisateur)) return { ok: false, message: textes.droitsValidation };
  const validation = validerDecision(entree);
  if (!validation.ok) return { ok: false, message: validation.erreur };
  const { donnees } = validation;

  try {
    const resultat = await deciderDemande(donnees, utilisateur);
    if (!resultat.ok) {
      const messages = {
        introuvable: textes.erreurs.introuvable,
        deja_traitee: textes.erreurs.dejaTraitee,
        niveau_interdit: textes.erreurs.niveauInterdit,
        chevauchement: textes.erreurs.chevauchement,
        solde_insuffisant: textes.erreurs.soldeInsuffisant,
        evenement: textes.erreurs.evenementIntrouvable,
      } satisfies Record<typeof resultat.erreur, string>;
      if (resultat.erreur === "introuvable" || resultat.erreur === "deja_traitee") refresh();
      return { ok: false, message: messages[resultat.erreur] };
    }
    console.info("Décision sur une demande de congé", { utilisateurId: utilisateur.id, niveau: resultat.niveau, decision: donnees.decision });
    await notifier("demande_conge", "modification", textes.libelleNotification(resultat.code, resultat.employeNom, resultat.debut, resultat.fin), CHEMIN_VALIDATION_DEMANDES);
    refresh();
    return { ok: true, message: donnees.decision === "refusee" ? textes.refusee : textes.accordee(resultat.niveau) };
  } catch (erreur) {
    journaliserEchec("de la décision", erreur);
    return { ok: false, message: textes.erreurs.echec };
  }
}
