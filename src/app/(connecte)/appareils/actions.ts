"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { tracer } from "@/lib/actions/notifier";
import { ACTIONS_BADGEUSE_PAR_MINUTE, CHEMIN_APPAREILS, RECHERCHES_BADGEUSES_PAR_MINUTE } from "@/lib/constantes";
import { lireEtatBadgeuse, rechercherBadgeuses, synchroniserBadgeuse } from "@/lib/donnees/badgeuses";
import { enregistrerBadgeusesTrouvees } from "@/lib/donnees/badgeuses-decouverte";
import { demanderEnvoiEmployes } from "@/lib/donnees/badgeuses-envois";
import { changerAutorisationBadgeuse, modifierFicheBadgeuse, supprimerBadgeusesParId, viderCommandes } from "@/lib/donnees/badgeuses-gestion";
import { demanderLecture } from "@/lib/donnees/badgeuses-identifiants";
import { chiffrerMotDePasseAppareil } from "@/lib/donnees/badgeuses-identifiants-appareil";
import { obtenirUtilisateurPourEspace } from "@/lib/donnees/session";
import type { EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import type { ReseauLocal } from "@/lib/metier/badgeuses/reseau";
import { creerLimiteur } from "@/lib/metier/limiteur";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { schemaAdresseBadgeuse, validerFicheBadgeuse } from "@/lib/validation/badgeuses";
import type { EtatFormulaire, Resultat } from "@/types";

const { recherche, messages, droits, connues } = TEXTES_APPAREILS;
const schemaIds = z.array(z.uuid()).min(1).max(200);
const libelleBadgeuse = ({ code, libelle, modele, numeroSerie }: { code: string | null; libelle: string | null; modele: string | null; numeroSerie: string }) => [code, libelle ?? modele, `n° ${numeroSerie}`].filter(Boolean).join(" · ");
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
    // Badgeuses trouvées ajoutées « À autoriser » au tableau (adresse IP jamais saisie à la main).
    const { ajoutees, deplacees } = await enregistrerBadgeusesTrouvees(resultat.badgeuses);
    // Toujours : une badgeuse déjà connue qui vient de répondre repasse « En ligne ».
    refresh();
    console.info("Recherche de badgeuses", { identifiant: utilisateur.identifiant, reseaux: resultat.reseaux.length, trouvees: resultat.badgeuses.length, ajoutees, deplacees });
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
  if (!lue.success) return { ok: false, erreur: connues.adresse.refus.invalide };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { ok: false, erreur: messages.tropRapide };
  return { ok: true, donnees: await lireEtatBadgeuse(lue.data) };
}

export async function synchroniserUneBadgeuse(adresse: unknown): Promise<Resultat<{ etat: EtatBadgeuse; message: string; reussi: boolean }>> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { ok: false, erreur: droits };
  const lue = schemaAdresseBadgeuse.safeParse(adresse);
  if (!lue.success) return { ok: false, erreur: connues.adresse.refus.invalide };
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
  await tracer(choix.data.estAutorisee ? "creation" : "suppression", "badgeuse", libelleBadgeuse(badgeuse), CHEMIN_APPAREILS);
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
  const { nombre, refuses, badgeuse, direct } = resultat.donnees;
  refresh();
  await tracer("export", "badgeuse", connues.envoi.historique(badgeuse, nombre), CHEMIN_APPAREILS);
  const precisions = [refuses.length > 0 && connues.envoi.sansNumero(refuses), direct && direct.echecs.length > 0 && connues.envoi.refusesParAppareil(direct.echecs)].filter(Boolean);
  // Hikvision : l'envoi est déjà fait ; ZKTeco : la badgeuse viendra chercher les employés.
  const resume = direct ? connues.envoi.envoyes(nombre - direct.echecs.length) : connues.envoi.demande(nombre);
  return { succes: { message: [resume, ...precisions].join(" "), idSelectionne: choix.data } };
}

