# Droit d'ouvrir la porte, séparé du droit de pointer : conception

Date : 18/12/2026. Statut : **validée** le 18/12/2026. Étape 0 (essai sur les appareils) à faire ; la fonctionnalité n'est pas développée.

## Intention

Le relais d'une badgeuse ouvre la porte à laquelle il est relié. Aujourd'hui, un employé accepté par une badgeuse de contrôle d'accès pointe **et** ouvre. Demande reçue : l'administrateur ou le super administrateur décide, badgeuse par badgeuse, qui ouvre la porte. Un ou plusieurs employés peuvent **seulement pointer**.

| Droit sur la badgeuse | Pointage enregistré | Porte |
| --- | --- | --- |
| Pointer et ouvrir | Oui | S'ouvre |
| Pointer seulement | Oui | Reste fermée |
| Non autorisé | Non | Reste fermée |

## Fonctionnement actuel (lu dans le code)

- Appareils > Autorisations dit qui peut pointer, sur quelle badgeuse et quand (`autorisations_badgeuses`). Super administrateur seulement. Sans aucune autorisation, la badgeuse est ouverte à tous.
- **ZKTeco F22** : chaque employé envoyé reçoit la permission de la porte 1 (`PERMISSION`, `envoi-employes.ts`). L'enregistrement d'un doigt la redonne aussi (`commandesEnrolement`). Retirer une autorisation ne change rien sur l'appareil : la porte peut encore s'ouvrir.
- **Hikvision** : chaque personne reçoit `doorRight: "1"`. Un employé non autorisé est bloqué par une validité terminée.
- **Passages refusés** : ignorés pour les deux marques (`estPassageReussi`, `CODES_ACCEPTES`). Un employé sans droit de porte perdrait donc son pointage.

## Approches

| Voie | Principe | Avantages et limites | Avis |
| --- | --- | --- | --- |
| A. L'appareil décide | PS Time retire le droit de porte sur l'appareil et compte comme pointage un refus dû **seulement** à ce droit | Réponse immédiate, marche même si le PC est éteint. L'appareil peut afficher « accès refusé ». Dépend des codes envoyés par l'appareil | **Proposée**, si l'essai réussit |
| B. PS Time ouvre la porte | L'appareil n'ouvre jamais seul ; PS Time commande le relais après le passage | Les passages sont relus toutes les 30 s environ : attente devant la porte. Porte bloquée si le PC ou le réseau tombe | Écartée |
| C. Deux badgeuses | Une badgeuse pour pointer, sans porte ; une autre pour la porte | Presque aucun développement : les autorisations actuelles suffisent. Un appareil de plus à acheter | **Solution de repli** |

## Étape 0 : essai sur les appareils (avant tout développement)

La documentation publique consultée ne donne pas de liste fiable des codes de refus. Il faut les relever sur la F22 et sur la DS-K1T342MFWX-E1, avec un employé d'essai.

1. Pointer avec le droit de porte : la porte s'ouvre, passage reçu.
2. Retirer le seul droit de porte. ZKTeco : le script ne modifie pas l'appareil ; utiliser une personne d'essai créée sur la F22 sans droit d'accès, et vérifier avec `droit`. Hikvision : fiche valide, sans `doorRight` ni `RightPlan`.
3. Pointer de nouveau avec chaque moyen disponible (carte, empreinte, visage).
4. Comparer avec les vrais refus : doigt, visage ou carte inconnus, et validité terminée (Hikvision).
5. Rendre le droit de porte : la porte s'ouvre de nouveau.

À noter pour chaque essai :

| Appareil | Moyen | Cas | Code d'événement | N° d'employé présent ? | Message à l'écran | Porte |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | oui / non | | ouverte / fermée |

**L'essai est réussi** si, pour chaque moyen utilisé, le refus de porte a un code différent des autres refus, porte le numéro de l'employé et laisse la porte fermée. Sinon, la voie A n'est pas proposée pour cet appareil et on passe à la voie C. Un appareil peut réussir et l'autre non.

Le relevé se fait avec un script jetable (`scripts/essai-porte.mts`), car PS Time écarte aujourd'hui les codes refusés. Il montre des codes, des heures et des numéros, jamais de donnée biométrique, et n'écrit rien en base. À supprimer après l'essai, avec `scripts/essai-porte-appareils.mts` et la commande `essai:porte` de `package.json`.

```bash
npm run essai:porte                                # liste des badgeuses
npm run essai:porte -- <badgeuse> surveiller       # codes bruts, en direct
npm run essai:porte -- <badgeuse> droit <n°>       # droit de porte d'une personne
npm run essai:porte -- <badgeuse> sans-porte <n°>  # Hikvision seulement
npm run essai:porte -- <badgeuse> avec-porte <n°>  # Hikvision seulement
```

## Objectifs

1. **Gestion de la porte par badgeuse.** Case « Gérer l'ouverture de la porte » dans « Modifier la badgeuse », décochée par défaut, réservée au super administrateur et aux modèles dont l'essai a réussi. Décochée, rien ne change par rapport à aujourd'hui.
2. **Choix du droit.** Dans Appareils > Autorisations, une étape « Que peuvent-ils faire ? » avec deux cartes :

   ```text
   1. Qui ?          2. Quelles badgeuses ?    3. Que peuvent-ils faire ?     4. Quelle période ?
   [x] Karim B.      [x] ENT1 · Entrée         (o) Pointer et ouvrir la porte  Du 18/12/2026
   [x] Équipe Nuit   [ ] ATL1 · Atelier        ( ) Pointer seulement           au (facultatif)
   ```

   L'étape n'apparaît que si une badgeuse cochée gère sa porte. Dans la liste, une étiquette « Pointer seulement » porte une icône et son texte. Le droit se modifie avec la période.
