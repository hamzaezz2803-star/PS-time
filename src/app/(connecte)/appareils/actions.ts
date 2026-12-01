"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { tracer } from "@/lib/actions/notifier";
import { ACTIONS_BADGEUSE_PAR_MINUTE, CHEMIN_APPAREILS, RECHERCHES_BADGEUSES_PAR_MINUTE } from "@/lib/constantes";
import { lireEtatBadgeuse, rechercherBadgeuses, synchroniserBadgeuse } from "@/lib/donnees/badgeuses";
import { demanderEnvoiEmployes } from "@/lib/donnees/badgeuses-envois";
import { changerAutorisationBadgeuse } from "@/lib/donnees/badgeuses-adms";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import type { EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import type { ReseauLocal } from "@/lib/metier/badgeuses/reseau";
import { creerLimiteur } from "@/lib/metier/limiteur";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { schemaAdresseBadgeuse } from "@/lib/validation/badgeuses";
import type { EtatFormulaire, Resultat } from "@/types";

const { recherche, ajout, messages, droits, connues } = TEXTES_APPAREILS;
const schemaAutorisation = z.object({ id: z.uuid(), estAutorisee: z.boolean() });
// Une recherche parcourt tout le réseau : peu par minute, pour toute l'installation.
const limiteRecherches = creerLimiteur(RECHERCHES_BADGEUSES_PAR_MINUTE, 60_000);
const limiteActions = creerLimiteur(ACTIONS_BADGEUSE_PAR_MINUTE, 60_000);

/** Super administrateur seulement : vérifié dans chaque action, jamais seulement dans la page. */
async function verifierAcces(): Promise<{ identifiant: string } | null> {
  const utilisateur = await obtenirUtilisateurPourEspace();
  return utilisateur.estSuperAdmin ? { identifiant: utilisateur.identifiant } : null;
}

export async function rechercherBadgeusesDuReseau(): Promise<Resultat<{ reseaux: ReseauLocal[]; badgeuses: EtatBadgeuse[] }>> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { ok: false, erreur: droits };
  if (!limiteRecherches.autoriser("installation", Date.now())) return { ok: false, erreur: recherche.tropRapide };
  try {
    const resultat = await rechercherBadgeuses();
    console.info("Recherche de badgeuses", { identifiant: utilisateur.identifiant, reseaux: resultat.reseaux.length, trouvees: resultat.badgeuses.length });
    return { ok: true, donnees: resultat };
  } catch (erreur) {
    console.error("Échec de la recherche de badgeuses", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, erreur: recherche.echec };
  }
}

export async function verifierBadgeuse(adresse: unknown): Promise<Resultat<EtatBadgeuse>> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { ok: false, erreur: droits };
  const lue = schemaAdresseBadgeuse.safeParse(adresse);
  if (!lue.success) return { ok: false, erreur: ajout.invalide };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { ok: false, erreur: messages.tropRapide };
  return { ok: true, donnees: await lireEtatBadgeuse(lue.data) };
}

export async function synchroniserUneBadgeuse(adresse: unknown): Promise<Resultat<{ etat: EtatBadgeuse; message: string; reussi: boolean }>> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { ok: false, erreur: droits };
  const lue = schemaAdresseBadgeuse.safeParse(adresse);
  if (!lue.success) return { ok: false, erreur: ajout.invalide };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { ok: false, erreur: messages.tropRapide };

  const { etat, heureReglee } = await synchroniserBadgeuse(lue.data);
  if (etat.statut !== "en_ligne") return { ok: true, donnees: { etat, reussi: false, message: TEXTES_APPAREILS.explicationsStatut[etat.statut] || messages.echecSynchro } };
  if (!heureReglee) return { ok: true, donnees: { etat, reussi: false, message: messages.heureRefusee } };

  console.info("Badgeuse synchronisée", { identifiant: utilisateur.identifiant, adresse: etat.adresse });
  await tracer("modification", "badgeuse", TEXTES_APPAREILS.historique(etat.adresse, etat.numeroSerie), CHEMIN_APPAREILS);
  const heure = etat.heureAppareil ? TEXTES_APPAREILS.heureLisible(etat.heureAppareil) : "";
  return { ok: true, donnees: { etat, reussi: true, message: messages.synchronisee(heure) } };
}

/** Autorise ou non une badgeuse à envoyer des pointages. */
export async function changerAutorisation(id: unknown, estAutorisee: unknown): Promise<EtatFormulaire> {
  if (!(await verifierAcces())) return { message: droits };
  const choix = schemaAutorisation.safeParse({ id, estAutorisee });
  if (!choix.success) return { message: connues.introuvable };
  let badgeuse;
  try {
    badgeuse = await changerAutorisationBadgeuse(choix.data.id, choix.data.estAutorisee);
  } catch (erreur) {
    console.error("Échec de l'autorisation d'une badgeuse", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { message: messages.echec };
  }
  refresh();
  if (!badgeuse) return { message: connues.introuvable };
  const libelle = [badgeuse.modele, `n° ${badgeuse.numeroSerie}`].filter(Boolean).join(" · ");
  await tracer(choix.data.estAutorisee ? "creation" : "suppression", "badgeuse", libelle, CHEMIN_APPAREILS);
  return { succes: { message: choix.data.estAutorisee ? connues.autorisee : connues.retiree, idSelectionne: choix.data.id } };
}

/** Demande l'envoi de tous les employés en poste à une badgeuse autorisée, qui vient les chercher. */
export async function envoyerEmployes(id: unknown): Promise<EtatFormulaire> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { message: droits };
  const choix = z.uuid().safeParse(id);
  if (!choix.success) return { message: connues.introuvable };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { message: messages.tropRapide };
  let resultat;
  try {
    resultat = await demanderEnvoiEmployes(choix.data);
  } catch (erreur) {
    console.error("Échec de l'envoi des employés à une badgeuse", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { message: messages.echec };
  }
  if (!resultat.ok) return { message: resultat.erreur };
  const { nombre, refuses, badgeuse } = resultat.donnees;
  refresh();
  await tracer("export", "badgeuse", connues.envoi.historique(badgeuse, nombre), CHEMIN_APPAREILS);
  const precision = refuses.length > 0 ? ` ${connues.envoi.sansNumero(refuses)}` : "";
  return { succes: { message: `${connues.envoi.demande(nombre)}${precision}`, idSelectionne: choix.data } };
}
