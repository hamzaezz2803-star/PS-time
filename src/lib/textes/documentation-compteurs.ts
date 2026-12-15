/** Documentation des compteurs (Administration > Gestion des compteurs > Documentation). */

export const TEXTES_DOCUMENTATION_COMPTEURS = {
  bouton: "Documentation",
  nouvelOnglet: " des compteurs (nouvel onglet)",
  titrePage: "Documentation des compteurs",
  chargement: "Chargement de la documentation...",
  sommaire: "Sommaire",
  copier: "Copier",
  copie: "Copié",
  copieImpossible: "Copie impossible",
  copierAlgorithme: (nom: string) => `Copier l'algorithme ${nom}`,

  principe: {
    titre: "Comprendre un compteur",
    lignes: [
      { terme: "Compteur", texte: "Une règle de calcul appliquée à chaque employé, chaque jour : retards, heures de nuit, paniers, heures supplémentaires..." },
      { terme: "Variation du jour (V)", texte: "Le résultat de l'algorithme pour la journée. V01 est la variation du compteur n° 1." },
      { terme: "Cumul (C)", texte: "Le cumul de la veille plus la variation du jour, depuis la dernière remise à zéro. C01 est le cumul du compteur n° 1." },
      { terme: "Calcul", texte: "Fait à chaque affichage à partir des pointages, jamais enregistré. Corriger un pointage corrige donc le compteur aussitôt." },
      { terme: "Affichage", texte: "Présence > Compteurs > Détail jour, pour un employé et une date. Il n'y a pas encore d'état ni d'export Excel des compteurs." },
    ],
  },

  client: {
    titre: "Fiche de demande du client",
    questions: [
      "Que faut-il compter ? La règle en une phrase.",
      "À partir de quand : seuil, tolérance, arrondi ?",
      "Heures réelles (temps badgé) ou heures validées ?",
      "Résultat en heures, en jours ou en nombre ?",
      "Le total repart à zéro chaque semaine, mois ou année ?",
      "Pour quels employés, quels groupes, quels départements ?",
      "Quels jours de la semaine ? À partir de quelle date ?",
      "Que faire un jour férié, de repos, de congé, de maladie ou de mission ?",
      "Trois cas réels avec le résultat attendu.",
      "Nom de la personne qui a validé la règle par écrit, et date.",
    ],
  },

  verifications: {
    titre: "À vérifier avant de commencer",
    lignes: [
      { terme: "Profils horaires", texte: "Plages fixes et repas corrects : le retard, l'absence et le temps validé en dépendent." },
      { terme: "Affectations d'horaire", texte: "Chaque employé concerné a un horaire, par sa rotation ou l'horaire dynamique." },
      { terme: "Événements", texte: "Les codes cités par l'algorithme existent." },
      { terme: "Jours fériés", texte: "Saisis pour l'année, fêtes religieuses comprises." },
      { terme: "Date d'embauche", texte: "Remplie si l'algorithme utilise l'ancienneté." },
      { terme: "Mois comptable", texte: "Le bon premier jour dans Administration > Entreprise." },
    ],
  },

  creation: {
    titre: "Créer un compteur, étape par étape",
    etapes: [
      "Chercher d'abord dans les compteurs standards : il suffit peut-être d'en activer un.",
      "Cliquer sur « Nouveau compteur », puis remplir l'identifiant et le libellé.",
      "Choisir l'unité du résultat et la remise à zéro du cumul.",
      "Décocher « Compteur actif » le temps de la préparation.",
      "Écrire l'algorithme, ou partir d'un modèle (onglet Modèles de l'aide) ou d'un exemple de cette page.",
      "Ouvrir « Tester l'algorithme », saisir les cas réels du client et lire le calcul pas à pas.",
      "Enregistrer, puis limiter le compteur dans l'onglet Affectations s'il ne concerne pas tout le monde.",
      "Activer le compteur et contrôler deux ou trois employés dans le Détail jour.",
    ],
    champs: [
      { terme: "Identifiant", texte: "Majuscules sans accent, chiffres, tiret et tiret bas, 30 caractères au plus (ex. RETARD_10). Il ne se modifie plus après la création." },
      { terme: "Libellé", texte: "Le nom affiché dans le Détail jour. Il doit être unique." },
      { terme: "Départ du cumul", texte: "0, ou le droit aux congés d'un événement. Dans ce cas, le cumul part du droit et suit sa période (ex. solde de congés : J = -JOURS_CP)." },
      { terme: "Remise à zéro du cumul", texte: "Chaque semaine (lundi), chaque mois ou chaque année. Le mois et l'année suivent le mois comptable réglé dans Administration > Entreprise." },
      { terme: "Unité du résultat", texte: "Les durées d'un algorithme sont en minutes : choisir Minutes pour un temps (90 s'affiche 1h 30). Pour l'unité Heures, diviser par 60." },
      { terme: "Description", texte: "La règle en clair, telle que le client l'a validée." },
      { terme: "Compteur actif", texte: "Seuls les compteurs actifs sont calculés et affichés." },
    ],
  },

  exemples: { titre: "Exemples prêts à copier", unite: "Unité", remise: "Remise à zéro" },

  algorithme: {
    titre: "Écrire un algorithme",
    regles: [
      { terme: "Résultat", texte: "Au moins une ligne « J = ... ». J vaut 0 au départ." },
      { terme: "Majuscules", texte: "Sans importance : retard_min et RETARD_MIN sont la même variable." },
      { terme: "Heures et durées", texte: "08:00 vaut 480 minutes. Après minuit, continuer à compter : 30:00 veut dire 06:00 le lendemain." },
      { terme: "Décimales", texte: "Avec un point : 1.5. La virgule sépare les valeurs d'une fonction." },
      { terme: "Conditions", texte: "Chaque SI a son ALORS et se ferme par FINSI. On peut mettre un SI dans un autre." },
      { terme: "Priorité", texte: "* et / avant + et -, puis les comparaisons, puis NON, ET, OU. En cas de doute, mettre des parenthèses." },
      { terme: "Donnée manquante", texte: "Jamais remplacée par 0 : le résultat devient « Non calculable ». COALESCE(variable, 0) permet de choisir une valeur à la place." },
      { terme: "Limites", texte: "2 000 caractères. Pas de boucle, et un algorithme ne peut pas lire un autre compteur." },
    ],
    instructions: "Instructions",
    fonctions: "Fonctions",
    operateurs: "Opérateurs",
  },

  plages: {
    titre: "Types de plage",
    lignes: [
      { terme: "FIXE", texte: "Présence obligatoire." },
      { terme: "VARIABLE", texte: "Arrivée ou départ libre, l'heure réelle est gardée." },
      { terme: "EXTREMITE", texte: "Arrivée ou départ libre, l'heure prévue est validée." },
      { terme: "REPAS", texte: "Pause repas." },
      { terme: "RETARD_TOLERE", texte: "Retard accepté sans pénalité." },
      { terme: "NEUTRALISEE", texte: "Employé non attendu." },
      { terme: "INTERDITE", texte: "Pointage non autorisé." },
    ],
  },

  variables: {
    titre: "Variables",
    evenements: "Variables d'un événement",
    codesPresents: "Codes d'événement de cette installation",
    aucunCode: "Aucun événement n'est encore créé.",
    soumisDroits: "droits aux congés",
    lignes: [
      { terme: "JOURS_<code>", texte: "1 si l'événement est retenu en journée entière, sinon 0. Ex. JOURS_MAL pour la maladie." },
      { terme: "MIN_<code>", texte: "Durée de l'événement en minutes, journée entière ou quelques heures." },
      { terme: "PRIS_<code>", texte: "Droit aux congés déjà consommé. Seulement pour un événement soumis aux droits." },
      { terme: "SOLDE_<code>", texte: "Droit aux congés restant. Seulement pour un événement soumis aux droits." },
    ],
  },

  affectations: {
    titre: "Affectations : pour qui, quels jours",
    lignes: [
      { terme: "Sans affectation", texte: "Le compteur s'applique à tous les employés, tous les jours." },
      { terme: "Avec une affectation", texte: "Il ne s'applique plus qu'aux employés, au groupe ou au département choisis (sous-départements compris), pendant la période choisie." },
      { terme: "Jours d'application", texte: "Un jour non coché, la variation est « Non appliqué » et n'entre pas dans le cumul." },
      { terme: "Changer une règle à une date", texte: "Terminer l'affectation de l'ancien compteur la veille, puis créer un nouveau compteur affecté à partir de cette date." },
    ],
  },

  standards: {
    titre: "Compteurs standards",
    vide: "Aucun compteur standard dans cette installation.",
    lignes: [
      { terme: "Fixes", texte: "Ils ne se modifient pas et ne se suppriment pas : ils s'activent ou se désactivent. Pour une autre règle, créer un compteur à partir d'un algorithme proche." },
      { terme: "Événement à créer", texte: "Le compteur cite un événement qui n'existe pas encore, par exemple MAL ou CP. Le créer dans Administration > Paramétrage > Événements." },
    ],
  },

  problemes: {
    titre: "Problèmes fréquents",
    lignes: [
      { terme: "« Non calculable »", texte: "Une donnée manque : pointage oublié, aucun horaire ce jour-là, aucun droit aux congés. La raison s'affiche au survol. Corriger la donnée, ou prévoir le cas avec COALESCE." },
      { terme: "Le compteur n'apparaît pas", texte: "Il est inactif, ou son affectation ne vise pas cet employé à cette date." },
      { terme: "« Non appliqué »", texte: "Ce jour de la semaine n'est pas coché dans l'affectation." },
      { terme: "« La variable n'existe pas »", texte: "Nom mal écrit, ou événement qui n'existe pas dans cette installation." },
      { terme: "Le cumul semble faux", texte: "Vérifier la remise à zéro, le mois comptable, puis les jours « Non calculable », qui ne sont pas ajoutés." },
      { terme: "Les anciens jours ont changé", texte: "C'est normal : modifier un algorithme recalcule aussi les jours passés. Les anciennes versions restent lisibles dans l'historique des versions." },
      { terme: "Le résultat est 60 fois trop grand", texte: "L'algorithme donne des minutes et l'unité est Heures. Choisir l'unité Minutes ou diviser par 60." },
    ],
  },
} as const;
