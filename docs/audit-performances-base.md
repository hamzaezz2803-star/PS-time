# Audit des performances de la base PostgreSQL (15/12/2026)

Objet : trouver les vrais goulots d'étranglement entre l'application et PostgreSQL, et ne corriger que ce qu'une mesure justifie. Aucune donnée n'est perdue, aucun calcul de présence n'est stocké, les résultats affichés restent les mêmes.

## Méthode

- **Base de mesure jetable** : un cluster PostgreSQL 18 temporaire (port 55432, hors du projet), migrations 0000 à 0042 appliquées par `drizzle-kit migrate`, puis `base-de-donnees/donnees-test.sql`, puis un volume réaliste d'une entreprise de 1 000 employés sur un an. La base de développement n'a reçu aucune écriture.

  | Table | Lignes | Taille (avec index) |
  | --- | --- | --- |
  | `pointages` | 1 044 938 (4 par jour ouvré, 2 % manuels, 1 % à distance) | 210 Mo |
  | `historique` | 1 000 000 (un an, chaque passage de badgeuse y est noté) | 368 Mo |
  | `notifications` | 360 000 (90 jours) | 129 Mo |
  | `evenements_employes` | 4 000 | |
  | `sessions` | 6 000 | |
  | `affectations` | 1 000 | |

