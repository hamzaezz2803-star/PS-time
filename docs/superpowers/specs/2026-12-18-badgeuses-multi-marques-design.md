# Badgeuses de toutes marques : conception

Date : 18/12/2026. Demande du responsable : « PS Time doit détecter tous les types de badgeuses » (premier appareil en main : Hikvision DS-K1T…, visage, empreinte, carte, en `192.168.1.64`).

## Intention

Chez un client, la marque de la badgeuse ne doit jamais bloquer PS Time. Aujourd'hui tout est écrit pour ZKTeco (recherche sur le port 4370, protocoles ZK, C3 et ADMS). Le terminal Hikvision répond sur les ports 80, 443 et 8000, le port 4370 est fermé : « Rechercher les badgeuses » ne le trouve pas.

## Approches

| Voie | Principe | Retenue |
| --- | --- | --- |
| A. Base commune + un pilote par marque | Le commun (service des pointages, fichier texte, autorisations, doublons, employé par numéro de badge) ne dépend plus de la marque ; chaque marque apporte un pilote. Recherche élargie à plusieurs marques ; une marque n'est « prise en charge » qu'après essai sur un vrai appareil. | **Oui, d'abord** (choix du responsable) |
| B. Tous les pilotes d'un coup | Écrire ZKTeco, Hikvision, Dahua, Suprema, Anviz... sans appareil | Non : code jamais essayé présenté comme fiable, risque de pointages perdus |
| C. Import universel d'un fichier | Import du fichier de pointages exporté par le logiciel de la marque (CSV/TXT, colonnes choisies une fois) | **Oui, ensuite** (choix du responsable), comme filet de sécurité |

## Objectifs (étape A)

1. **Pilote par marque** : une seule interface que le service des pointages et la page Badgeuses appellent, quelle que soit la marque :
   - `detecter(adresse)` : est-ce un appareil de cette marque ? modèle, n° de série, version si l'appareil les donne ;
   - `lirePassages(badgeuse, curseur)` : passages en mémoire depuis le curseur, déjà convertis en passages communs (n° de transaction croissant, numéro de badge, moyen, heure de Casablanca, accepté ou refusé) ;
   - `estPriseEnCharge` : vrai seulement pour une marque essayée sur un vrai appareil.
   Le pilote ZKTeco reprend le code actuel (`badgeuses-memoire.ts`, C3 puis ZK) sans changer son comportement.
2. **Recherche élargie** (`rechercherBadgeuses`) :
   - ZKTeco : comme aujourd'hui (port 4370) ;
   - Hikvision : sondage SADP (UDP 37020, multidiffusion `239.255.255.250`), qui donne modèle, n° de série, MAC et version **sans mot de passe** ; sinon, port 80 ou 443 qui répond comme ISAPI (`/ISAPI/System/deviceInfo` en 401 Digest) ;
   - Dahua (37777), Suprema (51211), Anviz (5010) : port ouvert seulement, donc « marque probable ».
   Une badgeuse d'une marque prise en charge, avec un n° de série, est ajoutée « À autoriser » comme aujourd'hui. Un appareil d'une marque non prise en charge s'affiche dans la page (marque, adresse, « Non prise en charge »), **sans être enregistré en base** (pas de n° de série fiable).