/** Fait relire les personnes, badges et empreintes d'une badgeuse. */
export async function relireBadgeuse(id: unknown): Promise<EtatFormulaire> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { message: droits };
  const choix = z.uuid().safeParse(id);
  if (!choix.success) return { message: connues.introuvable };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { message: messages.tropRapide };
  try {
    const resultat = await demanderLecture(choix.data);
    return resultat.ok ? { succes: { message: resultat.donnees === "faite" ? connues.lectureFaite : connues.lectureDemandee, idSelectionne: choix.data } } : { message: resultat.erreur };
  } catch (erreur) {
    return echec("de la lecture d'une badgeuse", erreur);
  }
}

/** Abandonne les commandes que les badgeuses n'ont pas encore traitées. */
export async function effacerCommandes(ids: unknown): Promise<EtatFormulaire> {
  if (!(await verifierAcces())) return { message: droits };
  const choix = schemaIds.safeParse(ids);
  if (!choix.success) return { message: connues.introuvable };
  try {
    await viderCommandes(choix.data);
  } catch (erreur) {
    return echec("de l'abandon des commandes", erreur);
  }
  refresh();
  await tracer("modification", "badgeuse", connues.commandesEffacees, CHEMIN_APPAREILS);
  return { succes: { message: connues.commandesEffacees, idSelectionne: choix.data[0] } };
}

/** Retire des badgeuses de la liste ; leurs pointages restent. */
export async function supprimerBadgeuses(ids: unknown): Promise<EtatFormulaire> {
  if (!(await verifierAcces())) return { message: droits };
  const choix = schemaIds.safeParse(ids);
  if (!choix.success) return { message: connues.introuvable };
  let retirees;
  try {
    retirees = await supprimerBadgeusesParId(choix.data);
  } catch (erreur) {
    return echec("de la suppression d'une badgeuse", erreur);
  }
  refresh();
  if (retirees.length === 0) return { message: connues.introuvable };
  for (const badgeuse of retirees) await tracer("suppression", "badgeuse", libelleBadgeuse(badgeuse), CHEMIN_APPAREILS);
  return { succes: { message: connues.suppression.faite(retirees.length), idSelectionne: choix.data[0] } };
}

/** Modifie la fiche d'une badgeuse (code, libellé, zone) et, s'il change, lui demande sa nouvelle adresse IP. */
export async function modifierBadgeuse(_etat: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const utilisateur = await verifierAcces();
  if (!utilisateur) return { message: droits };
  const id = z.uuid().safeParse(formulaire.get("id"));
  if (!id.success) return { message: connues.introuvable };
  const fiche = validerFicheBadgeuse(formulaire);
  if (!fiche.ok) return { erreursChamps: fiche.erreursChamps };
  if (!limiteActions.autoriser(utilisateur.identifiant, Date.now())) return { message: messages.tropRapide };
  let resultat;
  try {
    const { motDePasseAppareil, ...reste } = fiche.donnees;
    // Chiffré dès réception : le mot de passe en clair ne va pas plus loin que cette action.
    resultat = await modifierFicheBadgeuse(id.data, { ...reste, motDePasseChiffre: motDePasseAppareil === undefined ? undefined : chiffrerMotDePasseAppareil(motDePasseAppareil) });
  } catch (erreur) {
    return echec("de la modification d'une badgeuse", erreur);
  }
  if (!resultat.ok) return resultat.champ ? { erreursChamps: { [resultat.champ]: resultat.erreur } } : { message: resultat.erreur };
  refresh();
  const { badgeuse, ancienneAdresse, identifiantsModifies } = resultat;
  const nom = libelleBadgeuse(badgeuse);
  if (identifiantsModifies) await tracer("modification", "badgeuse", connues.fiche.historiqueIdentifiants(nom), CHEMIN_APPAREILS);
  await tracer("modification", "badgeuse", ancienneAdresse ? connues.adresse.historique(nom, ancienneAdresse, fiche.donnees.adresse) : nom, CHEMIN_APPAREILS);
  return { succes: { message: ancienneAdresse ? connues.adresse.demandee(fiche.donnees.adresse) : connues.fiche.modifiee, idSelectionne: id.data } };
}

function echec(operation: string, erreur: unknown): EtatFormulaire {
  console.error(`Échec ${operation}`, { type: erreur instanceof Error ? erreur.name : "inconnu" });
  return { message: messages.echec };
}
