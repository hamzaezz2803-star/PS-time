# Badgeuses de toutes marques (étape A) : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** PS Time reconnaît les badgeuses de plusieurs marques sur le réseau et relève les pointages des terminaux Hikvision (ISAPI) comme ceux des ZKTeco, sans changer le comportement des ZKTeco.

**Architecture :** un pilote par marque derrière `lireMemoireBadgeuse`. Le pilote Hikvision rend des lignes au **même format** que la mémoire ZKTeco (`{ index, pin, verified, eventtype, time }`), si bien que `transactionsAReprendre`, `passagesDeTransactions`, `instantDuPassage`, `enregistrerPassageBadgeuse`, le fichier texte et les autorisations servent sans changement. La recherche réseau ajoute SADP (Hikvision) et des ports connus (Dahua, Suprema, Anviz).

**Tech Stack :** Next.js 16, TypeScript strict, Drizzle + PostgreSQL, zod, Node `crypto` / `dgram` / `fetch`, tests `node --test`.

**Spec :** `docs/superpowers/specs/2026-12-18-badgeuses-multi-marques-design.md`

## Global Constraints

- Lire avant tout : `AGENTS.md` et les fichiers de `.agents/rules/` (qualité, sécurité, base de données, design). Noms et textes en français ; textes affichés dans `lib/textes/appareils.ts` ; pas de phrase d'aide ni de `placeholder`.
- Aucune nouvelle bibliothèque.
- Mot de passe d'appareil : jamais en clair en base, dans un fichier, un journal ou l'historique ; AES-256-GCM, clé = HKDF-SHA256(`BETTER_AUTH_SECRET`, sel `ps-time`, info `badgeuses-identifiants`, 32 octets).
- Aucune donnée biométrique lue ni stockée : seuls numéro d'employé, heure, code d'événement et mode de vérification.
- Comportement ZKTeco inchangé : les tests existants de `src/lib/metier/badgeuses/` passent sans modification.
- Migration : `npm run db:generer -- --name badgeuses_marques`, SQL relu ; ne jamais modifier une migration existante.
- Fin de chaque tâche : `npm test` ; fin du plan : `npm run lint`, `npm run build`, `npm test`.
- Commits courts au présent, se terminant par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Mot de passe refusé (401)** : un terminal Hikvision bloque le compte après quelques échecs. Attendu : après un 401, le service ne réessaie plus cette badgeuse tant que ses identifiants n'ont pas changé ; la page affiche « Identifiants refusés ». Test : tâche 6.
2. **Aucun nouvel événement** : le relevé ne doit pas croire la mémoire vidée et tout reprendre (lignes en double dans le fichier). Attendu : la recherche repart du dernier n° traité **inclus**. Test : tâche 5.
3. **Mémoire de l'appareil vidée** (n° qui repartent de 1) : attendu, tout est repris une fois, comme pour ZKTeco. Test : tâche 5.
4. **Heure avec un autre décalage** (`+09:30` vu à l'essai) : attendu, heure de Casablanca correcte. Test : tâche 4.
5. **Numéro d'employé « 1013 » pour le badge « B1013 »** : attendu, rattaché à cet employé (règle des chiffres déjà en place). Test : tâche 4.

---

### Task 1 : Migration (n° de série long, marque, identifiants, moyen visage)

**Files :**
- Modify : `src/lib/donnees/schema.ts` (table `badgeuses` l. 1243-1288, `pointages` l. 594-603)
- Modify : `src/lib/constantes.ts` (l. 238 `MOYENS_POINTAGE` ; ajouter `MARQUES_BADGEUSES`)
- Modify : `src/lib/metier/badgeuses/adms.ts` (`FORMAT_NUMERO_SERIE`)
- Create : `base-de-donnees/migrations/00xx_badgeuses_marques.sql` (généré)
- Test : `src/lib/metier/badgeuses/adms.test.ts`

**Interfaces :**
- Produces : `MARQUES_BADGEUSES = ["zkteco", "hikvision"] as const`, `type MarqueBadgeuse` ; `MOYENS_POINTAGE` = `["carte", "empreinte", "mot_de_passe", "visage"]` ; colonnes `badgeuses.marque` (`varchar(20)`, défaut `'zkteco'`, `check` sur la liste), `badgeuses.identifiant_appareil` (`varchar(60)`), `badgeuses.mot_de_passe_chiffre` (`text`), `badgeuses.identifiants_refuses_le` (`timestamptz`, posé par le service sur un 401, vidé quand la fiche change les identifiants) ; `numero_serie` `varchar(60)`.

- [ ] **Step 1 : test qui échoue** dans `adms.test.ts` : `estNumeroSerie("DS-K1T342MFWX-E120250912V0439180ENGM0582629") === true`, `estNumeroSerie("AB-12") === false` (moins de 6), `estNumeroSerie("A".repeat(61)) === false`, `estNumeroSerie("ABC 123") === false`.
- [ ] **Step 2 :** `npm test` → échec sur le n° Hikvision.
- [ ] **Step 3 :** `FORMAT_NUMERO_SERIE = /^[A-Za-z0-9-]{6,60}$/` ; schéma : `numero_serie` 60, `check badgeuses_numero_serie_format` `'^[A-Za-z0-9-]{6,60}$'`, colonnes `marque`, `identifiant_appareil`, `mot_de_passe_chiffre`, `check badgeuses_identifiants_complets` `(identifiant_appareil IS NULL) = (mot_de_passe_chiffre IS NULL)`, `check badgeuses_marque` ; `pointages_moyen` accepte `'visage'`.
- [ ] **Step 4 :** `npm run db:generer -- --name badgeuses_marques`, relire le SQL (les contraintes `check` remplacées, les badgeuses existantes reçoivent `zkteco`), puis `npm run db:migrer`.
- [ ] **Step 5 :** `npm test` → vert ; commit « Ajoute la marque et les identifiants des badgeuses ».

### Task 2 : Moyen « visage » partout

**Files :**
- Modify : `src/lib/metier/badgeuses/adms.ts` (`MOYENS_VERIFICATION`), `src/lib/metier/badgeuses/fichier-pointages.ts` (`MODES`, `VERIFICATION_VISAGE`, `modeDuPassage`)
- Modify : `src/components/detail-jour/moyen-pointage.tsx`, `src/lib/textes/detail-jour.ts`, `src/lib/textes/notifications.ts`, `src/lib/metier/notifications.ts` (là où `MoyenPointage` est énuméré)
- Test : `adms.test.ts`, `fichier-pointages.test.ts`

**Interfaces :**
- Consumes : `MoyenPointage` avec `"visage"` (tâche 1).
- Produces : `moyenDuPassage({ verification: 15, evenement: 0 }) === "visage"` ; mode fichier `"VISAGE"`.

- [ ] **Step 1 : tests qui échouent** : `moyenDuPassage({ verification: 15, evenement: 0 })` vaut `"visage"` ; `modeDuPassage({ verification: 15, evenement: 0 })` vaut `"VISAGE"` (déjà vrai, doit le rester) ; `modeDuPassage({ verification: 4, evenement: 0 })` vaut `"BADGE"`.
- [ ] **Step 2 :** `npm test` → échec sur `"visage"`.
- [ ] **Step 3 :** ajouter `[15, "visage"]` à `MOYENS_VERIFICATION`, `visage: "VISAGE"` à `MODES` (retirer le cas particulier devenu inutile) ; icône lucide `ScanFace` et libellé « Visage » dans le Détail jour, les derniers pointages et les notifications (`tsc` signale chaque `Record<MoyenPointage, …>` incomplet).
- [ ] **Step 4 :** `npm test` et `npx tsc --noEmit` → verts ; commit « Ajoute le moyen de pointage visage ».

### Task 3 : Chiffrement des identifiants d'appareil

**Files :**
- Create : `src/lib/metier/badgeuses/chiffrement.ts`, `src/lib/metier/badgeuses/chiffrement.test.ts`
- Create : `src/lib/donnees/badgeuses-identifiants-appareil.ts` (`server-only` : lit `BETTER_AUTH_SECRET`, appelle le module pur)

**Interfaces :**
- Produces (pur) : `chiffrer(texte: string, secret: string): string` (base64 de nonce 12 o + chiffré + étiquette 16 o) ; `dechiffrer(chiffre: string, secret: string): string | null` (null si secret différent ou texte abîmé, jamais d'exception).
- Produces (données) : `chiffrerMotDePasseAppareil(motDePasse: string): string`, `dechiffrerMotDePasseAppareil(chiffre: string): string | null`.

- [ ] **Step 1 : tests qui échouent** : aller-retour `dechiffrer(chiffrer("Abc!12345", S), S) === "Abc!12345"` ; deux `chiffrer` du même texte diffèrent ; `dechiffrer(x, autreSecret) === null` ; `dechiffrer("abîmé", S) === null` ; le chiffré ne contient pas le texte.
- [ ] **Step 2 :** `npm test` → échec (module absent).
- [ ] **Step 3 :** implémenter avec `hkdfSync`, `createCipheriv("aes-256-gcm")`, nonce `randomBytes(12)` ; secret absent ou < 32 caractères → `Error("BETTER_AUTH_SECRET manquant ou trop court.")` côté données.
- [ ] **Step 4 :** `npm test` → vert ; commit « Chiffre les mots de passe des badgeuses ».

### Task 4 : Hikvision, logique pure (Digest, événements, SADP)

**Files :**
- Create : `src/lib/metier/badgeuses/hikvision.ts`, `src/lib/metier/badgeuses/hikvision.test.ts`

**Interfaces :**
- Produces :
  - `enteteDigest(defi: string, demande: { methode: string; chemin: string; utilisateur: string; motDePasse: string; cnonce: string }): string | null` (en-tête `Authorization`, `qop=auth`, `nc=00000001` ; null si le défi n'est pas Digest) ;
  - `corpsRechercheEvenements(depuis: number, position: number): string` (JSON `AcsEventCond` : `searchID` fixe `"ps-time"`, `searchResultPosition`, `maxResults` = `EVENEMENTS_HIKVISION_PAR_PAGE` (30), `major: 0`, `minor: 0`, `beginSerialNo: depuis`) ;
  - `type PageEvenements = { lignes: Record<string, string>[]; encore: boolean }` ; `lirePageEvenements(json: unknown): PageEvenements | null` (zod ; null si la forme est inattendue) ;
  - `ligneDEvenement(e)` : `{ index: String(serialNo), pin: employeeNoString ?? "", verified, eventtype, time }` où `time` = heure de Casablanca `AAAA-MM-JJ HH:MM:SS` calculée depuis l'heure ISO avec son décalage (`heureLocale(new Date(iso), FUSEAU_HORAIRE)`), `eventtype` = `"0"` si accepté, sinon `"99"` ;
  - `CODES_ACCEPTES: ReadonlyMap<number, number>` (mineur → code de vérification ZK) : `38 → 1` (empreinte), `75 → 15` (visage), `1 → 4` (carte) ; accepté seulement si `major === 5`, mineur dans la carte **et** `employeeNoString` non vide ;
  - `sondeSadp(uuid: string): string` (XML `<Probe><Uuid>…</Uuid><Types>inquiry</Types></Probe>`) ; `lireReponseSadp(xml: string): { adresse: string; numeroSerie: string; modele: string | null; version: string | null } | null` (balises `IPv4Address`, `DeviceSN`, `DeviceDescription` ou `DeviceType`, `SoftwareVersion` ; null sans adresse ou n° de série valable).
- Constantes dans `src/lib/constantes.ts` : `EVENEMENTS_HIKVISION_PAR_PAGE = 30`, `EVENEMENTS_HIKVISION_PAR_CYCLE_MAX = 3000`, `PORT_SADP = 37020`, `ADRESSE_SADP = "239.255.255.250"`.

- [ ] **Step 1 : tests qui échouent**, avec les valeurs relevées le 18/12/2026 :
  - `ligneDEvenement({ serialNo: 58, time: "2026-12-18T11:38:27+01:00", major: 5, minor: 38, employeeNoString: "1013" })` → `{ index: "58", pin: "1013", verified: "1", eventtype: "0", time: "2026-12-18 11:38:27" }` ;
  - même événement en `"2026-12-18T21:08:27+10:30"` → `time: "2026-12-18 11:38:27"` (décalage converti) ;
  - `{ major: 5, minor: 76 }` sans numéro → `eventtype: "99"`, `pin: ""` ; `{ major: 5, minor: 22 }` → `"99"` ; `{ major: 3, minor: 80 }` → `"99"` ;
  - `passagesDeTransactions([ligne 58])` donne `numeroBadge "1013"` et `moyenDuPassage` `"empreinte"` ; `employeDuNumeroLocal([{ numeroBadge: "B1013" }], "1013")` trouve l'employé ;
  - `lirePageEvenements({ AcsEvent: { responseStatusStrg: "MORE", InfoList: [...] } }).encore === true`, `"OK"` → `false`, `{}` → `null` ;
  - `enteteDigest` sur le défi `Digest realm="DS-1", qop="auth", nonce="abc"` avec cnonce fixe : `response=` égal à l'empreinte MD5 calculée à la main dans le test ;
  - `lireReponseSadp` sur un XML d'exemple (`IPv4Address 192.168.1.64`, `DeviceSN DS-K1T342MFWX-E120250912V0439180ENGM0582629`, `DeviceDescription DS-K1T342MFWX-E1`) → objet attendu ; XML sans `DeviceSN` → `null`.
- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** implémenter (MD5 et UUID par `node:crypto`, XML lu par expressions simples sur des balises connues, texte nettoyé comme `nettoyer` d'`adms.ts`).
- [ ] **Step 4 :** `npm test` → vert ; commit « Ajoute la lecture des événements Hikvision ».

### Task 5 : Hikvision, liaison réseau et relevé de la mémoire

**Files :**
- Create : `src/lib/donnees/badgeuses-hikvision.ts` (`server-only`)
- Modify : `src/lib/donnees/badgeuses-memoire.ts`
- Modify : `src/lib/metier/badgeuses/fichier-pointages.ts` (+ test)

**Interfaces :**
- Consumes : tâches 3 et 4.
- Produces :
  - `type IdentifiantsAppareil = { utilisateur: string; motDePasse: string }` ;
  - `requeteIsapi(adresse, identifiants, methode, chemin, corps?): Promise<Response>` (HTTP, 401 puis Digest ; délai `DELAI_ISAPI_MS = 5000` ; 401 après Digest → `ErreurBadgeuse("identifiants_refuses")`, pas de réponse → `ErreurBadgeuse("injoignable")`) ;
  - `lireEvenementsHikvision(adresse, identifiants, depuis: number): Promise<Record<string, string>[]>` (pages jusqu'à `encore === false` ou `EVENEMENTS_HIKVISION_PAR_CYCLE_MAX`) ;
  - `lireHeureHikvision(adresse, identifiants): Promise<number | null>` (`GET /ISAPI/System/time`, écart en secondes avec le serveur) ;
  - `debutReleve(curseurs: Curseurs): number` (pur, dans `fichier-pointages.ts`) = `Math.max(1, Math.min(curseurs.base, curseurs.fichier))` : la dernière transaction traitée est relue, pour que « rien de nouveau » ne passe pas pour une mémoire vidée ;
  - `lireMemoireBadgeuse(badgeuse: { adresse: string; marque: MarqueBadgeuse; identifiants: IdentifiantsAppareil | null; curseurs: Curseurs }, connu: ProtocoleBadgeuse | null)` ; `ProtocoleBadgeuse = "c3" | "zk" | "isapi"` ; une Hikvision sans identifiants → `ErreurBadgeuse("identifiants_manquants")`.
- `ErreurBadgeuse.raison` gagne `"identifiants_manquants" | "identifiants_refuses"` (`badgeuses-liaison.ts`).

- [ ] **Step 1 : tests qui échouent** (`fichier-pointages.test.ts`) :
  - `debutReleve({ fichier: -1, base: -1 }) === 1`, `debutReleve({ fichier: 58, base: 58 }) === 58`, `debutReleve({ fichier: 60, base: 55 }) === 55` ;
  - rien de nouveau : `transactionsAReprendre([{ index: "58" }], { fichier: 58, base: 58 })` → `aReprendre` vide, curseurs inchangés ;
  - mémoire vidée : `transactionsAReprendre([{ index: "1" }, { index: "2" }], { fichier: 58, base: 58 })` → curseurs `{ -1, -1 }` et deux lignes à reprendre.
- [ ] **Step 2 :** `npm test` → échec sur `debutReleve`.
- [ ] **Step 3 :** implémenter ; si l'appareil refuse `beginSerialNo` (HTTP 400), refaire la recherche sur `startTime` = maintenant − `ANCIENNETE_PASSAGE_MAX_JOURS`, `endTime` = demain, et ne garder que les n° ≥ `depuis` ; le ZKTeco garde son chemin actuel (C3 puis ZK).
- [ ] **Step 4 : essai sur l'appareil** (`192.168.1.64`) avec un petit script `npx tsx` dans le dossier temporaire qui appelle `lireEvenementsHikvision(…, 1)` : les événements 1 à 60 au moins, dont `{ index: "58", pin: "1013", verified: "1", eventtype: "0" }`. Faire un passage **au visage** de l'employé 1013 et vérifier `verified: "15"`, `eventtype: "0"` ; sinon corriger `CODES_ACCEPTES` et son test.
- [ ] **Step 5 :** `npm test` → vert ; commit « Relève la mémoire des badgeuses Hikvision ».

### Task 6 : Service des pointages multi-marques

**Files :**
- Modify : `src/lib/validation/service-pointages.ts` (`schemaCopieLocale`)
- Modify : `src/lib/donnees/synchronisation-pointages.ts` (`lireCopieDepuisBase`, `lireMemoire`)
- Create : `src/lib/metier/badgeuses/refus-identifiants.ts` (+ test)

**Interfaces :**
- Consumes : tâche 5.
- Produces : copie locale `badgeuses[]` avec `marque` (`z.enum(MARQUES_BADGEUSES).default("zkteco")` : un ancien fichier reste lisible), `identifiant: string | null`, `motDePasseChiffre: string | null` (jamais en clair) ; `doitReessayer(refus: ReadonlyMap<string, string>, id: string, motDePasseChiffre: string | null): boolean` (faux tant que le même chiffré a déjà été refusé).

- [ ] **Step 1 : tests qui échouent** : `doitReessayer(new Map([["b1", "X"]]), "b1", "X") === false` ; `… "b1", "Y") === true` (identifiants changés) ; `doitReessayer(new Map(), "b1", "X") === true` ; `schemaCopieLocale.parse` d'un ancien fichier sans `marque` donne `marque: "zkteco"`.
- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** `lireMemoire` déchiffre le mot de passe juste avant l'appel (illisible, par exemple chiffré par une autre installation après un import de sauvegarde : traité comme `identifiants_manquants`), passe `curseurs` ; sur `identifiants_refuses`, note le chiffré dans la carte des refus, pose `identifiants_refuses_le` si la base répond, et le signale **une fois** dans le journal (`{ badgeuse: id, type: "identifiants_refuses" }`, sans identifiant ni mot de passe) ; `identifiants_manquants` : ignorée sans journal à chaque cycle.
- [ ] **Step 4 :** `npm test` → vert ; puis `npm run pointages:service` contre la base locale avec la Hikvision autorisée et ses identifiants (tâche 8 faite, ou saisis par SQL chiffré via un script) : le fichier `sauvegardes/pointages/2026/12/pointages_2026-12-18.txt` contient la ligne de 11:38:27 de l'employé `T013`, mode `EMPREINTE`, statut `OK`, et un second cycle n'ajoute rien. Commit « Relève les Hikvision dans le service des pointages ».

### Task 7 : Recherche élargie sur le réseau

**Files :**
- Modify : `src/lib/metier/badgeuses/etat.ts` (+ test), `src/lib/donnees/badgeuses.ts`, `src/lib/donnees/badgeuses-decouverte.ts`
- Create : `src/lib/donnees/badgeuses-sadp.ts` (`server-only`, `dgram`)

**Interfaces :**
- Produces : `EtatBadgeuse.marque: MarqueDetectee` où `MarqueDetectee = MarqueBadgeuse | "dahua" | "suprema" | "anviz"` ; `StatutBadgeuse` gagne `"non_prise_en_charge"` (affiché par `estAAfficher`, rangé après `muette`) ; `PORTS_MARQUES: ReadonlyMap<number, MarqueDetectee>` = `37777 → dahua`, `51211 → suprema`, `5010 → anviz` (constantes) ; `rechercherSadp(delaiMs = 2000): Promise<EtatBadgeuse[]>` (sonde envoyée sur chaque carte réseau privée de `reseauxDuServeur()`, réponses lues par `lireReponseSadp`).

- [ ] **Step 1 : tests qui échouent** (`etat.test.ts`) : `estAAfficher("non_prise_en_charge") === true` ; `trierBadgeuses` place une `en_ligne` avant une `non_prise_en_charge` ; `fusionnerBadgeuse` garde la fiche SADP (n° de série) quand la même adresse arrive aussi par un port Dahua inconnu.
- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** `rechercherBadgeuses` lance en parallèle la recherche ZK actuelle (marque `zkteco`), `rechercherSadp` (marque `hikvision`, statut `en_ligne`) et le sondage des ports de `PORTS_MARQUES` sur les mêmes adresses (statut `non_prise_en_charge`, sans n° de série) ; `enregistrerBadgeusesTrouvees` ne garde que `en_ligne` d'une marque de `MARQUES_BADGEUSES` et enregistre `marque`. Une Hikvision trouvée qui est déjà connue avec des identifiants reçoit `ecartSecondes` par `lireHeureHikvision` (« Heure à régler » au-delà de 60 s, comme ZKTeco) ; sans identifiants, heure inconnue.
- [ ] **Step 4 :** sur le PC du responsable, « Rechercher les badgeuses » trouve `192.168.1.64`, modèle `DS-K1T342MFWX-E1`, et l'ajoute « À autoriser » avec la marque Hikvision ; `npm test` → vert ; commit « Reconnaît les badgeuses Hikvision et d'autres marques sur le réseau ».

### Task 8 : Page Badgeuses (marque, identifiants, boutons ZKTeco)

**Files :**
- Modify : `src/lib/validation/badgeuses.ts` (`schemaFiche`), `src/lib/donnees/badgeuses-gestion.ts` (`listerBadgeusesConnues`, `modifierFicheBadgeuse`), `src/app/(connecte)/appareils/actions.ts` (`modifierBadgeuse`), `src/components/badgeuses/formulaire-badgeuse.tsx`, `ligne-badgeuse.tsx`, `barre-badgeuses.tsx`, `carte-badgeuse.tsx`, `src/lib/textes/appareils.ts`

**Interfaces :**
- Consumes : tâches 3 et 7.
- Produces : fiche avec `identifiantAppareil` (1 à 60, lettres, chiffres, `._-`) et `motDePasseAppareil` (1 à 64 ; **vide = inchangé**), champs montrés seulement pour une Hikvision ; `BadgeuseConnue.marque` et `etatIdentifiants: "inutiles" | "a_saisir" | "enregistres" | "refuses"` (`refuses` si `identifiants_refuses_le` est posé) ; enregistrer de nouveaux identifiants vide `identifiants_refuses_le`.

- [ ] **Step 1 : tests qui échouent** (`src/lib/validation/badgeuses.test.ts`) : identifiant `"admin"` et mot de passe vide → valide, mot de passe `undefined` (inchangé) ; identifiant `"ad min"` → erreur sur `identifiantAppareil` ; mot de passe de 65 caractères → erreur.
- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** l'action revérifie le super administrateur (déjà fait), chiffre le mot de passe avant `modifierFicheBadgeuse`, ne le renvoie jamais au navigateur (champ `type="password"`, `autoComplete="new-password"`, vide à l'ouverture) ; l'historique note « identifiants modifiés » sans valeur. Tableau : pastille de marque (texte et icône) ; « Identifiants à saisir » pour une Hikvision sans identifiants ; Synchroniser, Envoyer les employés, Enrôler, Adresse IP désactivés pour une marque autre que ZKTeco, raison au survol et pour les lecteurs d'écran. Carte d'une recherche : « Non prise en charge » avec la marque.
- [ ] **Step 4 :** `npm test` → vert ; vérifier dans le navigateur (ordinateur et 360 px) : saisie des identifiants, rechargement (champ vide, statut « enregistrés »), boutons ZKTeco désactivés sur la ligne Hikvision. Commit « Gère les identifiants des badgeuses Hikvision ».

### Task 9 : Documentation et vérification finale

**Files :**
- Modify : `.agents/rules/README-projet.md` (Appareils > Badgeuses, service des pointages, table `badgeuses`, `pointages.moyen`, structure des dossiers), `installateur/README.md` (régler l'heure et le fuseau GMT+01:00 sur un terminal Hikvision, compte de l'appareil), `docs/licences.md` si besoin (rien d'ajouté).

- [ ] **Step 1 :** mettre à jour les fiches avec la date du 18/12/2026, « demande du responsable », les codes relevés et les limites (pas d'envoi des employés, pas de réglage de l'heure, Dahua / Suprema / Anviz seulement détectées).
- [ ] **Step 2 :** `npm run lint`, `npm run build`, `npm test` → sans erreur.
- [ ] **Step 3 : essai complet sur l'appareil** : recherche → « À autoriser » → autoriser → identifiants → passage visage et empreinte de l'employé 1013 → pointages dans le Détail jour de T013 (moyen Visage, Empreinte), notification, ligne du fichier texte ; couper PostgreSQL, faire un passage : ligne `ECHEC`, puis `RATTRAPE` au retour de la base.
- [ ] **Step 4 :** commit « Documente les badgeuses Hikvision ».
