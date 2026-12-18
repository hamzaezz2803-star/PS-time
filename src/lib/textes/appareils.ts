/** Textes de la partie Appareils (badgeuses). */
import type { RefusAdresse } from "@/lib/metier/badgeuses/adresse";
import type { EtatHeure, MarqueDetectee, StatutBadgeuse } from "@/lib/metier/badgeuses/etat";

const pluriel = (nombre: number, mot: string) => `${nombre.toLocaleString("fr-FR")} ${mot}${nombre > 1 ? "s" : ""}`;

/** « 2026-11-27 08:05:42 » devient « 27/11/2026 à 08:05:42 ». */
const heureLisible = (texte: string) => {
  const [jour, heure] = texte.split(" ");
  const [annee, mois, j] = jour.split("-");
  return `${j}/${mois}/${annee} à ${heure}`;
};

function dureeEcart(secondes: number): string {
  const valeur = Math.abs(secondes);
  if (valeur < 60) return pluriel(valeur, "seconde");
  if (valeur < 3600) return pluriel(Math.round(valeur / 60), "minute");
  if (valeur < 86_400) return pluriel(Math.round(valeur / 3600), "heure");
  return pluriel(Math.round(valeur / 86_400), "jour");
}

export const TEXTES_APPAREILS = {
  titrePage: "Badgeuses",
  chargement: "Chargement des badgeuses...",
  droits: "Cette page est réservée au super administrateur.",

  recherche: {
    bouton: "Rechercher les badgeuses",
    enCours: "Recherche sur le réseau...",
    enCoursDetail: "Chaque adresse du réseau est essayée. Cela prend quelques secondes.",
    resultat: (nombre: number) => (nombre === 0 ? "Aucune badgeuse trouvée." : `${pluriel(nombre, "badgeuse")} trouvée${nombre > 1 ? "s" : ""}.`),
    impossible: "Le serveur n'est relié à aucun réseau privé (10.x, 172.16 à 31.x, 192.168.x) : la recherche est impossible.",
    tropRapide: "Trop de recherches à la suite. Patientez une minute.",
    echec: "La recherche a échoué. Réessayez dans un instant.",
    derniere: (heure: string) => `Dernière recherche à ${heure}`,
  },

  vide: {
    avant: "Lancez une recherche pour voir les badgeuses",
    avantDetail: "Branchez la badgeuse sur le même réseau que le serveur, allumez-la, puis lancez la recherche.",
    apres: "Aucune badgeuse n'a répondu",
    conseils: [
      "La badgeuse est allumée et reliée par câble ou Wi-Fi au même réseau que le serveur.",
      "Dans son menu Communication, l'adresse IP est du même réseau et le port est 4370.",
      "Le pare-feu du serveur laisse sortir les connexions vers le port 4370.",
    ],
  },

  liste: {
    titre: "Badgeuses détectées sur le réseau",
    sansNom: "Badgeuse ZKTeco",
    adresse: "Adresse IP",
    numeroSerie: "N° de série",
    version: "Version",
    heure: "Heure de l'appareil",
    utilisateurs: "Utilisateurs enregistrés",
    pointages: "Pointages en mémoire",
    nonLu: "Non lu",
    verifieLe: (heure: string) => `Vérifiée à ${heure}`,
    nombre: (valeur: number) => valeur.toLocaleString("fr-FR"),
  },

  statuts: {
    en_ligne: "En ligne",
    protegee: "Mot de passe exigé",
    muette: "Ne répond pas",
    injoignable: "Injoignable",
    non_reconnue: "Non reconnue",
    non_prise_en_charge: "Non prise en charge",
  } satisfies Record<StatutBadgeuse, string>,

  marques: { zkteco: "ZKTeco", hikvision: "Hikvision", dahua: "Dahua", suprema: "Suprema", anviz: "Anviz" } satisfies Record<MarqueDetectee, string>,
  /** Raison d'un bouton désactivé (survol et lecteurs d'écran). */
  zktecoSeulement: "Réservé aux badgeuses ZKTeco",

  explicationsStatut: {
    en_ligne: "",
    protegee:
      "La badgeuse exige un mot de passe de communication. Remettez-le à 0 dans son menu Communication, puis vérifiez à nouveau.",
    muette:
      "Un appareil est présent à cette adresse (port 4370 ouvert), mais ne répond pas aux commandes. Revenez à l'écran d'accueil de la badgeuse, redémarrez-la, puis vérifiez à nouveau.",
    injoignable: "La badgeuse ne répond plus. Vérifiez qu'elle est allumée et reliée au réseau.",
    non_reconnue: "Un appareil répond à cette adresse, mais pas comme une badgeuse ZKTeco.",
    non_prise_en_charge: "PS Time ne relève pas encore les pointages de cette marque.",
  } satisfies Record<StatutBadgeuse, string>,

  connues: {
    titre: "Badgeuses reliées à PS Time",
    aAutoriser: "À autoriser",
    identifiantsASaisir: "Identifiants à saisir",
    identifiantsRefuses: "Identifiants refusés",
    horsLigne: "Hors ligne",
    colonnes: {
      appareil: "Badgeuse",
      zone: "Zone",
      adresse: "Adresse IP",
      etat: "État",
      activite: "Activité",
      memoire: "En mémoire",
      commandes: "Commandes",
      actions: "Actions",
    },
    total: (nombre: number) => pluriel(nombre, "badgeuse"),
    selection: (nombre: number) => pluriel(nombre, "sélectionnée"),
    outils: "Actions sur les badgeuses sélectionnées",
    toutChoisir: "Sélectionner toutes les badgeuses",
    choisir: (nom: string) => `Sélectionner ${nom}`,
    autoriser: "Autoriser",
    retirer: "Retirer l'autorisation",
    relire: "Relire",
    effacer: "Effacer les commandes",
    supprimer: "Supprimer",
    supprimerUne: (nom: string) => `Supprimer ${nom}`,
    commandesEffacees: "Commandes en attente effacées.",
    lectureDemandee: "Lecture demandée.",
    lectureFaite: "Badgeuse relue.",
    enAttente: "en attente",
    fiche: {
      modifier: (nom: string) => `Modifier ${nom}`,
      titre: "Modifier la badgeuse",
      identification: "Identification",
      reseau: "Réseau",
      code: "Code",
      libelle: "Libellé",
      zone: "Zone (département)",
      aucuneZone: "Aucune zone",
      adresse: "Adresse IP",
      enregistrer: "Enregistrer",
      enCours: "Enregistrement...",
      modifiee: "Badgeuse modifiée.",
      identifiants: "Identifiants de l'appareil",
      identifiantAppareil: "Identifiant",
      motDePasseAppareil: "Mot de passe",
      nouveauMotDePasse: "Nouveau mot de passe",
      historiqueIdentifiants: (badgeuse: string) => `${badgeuse} · identifiants modifiés`,
      erreurs: {
        code: "10 caractères au plus : lettres, chiffres, tiret.",
        codePris: "Ce code est déjà celui d'une autre badgeuse.",
        libelle: "60 caractères au plus.",
        zone: "Choisissez une zone de la liste.",
        identifiantAppareil: "60 caractères au plus : lettres, chiffres, point, tiret.",
        motDePasseAppareil: "64 caractères au plus.",
        motDePasseManquant: "Saisissez le mot de passe de l'appareil.",
      },
    },
    adresse: {
      enAttente: (adresse: string) => `${adresse} en attente`,
      echec: (adresse: string) => `${adresse} non prise`,
      demandee: (adresse: string) => `Badgeuse modifiée. Adresse ${adresse} envoyée à l'appareil.`,
      horsLigne: "La badgeuse doit être autorisée et en ligne.",
      avertissement: "Si cette adresse est déjà utilisée par un autre appareil du réseau, la badgeuse ne pourra plus appeler PS Time.",
      refus: {
        invalide: "Saisissez une adresse IP privée valable.",
        identique: "La badgeuse a déjà cette adresse.",
        autre_reseau: "Gardez les trois premiers nombres de l'adresse actuelle.",
        prise: "Cette adresse est déjà celle d'une autre badgeuse ou du serveur.",
      } satisfies Record<RefusAdresse, string>,
      historique: (badgeuse: string, ancienne: string, nouvelle: string) => `${badgeuse} · ${ancienne} → ${nouvelle}`,
    },
    suppression: {
      titre: "Supprimer",
      question: (nombre: number) => (nombre === 1 ? "Supprimer cette badgeuse ?" : `Supprimer ${nombre} badgeuses ?`),
      consequence: "Les pointages déjà reçus restent. Si elle rappelle PS Time, elle reviendra à autoriser.",
      confirmer: "Supprimer",
      faite: (nombre: number) => (nombre === 1 ? "Badgeuse supprimée." : `${nombre} badgeuses supprimées.`),
    },
    annuler: "Annuler",
    fermer: "Fermer",
    aucunPassage: "Aucun",
    contact: "Contact",
    pointage: "Pointage",
    memoire: {
      personnes: (nombre: number) => pluriel(nombre, "personne"),
      empreintes: (nombre: number) => pluriel(nombre, "empreinte"),
      badges: (nombre: number) => pluriel(nombre, "badge"),
    },
    quand: (date: string, heure: string) => `${date}, ${heure}`,
    badgeInconnu: (numero: string, quand: string) => `Le badge ${numero} (${quand}) n'est celui d'aucun employé : pointage non enregistré.`,
    refus: (employe: string, quand: string) => `${employe} (${quand}) n'est pas autorisé sur cette badgeuse : pointage non enregistré.`,
    envoi: {
      bouton: "Envoyer les employés",
      echecs: (noms: readonly string[]) => `Non envoyés : ${noms.join(", ")}.`,
      demande: (nombre: number) => `Envoi demandé pour ${pluriel(nombre, "employé")}.`,
      envoyes: (nombre: number) => `${pluriel(nombre, "employé")} à jour sur la badgeuse.`,
      refusesParAppareil: (noms: readonly string[]) => `Refusés par la badgeuse : ${noms.join(", ")}.`,
      identifiantsManquants: "Saisissez d'abord les identifiants de l'appareil dans sa fiche.",
      identifiantsRefuses: "La badgeuse refuse ses identifiants : corrigez-les dans sa fiche.",
      injoignable: "La badgeuse ne répond pas. Vérifiez qu'elle est allumée et reliée au réseau.",
      sansNumero: (noms: readonly string[]) => `Badge sans numéro utilisable ou déjà pris : ${noms.join(", ")}.`,
      aucun: "Aucun employé autorisé à envoyer.",
      nonAutorisee: "Autorisez d'abord cette badgeuse.",
      tropNombreux: (maximum: number) => `Trop d'employés : ${maximum} au plus.`,
      historique: (badgeuse: string, nombre: number) => `${badgeuse} · ${pluriel(nombre, "employé")}`,
    },
    introuvable: "Cette badgeuse n'existe plus.",
    autorisee: "Badgeuse autorisée.",
    retiree: "Autorisation retirée.",
  },

  heures: {
    a_l_heure: "À l'heure",
    a_regler: "Heure à régler",
    inconnue: "Heure inconnue",
  } satisfies Record<EtatHeure, string>,
  heureLisible,
  ecart: (secondes: number) => (secondes === 0 ? "même heure que le serveur" : `${secondes > 0 ? "avance" : "retard"} de ${dureeEcart(secondes)}`),

  actions: {
    verifier: "Vérifier",
    verification: "Vérification...",
    synchroniser: "Synchroniser",
    synchronisation: "Synchronisation...",
  },

  messages: {
    verifiee: "Badgeuse vérifiée : elle répond.",
    synchronisee: (heure: string) => `Synchronisée : heure réglée sur ${heure}, badgeuse prête pour le pointage.`,
    heureRefusee: "La badgeuse répond, mais a refusé le réglage de l'heure. Réglez-la depuis son menu.",
    echecSynchro: "Synchronisation impossible : la badgeuse ne répond pas.",
    tropRapide: "Trop d'essais à la suite. Patientez une minute.",
    echec: "L'opération a échoué. Réessayez dans un instant.",
  },

  exemple: {
    voir: "Voir un exemple",
    masquer: "Masquer l'exemple",
    pastille: "Exemple",
    titre: "Exemple de badgeuse détectée",
    avertissement:
      "Démonstration : ces valeurs ne viennent pas d'un vrai appareil. Elles montrent ce qu'affiche PS Time quand une badgeuse répond. Les boutons ne contactent rien sur le réseau.",
    verifiee: "Exemple : la badgeuse répond.",
    synchronisee: (heure: string) => `Exemple : heure réglée sur ${heure}, badgeuse prête pour le pointage.`,
  },


  historique: (adresse: string, numeroSerie: string | null) => `${adresse}${numeroSerie ? ` · n° ${numeroSerie}` : ""} · heure réglée`,
};
