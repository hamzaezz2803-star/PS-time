# Installateur Windows de PS Time

`PS-Time-Setup-<version>.exe` installe PS Time sur n'importe quel PC Windows 10 ou 11 (64 bits),
sans Node.js, npm ni PostgreSQL préinstallés. Le PC devient le serveur : les autres PC, les téléphones
et les badgeuses l'ouvrent par le réseau local.

## Fabriquer l'installateur (PC de développement)

Une seule fois :

1. `npm install`
2. Inno Setup 6.5 ou plus (images PNG de l'assistant) : `winget install JRSoftware.InnoSetup`. Images de l'assistant (logo PS Time sur fond marine, en-tête, œil des mots de passe) : `installateur\images\`, refaites par `installateur\images\creer-images.ps1` si le logo change
3. Archive officielle PostgreSQL pour Windows (binaires, EDB) dans `installateur\telechargements\` :
   `postgresql-18.7-3-windows-x64-binaries.zip` (https://www.enterprisedb.com/download-postgresql-binaries).
   Autre version : `.\installateur\construire.ps1 -ArchivePostgres <nom du fichier>`.

Puis, depuis **PowerShell** (pas Git Bash : la construction de Next.js y échoue) :

```powershell
.\installateur\construire.ps1
```

Étapes : tests ; construction de Next.js en mode autonome (`output: "standalone"`, seulement avec
`PS_TIME_PAQUET=1`) contre une **base vide temporaire**, pour qu'aucune donnée du PC de développement
ne soit figée dans les pages livrées ; assemblage du paquet (application, `node.exe`, migrations,
outils, PostgreSQL sans pgAdmin ni StackBuilder) ; compilation par Inno Setup.
Résultat : `installateur\sortie\PS-Time-Setup-<version>.exe` (jamais dans Git). La version est celle de `package.json`.

## Ce que fait l'installateur chez le client

Assistant en français, en administrateur :

1. **Base de données** :
   - **Sur ce PC** : PostgreSQL installé avec PS Time (service `PSTimePostgreSQL`, compte NETWORK SERVICE,
     écoute sur `localhost` seulement). Page « Base de données sur ce PC » : **nom de la base** (`ps_time`
     par défaut ; minuscules, chiffres et `_`, 63 au plus, ni `postgres` ni `template0`/`template1`),
     **port** (5432 par défaut, refusé s'il est déjà utilisé sur le PC) et **mot de passe de `postgres`**
     (12 caractères au moins, avec confirmation ; vide = aléatoire). Tout est noté dans
     `config\postgres-administrateur.txt`.
   - **Serveur PostgreSQL existant** : adresse, port, compte administrateur, mot de passe, nom de la base
     à créer, SSL. Le compte administrateur sert seulement à créer la base et les comptes.

   Les comptes de l'application `ps_time_proprietaire` et `ps_time_app` reçoivent toujours des mots de passe
   aléatoires. Un serveur qui a déjà cette base ou ces comptes est refusé sans rien modifier.
2. **Adresse** : IP fixe ou nom du PC (vide = adresse actuelle du PC), port HTTPS (443) et HTTP (80).
   Un port occupé est remplacé par 8443 ou 8080 (ou le suivant libre).
3. **Fichiers des pointages** : dossier des fichiers texte du service des pointages, `C:\PS Time\Pointages`
   par défaut (à la mise à jour : le dossier déjà configuré, modifiable). Refusés : racine d'un disque,
   dossiers de Windows, des programmes ou de PS Time. Un dossier changé garde les anciens fichiers.
4. Configuration (`outils\installer.ps1`) : migrations, secrets (`BETTER_AUTH_SECRET` propre au client),
   **certificat HTTPS** signé par une autorité propre au PC, pour toutes les adresses actuelles du PC
   (clé de l'autorité gardée dans le magasin de l'ordinateur, non exportable : voir Réseau),
   pare-feu (réseaux privés et d'entreprise ; sur un réseau classé « Public », seulement les appareils du
   même réseau local), cache des pages et des images (`app\.next\cache` et `app\.next\server\route-cache`,
   seuls dossiers de l'application où le service peut écrire), démarrage automatique au démarrage de
   Windows (tâche planifiée « PS Time », compte LOCAL SERVICE, sans ouverture de session), raccourci du
   menu Démarrer et, si la case « Créer un raccourci PS Time sur le Bureau » est cochée (par défaut), du
   Bureau, vers `https://localhost` (valable quelle que soit l'adresse du PC).
5. Page finale : adresse de PS Time, réglages des badgeuses, lien du certificat pour les téléphones.
   Case « Ouvrir PS Time » (cochée, absente si la configuration a échoué) : « Terminer » ouvre PS Time
   dans le navigateur. Si la configuration échoue, la cause est affichée, les raccourcis sont retirés et,
   pour une base sur ce PC, le service et la base créés par cet essai aussi : relancer le même Setup suffit.
   Les restes d'un ancien essai (service `PSTimePostgreSQL`, données sans `ps-time.env`) sont retirés ou mis
   de côté (`postgresql-inacheve-<date>`) au début de l'installation. Premier compte : `pstime` et le mot de passe du jour, comme d'habitude.

| Emplacement | Contenu |
| --- | --- |
| `C:\Program Files\PS Time\app` | Application Next.js autonome |
| `C:\Program Files\PS Time\node`, `pgsql` | Node.js et PostgreSQL |
| `C:\Program Files\PS Time\outils` | Serveur (`serveur.mjs`, `mandataire.mjs`), service des pointages (`pointages.mjs`, `service-pointages.mjs` minifié), base (`base.mjs` minifié), suivi de l'adresse (`adresse.ps1`), scripts d'installation. Aucun code source : l'application est minifiée par Next.js et les fichiers `.map` sont retirés à la construction |
| `C:\PS Time\Pointages` (choisi dans l'assistant) | Fichiers texte des pointages, un par jour (`AAAA\MM\pointages_AAAA-MM-JJ.txt`) : administrateurs seulement, le service ne peut qu'y ajouter des lignes. Installations d'avant le 06/12/2026 : `C:\ProgramData\PS Time\pointages` |
| `C:\ProgramData\PS Time\service-pointages` | État du service (curseurs) et copie locale des badgeuses et des employés (administrateurs et service) |
| `C:\ProgramData\PS Time\config\ps-time.env` | Secrets de l'installation (administrateurs et service seulement) |
| `C:\ProgramData\PS Time\config\postgres-administrateur.txt` | Superutilisateur PostgreSQL local (administrateurs seulement) |
| `C:\ProgramData\PS Time\postgresql` | Données PostgreSQL (base sur ce PC) |
| `C:\ProgramData\PS Time\certificats` | `serveur.pfx` et `autorite.crt` |
| `C:\ProgramData\PS Time\sauvegardes`, `journaux` | Sauvegardes, `serveur.log`, `pointages.log` et `installation.log` |

## Service des pointages

Tâche planifiée **« PS Time Pointages »** (démarre avec Windows, compte LOCAL SERVICE, relancée en cas
d'arrêt), séparée de « PS Time » : si le site ou la base s'arrête, elle continue de relire les badgeuses et
d'écrire les fichiers. Toutes les 30 secondes, elle relit la mémoire de chaque badgeuse autorisée (port
4370 : protocole C3 pour le contrôle d'accès, comme la F22 ; protocole ZK pour les pointeuses ZKTeco,
comme MB360, K40, iFace, uFace ; le bon est trouvé tout seul ; ISAPI en HTTP pour les terminaux Hikvision,
lus avec le compte de l'appareil saisi dans leur fiche), enregistre les nouveaux pointages en base
et les ajoute au fichier du jour. Au démarrage puis toutes les 10 minutes, elle **cherche les badgeuses sur
le réseau** : une nouvelle apparaît « À autoriser » dans Appareils > Badgeuses, et une badgeuse dont
l'adresse IP a changé est retrouvée par son numéro de série (aucune adresse à saisir) :

```text
date;heure;matricule;nom_prenom;type;mode;id_pointeuse;statut_sync_bdd
2026-12-04;08:02:15;EMP042;Zine Alaoui;ENTREE;EMPREINTE;CKJ1262000399;OK
```

- `type` : ENTREE, SORTIE (PAUSE_DEBUT et PAUSE_FIN si un jour la badgeuse les donne) ; `mode` : BADGE,
  EMPREINTE, MOT_DE_PASSE, VISAGE ou INCONNU ; `id_pointeuse` : numéro de série de la badgeuse.
- `statut_sync_bdd` : **OK** (en base), **ECHEC** (base injoignable : le pointage reste dans la mémoire de la
  badgeuse et sera repris), **RATTRAPE** (ligne ajoutée quand un pointage écrit ECHEC arrive en base ; la
  ligne ECHEC n'est jamais modifiée), **BADGE_INCONNU** (aucun employé n'a ce badge : `nom_prenom` porte
  « Badge <numéro> »), **NON_AUTORISE** (employé sans autorisation sur cette badgeuse : pas de pointage en base).
- Base injoignable : matricule et nom viennent de la copie locale des employés, et l'entrée ou la sortie
  est déduite du dernier pointage connu du service ce jour-là (la ligne RATTRAPE donne le type retenu par la base).
- Pas de doublon : le service retient la dernière transaction écrite et la dernière arrivée en base, par
  badgeuse ; la base reconnaît un passage déjà reçu. Badgeuse injoignable : nouvel essai au cycle suivant.
- Réglages dans `config\ps-time.env` (ajoutés à l'installation et à la mise à jour s'ils manquent), puis
  redémarrer la tâche : `PS_TIME_INTERVALLE_SYNCHRO_SECONDES` (5 à 3600, 30 par défaut),
  `PS_TIME_DOSSIER_POINTAGES`, `PS_TIME_DOSSIER_ETAT_POINTAGES`. Un autre dossier de pointages reçoit ses
  droits à la mise à jour suivante (ou à la main, comme `Proteger-DossierPointages` dans `installer.ps1`).
- Avec `PS_TIME_SERVICE_POINTAGES=1`, le site ne relève plus lui-même les passages (une seule connexion à la
  badgeuse à la fois) ; il garde la lecture des badges et empreintes.
- Les fichiers ne sont jamais supprimés : ils contiennent des matricules et des noms (exception écrite dans
  `README-projet.md`, à déclarer à la CNDP).
- Arrêter ou relancer : `Stop-ScheduledTask "PS Time Pointages"`, `Start-ScheduledTask "PS Time Pointages"` (en administrateur).

## Réseau

- `serveur.mjs` lance Next.js sur `127.0.0.1:3100` (jamais joignable du réseau), le relance s'il
  s'arrête, et ouvre deux entrées (`mandataire.mjs`) :
  - **HTTPS** : toute l'application ;
  - **HTTP** : seulement `/iclock` (les badgeuses ne font pas de HTTPS) et `/certificat-ps-time.crt` ;
    le reste est renvoyé vers HTTPS.
- L'adresse de l'appelant (`x-forwarded-for`) est réécrite par l'entrée : un client ne peut pas la
  falsifier (contrôle d'adresse privée des badgeuses, limites de tentatives par IP).
- **Téléphones** : ouvrir `http://<adresse>/certificat-ps-time.crt`, installer le certificat
  (Android : Paramètres > Sécurité > Installer un certificat > Certificat CA ; iPhone : Réglages >
  Profil téléchargé, puis Général > Informations > Réglages des certificats > activer la confiance).
  Ensuite plus d'avertissement, et caméra, position et application installable fonctionnent.
- **Adresse du PC suivie** : tâche « PS Time Adresse » (compte SYSTEM, `outils\adresse.ps1`) au démarrage
  et à chaque connexion à un réseau. Si une adresse actuelle du PC manque dans le certificat, un nouveau
  certificat est signé par l'autorité de l'installation (les téléphones n'ont rien à refaire) et le site
  redémarre ; la connexion accepte les adresses actuelles du PC (`originesInstallation`). Une installation
  d'avant le 06/12/2026 (clé de l'autorité supprimée) reçoit une nouvelle autorité la première fois :
  reposer `/certificat-ps-time.crt` sur les téléphones. Seules les badgeuses en ADMS (qui appellent PS Time)
  gardent l'adresse du PC dans leurs réglages : une **IP fixe** (réservation dans la box) reste conseillée.

## Mise à jour et désinstallation

- **Mise à jour** : lancer le nouveau `PS-Time-Setup-<version>.exe`. Il arrête PS Time, remplace
  l'application, **sauvegarde la base** (`sauvegardes\avant-mise-a-jour-<date>.dump`, `pg_dump`),
  applique les migrations et relance. Aucune question posée.
- **Désinstallation** (Paramètres Windows > Applications) : retire le démarrage automatique, le service
  PostgreSQL, le pare-feu et le certificat de confiance. Les **données sont gardées** dans
  `C:\ProgramData\PS Time` ; une réinstallation les retrouve. Pour tout effacer, supprimer ce dossier.
- Restaurer une copie `.dump` : `pg_restore` (dossier `C:\Program Files\PS Time\pgsql\bin`) avec le
  compte `postgres`, ou Administration > Sauvegarde pour les fichiers `.sql` de PS Time.

## Terminal Hikvision (visage, empreinte, carte)

1. Sur l'appareil (ou par son adresse dans un navigateur) : adresse IP fixe sur le réseau du PC, **fuseau
   GMT+00:00 sans heure d'été** (Casablanca) et heure du PC (« Synchroniser avec l'ordinateur »). Un appareil
   décalé date mal ses passages.
2. Chaque employé y est enregistré avec, comme **n° d'employé**, les chiffres de son n° de badge
   (badge `B1013` : n° `1013`) : à la main, ou par « Envoyer les employés » (étape 4).
3. Appareils > Badgeuses > Rechercher : le terminal apparaît « À autoriser ». L'autoriser, puis ouvrir sa
   fiche (crayon) et saisir l'identifiant et le mot de passe d'administration de l'appareil. Après trois
   mots de passe faux, l'appareil bloque son compte : PS Time n'insiste pas (« Identifiants refusés »).
4. « Envoyer les employés » ajoute à l'appareil les employés qui lui manquent (n° et nom seulement) ;
   chacun y enregistre ensuite son visage ou son empreinte.

## Pas encore fait

- Signature de l'exe (certificat de signature de code) : sans elle, Windows SmartScreen avertit.
- Le certificat HTTPS (820 jours) est refait par « PS Time Adresse » 30 jours avant sa fin (démarrage du PC
  ou connexion à un réseau) ; l'autorité (10 ans) n'est pas encore renouvelée.
- Fabrication automatique par GitHub Actions.
- Service des pointages : badgeuses Dahua, Suprema, Anviz... seulement détectées, non relevées ;
  pointeuses ZK à clé de communication ou seulement en UDP non relevées ; un état du service perdu (dossier `service-pointages` effacé) fait réécrire la mémoire des badgeuses dans les fichiers.
