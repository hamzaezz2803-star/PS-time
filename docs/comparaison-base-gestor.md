# Comparaison des bases de données : Gestor.Net 2.2.6 et PS Time

Source Gestor : « Gestor.Net 2.2.6 - Descriptif Database - GFI Chrono Time 2018 » (317 pages, 252 tables, 18 vues).
Source PS Time : `src/lib/donnees/schema.ts` au 02/12/2026 (37 tables, migrations jusqu'à 0019).

Remarque sur le document Gestor : dans la liste des tables (pages 2 à 6), une partie des descriptions est décalée d'une ligne (ANO y est décrite comme « Astreinte des employés »). Les descriptions ci-dessous viennent des fiches détaillées de chaque table, qui sont justes.

## 1. Vue d'ensemble

| | Gestor.Net | PS Time |
| --- | --- | --- |
| Tables | 252 | 37 |
| Tables marquées « plus utilisé », « non utilisé » ou « obsolète » | 28 | 0 |
| Tables temporaires (import, éditions) | 9 | 0 |
| Valeurs calculées stockées (récapitulatif du jour, compteurs, consommé des droits) | Oui (`JPTGS`, `COMPTEURJ`, `PERSO_DROITJ`, `JMODIF`) | Non : tout est recalculé à l'affichage |
| Structure hiérarchique | 10 tables fixes (`NIVEAUX1` à `NIVEAUX10`) | Un arbre sans limite de profondeur (`departements`) |
| Plages d'un profil horaire | Colonnes fixes (4 plages, `PLAGEDEB1` à `PLAGEFIN4`...) | Une ligne par plage (`plages_profils`), 6 types |
| Identifiants | Entiers et matricule | `uuid` partout |

La différence de taille vient surtout de modules que PS Time n'a pas (astreintes, activités, PlanHop, workflow, interfaces paie, import) et du choix de ne stocker aucune valeur calculée.

## 2. Correspondance table par table

Légende : **Couvert** (même besoin, même niveau) · **Partiel** (couvert en plus simple) · **Calculé** (absent volontairement : PS Time le recalcule à l'affichage) · **Absent**.

### 2.1 Employés et organisation

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `PERSONNEL` (59 colonnes) | Fiche de l'employé | `employes` | Partiel : matricule, nom, prénom, badge, genre, téléphone, e-mail, type de contrat, dates d'entrée et de sortie, groupe, département. Pas repris : date de naissance (volontaire, minimisation), adresse, grade, catégorie, statut, temps partiel, forfaité, indicateur de nuit, valideur, assistant |
| `NIVEAUX1` à `NIVEAUX10`, `NIVEAUX`, `TBL_VUE` | Structure hiérarchique sur 10 niveaux, par vue | `departements` (arbre), `sites` | Partiel : arbre illimité, une seule vue |
| `HISTORIQUE` | Affectations hiérarchiques historisées (dates) | Aucune | Absent : seul le département actuel est gardé |
| `GROUPEUTIL` | Groupes | `groupes` | Couvert |
| `GRADES`, `CATEGORIE`, `STATUT` | Référentiels RH | Aucune | Absent |
| (contrat : `PERSO_CONTRAT.PECO_POSTE`) | Poste | `postes` (arbre, numéro) | PS Time va plus loin |
| `PERSO_PHOTO` | Photo de l'employé | `photos_employes` | Couvert (masquée depuis le 01/12/2026) |
| `DESCCHAMPS`, `DETCHAMPS`, `PERSO_RDIV`, `DESC_RUBPERSO`, `PERSO_RUBHISTO` | Champs libres et rubriques de la fiche | `informations_employes` (libellé + valeur, 20 au plus) | Partiel : pas de type, pas d'historique |
| `PERSO_ADRESSE`, `PERSO_BANQUE`, `PERSO_CIVILITE`, `PERSO_CONTRAT`, `PERSO_ENFANTS`, `PERSO_EXAMEN`, `PERSO_FOCO`, `PERSO_NOTEFRAIS`, `PERSO_TRAJET`, `PERSONNEL_COMP`, `COMPETENCE`, `FOCO`, `TYPE_EXAMEN`, `TYPE_CERTIF` | Dossier RH complet | Aucune | Absent (hors du pointage ; minimisation des données) |
| `GN_T_RANGE_NUMBER_STAFF` | Matricules automatiques | Aucune | Absent : matricule saisi |

### 2.2 Horaires et planning

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `VACATIONS` (78 col.), `VACBADGE` (50 col.) | Profils horaires : plages, théorique, tolérances de badgeage | `profils_horaires` + `plages_profils` | Couvert, autrement : plages typées (fixe, variable, repas, retard toléré, neutralisée, interdite), service de nuit jusqu'à 48:00 |
| `CYCLES` | Cycles (rotation des profils) | `rotations` + `jours_rotation` | Couvert (semaine type ou cycle de 1 à 31 jours) |
| `HISTCYCLES` | Cycle d'un employé dans le temps | `affectations` (cible employé) | Couvert |
| `CYCLEAUTO` | Cycle rattaché à une structure | `affectations` (cible groupe) | Partiel : par groupe, pas par département |
| `PLANNING` | Planning modifié jour par jour (prévu, passé, verrou) | Aucune | **Absent** : on ne peut pas changer le profil d'un seul jour sans toucher la rotation |
| `HOR_AUTO`, `HOR_AUTOLIB`, `PERSO_HORAUTO`, `PROFAUT` | Profils dynamiques selon le premier pointage | `regles_horaires` + `employes.horaire_dynamique` | Couvert (règles globales ; Gestor a des règles par employé et par période) |
| `CALENDRIER`, `CALEND_JS` | Jours fériés, ponts, jours spéciaux | `jours_feries` | Partiel : pas de ponts ni de jours spéciaux |
| `GN_T_EVT_CALENDARS*` (6 tables), `CALENDRIER_EVE` | Calendriers multiples par cycle ou par niveau, vacances scolaires | Aucune | Absent : un seul calendrier pour toute l'installation |
| `REMPLAC`, `UTILPREFIXE`, `HOR_PREVIS`, `DECLARE_HOR` | Remplacement de profil selon le calendrier, déclaration d'horaires | Aucune | Absent |

### 2.3 Pointages et anomalies

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `DETPTGS` | Pointages (heure, sens, plage, anomalie, lecteur, heure validée) | `pointages` | Couvert : état, source, appareil, moyen, position ; heure validée et anomalie calculées |
| `JPTGS` (78 col.) | Récapitulatif du jour calculé et stocké (profil réel, 20 anomalies) | Aucune | Calculé (`resumerJour`) |
| `JMODIF`, `ANO`, `BADGEANO` | Journées en anomalie, référentiel des anomalies | Aucune | Calculé : 3 anomalies fixes (absence, retard, sortie manquante), pas de référentiel paramétrable |
| `VACPTGRECAL` | Recalage des pointages | Règle du point validé (`statut-pointage.ts`) | Calculé |
| `AUTOBADG` | Pointages automatiques | Aucune | Absent (le profil non badgé en tient lieu) |
| `IMPORTABS`, `PTGDPS7`, `BADGELOG` | Import de pointages et d'absences | Aucune | Absent : les badgeuses envoient directement (ADMS) |
| (aucune) | Pointage à distance avec position et photo | `pointages` (source `distance`) + `photos_pointages` | Propre à PS Time |

### 2.4 Événements et absences

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `CODEEVT` (34 col.) | Codes événements | `evenements` | Partiel : code, libellé, type, priorité, neutralisation du pointage (`PRIORITERC`), saisie en heures (`HEURE`), code de paie. Pas repris : priorités sur jour férié, pont, repos, samedi, dimanche ; famille ; valorisation ; règle de calcul déclenchée. En plus : effet (4 valeurs), couleur |
| `FAMILLEEVT`, `CODE_ABREGE`, `INDDESC`, `INDICATEURS` | Familles, abrégés, indicateurs | Aucune | Absent |
| `DETJOUR` (réalisé) + `ABSPREV` (prévisionnel, fréquence) | Événements attribués aux employés | `evenements_employes` | Partiel : une seule table, pas de saisie répétée (fréquence) ; en plus, la justification d'une journée depuis le Planning |
| `ABS_TEMP`, `WF_SCENARIO_COMP`, `WF_SCENARIO_DEF`, `WF_SIGNATURES`, `DELEGUTIL`, `GN_T_ATTACHED_FILE` | Demandes d'absence avec circuit de validation (6 niveaux), remplaçants, pièces jointes | `pieces_jointes` (pour les droits seulement) | **Absent** : pas de demande d'absence par l'employé |
| `EVTAUTO`, `EVTSUBST` | Événements automatiques et de substitution | Aucune | Absent |

### 2.5 Droits aux congés

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `PERSO_DROIT` (22 col.) | Droit d'un employé sur une période | `droits_conges` | Couvert : acquis, reliquat, 3 suppléments, unité, contrôle bloquant, report. Pas repris : date limite et perte du reliquat, anticipé, seuil de solde |
| `PERSO_DROITJ` | Consommé jour par jour, stocké | Aucune | Calculé |
| `DRT_PARAM` | Paramètres par code (période, unité, report, seuil) | Aucune | **Absent** : chaque droit est saisi à la main, pas de création automatique de la période suivante |
| `GESTDROITV3` | Compteurs regroupés par événement | Aucune | Absent |

### 2.6 Compteurs

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `COMPTEURS`, `REGLECALC` | Définition des compteurs et règles de calcul | `compteurs` + `compteurs_versions` (formule, historique des versions) | Couvert, autrement : langage de formules |
| `COMPTEURJ` (82 col., `CPT042`...) | Valeurs journalières stockées | Aucune | Calculé |
| `FAMILLECPT`, `CPTAUTO`, `SEUILS` | Familles, compteurs automatiques, seuils | `compteurs.famille` | Partiel : pas de seuils |
| `REGULCPT`, `RCALCUL`, `REGLE`, `REGLE_HS`, `RHV`, `REGLEVAR`, `ECRET`, `CECRET`, `CRCALCUL`, `CRHV` | Anciens automatismes (marqués « plus utilisé ») | Aucune | Sans objet |

### 2.7 Badgeuses (lecteurs)

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `PARLECT` (66 col.), `ETATLECT` | Paramètres et état des lecteurs | `badgeuses` | Couvert pour les ZKTeco (ADMS) |
| `GRPLECT`, `AFFLECT`, `PMSGLECT`, `TOUCHE_G`, `TOUCHE_R` | Groupes de lecteurs, retour d'informations, messages, touches de fonction | Aucune | Absent |
| `BIO_BIOMETRIE` | Empreintes stockées en base | `identifiants_badgeuses`, `enrolements_badgeuses` | Volontairement différent : aucune empreinte en base (décision du 24/11/2026), seulement la présence sur la badgeuse |
| `BADGE` | Badges secondaires datés | `employes.numero_badge` | Partiel : un seul badge, pas d'historique |
| `SAC_*` (6 tables, GESAC) | Contrôle d'accès (modèles journaliers, calendriers, historique) | `envois_badgeuses` (plage 1, porte 1) | Absent en dehors de l'autorisation de passage |

### 2.8 Utilisateurs, droits d'accès et traçabilité

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `UTILV3`, `UTILISATEUR` | Comptes | `utilisateurs` + `comptes` (Better Auth) | Couvert |
| `DETUTILV3`, `LSTECRAN`, `GROUPEPWD` | Modules et fonctions par utilisateur | `autorisations_pages` | Partiel : une page est accordée ou non, sans distinguer lecture et modification |
| `NIVUTIL` | Habilitation sur une partie de la structure | Aucune | **Absent** : un administrateur voit tous les employés |
| `FAMILLE*V3` (9 tables), `MODELEV3`, `GN_T_FAM_LNK` | Habilitations par famille de codes | Aucune | Absent |
| `ADM_CONNECT`, `HIST_CONNECT` | Sessions, historique des connexions | `sessions`, `historique` (action « connexion ») | Couvert |
| `MOUCHARD` | Traçabilité des modifications | `historique` | Couvert |
| `INTRA_MSG`, `MESSAGE` | Messagerie | `notifications` (cloche) | Partiel : notifications d'actions, pas de messages |
| `GEST_PROFIL`, `GN_T_USER_CONTEXTS_PREFERENCES`, `UTILCOUL` | Préférences par utilisateur (couleurs, filtres) | `parametres` (pour toute l'installation) ; mode sombre gardé dans le navigateur | Partiel |
| (aucune) | Jetons d'installation, vérifications | `verifications` | Propre à PS Time |

### 2.9 Paramètres et technique

| Gestor | Rôle | PS Time | État |
| --- | --- | --- | --- |
| `PARGEN`, `PARUTIL`, `GN_T_GESTNETINI` | Paramètres généraux, société | `parametres`, `entreprise` | Couvert |
| `GN_T_INST_VERSION` | Versions installées | `drizzle.__drizzle_migrations` | Couvert |
| `GN_T_LOGS`, `GN_T_JOBS`, `GN_ORD_TRAITEMENTS`, `OCCUP` | Journal, calculateur en tâche de fond | Journal du serveur | Sans objet (aucun calcul en tâche de fond) |
| `GN_T_CFG_FILE`, `GN_T_CFG_FILE_GROUP`, `TABLESDIV`, `COLSDIV`, `ZL_*` | Configuration, tables libres | Aucune | Absent |

## 3. Modules de Gestor sans équivalent dans PS Time

| Module | Tables Gestor | Remarque |
| --- | --- | --- |
| Astreintes | `ASTREINTE*` (5), `PLAI_*` (4), `PERSO_CYCLE_AST`, `FAMILLEASTV3`, `FAMILLECASTV3` | Déjà noté « pas repris » pour le Planning |
| Activités et normes de poste | `ACT_*` (4), `FAMILLEACT*`, `GN_T_NORME_*` (3), `CUMULHEURES` | Temps passé par activité (douchette) |
| PlanHop et optimisation | `OPTI_*` (8), `TACHES`, `PTACHES`, `AFTACHES`, `PREFTACHE`, `TPSTACHE`, `JOURBESOIN`, `NIVEAUXBESOIN`, `CYCLEBESOIN`, `PGENOPTI` | Planification des besoins |
| Interfaces paie | `GIP_*` (5), `INTERFACE`, `INTERFACE_DTA` | PS Time garde seulement le code de paie des événements |
| Import agent | `GNET_T_*` (8), `IMP_*_TEMP` (7) | PS Time a la sauvegarde et la restauration, pas d'import |
| Éditions | `ETAT`, `ETAT_RESULTAT`, `MODELE`, `MODELE_INTRA`, `RQTE`, `SELECTION`, `NUMMAT` | Remplacé par le menu État (4 états, Excel et PDF) |
| Dérogations | `DERFOR`, `DEROGB`, `DEROGC` | Forfaits, bonifications, compensations |
| Mobilisation | `MOB_DEFINITION`, `MOB_DETAIL` | |

## 4. Tables propres à PS Time

`sites`, `postes`, `photos_pointages`, `photos_utilisateurs`, `pieces_jointes` et `droits_conges_pieces_jointes`, `envois_badgeuses`, `enrolements_badgeuses`, `identifiants_badgeuses`, `compteurs_versions`, `notifications`, `entreprise`, `verifications`.

## 5. Points à décider

Écarts qui touchent le cœur du pointage. Ce sont des propositions : rien n'est engagé.

1. **Planning modifié jour par jour** (`PLANNING`) : changer le profil d'un employé pour un seul jour sans créer une nouvelle rotation ni une affectation.
2. **Habilitation par structure** (`NIVUTIL`) : limiter un administrateur aux employés de ses départements. Aujourd'hui, une page accordée donne accès à tous les employés.
3. **Historique du département** (`HISTORIQUE`) : savoir dans quel département était un employé à une date passée (états et statistiques des mois précédents).
4. **Paramètres de droits par événement** (`DRT_PARAM`) : période, unité et report par défaut, et création automatique des droits de l'année suivante.
5. **Demandes d'absence de l'employé** (`ABS_TEMP` et workflow) : l'employé demande depuis Mon pointage, un responsable valide.
6. **Ponts et calendriers multiples** (`CALENDRIER`, `GN_T_EVT_CALENDARS*`) : jours fériés différents selon le site.
7. **Badges successifs datés** (`BADGE`) : remplacement d'un badge perdu en gardant l'ancien sur la période passée.
8. **Lecture ou modification par page** (`DETUTILV3`) : accorder une page en lecture seule.

Tout ce qui est marqué « Calculé » (`JPTGS`, `COMPTEURJ`, `PERSO_DROITJ`, `JMODIF`) reste un choix voulu de PS Time : les valeurs sont toujours à jour et aucun recalcul n'est à lancer.
