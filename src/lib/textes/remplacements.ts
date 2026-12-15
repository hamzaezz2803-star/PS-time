import { formaterJour } from "@/lib/formats";

/** Textes de « Mon remplaçant » (page Validation des demandes). */
export const TEXTES_REMPLACEMENTS = {
  titre: "Mon remplaçant",
  champs: { remplacant: "Remplaçant", du: "Du", au: "Au" },
  choisir: "Choisir un compte",
  aucunCompte: "Aucun autre compte actif.",
  enregistrer: "Enregistrer",
  enregistrementEnCours: "Enregistrement...",
  periode: (debut: string, fin: string) => (debut === fin ? `Le ${formaterJour(debut)}` : `Du ${formaterJour(debut)} au ${formaterJour(fin)}`),
  retirer: (nom: string) => `Retirer ${nom}`,
  jeRemplace: (noms: string[]) => `Vous remplacez aujourd'hui : ${noms.join(", ")}`,
  libelleNotification: (titulaire: string, remplacant: string, debut: string, fin: string) =>
    `${titulaire} → ${remplacant} · ${debut === fin ? formaterJour(debut) : `${formaterJour(debut)} au ${formaterJour(fin)}`}`,
  cree: (nom: string) => `${nom} signera à votre place pendant cette période.`,
  supprime: "Remplacement retiré.",
  erreurs: {
    remplacant: "Choisissez un compte de la liste.",
    compte: "Ce compte ne peut pas vous remplacer. Choisissez-en un autre.",
    passe: "Choisissez une date de fin à venir.",
    chevauchement: "Vous avez déjà un remplaçant pendant ces jours.",
    trop: "Vous avez trop de remplacements à venir.",
    introuvable: "Ce remplacement n'existe plus. La liste a été actualisée.",
    echec: "L'opération a échoué. Réessayez dans un instant.",
  },
} as const;
