# Maco'misyon dans Nuxt

L’intégration se trouve à `/macomisyon`. Elle rassemble la carte extérieure, le Dépôt Q de QuiLivreOù et la banque de Memebank. La banque peut suivre les [visites de campagne via Umami](macomisyon/visites-umami.md). La synchronisation est désactivée par défaut. Le Dépôt Q affiche la progression collective quand une campagne serveur est active. Les crédits personnels Zikak restent gérés séparément.

## Document de référence

Le lien Drive est déjà connu : [Maco’misyon · Synthèse fondatrice](https://drive.google.com/file/d/1JGOO_S5Ht72q_g-UE3ZMAHN6rTAYkUq6/view). La section 25 décrit Memebank ; elle a été relue le 1 octobre 2026 via l’accès Drive local existant. Si le lien web demande une connexion, cela ne signifie pas que l’URL manque. Le [brainstorming et storyboard de la banque](macomisyon-banque-concept.md) distingue la source, les choix confirmés et les valeurs illustratives.

## Reprendre ici

Le travail se fait directement sur `develop` dans `macojaune-web`, selon le choix de Marvin. Les prototypes antérieurs restent dans `explorations/macomisyon` et le dossier voisin `macomisyon-archive`. Le worktree temporaire `macojaune-macomisyon` a été supprimé après transfert de ses deux documents de préparation.

Le dossier préexistant `.letta/worktrees/macotidien-episode-16` appartient à un ancien travail Letta. Il contient un brouillon d'article non suivi. Il reste conservé et exclu localement du dépôt parent.

## Versions conservées

Chaque étape a son commit et son tag Git. Les dix premiers repères, de `macomisyon/01-cadrage` à `macomisyon/10-depot-q-v6`, gardent les explorations antérieures.

| Repère Git | Étape |
| --- | --- |
| `macomisyon/11-nuxt-jarry-v1` | Première intégration Nuxt, îlot initial avec noms visibles. Commit `ba7a2d2`. |
| `macomisyon/12-monde-littoral-v2` | Géographie reconstruite à partir des deux captures aériennes, murets à 7 h, lieux anonymes et révélation du projet à l'intérieur. |

Pour comparer une étape sans changer la branche de travail : `git show <repère>:<fichier>` ou `git diff <ancien-repère> <nouveau-repère>`. Les [captures de chaque version](macomisyon/versions/README.md) sont aussi conservées dans Git. Les captures de vérification locales sous `.impeccable/review` peuvent être régénérées.

## Parcours

1. Arrivée dans un monde isométrique sans nom, dont le littoral et les grands axes suivent les références aériennes de Jarry.
2. Déplacement et zoom avec le toucher, la souris ou le clavier. La liste des lieux donne le même accès sans sélectionner un objet 3D.
3. Sélection d’un pictogramme pour ouvrir la fiche. MAGGMA Studio et Slop ou Pwòp sont nommés dès la carte, chacun avec un lien explicite qui ouvre son site dans un nouvel onglet. Le hangar révèle QuiLivreOù. La fiche de la banque propose « Visiter Memebank » dès la sélection. À 25 visiteurs uniques, « Entrer dans la banque » devient l’action principale et le lien vers le site reste disponible.
4. Exploration des Komisyon, de leurs indices et des scénarios de démonstration.
5. Retour à la carte sans perdre le cadrage précédent.

L'intérieur est adressable par `/macomisyon?lieu=depot-q`. Le bouton Retour au monde et l'historique du navigateur permettent de changer de scène. La carte reste montée mais suspend son rendu quand le dépôt est affiché. Les scènes respectent la préférence système de réduction de mouvement. Leurs rendus, contrôles et ressources GPU sont libérés en quittant la route.

## Carnet sans carte

`/macomisyon/sans-carte` affiche les neuf lieux en HTML. Les liens ordinaires ouvrent les fiches et les Komisyon se déplient au clavier ou au toucher, même sans JavaScript. Les liens directs acceptent les mêmes valeurs de `?lieu=` que la carte. Le lien extérieur de la maison utilise l’alias `maison` pour garder le nom du projet caché. Un échec initial de la carte ouvre automatiquement le carnet. Une interruption laisse 2,5 secondes au navigateur pour restaurer le contexte.

Chaque chargement lit la progression nécessaire sur le serveur. Le dépôt utilise les compteurs simulés seulement en cas de campagne explicitement inactive. Une erreur de lecture laisse les compteurs inconnus. Tant que le rideau est fermé, la banque affiche son indice, le compteur de curiosité et le lien vers le site, y compris en accès direct. Seule la démonstration hors campagne avec le panneau Dev actif reprend la sauvegarde locale de la banque. Le dépôt en démonstration reprend sa propre sauvegarde après hydratation. Le carnet ne propose aucune commande du panneau Dev.

Pour vérifier le bundle compilé, lancer `DEMO_URL=http://127.0.0.1:3000/macomisyon node scripts/verify-macomisyon-journal.mjs`. Le script compare le carnet aux API, teste le clavier sans JavaScript, les pannes de chaque scène et le retour à la carte. Les captures sont écrites dans `.impeccable/review/journal` ou le dossier indiqué par `JOURNAL_REVIEW_DIR`.

## Où modifier quoi

| Fichier | Rôle |
| --- | --- |
| `app/pages/macomisyon/index.vue` | Cadre de jeu, navigation entre les scènes, commandes et accès textuel |
| `app/components/macomisyon/JarryMap.client.vue` | Montage de la carte, étiquettes et préférences |
| `app/lib/macomisyon/jarry-world.js` | Géographie du monde, caméra, sélection et mouvements |
| `app/lib/macomisyon/places.js` | Noms, indices et liens partagés par la carte et le carnet. Seuls MAGGMA Studio et Slop ou Pwòp sont nommés à l’extérieur |
| `app/components/macomisyon/DepotQ.client.vue` | Interface Vue du dépôt et console de démonstration |
| `app/lib/macomisyon/depot/world.js` | Entrepôt et transformations visuelles issus de la v6 |
| `app/lib/macomisyon/depot/props.js` | Objets procéduraux : Fenwick, cartons, rayonnages |
| `app/lib/macomisyon/depot/model.js` | Compteurs distincts, dépendances et sauvegarde locale |
| `app/lib/macomisyon/depot/ambient.js` | Horloges, signaux et tournée du Fenwick |
| `app/components/macomisyon/MemeBank.client.vue` | Trois points d’étapes, panneaux cohérents avec le hangar et simulations |
| `app/assets/css/macomisyon-interior.css` | Styles communs des docks, fiches, jauges et carnets du hangar et de la banque |
| `app/lib/macomisyon/bank/model.js` | Curiosité, newsletter, dossiers, qualification, invitations et ouverture explicite |
| `app/lib/macomisyon/bank/exterior.js` | Façade à colonnes, rideau et conséquences sur la map |
| `app/lib/macomisyon/bank/world.js` | Grand intérieur en coupe, employés, clients, files, courrier, dossiers et coffre VHS animé |
| `app/lib/macomisyon/bank/progression.js` | Volume des piles et dépassements logarithmiques indépendants des quotas |

Le rendu Three.js reçoit un état. Les règles de contribution restent dans le modèle, sans dépendre de la scène. La campagne de la banque utilise cet état pour les visites. Les étapes intérieures restent simulées.

## Ce qui est illustratif

Les positions des projets et les volumes de Jarry sont simplifiés. Le rond-point de référence est celui indiqué par Marvin, à `16.2548421057647, -61.57080966792664`. La carte ne sert pas au guidage géographique.

Les trois compteurs du Dépôt Q suivent les inscriptions, les nouvelles boutiques et les nouveaux avis. La première expérience jointe à une boutique compte uniquement pour la création de cette boutique. En l’absence de campagne, une démonstration locale signalée comme telle ajoute une mission bonus. Une campagne configurée utilise exclusivement les compteurs du serveur.

## Recevoir les événements du Dépôt Q

La fiche 3D et le carnet lisent la même variable publique `NUXT_PUBLIC_QUILIVREOU_ORIGIN` à l’exécution. La valeur par défaut est `https://quilivreou.fr` pour la PROD. Régler `https://quilivreou.marvinl.com` sur DEV. Vérifier les deux liens « Ouvrir QuiLivreOù » avec `node scripts/verify-macomisyon-journal.mjs`, en fournissant au test `DEMO_URL` pour la carte à contrôler et la valeur attendue de `NUXT_PUBLIC_QUILIVREOU_ORIGIN` pour cet environnement.

Le point d’entrée `POST /api/macomisyon/events/quilivreou` vérifie le HMAC du corps brut avec la clé serveur dédiée `MACOMISYON_QUILIVREOU_SECRET`. QuiLivreOù utilise la même valeur dans `QLO_EVENTS_WEBHOOK_SECRET` et l’URL HTTPS du point d’entrée dans `QLO_EVENTS_WEBHOOK_URL`. Le format v1 et les fonctions de vérification proviennent du SDK QuiLivreOù. Une nouvelle source nécessite sa propre clé et un adaptateur explicite.

Configurer `MACOMISYON_DB_URL` pour la base dédiée, avec `MACOMISYON_DB_AUTH_TOKEN` pour une base distante qui le demande. Avec SQLite, monter le répertoire sur un volume persistant. L’API initialise ses tables dans cette base. Le journal conserve la clé (source, id), le SHA-256 du corps, les dates et la décision de projection. Un doublon identique reçoit 200, une collision 409 et une signature invalide 401. La projection et la réception forment une seule transaction. La route de lecture `GET /api/macomisyon/depot-q` expose uniquement la progression collective.

Avec les variables de la base dédiée, lancer `node scripts/macomisyon-depot.mjs init` pour initialiser les tables. Les commandes `init`, `state` et `journal` ne prennent aucun argument.

Pour `activate`, `configure`, `correct` et `reveal`, passer le fichier JSON puis, pour une répétition, `--dry-run` en dernier. Par exemple, `node scripts/macomisyon-depot.mjs activate activation.json --dry-run` exécute les contrôles et les écritures dans une transaction, renvoie l’état prévisionnel dans `state` et annule la transaction. Ni l’heure d’activation ni l’identifiant d’opération ne sont réservés. La CLI renvoie du JSON sur la sortie standard ou une erreur JSON sur la sortie d’erreur avec un code de sortie non nul.

### Lancement du Dépôt Q

1. Confirmer l’heure UTC et inventorier les effectifs réels de QuiLivreOù. Les nombres de `baseline` ci-dessous sont fictifs. Ils servent au suivi et ne donnent aucun point. Remplacer également la date avant utilisation.
2. Préparer `activation.json` avec le champ `startAt`. Le format UTC est `YYYY-MM-DDTHH:mm:ss.sssZ`. Les secondes entières se normalisent en `.000Z`. Sans ce champ, la base prend l’heure de la transaction pour préserver les activations existantes.
3. Vérifier `node scripts/macomisyon-depot.mjs activate activation.json --dry-run`, puis enregistrer une seule fois sans `--dry-run`. L’ordre de validation est celui du [cadrage du Dépôt Q](macomisyon/depot-q-activation.md). Sans surcharge, les objectifs sont 10 inscrits, 3 boutiques et 5 avis. Pour des quotas particuliers, fournir ensemble `goals` et `requires`.
4. Lire `node scripts/macomisyon-depot.mjs state` et reporter son `startAt` exact dans `QLO_EVENTS_ACTIVATED_AT` chez QuiLivreOù. Une relance à l’identique renvoie `duplicate: true`. La date reste fixe. Ne démarrer l’envoi signé qu’après enregistrement et vérification de la campagne.

Exemple de données fictives pour une répétition sur base jetable

```json
{
  "id": "test-depot-q",
  "actor": "recette",
  "reason": "Répétition sur base jetable",
  "startAt": "2026-01-01T04:00:00.000Z",
  "baseline": { "inscrits": 17, "boutiques": 34, "retours": 39 }
}
```

Dès l’enregistrement, les trois compteurs collectifs sont visibles à zéro. Un événement compte si son `occurredAt` atteint ou dépasse `startAt`, même reçu en retard. Avant cette borne, les événements antérieurs sont journalisés sans crédit. Un émetteur en avance qui transmet un événement daté du lancement avant l’heure reçoit un 503 et pourra réessayer. Une contribution reçue avant l’enregistrement de la campagne reste inactive au rejeu. Aucun historique n’est importé.

`journal` montre les 100 dernières décisions. Les commandes `configure`, `correct` et `reveal` prennent un fichier JSON avec `id`, `actor` et `reason`. Ajouter `goals` et `requires` pour changer les règles, ou `mission` et `delta` pour une correction. Une révélation éditoriale exige un dépôt réparé.

## Prochaine livraison

- Construire le tableau de commande pour changer missions, dépendances et contenus sans redéploiement.
- Préparer les notifications et contenus avant d'activer leurs déclencheurs.
- Raccorder Zikak avec simulation et attribution volontaire des règles rétroactives.

## Lancer et vérifier

Utiliser la version Node du projet indiquée dans `.nvmrc`, puis installer les dépendances avec Bun, qui maintient `bun.lock`.

```sh
bun install --frozen-lockfile
node node_modules/nuxt/bin/nuxt.mjs dev --host 127.0.0.1 --port 3000 --dotenv .env
node --experimental-default-type=module --test app/lib/macomisyon/depot/*.test.mjs app/lib/macomisyon/bank/*.test.mjs
node scripts/verify-macomisyon.mjs
node scripts/verify-memebank.mjs
```

Le lancement Nuxt direct permet de vérifier Maco'misyon sans régénérer l'inventaire des images ni démarrer l'éditeur Tina. Le script habituel `npm run dev` conserve sa fonction complète pour le reste du site.

Le script navigateur requiert Chromium installé par Playwright, avec `bunx playwright install chromium` si nécessaire. Il vérifie le passage entre les scènes, les règles dans l'interface, la sauvegarde, le retour au cadrage précédent, la réduction de mouvement et l'absence ou la perte de WebGL. Il produit un rapport et des captures bureau et mobile sous `.impeccable/review`, dossier généré exclu de Git. `DEMO_URL` permet de choisir un autre serveur.

La validation mobile utilise un navigateur émulé. Les performances sur un téléphone physique restent à mesurer avant une mise en ligne publique.

### Validation du 18 septembre 2026

- 11 tests du modèle et des animations réussis ; lint des fichiers ajoutés et contrôle des différences réussis.
- 10 parcours navigateur réussis, dont les compteurs verrouillés, la réparation, la sauvegarde, le retour caméra, le mobile et les solutions de repli WebGL.
- Compilation Nuxt réussie avec Node 22.15.0. Le serveur compilé a aussi été vérifié : carte, entrée au dépôt, quatre Komisyon et retour, sans erreur JavaScript ni erreur d'hydratation détectée.
- Revue visuelle indépendante des sept captures : aucun défaut bloquant pour cette première démo. Les animations ont été vérifiées par les parcours navigateur ; la revue indépendante portait sur les captures et le code.

Cette validation concerne l'intégration de démonstration. Elle ne valide ni des compteurs réels ni un déploiement distant. Le build complet Tina n'a pas été exécuté ; les contenus et sa configuration n'ont pas changé.

### Reprise géographique, version 12

Les dix parcours navigateur ont été rejoués après la reconstruction du monde et le changement du parcours de découverte. Ils contrôlent aussi l'absence des noms de projets et de lieux réels dans la vue extérieure, ses libellés accessibles et son titre. Le projet apparaît une fois le hangar ouvert.

La revue indépendante a comparé les vues bureau, mobile et le détail du giratoire aux deux références aériennes. Elle a demandé de dégager la végétation qui cachait une bretelle. Après correction et nouvelles captures, ce point a été jugé résolu. Les trois vues finales ont aussi été contrôlées sans débordement horizontal ni erreur JavaScript capturée. Sur mobile, la vue d'ensemble montre toute la péninsule ; il faut zoomer pour lire les détails du giratoire.

La compilation Nuxt a été rejouée après la dernière correction. Le serveur compilé confirme le parcours monde anonyme, indice du hangar, révélation du projet, puis retour anonyme, sans erreur JavaScript ni erreur d'hydratation détectée.

Le montage côté navigateur suit le [fonctionnement des composants Nuxt](https://nuxt.com/docs/4.x/directory-structure/app/components). Le HTML initial contient le titre, les explications et l'accès au projet avant le chargement des scènes.

### Memebank — validation du 1er octobre 2026

- 77 tests unitaires ; 12 parcours banque et 10 parcours carte/hangar réussis.
- Trois étapes numérotées, styles du hangar réellement partagés, employés et clients ; la croissance géométrique après quota est contrôlée, pas seulement les chiffres.
- Mobile 390 px et largeur intermédiaire 740 px : coins du poste hors fiche, commandes de zoom accessibles, défilement interne, aucun débordement horizontal.
- Lint ciblé et `git diff --check` réussis. Build Nuxt CLI final réussi avec Node 22.15.0 ; avertissements existants de source maps, taille de chunks et base Browserslist ancienne, sans erreur de compilation.
- Smoke test du bundle compilé sur ordinateur et téléphone : garde de curiosité, étapes, dépassement, scénarios, sauvegarde, zoom et retour carte, sans erreur JavaScript ou d’hydratation. Le script public ne dépend pas de l’inspection Vue de développement.
- Revue indépendante : version ordinateur conforme ; masquage mobile corrigé, puis confirmation des deux écarts restants avec disposition « ship ». Détecteur CLI indisponible, aucun score annoncé.

Après le build, attendre le message d’écoute du serveur avant le smoke test :

```sh
node node_modules/nuxt/bin/nuxt.mjs build
HOST=127.0.0.1 PORT=3000 node --env-file=.env .output/server/index.mjs
# Dans un autre terminal, lorsque le serveur est prêt :
npm run test:memebank:production
```

Ne pas compiler dans le même dossier de build qu’un serveur de développement actif. Utiliser la commande Nuxt CLI, et non l’essai d’API programmatique isolée (initialisation Stylus incompatible avec ce lancement ESM).

[Concept, règles et storyboard](<docs/macomisyon-banque-concept.md>) · [Archive visuelle de la banque](<docs/macomisyon/versions/13-memebank-diversion/README.md>)

Cette validation reste celle d’une démo locale. Les objectifs réels, les consentements newsletter, la sélection des candidatures et les invitations ne sont pas branchés à un service réel ; aucun déploiement distant ni build Tina n’a été effectué.

### Handoff — affinement VHS, variante approuvée et sauvegardée

La base approuvée a été sauvée **avant** cet affinement : commit `2f0d480`, tag `macomisyon/13-memebank-diversion`. La nouvelle variante a été **approuvée le 1er octobre 2026 et sauvegardée sous le tag `macomisyon/14-vhs-debordantes`**, sans action distante. Mode **Experience**, héritage du hangar et progression inchangés : trois étapes, newsletter et candidatures parallèles, qualification/invitations distinctes, ouverture bêta explicite. Le diff fonctionnel et visuel est strictement limité aux VHS, à leurs descriptions et au cadrage bêta ; aucune nouvelle identité ni modification des tokens globaux ou du frontmatter. Le [contrat de surface](<.impeccable/surfaces/route-macomisyon.md#L46-L50>) et le [concept](<docs/macomisyon-banque-concept.md#L67>) suffisent à cette persistance locale, sans nouveau sidecar.

**Réalisation et reprise technique.** [VHS procédurales](<app/lib/macomisyon/bank/tapes.js>) : proportions 1 × 0,55 × 0,14, coque noire moulée, deux fenêtres fumées, ruban brun-noir, petits moyeux dentés et grandes inscriptions « MÈMES » / « VHS ». Une texture Canvas opaque partagée de 1024 × 544, sans asset importé. Le coffre conserve 35 cassettes ; sept dégringolent, dont trois sur le tapis et quatre sur le carrelage, sans chevauchement final. Chute parabolique, bascule, départs décalés, petit rebond puis glisse remplacent les anciens confettis bêta. Allocations fixes, aucune RAF propre ; pause, mouvement réduit et restauration retrouvent la même pose finale. Les [tests VHS](<app/lib/macomisyon/bank/tapes.test.mjs>) couvrent ces invariants. Dans [le monde](<app/lib/macomisyon/bank/world.js#L679-L718>), `batchRigid` regroupe les éléments rigides ; [`inspectionView`](<app/lib/macomisyon/bank/world.js#L927-L952>) abaisse la cible bêta desktop de 0,45. Deux phrases de [Memebank](<app/components/macomisyon/MemeBank.client.vue#L24-L49>) décrivent désormais le débordement.

Commande de reprise, sur le serveur déjà disponible :

```sh
BANK_REVIEW_DIR=.impeccable/review/bank-vhs node scripts/verify-memebank.mjs
```

**État transmis par le Lead, sans réexécution documentaire :** 84 tests unitaires et 12 contrôles E2E banque PASS après le dernier correctif ; lint et contrôle du diff PASS ; cadrages 390/740 px contrôlés. L’échec initial de timing `frameScheduled` en mouvement réduit est corrigé dans [la vérification](<scripts/verify-memebank.mjs#L265-L270>) : attendre le rendu unique, puis vérifier 250 ms sans nouvelle frame (PASS). Le nouveau build Nuxt CLI est encore en cours au moment du handoff : **résultat non confirmé**.

Captures fraîches signalées par le Lead, non réinspectées ici : [détail VHS](<.impeccable/review/bank-vhs/vhs-closeup.png>), [coffre ouvert](<.impeccable/review/bank-vhs/vault-vhs-open.png>), [fiche mobile](<.impeccable/review/bank-vhs/mobile-ledger.png>). Archivage et confirmation du bundle de production restent au Lead ; cette passe ne lance ni serveur, navigateur, test ni build.

**Confirmation finale du Lead :** build Nuxt CLI PASS, puis smoke test de production ordinateur/mobile PASS, sans erreur JavaScript ni d’hydratation. La revue indépendante confirme « ship » dans le périmètre VHS : étiquettes lisibles au zoom desktop, sept cassettes visibles, coffre plein, mobile préservé. Aucun score de détecteur CLI annoncé. Les [captures de la variante](<docs/macomisyon/versions/14-vhs-debordantes/README.md>) sont archivées avec provenance et pixels vérifiés identiques. Après validation utilisateur, l’affinement est sauvegardé dans un commit distinct, repéré par le tag `macomisyon/14-vhs-debordantes` ; le repère de la base précédente est conservé.

## Lire les rencontres de Scolo

La carte et le carnet lisent `GET /api/macomisyon/house` via Nuxt. Le serveur interroge uniquement l’origine configurée dans `NUXT_SCOLO_ORIGIN` (`https://dev-scolo.marvinl.com` en DEV, `https://scolo.marvinl.com` en PROD). Le flux fournit la dernière rencontre, la session, les mises actives en ZIKAK et les jeux débloqués avec leur podium et leurs liens. Les liens doivent appartenir à cette origine. La cagnotte de départ conditionnelle n’entre pas dans les mises.

Si ce flux échoue ou est invalide, Nuxt lit `/api/macomisyon/encounters` avec le même délai de 1,8 s, sans nouvelle tentative ni redirection. Seules les utilisations datées depuis `NUXT_SCOLO_CAMPAIGN_START` débloquent des jeux dans ce repli. La valeur par défaut suit l’ouverture des paris dans Scolo, le 28 octobre 2026 à minuit en Guadeloupe (`2026-10-28T00:00:00-04:00`). Le compteur de jours utilise la dernière rencontre datée, indépendamment de la campagne, et change à minuit en Guadeloupe. Les valeurs absentes restent inconnues, y compris les classements et les liens de jeu. Si les deux lectures échouent, la visite reste possible.

Le panneau Dev peut simuler les déblocages et le déménagement localement. Il ne crée ni lien jouable ni score. Pour vérifier le parcours et le repli, lancer `SITE_URL=https://dev.macojaune.com node scripts/verify-scolo-missions.mjs`. Si DEV demande une authentification HTTP, fournir au processus de test les variables `MACOMISYON_DEV_USER` et `MACOMISYON_DEV_PASSWORD`. Seule l’origine exacte de Macojaune DEV les reçoit. Les réponses simulées des tests restent hors du code applicatif.

## Ouvrir la maison sur l’eau

Le studio de ShootAreas est fermé par défaut et s’ouvre avec `NUXT_STUDIO_OPEN=true`. Voir [son fonctionnement, ses étapes et le contrat de données](macomisyon/studio-shootareas.md).
