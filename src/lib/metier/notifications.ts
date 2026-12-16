/**
 * Notifications : à quel module et à quelle page appartient chaque objet, et qui peut les voir.
 * Fonctions pures, testées dans notifications.test.ts.
 */
import { peutAcceder, type Droits, type Module, type Page } from "./droits.ts";

export const ACTIONS_NOTIFICATION = ["creation", "modification", "suppression"] as const;
export type ActionNotification = (typeof ACTIONS_NOTIFICATION)[number];

/** Les modules, plus « administration » (comptes et mots de passe : super administrateur seulement). */
export type ModuleNotification = Module | "administration";

/** Module de chaque type d'élément notifié. */
export const MODULE_DE_L_OBJET = {
  site: "personnel",
  departement: "personnel",
  niveau: "personnel",
  poste: "personnel",
  employe: "personnel",
  profil_horaire: "planning",
  rotation: "planning",
  groupe: "planning",
  affectation: "planning",
  regle_horaire: "planning",
  horaire_dynamique: "planning",
  pointage: "presence",
  // Pointage fait par l'employé depuis son appareil (Mon pointage).
  pointage_distance: "presence",
  // Passage d'un employé sur une badgeuse reliée (ADMS).
  pointage_badgeuse: "presence",
  evenement: "presence",
  absence: "presence",
  demande_conge: "presence",
  circuit: "presence",
  remplacement: "presence",
  demande_a_signer: "presence",
  reponse_demande: "presence",
  remplacement_recu: "presence",
  droit_conge: "presence",
  compteur: "presence",
  utilisateur: "administration",
  mot_de_passe: "administration",
  apparence: "administration",
  entreprise: "administration",
  jour_ferie: "administration",
} as const satisfies Record<string, ModuleNotification>;

export type ObjetNotification = keyof typeof MODULE_DE_L_OBJET;

/** Objets adressés à un seul compte : jamais montrés aux autres, même à un super administrateur. */
export const OBJETS_PERSONNELS = ["demande_a_signer", "reponse_demande", "remplacement_recu"] as const satisfies readonly ObjetNotification[];
export type ObjetPersonnel = (typeof OBJETS_PERSONNELS)[number];

export const estObjetNotification = (valeur: string): valeur is ObjetNotification => valeur in MODULE_DE_L_OBJET;
export const estActionNotification = (valeur: string): valeur is ActionNotification =>
  (ACTIONS_NOTIFICATION as readonly string[]).includes(valeur);

/** Page qui donne le droit de voir chaque objet (absente : administration, super administrateur seulement). */
const PAGE_DE_L_OBJET: Record<ObjetNotification, Page | null> = {
  site: "sites",
  departement: "departements",
  niveau: "departements",
  poste: "postes",
  employe: "personnes",
  profil_horaire: "profils_horaires",
  rotation: "rotations",
  groupe: "groupes",
  affectation: "affectations",
  regle_horaire: "horaire_dynamique",
  horaire_dynamique: "horaire_dynamique",
  pointage: "pointages_manuels",
  // Vu là où le pointage s'affiche, avec sa position et sa photo.
  pointage_distance: "detail_jour",
  pointage_badgeuse: "detail_jour",
  evenement: "evenements",
  absence: "absences",
  demande_conge: "demandes_conges",
  circuit: "circuits_validation",
  remplacement: "circuits_validation",
  demande_a_signer: null,
  reponse_demande: null,
  remplacement_recu: null,
  droit_conge: "droits_conges",
  compteur: "compteurs",
  utilisateur: null,
  mot_de_passe: null,
  apparence: null,
  entreprise: null,
  jour_ferie: null,
};

/** Objets dont ce compte voit les notifications : ceux de ses pages, plus l'administration pour un super administrateur. */
export function objetsNotifications(droits: Droits): ObjetNotification[] {
  return (Object.keys(PAGE_DE_L_OBJET) as ObjetNotification[]).filter((objet) => {
    if ((OBJETS_PERSONNELS as readonly string[]).includes(objet)) return false;
    const page = PAGE_DE_L_OBJET[objet];
    return page ? peutAcceder(droits, page) : droits.estSuperAdmin;
  });
}

/** Pointages d'employés (badgeuse ou à distance) arrivés depuis la lecture précédente ; aucun à la première lecture. */
export function nouveauxPointages<T extends { id: string; objet: ObjetNotification }>(notifications: readonly T[], connues: ReadonlySet<string> | null): T[] {
  if (!connues) return [];
  return notifications.filter((notification) => !connues.has(notification.id) && (notification.objet === "pointage_badgeuse" || notification.objet === "pointage_distance"));
}
