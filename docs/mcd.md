# PS Time : modèle conceptuel des données (MCD) et diagramme de classes

Tiré de `src/lib/donnees/schema.ts` (37 tables, 06/12/2026). Les diagrammes sont en Mermaid : ils s'affichent dans GitHub, VS Code (extension Mermaid) ou sur <https://mermaid.live> (copier un bloc).

## 1. Comment lire les liens

| Lien UML | Notation Mermaid | Règle utilisée dans PS Time | Exemple |
| --- | --- | --- | --- |
| **Composition** (losange plein) | `A *-- B` | La partie **meurt avec le tout** : clé étrangère `on delete cascade`, ou partie qui n'a pas de sens seule | Un pointage est supprimé avec son employé |
| **Agrégation** (losange vide) | `A o-- B` | Le tout **regroupe** des parties qui **survivent** : `set null`, ou `restrict` (on ne supprime pas le tout tant qu'il a des parties) | Un département regroupe des employés |
| **Association** (trait simple) | `A --> B` | Simple référence, sans idée de tout et de partie (auteur, événement utilisé, profil utilisé) | `pointages.saisi_par` vers l'utilisateur |
| **Héritage** (triangle) | `A <\|-- B` | Spécialisation **conceptuelle**. En base, une seule table + une colonne qui distingue (héritage « table unique ») | Super administrateur, administrateur, compte d'employé |
| **Classe d'association** | table de liaison | Lien plusieurs-à-plusieurs qui porte des données | `droits_conges_pieces_jointes` |

**Cardinalités** : en UML, la multiplicité s'écrit du côté de la classe concernée (`1`, `0..1`, `0..*`, `1..*`). En Merise, la cardinalité `(min,max)` s'écrit du côté de l'entité et se lit « une occurrence de cette entité participe min à max fois ». Le tableau du §8 donne les deux.

## 2. Vue d'ensemble (sans attributs)

```mermaid
classDiagram
direction LR
  %% Comptes
  utilisateurs "1" *-- "0..*" sessions
  utilisateurs "1" *-- "1..*" comptes
  utilisateurs "1" *-- "0..*" autorisations_pages
  utilisateurs "1" *-- "0..1" photos_utilisateurs
  employes "1" *-- "0..1" utilisateurs : compte d'employé

  %% Organisation
  sites "0..1" o-- "0..*" departements
  sites "0..1" o-- "0..*" postes
  sites "0..1" o-- "0..*" employes
  departements "0..1" o-- "0..*" departements : parent
  postes "0..1" o-- "0..*" postes : parent
  departements "1" o-- "0..*" employes
  postes "0..1" o-- "0..*" employes
  groupes "0..1" o-- "0..*" employes : membres

  %% Employé
  employes "1" *-- "0..20" informations_employes
  employes "1" *-- "0..1" photos_employes
  employes "1" *-- "0..*" pointages
  pointages "1" *-- "0..1" photos_pointages

  %% Planning
  profils_horaires "1" *-- "1..*" plages_profils
  rotations "1" *-- "1..31" jours_rotation
  jours_rotation "0..*" --> "1" profils_horaires
  affectations "0..*" --> "1" rotations
  affectations "0..*" --> "0..1" groupes
  affectations "0..*" --> "0..1" employes
  regles_horaires "0..*" --> "1" profils_horaires

  %% Événements et congés
  employes "1" *-- "0..*" evenements_employes
  evenements_employes "0..*" --> "1" evenements
  employes "1" *-- "0..*" droits_conges
  droits_conges "0..*" --> "1" evenements
  droits_conges "1" *-- "0..*" droits_conges_pieces_jointes
  pieces_jointes "1" *-- "1..*" droits_conges_pieces_jointes

  %% Compteurs
  compteurs "1" *-- "1..*" compteurs_versions

  %% Badgeuses
  badgeuses "1" *-- "0..*" envois_badgeuses
  badgeuses "1" *-- "0..*" enrolements_badgeuses
  badgeuses "1" *-- "0..*" identifiants_badgeuses
  employes "1" *-- "0..*" envois_badgeuses
  employes "1" *-- "0..*" enrolements_badgeuses
  employes "1" *-- "0..*" identifiants_badgeuses

  %% Traçabilité
  notifications "0..*" --> "0..1" utilisateurs : auteur
  historique "0..*" --> "0..1" utilisateurs : auteur
```

Tables **sans lien** : `jours_feries`, `verifications` (jetons de Better Auth), `entreprise` (une seule ligne) et `parametres` (n'ont qu'un auteur, voir §7).

## 3. Comptes, droits et héritage des utilisateurs

```mermaid
classDiagram
  class utilisateurs {
    +uuid id
    +string identifiant «unique»
    +string email «unique»
    +bool email_verifie
    +string nom
    +string image
    +bool doit_changer_mot_de_passe
    +bool est_actif
    +bool est_super_admin
    +datetime notifications_lues_le
    +uuid employe_id «unique, 0..1»
    +string telephone
  }
  class sessions {
    +uuid id
    +string jeton «unique»
    +datetime expire_le
    +string adresse_ip
    +string agent_utilisateur
  }
  class comptes {
    +uuid id
    +string fournisseur_id
    +string compte_id
    +string mot_de_passe «empreinte scrypt»
  }
  class autorisations_pages {
    +uuid id
    +string page
  }
  class photos_utilisateurs {
    +uuid utilisateur_id «PK»
    +string type_mime
    +bytea contenu
    +int taille_octets
  }
  class SuperAdministrateur {
    est_super_admin = vrai
    toutes les pages
  }
  class Administrateur {
    est_super_admin = faux
    employe_id vide
    pages accordées une par une
  }
  class CompteEmploye {
    employe_id renseigné
    aucune page, seulement Mon pointage
  }

  utilisateurs <|-- SuperAdministrateur
  utilisateurs <|-- Administrateur
  utilisateurs <|-- CompteEmploye
  utilisateurs "1" *-- "0..*" sessions
  utilisateurs "1" *-- "1..*" comptes
  utilisateurs "1" *-- "0..*" autorisations_pages
  utilisateurs "1" *-- "0..1" photos_utilisateurs
  Administrateur "1" -- "0..*" autorisations_pages : seul à en avoir
  CompteEmploye "0..1" -- "1" employes : se connecte pour
```

Héritage **{complet, disjoint}** : chaque utilisateur est exactement l'un des trois. En base, une seule table `utilisateurs` ; le type se déduit de `est_super_admin` et `employe_id` (contrainte `check` : un compte d'employé n'est jamais super administrateur).

## 4. Personnel (organisation et employé)

```mermaid
classDiagram
  class sites {
    +uuid id
    +string nom «unique»
    +string adresse
  }
  class departements {
    +uuid id
    +string nom
    +uuid parent_id
    +uuid site_id
  }
  class postes {
    +uuid id
    +string code «unique»
    +string nom
    +uuid parent_id
    +int ordre
    +uuid site_id
  }
  class groupes {
    +uuid id
    +string nom «unique»
    +string description
  }
  class employes {
    +uuid id
    +string matricule «unique»
    +string numero_badge «unique»
    +string prenom
    +string nom
    +uuid departement_id
    +uuid poste_id
    +uuid groupe_id
    +uuid site_id
    +string genre
    +string type_piece_identite
    +string numero_piece_identite
    +string telephone
    +string email
    +string type_emploi
    +date date_embauche
    +date date_debut_emploi
    +date date_fin_emploi
    +bool horaire_dynamique
    +bool pointage_distance
    +string appareils_distance
    +bool distance_exige_position
    +bool distance_exige_photo
    +bool distance_droit_mission
    +bool distance_droit_heures_sup
    +string doigts_a_enroler
  }
  class informations_employes {
    +uuid id
    +string libelle
    +string valeur
  }
  class photos_employes {
    +uuid employe_id «PK»
    +string type_mime
    +bytea contenu
    +int taille_octets
  }

  sites "0..1" o-- "0..*" departements
  sites "0..1" o-- "0..*" postes
  sites "0..1" o-- "0..*" employes
  departements "0..1" o-- "0..*" departements : parent / enfants
  postes "0..1" o-- "0..*" postes : parent / enfants
  departements "1" o-- "0..*" employes
  postes "0..1" o-- "0..*" employes
  groupes "0..1" o-- "0..*" employes : membres
  employes "1" *-- "0..20" informations_employes
  employes "1" *-- "0..1" photos_employes
```

- `departements` et `postes` : **agrégation réflexive** (arbre). `restrict` : un parent qui a des enfants ne peut pas être supprimé.
- `departements` → `employes` : agrégation **obligatoire** (un employé a toujours un département, `restrict`).
- `postes` et `groupes` → `employes` : agrégation **facultative** (`set null` : supprimer le poste ou le groupe garde l'employé).

## 5. Planning (profils, rotations, affectations, horaire dynamique)

```mermaid
classDiagram
  class profils_horaires {
    +uuid id
    +string code «unique, 3 car.»
    +string nom «unique»
    +string type «travail | repos»
    +bool est_badge
    +int repas_minimum_minutes
    +int repas_maximum_minutes
    +string couleur_fond
    +string couleur_texte
  }
  class plages_profils {
    +uuid id
    +int debut_minutes
    +int fin_minutes
    +string type «fixe, variable, repas...»
  }
  class rotations {
    +uuid id
    +string nom «unique»
    +string type «hebdomadaire | cycle»
    +int nombre_jours
  }
  class jours_rotation {
    +uuid id
    +int numero_jour
  }
  class affectations {
    +uuid id
    +date date_debut
    +date date_fin
  }
  class AffectationGroupe {
    groupe_id renseigné
  }
  class AffectationEmploye {
    employe_id renseigné
  }
  class regles_horaires {
    +uuid id
    +int debut_minutes
    +int fin_minutes
    +string jours_semaine
    +bool est_actif
    +string couleur
  }

  profils_horaires "1" *-- "1..*" plages_profils
  rotations "1" *-- "1..31" jours_rotation
  jours_rotation "0..*" --> "1" profils_horaires : profil du jour
  affectations "0..*" --> "1" rotations
  affectations <|-- AffectationGroupe
  affectations <|-- AffectationEmploye
  AffectationGroupe "0..*" --> "1" groupes
  AffectationEmploye "0..*" --> "1" employes
  regles_horaires "0..*" --> "1" profils_horaires : profil appliqué
```

- `plages_profils` et `jours_rotation` : **composition** (`cascade`).
- `jours_rotation` → `profils_horaires` et `regles_horaires` → `profils_horaires` : **association** (`restrict` : un profil utilisé ne peut pas être supprimé).
- `affectations` : **héritage {complet, disjoint}** réalisé par la contrainte `affectations_une_seule_cible` (`groupe_id` **ou** `employe_id`, jamais les deux). C'est aussi une association ternaire « une rotation pour une cible pendant une période ».
- Lien logique non stocké par clé : les employés dont `horaire_dynamique` est vrai suivent **toutes** les règles actives.

## 6. Présence, événements, congés et compteurs

```mermaid
classDiagram
  class pointages {
    +uuid id
    +datetime horodatage «UTC»
    +string etat «entree, sortie...»
    +string source «manuel | distance | badgeuse»
    +string appareil
    +string moyen
    +decimal latitude
    +decimal longitude
    +int precision_metres
    +string remarque
  }
  class PointageManuel {
    source = manuel
    saisi_par renseigné
  }
  class PointageDistance {
    source = distance
    appareil, position
  }
  class PointageBadgeuse {
    source = badgeuse
    moyen
  }
  class photos_pointages {
    +uuid pointage_id «PK»
    +bytea contenu «JPEG ≤ 200 Ko»
  }
  class evenements {
    +uuid id
    +string code «unique»
    +string nom «unique»
    +string type «absence | presence»
    +string effet
    +string unite_saisie
    +int duree_minutes
    +bool est_prioritaire_sur_pointages
    +bool est_soumis_droits
    +bool est_visible_planning
    +int priorite
    +string code_paie
  }
  class evenements_employes {
    +uuid id
    +date date_debut
    +date date_fin
    +int debut_minutes
    +int fin_minutes
    +string remarque
    +bool est_justification
  }
  class droits_conges {
    +uuid id
    +date date_debut
    +date date_fin
    +decimal jours_acquis
    +decimal jours_reliquat
    +decimal supplement_1_2_3
    +string unite_saisie
    +bool est_confirme
    +bool est_reporte
    +bool est_bloquant
    +string remarque
  }
  class pieces_jointes {
    +uuid id
    +string nom_fichier
    +string type_mime
    +int taille_octets
    +bytea contenu
  }
  class droits_conges_pieces_jointes {
    +uuid droit_id «PK»
    +uuid piece_jointe_id «PK»
  }
  class compteurs {
    +uuid id
    +string code «unique»
    +string libelle «unique»
    +string formule
    +int nom_court «unique»
    +string remise_cumul
    +string depart_droit
    +string unite
    +bool est_actif
    +int version
    +int numero_pack
    +string famille
  }
  class compteurs_versions {
    +uuid id
    +int version
    +string formule
    +string unite
    +string remise_cumul
    +string depart_droit
  }

  employes "1" *-- "0..*" pointages
  pointages <|-- PointageManuel
  pointages <|-- PointageDistance
  pointages <|-- PointageBadgeuse
  PointageDistance "1" *-- "0..1" photos_pointages
  employes "1" *-- "0..*" evenements_employes
  evenements_employes "0..*" --> "1" evenements
  employes "1" *-- "0..*" droits_conges
  droits_conges "0..*" --> "1" evenements : code droit
  droits_conges "1" *-- "0..*" droits_conges_pieces_jointes
  pieces_jointes "1" *-- "1..*" droits_conges_pieces_jointes
  compteurs "1" *-- "1..*" compteurs_versions
  compteurs ..> evenements : depart_droit (code, lien logique)
```

- `pointages` : **héritage {complet, disjoint}** selon `source` ; seule la sous-classe « à distance » peut avoir une photo (composition `0..1`, `cascade`).
- `evenements_employes` et `droits_conges` : **composition** avec l'employé (`cascade`), **association** avec l'événement (`restrict` : un événement utilisé ne se supprime pas).
- `droits_conges` ↔ `pieces_jointes` : **plusieurs-à-plusieurs** porté par la **classe d'association** `droits_conges_pieces_jointes` (clé double, `cascade` des deux côtés). Une pièce qui ne justifie plus aucun droit est supprimée par l'application, d'où `1..*` côté droits pour une pièce existante.
- `compteurs_versions` : **composition conceptuelle** (`restrict` en base, mais un compteur n'est jamais supprimé, il se désactive).

Héritage conceptuel possible aussi pour `evenements` (`EvenementAbsence` / `EvenementPresence` selon `type`) et pour `compteurs` (standard si `numero_pack` renseigné, personnalisé sinon).

## 7. Badgeuses et traçabilité

```mermaid
classDiagram
  class badgeuses {
    +uuid id
    +string numero_serie «unique»
    +string modele
    +string version
    +string adresse
    +bool est_autorisee
    +datetime dernier_contact_le
    +datetime dernier_passage_le
    +string badge_inconnu
    +int nombre_personnes
    +int nombre_empreintes
    +string adresse_demandee
  }
  class envois_badgeuses {
    +uuid id
    +int numero
    +int code_fiche
    +int code_permission
    +int tentatives
    +datetime envoye_le
  }
  class enrolements_badgeuses {
    +uuid id
    +int numero
    +int doigt «0 à 9»
    +int code
    +datetime demande_le
    +datetime envoye_le
  }
  class identifiants_badgeuses {
    +uuid id
    +string element «badge | doigt»
    +datetime vu_le
  }
  class notifications {
    +uuid id
    +string module
    +string action
    +string objet
    +string libelle
    +string lien
    +string auteur_nom
  }
  class historique {
    +uuid id
    +string action
    +string objet
    +string module
    +string libelle
    +string lien
    +string auteur_nom
    +string auteur_identifiant
  }

  badgeuses "1" *-- "0..*" envois_badgeuses
  badgeuses "1" *-- "0..*" enrolements_badgeuses
  badgeuses "1" *-- "0..*" identifiants_badgeuses
  employes "1" *-- "0..*" envois_badgeuses
  employes "1" *-- "0..*" enrolements_badgeuses
  employes "1" *-- "0..*" identifiants_badgeuses
  notifications "0..*" --> "0..1" utilisateurs : auteur
  historique "0..*" --> "0..1" utilisateurs : auteur
```

`envois_badgeuses`, `enrolements_badgeuses` et `identifiants_badgeuses` sont des **classes d'association** entre `badgeuses` et `employes` (plusieurs-à-plusieurs avec données), supprimées si l'un des deux disparaît.

**Associations « auteur »** (toutes `set null`, multiplicité `0..*` → `0..1` vers `utilisateurs`) : `parametres.modifie_par`, `notifications.auteur_id`, `historique.auteur_id`, `pointages.saisi_par`, `evenements_employes.saisi_par`, `droits_conges.saisi_par`, `pieces_jointes.ajoute_par`, `compteurs.cree_par` et `modifie_par`, `compteurs_versions.modifie_par`, `entreprise.modifie_par`. Le nom de l'auteur est recopié dans `notifications` et `historique` pour rester lisible après la suppression du compte.

## 8. Tableau complet des relations

| # | Relation (verbe Merise) | Entité A (card. Merise) | Entité B (card. Merise) | UML A → B | Type | `on delete` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ouvre | utilisateurs (0,n) | sessions (1,1) | 1 → 0..* | Composition | cascade |
| 2 | possède | utilisateurs (1,n) | comptes (1,1) | 1 → 1..* | Composition | cascade |
| 3 | reçoit | utilisateurs (0,n) | autorisations_pages (1,1) | 1 → 0..* | Composition | cascade |
| 4 | a pour photo | utilisateurs (0,1) | photos_utilisateurs (1,1) | 1 → 0..1 | Composition | cascade |
| 5 | se connecte avec | employes (0,1) | utilisateurs (0,1) | 1 → 0..1 | Composition | cascade |
| 6 | regroupe | sites (0,n) | departements (0,1) | 0..1 → 0..* | Agrégation | restrict |
| 7 | regroupe | sites (0,n) | postes (0,1) | 0..1 → 0..* | Agrégation | restrict |
| 8 | regroupe | sites (0,n) | employes (0,1) | 0..1 → 0..* | Agrégation | restrict |
| 9 | est parent de | departements (0,n) | departements (0,1) | 0..1 → 0..* | Agrégation réflexive | restrict |
| 10 | est parent de | postes (0,n) | postes (0,1) | 0..1 → 0..* | Agrégation réflexive | restrict |
| 11 | emploie | departements (0,n) | employes (1,1) | 1 → 0..* | Agrégation | restrict |
| 12 | occupe | postes (0,n) | employes (0,1) | 0..1 → 0..* | Agrégation | set null |
| 13 | appartient à | groupes (0,n) | employes (0,1) | 0..1 → 0..* | Agrégation | set null |
| 14 | complète | employes (0,20) | informations_employes (1,1) | 1 → 0..20 | Composition | cascade |
| 15 | a pour photo | employes (0,1) | photos_employes (1,1) | 1 → 0..1 | Composition | cascade |
| 16 | pointe | employes (0,n) | pointages (1,1) | 1 → 0..* | Composition | cascade |
| 17 | saisit | utilisateurs (0,n) | pointages (0,1) | 0..1 ← 0..* | Association | set null |
| 18 | justifie | pointages (0,1) | photos_pointages (1,1) | 1 → 0..1 | Composition | cascade |
| 19 | découpe | profils_horaires (1,n) | plages_profils (1,1) | 1 → 1..* | Composition | cascade |
| 20 | compose | rotations (1,n) | jours_rotation (1,1) | 1 → 1..31 | Composition | cascade |
| 21 | applique | profils_horaires (0,n) | jours_rotation (1,1) | 1 ← 0..* | Association | restrict |
| 22 | est affectée | rotations (0,n) | affectations (1,1) | 1 ← 0..* | Association | restrict |
| 23 | suit (groupe) | groupes (0,n) | affectations (0,1) | 0..1 ← 0..* | Association (XOR avec 24) | restrict |
| 24 | suit (employé) | employes (0,n) | affectations (0,1) | 0..1 ← 0..* | Association (XOR avec 23) | restrict |
| 25 | reconnaît | profils_horaires (0,n) | regles_horaires (1,1) | 1 ← 0..* | Association | restrict |
| 26 | a | employes (0,n) | evenements_employes (1,1) | 1 → 0..* | Composition | cascade |
| 27 | motive | evenements (0,n) | evenements_employes (1,1) | 1 ← 0..* | Association | restrict |
| 28 | saisit | utilisateurs (0,n) | evenements_employes (0,1) | 0..1 ← 0..* | Association | set null |
| 29 | dispose de | employes (0,n) | droits_conges (1,1) | 1 → 0..* | Composition | cascade |
| 30 | porte sur | evenements (0,n) | droits_conges (1,1) | 1 ← 0..* | Association | restrict |
| 31 | est justifié par | droits_conges (0,n) | pieces_jointes (1,n) | 0..* ↔ 1..* | Plusieurs-à-plusieurs (classe d'association `droits_conges_pieces_jointes`) | cascade |
| 32 | ajoute | utilisateurs (0,n) | pieces_jointes (0,1) | 0..1 ← 0..* | Association | set null |
| 33 | versionne | compteurs (1,n) | compteurs_versions (1,1) | 1 → 1..* | Composition conceptuelle | restrict |
| 34 | crée / modifie | utilisateurs (0,n) | compteurs (0,1) | 0..1 ← 0..* (×2) | Association | set null |
| 35 | modifie | utilisateurs (0,n) | compteurs_versions (0,1) | 0..1 ← 0..* | Association | set null |
| 36 | reçoit | badgeuses (0,n) ; employes (0,n) | envois_badgeuses (1,1) | classe d'association | Composition des deux côtés | cascade |
| 37 | enrôle | badgeuses (0,n) ; employes (0,n) | enrolements_badgeuses (1,1) | classe d'association | Composition des deux côtés | cascade |
| 38 | connaît | badgeuses (0,n) ; employes (0,n) | identifiants_badgeuses (1,1) | classe d'association | Composition des deux côtés | cascade |
| 39 | est l'auteur de | utilisateurs (0,n) | notifications (0,1) | 0..1 ← 0..* | Association | set null |
| 40 | est l'auteur de | utilisateurs (0,n) | historique (0,1) | 0..1 ← 0..* | Association | set null |
| 41 | règle | utilisateurs (0,n) | parametres (0,1) | 0..1 ← 0..* | Association | set null |
| 42 | modifie | utilisateurs (0,n) | entreprise (0,1) | 0..1 ← 0..* | Association | set null |

**Héritages** (tous conceptuels, une seule table en base) :

| Classe mère | Sous-classes | Colonne qui distingue | Contraintes |
| --- | --- | --- | --- |
| `utilisateurs` | SuperAdministrateur, Administrateur, CompteEmploye | `est_super_admin`, `employe_id` | {complet, disjoint} |
| `affectations` | AffectationGroupe, AffectationEmploye | `groupe_id` / `employe_id` | {complet, disjoint}, `check` en base |
| `pointages` | PointageManuel, PointageDistance, PointageBadgeuse | `source` | {complet, disjoint} |
| `evenements` | EvenementAbsence, EvenementPresence | `type` (et `effet`) | {complet, disjoint} |
| `compteurs` | CompteurStandard, CompteurPersonnalise | `numero_pack` vide ou non | {complet, disjoint} |
| `profils_horaires` | ProfilTravail, ProfilRepos | `type` | {complet, disjoint} |
