"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { notifier } from "@/lib/actions/notifier";
import { CHEMIN_PLANNING_VUE } from "@/lib/constantes";
import { estJourValide } from "@/lib/donnees/compteurs-calcul";
import { deplacerSaisieEvenement } from "@/lib/donnees/deplacement-evenements";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import { formaterJour } from "@/lib/formats";
import { TEXTES_PLANNING } from "@/lib/textes/planning";

const textes = TEXTES_PLANNING.deplacement;
const jour = z.string().refine(estJourValide);
const demande = z.object({ saisieId: z.uuid(), depuis: jour, vers: jour });

export type ResultatDeplacementPlanning = { ok: true; message: string } | { ok: false; message: string };

const periodeLisible = (periode: { debut: string; fin: string }) => textes.periode(formaterJour(periode.debut), formaterJour(periode.fin));

/**
 * Déplace toute une saisie d'événement par glisser-déposer dans le Planning (réunion du
 * 01/12/2026). Réservé au super administrateur, vérifié ici quel que soit l'écran.
 */
export async function deplacerEvenementPlanning(entree: unknown): Promise<ResultatDeplacementPlanning> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  if (!utilisateur.estSuperAdmin) return { ok: false, message: textes.erreurs.droits };
  const validation = demande.safeParse(entree);
  if (!validation.success) return { ok: false, message: textes.erreurs.dates };
  const { saisieId, depuis, vers } = validation.data;

  try {
    const resultat = await deplacerSaisieEvenement(saisieId, depuis, vers);
    if (!resultat.ok) {
      if (resultat.erreur === "introuvable") refresh();
      return { ok: false, message: textes.erreurs[resultat.erreur] };
    }
    // Journal d'audit sans donnée d'employé : qui, quelle saisie, de combien.
    console.info("Événement déplacé dans le planning", { utilisateurId: utilisateur.id, saisieId, avant: resultat.avant.debut, apres: resultat.apres.debut });
    const lien = `${CHEMIN_PLANNING_VUE("mensuel")}?par=employe&employe=${resultat.employeId}&mois=${resultat.apres.debut.slice(0, 7)}`;
    await notifier("absence", "modification", textes.libelleNotification(resultat.code, resultat.employeNom, periodeLisible(resultat.apres)), lien);
    refresh();
    return { ok: true, message: textes.reussi(resultat.evenementNom, periodeLisible(resultat.apres)) };
  } catch (erreur) {
    console.error("Échec du déplacement d'un événement", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, message: textes.erreurs.echec };
  }
}