3. **Règle la plus précise.** Parmi les autorisations valables ce jour-là : employé, puis groupe, puis unité la plus proche, puis unités parentes. À égalité, « Pointer seulement » l'emporte. On peut ainsi ouvrir à toute une unité sauf à un employé. Le droit de **pointer** garde sa règle actuelle : une seule autorisation suffit.
4. **Mise à jour des appareils.** Le droit de porte est envoyé après chaque changement d'autorisation, et recalculé chaque jour par le service des pointages (périodes qui commencent ou finissent, changement d'unité ou de groupe, départ). Le droit est **retiré** aux employés non autorisés ou partis, F22 comprise. Les personnes inconnues de PS Time ne sont jamais touchées.
5. **Pointage compté.** Un refus dû au droit de porte suit les règles d'un passage accepté : employé retrouvé, autorisation de pointer vérifiée, Entrée ou Sortie, fichier texte, notification. Sans autorisation de pointer, il reste « non autorisé ».
6. **Droit de page.** Nouvelle page « Autorisations de pointage » que le super administrateur peut accorder à un administrateur, dans un nouveau module Appareils. La page Badgeuses reste réservée au super administrateur.
7. **Échecs visibles.** Un droit non appliqué (appareil éteint, commande refusée) est signalé dans le tableau des badgeuses et réessayé. Le message ne dit jamais que la porte est fermée à un employé tant que l'appareil ne l'a pas confirmé.

## Pièges à traiter

- **Badgeuse ouverte à tous** : la première autorisation, même « Pointer seulement », la ferme à tous les autres employés (règle actuelle). L'écran l'annonce avant l'enregistrement, avec le nombre d'employés qui ne pourraient plus pointer.
- **Anciens refus** : le site relit toute la mémoire de la F22 à son démarrage. Seuls les refus postérieurs à l'activation de la gestion de la porte comptent.
- **Employé qui réessaie** : s'il voit « accès refusé », il risque de badger encore. Après 60 s, un deuxième passage deviendrait une Sortie. Proposition : 5 minutes entre deux passages refusés par la porte pour le même employé. Contrepartie : une vraie sortie dans ces 5 minutes ne serait pas comptée.
- **Enregistrement d'un doigt** : ne doit plus redonner la porte à un employé « Pointer seulement ».
- **Même cible, droits différents** : deux autorisations de la même cible sur la même badgeuse, aux périodes qui se croisent, sont refusées si leur droit diffère. `estDejaCouverte` doit comparer le droit.
- **PC éteint** : l'appareil garde le dernier droit reçu. Un droit qui finit pendant l'arrêt n'est retiré qu'au redémarrage.

## Données (une migration)

- `autorisations_badgeuses.ouvre_porte` : `boolean not null default true`. Vrai par défaut pour garder le fonctionnement des autorisations existantes.
- `badgeuses.porte_geree_le` : `timestamptz`, vide = porte non gérée. Sert aussi de limite pour les anciens refus.
- État du dernier droit envoyé par badgeuse et employé, avec la réponse de l'appareil : extension de `envois_badgeuses` ou table dédiée, au choix du constructeur.
- `autorisations_pages` : la contrainte `check` reçoit la nouvelle page.

## Contraintes

- **Sécurité des personnes** : la sortie ne doit jamais dépendre de PS Time ni du relais seul. Bouton de sortie et déverrouillage en cas d'incendie sont à vérifier par l'installateur de la porte.
- Le droit est revérifié dans la page et dans chaque action serveur. Chaque changement est tracé (objet `badgeuse`), avec le droit donné ou retiré.
- Aucune donnée biométrique lue ni stockée. Aucune nouvelle bibliothèque.
- Une seule connexion à la fois par badgeuse.

## Non-objectifs

- Bouton « Ouvrir la porte » à distance, sonneries, alarmes, horaires d'ouverture de la porte, réglage de la durée du relais.
- Plusieurs portes sur une même badgeuse : porte 1 seulement.
- Pointeuses ZKTeco relevées par le protocole ZK (MB360, K40...) : leur journal, tel que PS Time le lit, ne distingue pas les refus.

## Échecs à éviter

- Perdre le pointage d'un employé « Pointer seulement ».
- Compter comme pointage une personne non reconnue.
- Ouvrir une porte à quelqu'un à qui elle est interdite.
- Changer le comportement des badgeuses déjà installées sans activation.

## Vérification

- Tests de la logique pure : règle la plus précise, égalité, périodes ; refus de porte compté ou non selon la date d'activation ; autres refus toujours ignorés ; délai de 5 minutes ; commandes ZKTeco et fiche Hikvision avec et sans porte.
- Test des droits : un administrateur sans la page ne peut ni lire ni modifier les autorisations.
- Sur chaque appareil : les trois lignes du tableau d'intention, puis le retrait d'un droit en cours de période.

## À confirmer par le responsable

1. Le message « accès refusé » affiché à un employé qui peut seulement pointer est-il acceptable, si l'appareil ne permet pas de le changer ? Sinon, voie C.
2. Le délai de 5 minutes entre deux passages refusés par la porte convient-il ?

## Laissé au constructeur

Découpage des fichiers, forme exacte de l'état des envois, heure du recalcul quotidien, textes affichés (`lib/textes/autorisations.ts`, `lib/textes/appareils.ts`).
