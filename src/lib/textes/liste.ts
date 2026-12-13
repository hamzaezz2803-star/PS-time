/** Textes communs aux listes (recherche, aucun résultat). */
export const TEXTES_LISTE = {
  rechercher: "Rechercher",
  aucunResultat: (recherche: string) => `Aucun résultat pour « ${recherche} ».`,
  effacerRecherche: "Effacer la recherche",
  selectionnes: (nombre: number) => (nombre <= 1 ? `${nombre} sélection` : `${nombre} sélections`),
  toutCocher: "Tout cocher",
  toutDecocher: "Tout décocher",
  afficherSuite: (restants: number) => `Afficher la suite (${restants})`,
} as const;