- Chaque requête est la requête SQL réellement produite par Drizzle, mesurée par `EXPLAIN (ANALYZE, BUFFERS)` après `ANALYZE` (cache chaud).
- Le code TypeScript qui traite les lignes lues a été mesuré à part (`node`, 88 869 pointages = 30 jours de l'entreprise).

## Problèmes trouvés et corrections retenues

### 1. Conversion des heures : un formateur `Intl` créé à chaque pointage (le plus gros goulot)

- **Preuve** : `jourEtMinuteLocaux` et `jourDansFuseau` (`lib/metier/dates.ts`) créaient deux `Intl.DateTimeFormat` à chaque appel (environ 170 µs). Les statistiques du tableau de bord sur 30 jours convertissent 88 869 pointages : **15,4 s de calcul** côté serveur, contre 77 ms pour la requête elle-même. Un état de 93 jours (268 918 pointages) : environ 45 s estimées au même coût par conversion.
- **Correction** : `formateurDates` garde un formateur par langue, fuseau et jeu d'options (`lib/metier/dates.ts`, aussi utilisé par `heureLocaleVersUtc`). Mesure : **15,4 s → 0,29 s**, résultats comparés valeur par valeur : identiques. Test ajouté dans `dates.test.ts`.

### 2. Horaire dynamique : plantage au-delà d'environ 150 000 pointages

- **Preuve** : `chargerHoraireDynamique` calculait `Math.min(...temps)` ; Node lève `RangeError: Maximum call stack size exceeded` à partir d'environ 150 000 valeurs (vérifié : 100 000 passe, 150 000 échoue). Un état de 93 jours d'une entreprise entièrement en horaire dynamique (268 000 pointages) aurait échoué. Le filtre `idsActifs.includes` était en plus quadratique.
- **Correction** : minimum et maximum par une boucle, ensemble (`Set`) des employés actifs (`lib/donnees/horaire-dynamique.ts`).

### 3. États et planning d'équipe filtrés : tous les pointages de l'entreprise relus

- **Preuve** : `chargerJourneesEquipe` lisait les pointages de toute l'entreprise sur la période, même pour l'état d'un seul employé ou le planning d'un groupe.

  | Requête (93 jours) | Lignes | Temps |
  | --- | --- | --- |
  | Avant : toute l'entreprise | 268 918 | 256 ms (tri sur disque, 10,8 Mo) |
  | Après : employés du filtre (un employé) | 261 | 0,08 ms |

- **Correction** : les employés sont lus d'abord, puis seulement leurs pointages quand un filtre est donné (`lib/donnees/statistiques-presence.ts`). Sans filtre (tableau de bord), la lecture par période reste la meilleure.

### 4. Pointages de la période triés par heure : tri sur disque

- **Preuve** : `ORDER BY horodatage` triait 88 869 lignes (30 jours) ou 268 918 lignes (93 jours) sur disque (`work_mem` de 4 Mo par défaut). Or le code regroupe ensuite par employé.
- **Correction** : `ORDER BY employe_id, horodatage` donne le même ordre pour chaque employé, et PostgreSQL 18 lit alors l'index unique `(employe_id, horodatage, etat)` sans aucun tri.

  | Période | Avant | Après |
  | --- | --- | --- |
  | 30 jours | 65 ms (tri) | 12,7 ms |
  | 93 jours | 149 ms (tri sur disque) | 37 ms |

### 5. Cloche : nombre de non lues compté sur toute la table toutes les 5 secondes

- **Preuve** : `compterNonLues` compte depuis la dernière ouverture de la cloche. Un compte qui ne l'a jamais ouverte (ou pas depuis des semaines) faisait compter les 360 000 notifications à chaque relecture : **69 à 162 ms toutes les 5 secondes, par onglet ouvert**.
- **Correction** : comptage limité à 100 lignes (les plus récentes, par l'index de date) : **0,05 ms**. La pastille affichait déjà « 99+ » au-delà de 99 ; le panneau et le texte pour lecteurs d'écran disent maintenant « Plus de 99 nouvelles » au lieu du nombre exact (`NOTIFICATIONS_NON_LUES_MAX`).

### 6. Historique : liste des auteurs par lecture de toute la table

- **Preuve** : `listerAuteursHistorique` faisait `SELECT DISTINCT` sur tout l'historique (1 000 000 lignes, parcours séquentiel) à chaque ouverture d'Administration > Historique : **325 à 346 ms**.
- **Correction** : parcours de l'index `(auteur_id, cree_le)` d'un compte au suivant (requête récursive), puis le dernier nom de chaque compte : **0,22 ms**. Différence visible : un compte renommé apparaît sous son dernier nom (avant : le premier dans l'ordre alphabétique de ses anciens noms). Vérifié sur la base de développement : mêmes comptes.

### 7. Pointages manuels : parcours de toute la table (migration 0043)

- **Preuve** : la liste Présence > Pointage manuel filtre `source = 'manuel'` (2 % des pointages) puis trie par heure ; le comptage pour la pagination lisait toute la table.

  | Requête | Avant | Après (index partiel) |
  | --- | --- | --- |
  | Comptage | 77 à 92 ms (parcours séquentiel) | 36 ms |
  | Page 1 | 1,3 à 27 ms | 0,13 ms |
  | Page 40 | 30 à 101 ms | 2,4 ms |
  | Un jour précis | | 0,12 ms |

- **Correction** : index partiel `pointages_manuels_idx (horodatage, cree_le) WHERE source = 'manuel'` : 296 Ko pour 1 million de pointages.
- **Même migration** : `pointages_saisi_par_idx` (index de la clé étrangère vers `utilisateurs`, `set null`) ne garde que les lignes qui ont un auteur. Les pointages de badgeuse n'en ont pas : **6,6 Mo → 8 Ko**, une écriture d'index en moins à chaque passage. La suppression d'un compte l'utilise toujours (plan vérifié : `Index Scan using pointages_saisi_par_idx`).
- Durée de la migration sur 1 million de pointages : environ 3 s (les écritures sur `pointages` attendent pendant ce temps).

### 8. Pool de connexions : attente sans fin possible

- **Preuve (lecture du code)** : `enregistrerPassage` (badgeuses) ouvre une transaction, puis lit l'employé, sa journée et ses autorisations par d'autres connexions du pool. Avec 10 passages simultanés (10 connexions par défaut), chaque transaction garde sa connexion et attend une autre : l'attente ne finissait jamais (`pg` n'a pas de délai par défaut).
- **Correction** : `connectionTimeoutMillis` = 15 s (`ATTENTE_CONNEXION_POOL_MS`, `lib/donnees/base.ts`) : la requête échoue proprement ; une badgeuse renvoie son passage, rien n'est perdu. La cause (lectures hors de la transaction) reste : voir les suites proposées.

## Points vérifiés, sans changement

| Requête | Mesure | Conclusion |
| --- | --- | --- |
| Compteurs et Détail jour d'un employé, 403 jours | 0,18 ms (index unique, lecture d'index seule) | Bon |
| Badgeuse : passage voisin (doublon à 60 s) | 0,01 ms | Bon |
| Badgeuse : employé d'un numéro (`regexp_replace`) | 0,85 ms (parcours des 1 000 employés) | Acceptable ; un index d'expression ne servirait qu'à 1 ms |
| Notifications : 30 dernières | 0,07 ms | Bon |
| Purge des notifications et de l'historique à chaque écriture | 0,03 à 1,8 ms | Bon (index de date) |
| Historique : page 1 | 0,11 ms | Bon |
| Historique : résumé par action (30 jours) | 55 à 75 ms | Acceptable pour une page d'administration non relue |
| Historique : recherche de texte (`ilike`) | 51 à 94 ms | Écarté : un index trigramme exigerait l'extension `pg_trgm` à installer chez chaque client |
| Événements en journées entières de la période | 0,5 ms | Bon |
| Sessions : dernière activité | 0,45 ms | Bon |
| Derniers pointages du jour | 0,25 ms | Bon |
| Horaire dynamique : pointages des employés concernés | 1,1 ms | Bon |
| Insertion des pointages manuels | une requête pour tous les employés, doublons par l'index unique | Bon |
| Contrôle des séquences (`deciderEtats`) | une requête pour tous les employés | Bon ; le regroupement en mémoire est quadratique mais négligeable (500 employés) |

Index existants : chaque clé étrangère et chaque filtre fréquent ont déjà leur index (`pointages`, `evenements_employes`, `historique`, `notifications`, `sessions`, `affectations`). Aucun index inutilisé trouvé parmi ceux examinés ; aucun n'a été retiré.

## Réglages de PostgreSQL (installateur) : écartés

| Réglage | Mesure | Décision |
| --- | --- | --- |
| `work_mem` (4 Mo) | Les seuls tris sur disque (pointages de la période) ont disparu avec le point 4 | Inchangé |
| `shared_buffers` (128 Mo) | Partie chaude (pointages récents et leurs index) bien en dessous ; le reste est servi par le cache de Windows | Inchangé ; à revoir pour un client de plusieurs milliers d'employés |
| Autovacuum (insertions) | `pointages` est surtout inséré : la carte de visibilité n'est remise à jour qu'après 20 % de nouvelles lignes. Mesuré sur 62 000 pointages récents non nettoyés : 15,5 ms, 12,9 ms après nettoyage | Gain trop faible : inchangé |
| `random_page_cost`, `effective_cache_size` | Aucun mauvais plan observé | Inchangés |

## Suites proposées (non faites)

- **Passages de badgeuse** : chaque passage fait une quinzaine de requêtes (employé, verrou, doublon, planning complet avec toutes les rotations et tous les profils, autorisations, insertion, badgeuse), plus la notification et l'historique. Un relevé de 4 000 passages au démarrage en fait environ 60 000. Lire le planning une fois par relevé et faire ces lectures dans la transaction supprimerait à la fois ce coût et le risque du point 8.
- **Historique** : au-delà d'un an de très gros volume, un index trigramme (`pg_trgm`) pour la recherche de texte, si l'extension peut être livrée avec l'installateur.