3. **Pilote Hikvision** (ISAPI, HTTP sur le réseau local, authentification Digest) :
   - fiche : `GET /ISAPI/System/deviceInfo` (modèle, n° de série, version) ;
   - passages : `POST /ISAPI/AccessControl/AcsEvent?format=json`, recherche par `searchID` et pages (`searchResultPosition`, `maxResults`), événements majeurs « événement » (5) ; le `serialNo` sert de curseur ; `employeeNoString` = numéro de badge PS Time ; moyen d'après le code mineur (carte, empreinte, visage) ; heure lue avec son décalage puis convertie ;
   - les codes mineurs exacts (passage accepté par carte, empreinte, visage ; refus) sont **relevés sur l'appareil** du responsable et figés dans des tests.

   **Relevé sur l'appareil du responsable (18/12/2026, DS-K1T342MFWX-E1, micrologiciel V4.39.180)** :
   - `5` / `38` : empreinte acceptée, avec `employeeNoString` (« 1013 » pour l'employé au badge B1013 : rattaché par les chiffres du badge, règle existante) ;
   - `5` / `76` : visage non reconnu ; `5` / `39` : empreinte non reconnue (sans numéro d'employé : ignorés, comme un refus ZKTeco) ;
   - `5` / `21` et `22` : porte ouverte et refermée ; majeurs `1` (alarme), `2` (incident), `3` (opération de l'administrateur) : ignorés ;
   - `5` / `75` : visage accepté, **confirmé** sur l'appareil (18/12/2026, n° 35 à 61) ; `5` / `1` (carte acceptée) : code connu de Hikvision, à confirmer avec une carte ;
   - seule règle retenue : un événement est un passage s'il est de majeur `5` **et** porte un `employeeNoString`, avec un code mineur de la liste des passages acceptés.
   - Les `serialNo` ne suivent **pas** l'ordre des heures (horloge corrigée en cours d'essai) et une recherche par période a omis des événements : le relevé cherche par numéro (`beginSerialNo` = curseur + 1) quand l'appareil le permet, sinon sur une large période, et le curseur reste le plus grand `serialNo` traité.
   - L'appareil était réglé sur `+09:30` avec 1 h 30 d'avance : la page Badgeuses signale une Hikvision dont l'heure s'écarte de plus de 60 s de celle du serveur (« Heure à régler »), comme pour ZKTeco.
   - N° de série de 46 caractères avec tirets (`DS-K1T342MFWX-E1…`) : `badgeuses.numero_serie` passe à 60 caractères, tirets acceptés.
4. **Identifiants de l'appareil** : Hikvision exige le compte `admin` et son mot de passe pour toute lecture. Le super administrateur les saisit dans « Modifier la badgeuse » (champ mot de passe, jamais réaffiché). Stockés **chiffrés** (AES-256-GCM, clé dérivée de `BETTER_AUTH_SECRET` par HKDF), jamais dans les journaux ni l'historique. Tant qu'ils manquent ou sont refusés (401), la badgeuse affiche « Identifiants à saisir » ou « Identifiants refusés » et n'est pas relue.
5. **Moyen VISAGE** : déjà prévu dans le fichier texte ; ajouté à `pointages.moyen` (`visage`) et aux icônes du Détail jour.
6. **Page Badgeuses** : colonne ou pastille **Marque** ; Synchroniser (réglage de l'heure), Envoyer les employés, doigts et adresse IP restent **ZKTeco seulement** (boutons désactivés avec la raison pour les autres marques).

## Données (migration)

- `badgeuses.numero_serie` : 60 caractères, `^[A-Za-z0-9-]{6,60}$`.
- `badgeuses.marque` (`zkteco` par défaut pour l'existant, `hikvision`, `check` sur la liste des marques prises en charge).
- `badgeuses.identifiant_appareil` (60) et `badgeuses.mot_de_passe_chiffre` (texte : nonce + chiffré + étiquette, en base64), vides pour ZKTeco, renseignés ensemble (`check`).
- `pointages.moyen` : `visage` ajouté au `check`.
- Copie locale du service (`copie-locale.json`) : marque et identifiants **chiffrés** ajoutés, pour relire une Hikvision quand la base est injoignable.
- Sauvegarde : les colonnes suivent d'elles-mêmes ; un mot de passe chiffré par une autre installation est illisible : à ressaisir (statut « Identifiants à saisir »).

## Non-objectifs (étape A)

- Envoyer les employés, enrôler un doigt ou un visage, changer l'adresse IP, régler l'heure sur une Hikvision.
- Recevoir les passages poussés par l'appareil (ISUP, « HTTP listening ») : on relit la mémoire, comme pour ZKTeco.
- Pilotes Dahua, Suprema, Anviz et autres : seulement détectés, jusqu'à ce qu'un appareil soit disponible pour l'essai.
- Aucune donnée biométrique lue ni stockée (règle du 24/11/2026 inchangée).

## Anti-objectifs

- Afficher « prise en charge » pour une marque jamais essayée.
- Un mot de passe d'appareil en clair où que ce soit (base, fichier, journal, sauvegarde).
- Changer le comportement des badgeuses ZKTeco déjà installées.

## Étape C (conçue plus tard, à part)

Import d'un fichier de pointages (CSV/TXT) exporté par le logiciel de n'importe quelle marque : correspondance des colonnes gardée par badgeuse, mêmes règles que le relevé (numéro de badge, doublons à 60 s, autorisations), tracé dans l'historique.

## Contraintes

- Le service des pointages, la copie locale, les curseurs `fichier` / `base` et le fichier texte gardent leur fonctionnement (règles du 05/12/2026).
- Une connexion à la fois par badgeuse (`PS_TIME_SERVICE_POINTAGES=1`).
- HTTP vers l'appareil seulement sur le réseau local privé ; certificat de l'appareil non vérifié en HTTPS (auto-signé), choix noté.
- Pas de nouvelle bibliothèque : Digest et SADP écrits à la main (Node `crypto`, `dgram`, `fetch`), logique pure testée dans `lib/metier/badgeuses/`.

## Laissé au constructeur

Découpage exact des fichiers (`lib/metier/badgeuses/pilotes/...`), taille des pages ISAPI, délais d'attente, textes affichés (`lib/textes/appareils.ts`).
