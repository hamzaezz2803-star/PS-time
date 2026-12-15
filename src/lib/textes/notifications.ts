/** Textes de la cloche de notifications : phrase de chaque action, libellés et états. */
import { NOTIFICATIONS_NON_LUES_MAX } from "@/lib/constantes";
import type { Notification } from "@/types";
import { AUTEUR_POINTAGE_MANUEL } from "./exceptions";

/** Nom de chaque élément, avec son article (« le site », « l'employé »...). */
const OBJETS: Record<Notification["objet"], { avec: string; sans: string }> = {
  site: { avec: "le site", sans: "un site" },
  departement: { avec: "l'unité", sans: "une unité" },
  niveau: { avec: "le niveau", sans: "un niveau" },
  poste: { avec: "le poste", sans: "un poste" },
  employe: { avec: "l'employé", sans: "un employé" },
  profil_horaire: { avec: "le profil horaire", sans: "un profil horaire" },
  rotation: { avec: "la rotation", sans: "une rotation" },
  groupe: { avec: "le groupe", sans: "un groupe" },
  affectation: { avec: "l'affectation", sans: "une affectation" },
  regle_horaire: { avec: "la règle horaire", sans: "une règle horaire" },
  horaire_dynamique: { avec: "les employés en horaire dynamique", sans: "les employés en horaire dynamique" },
  pointage: { avec: "le pointage", sans: "un pointage" },
  pointage_distance: { avec: "le pointage à distance", sans: "un pointage à distance" },
  pointage_badgeuse: { avec: "le pointage sur badgeuse", sans: "un pointage sur badgeuse" },
  evenement: { avec: "l'événement", sans: "un événement" },
  absence: { avec: "l'absence", sans: "une absence" },
  demande_conge: { avec: "la demande de congé", sans: "une demande de congé" },
  remplacement: { avec: "le remplacement", sans: "un remplacement" },
  demande_a_signer: { avec: "la demande à signer", sans: "une demande à signer" },
  reponse_demande: { avec: "la demande de congé", sans: "une demande de congé" },
  remplacement_recu: { avec: "le remplacement", sans: "un remplacement" },
  circuit: { avec: "le circuit de validation", sans: "un circuit de validation" },
  droit_conge: { avec: "le droit aux congés de", sans: "un droit aux congés" },
  compteur: { avec: "le compteur", sans: "un compteur" },
  utilisateur: { avec: "le compte", sans: "un compte" },
  mot_de_passe: { avec: "son mot de passe", sans: "son mot de passe" },
  apparence: { avec: "l'apparence de l'application", sans: "l'apparence de l'application" },
  entreprise: { avec: "les informations de l'entreprise", sans: "les informations de l'entreprise" },
  jour_ferie: { avec: "le jour férié", sans: "des jours fériés" },
};

const VERBES: Record<Notification["action"], string> = {
  creation: "a créé",
  modification: "a modifié",
  suppression: "a supprimé",
};

export const TEXTES_NOTIFICATIONS = {
  ouvrir: "Notifications",
  ouvrirNonLues: (nombre: number) => (nombre > NOTIFICATIONS_NON_LUES_MAX ? `Notifications, plus de ${NOTIFICATIONS_NON_LUES_MAX} non lues` : `Notifications, ${nombre} non lue${nombre > 1 ? "s" : ""}`),
  titre: "Notifications",
  nonLues: (nombre: number) =>
    nombre === 0 ? "Tout est lu" : nombre === 1 ? "1 nouvelle" : nombre > NOTIFICATIONS_NON_LUES_MAX ? `Plus de ${NOTIFICATIONS_NON_LUES_MAX} nouvelles` : `${nombre} nouvelles`,
  vide: "Aucune notification pour le moment.",
  vous: "Vous",
  ilYA: (minutes: number) => (minutes < 1 ? "à l'instant" : minutes < 60 ? `il y a ${minutes} min` : `il y a ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`),
  nouveau: "Nouveau",
  erreur: "Impossible de charger les notifications. Nouvel essai dans quelques secondes.",
  /** « Salma a créé le site « Usine » » ; pour un pointage, le libellé dit l'état et le nombre. */
  phrase: (notification: Pick<Notification, "action" | "objet" | "libelle">, auteur: string) => {
    if (notification.objet === "mot_de_passe") return `${auteur} a changé son mot de passe`;
    if (notification.objet === "absence" && notification.action === "creation") {
      return `${auteur} a saisi des absences${notification.libelle ? ` : ${notification.libelle}` : ""}`;
    }
    if (notification.objet === "droit_conge" && notification.action === "creation") {
      return `${auteur} a attribué des droits aux congés${notification.libelle ? ` : ${notification.libelle}` : ""}`;
    }
    // Auteur masqué dans la cloche (réunion du 01/12/2026) ; l'historique garde le vrai nom.
    if (notification.objet === "pointage" && notification.action === "creation") {
      return `Pointage manuel par ${AUTEUR_POINTAGE_MANUEL}${notification.libelle ? ` : ${notification.libelle}` : ""}`;
    }
    if (notification.objet === "pointage_distance" && notification.action === "creation") {
      return `${auteur} a pointé à distance${notification.libelle ? ` : ${notification.libelle}` : ""}`;
    }
    if (notification.objet === "pointage_badgeuse" && notification.action === "creation") {
      return `${auteur} a pointé sur la badgeuse${notification.libelle ? ` : ${notification.libelle}` : ""}`;
    }
    // Notifications personnelles : elles s'adressent au lecteur.
    const precision = notification.libelle ? ` : ${notification.libelle}` : "";
    if (notification.objet === "demande_a_signer") return `Demande de congé à signer${precision}`;
    if (notification.objet === "reponse_demande") return `Votre demande de congé est ${notification.action === "suppression" ? "refusée" : "validée"}${precision}`;
    if (notification.objet === "remplacement_recu") return `Vous remplacez ${auteur}${precision}`;
    const objet = OBJETS[notification.objet];
    return notification.libelle
      ? `${auteur} ${VERBES[notification.action]} ${objet.avec} « ${notification.libelle} »`
      : `${auteur} ${VERBES[notification.action]} ${objet.sans}`;
  },
  /** Libellé d'une saisie de pointages : « Entrée · 3 employés ». */
  libelleAbsences: (evenement: string, nombre: number) => `${evenement} · ${nombre} employé${nombre > 1 ? "s" : ""}`,
  libellePointages: (etat: string, nombre: number) => `${etat} · ${nombre} employé${nombre > 1 ? "s" : ""}`,
  /** Pointage à distance : « Entrée · depuis un téléphone · position et photo jointes ». */
  libellePointageDistance: (etat: string, appareil: string, aPosition: boolean, aPhoto: boolean) =>
    [etat, `depuis ${appareil}`, aPosition && aPhoto ? "position et photo jointes" : aPosition ? "position jointe" : aPhoto ? "photo jointe" : null]
      .filter(Boolean)
      .join(" · "),
  /** Passage sur une badgeuse : « Entrée à 08:05 · F22 ». */
  libellePointageBadgeuse: (etat: string, heure: string, moyen: string | null, badgeuse: string | null) => [`${etat} à ${heure}`, moyen, badgeuse].filter(Boolean).join(" · "),
  popUp: { recu: (heure: string) => `Reçu à ${heure}`, voir: "Voir le détail du jour", fermer: "Fermer cette notification" },
  /** Appareil avec son article, pour « depuis un téléphone ». */
  appareils: { pc: "un ordinateur", tablette: "une tablette", telephone: "un téléphone" } as Record<string, string>,
};
