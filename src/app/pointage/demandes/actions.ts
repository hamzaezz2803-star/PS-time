"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { prevenirSignataires } from "@/lib/actions/notifier-demandes";
import { CHEMIN_DEMANDES_CONGES, DEMANDES_EMPLOYE_PAR_MINUTE, FUSEAU_HORAIRE } from "@/lib/constantes";
import { annulerDemande, creerDemande } from "@/lib/donnees/demandes-conges";
import { obtenirEmployeConnecte } from "@/lib/donnees/session";
import { jourDansFuseau } from "@/lib/metier/dates";
import { creerLimiteur } from "@/lib/metier/limiteur";
import { TEXTES_DEMANDES as textes } from "@/lib/textes/demandes-conges";
import { validerDemande } from "@/lib/validation/demande-conge";
import type { EtatFormulaire } from "@/types";

const identifiant = z.uuid();
const limiteParEmploye = creerLimiteur(DEMANDES_EMPLOYE_PAR_MINUTE, 60_000);

function journaliserEchec(operation: string, erreur: unknown) {
  console.error(`Échec ${operation} d'une demande de congé par l'employé`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
}

/** L'employé connecté demande pour lui-même : son identité vient de la session, jamais du formulaire. */
export async function envoyerMaDemande(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirEmployeConnecte();
  formulaire.set("employeId", utilisateur.employeId);
  const validation = validerDemande(formulaire);
  if (!validation.ok) return { erreursChamps: validation.erreursChamps };
  const { donnees } = validation;
  if (donnees.debut < jourDansFuseau(new Date(), FUSEAU_HORAIRE)) return { erreursChamps: { du: textes.mesDemandes.erreurs.passe } };
  if (!limiteParEmploye.autoriser(utilisateur.employeId, Date.now())) return { message: textes.mesDemandes.erreurs.tropRapide };

  try {
    const resultat = await creerDemande(donnees, utilisateur.id, true);
    if (!resultat.ok) {
      const erreurs = {
        employe: { evenementId: textes.erreurs.donnees },
        evenement: { evenementId: textes.erreurs.evenementIntrouvable },
        chevauchement: { au: textes.mesDemandes.erreurs.chevauchement },
        solde_insuffisant: { au: textes.mesDemandes.erreurs.soldeInsuffisant },
      } satisfies Record<typeof resultat.erreur, Record<string, string>>;
      return { erreursChamps: erreurs[resultat.erreur] };
    }
    console.info("Demande de congé envoyée par l'employé", { utilisateurId: utilisateur.id, debut: donnees.debut, fin: donnees.fin });
    const libelle = textes.libelleNotification(resultat.code, resultat.employeNom, donnees.debut, donnees.fin);
    await Promise.all([notifier("demande_conge", "creation", libelle, CHEMIN_DEMANDES_CONGES), prevenirSignataires(resultat.id, libelle, utilisateur)]);
    refresh();
    return { succes: { message: textes.cree, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'enregistrement", erreur);
    return { message: textes.erreurs.echec };
  }
}

/** Annule une de ses demandes encore en attente (celle d'un autre employé est introuvable). */
export async function annulerMaDemande(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await obtenirEmployeConnecte();
  const id = identifiant.safeParse(formulaire.get("id"));
  if (!id.success) return { message: textes.erreurs.introuvable };
  try {
    const resultat = await annulerDemande(id.data, utilisateur.employeId);
    refresh();
    if (!resultat.ok) return { message: resultat.erreur === "introuvable" ? textes.erreurs.introuvable : textes.erreurs.nonAnnulable };
    console.info("Demande de congé annulée par l'employé", { utilisateurId: utilisateur.id });
    await notifier("demande_conge", "suppression", utilisateur.nom, CHEMIN_DEMANDES_CONGES);
    return { succes: { message: textes.supprime, idSelectionne: null } };
  } catch (erreur) {
    journaliserEchec("de l'annulation", erreur);
    return { message: textes.erreurs.echec };
  }
}
