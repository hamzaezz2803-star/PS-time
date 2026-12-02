"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_PLANNING_VUE } from "@/lib/constantes";
import { estJourValide } from "@/lib/donnees/compteurs-calcul";
import { affecterEvenementAuJour, retirerJustification } from "@/lib/donnees/justifications";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { formaterJour } from "@/lib/formats";
import { TEXTES_PLANNING } from "@/lib/textes/planning";

const textes = TEXTES_PLANNING.affectation;
const demandeAffectation = z.object({ employeId: z.uuid(), evenementId: z.uuid(), jour: z.string().refine(estJourValide) });
const demandeRetrait = z.object({ saisieId: z.uuid() });

export type ResultatActionPlanning = { ok: boolean; message: string };

const lienPlanning = (employeId: string, jour: string) => `${CHEMIN_PLANNING_VUE("mensuel")}?par=employe&employe=${employeId}&mois=${jour.slice(0, 7)}`;

/**
 * Affecte un événement de la barre du Planning à une journée d'un employé (spécification du
 * 02/12/2026) : la journée en prend l'effet. Réservé au super administrateur, revérifié ici.
 */
export async function affecterEvenementJour(entree: unknown): Promise<ResultatActionPlanning> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return { ok: false, message: textes.erreurs.droits };
  const validation = demandeAffectation.safeParse(entree);
  if (!validation.success) return { ok: false, message: textes.erreurs.donnees };
  const { employeId, evenementId, jour } = validation.data;

  try {
    const resultat = await affecterEvenementAuJour({ employeId, evenementId, jour, saisiPar: utilisateur.id });
    if (!resultat.ok) {
      if (resultat.erreur === "evenement") refresh();
      return { ok: false, message: textes.erreurs[resultat.erreur] };
    }
    // Journal d'audit sans donnée d'employé : qui, quel événement, quel jour.
    console.info("Événement affecté depuis le planning", { utilisateurId: utilisateur.id, evenementId, jour });
    await notifier("absence", "creation", textes.libelleNotification(resultat.code, resultat.employeNom, formaterJour(jour)), lienPlanning(employeId, jour));
    refresh();
    return { ok: true, message: textes.affecte(resultat.evenementNom, resultat.employeNom, formaterJour(jour)) };
  } catch (erreur) {
    console.error("Échec de l'affectation d'un événement", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, message: textes.erreurs.echec };
  }
}

/** Retire un événement affecté depuis le Planning : la journée reprend son statut calculé. */
export async function retirerEvenementJour(entree: unknown): Promise<ResultatActionPlanning> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return { ok: false, message: textes.erreurs.droits };
  const validation = demandeRetrait.safeParse(entree);
  if (!validation.success) return { ok: false, message: textes.erreurs.donnees };

  try {
    const retiree = await retirerJustification(validation.data.saisieId);
    if (!retiree) {
      refresh();
      return { ok: false, message: textes.erreurs.introuvable };
    }
    console.info("Événement retiré du planning", { utilisateurId: utilisateur.id, saisieId: validation.data.saisieId });
    await notifier("absence", "suppression", textes.libelleNotification(retiree.code, retiree.employeNom, formaterJour(retiree.jour)), lienPlanning(retiree.employeId, retiree.jour));
    refresh();
    return { ok: true, message: textes.retire(retiree.code, formaterJour(retiree.jour)) };
  } catch (erreur) {
    console.error("Échec du retrait d'un événement", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, message: textes.erreurs.echec };
  }
}
