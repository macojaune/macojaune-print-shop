# La maison sur l’eau · ShootAreas

Un studio photo en coupe. On déclenche, le pélican rate la pose sur son fond blanc et le polaroid d’un vrai lieu de ShootAreas s’accroche au fil. Le fil porte six photos. Quand il est plein, la plus ancienne laisse sa place, sans limite.

## Ouvrir ou fermer

| Variable serveur | Rôle | Défaut |
| --- | --- | --- |
| `NUXT_STUDIO_OPEN` | `true` ouvre la porte. Toute autre valeur la laisse fermée. | fermé |
| `NUXT_SHOOTAREAS_ORIGIN` | Origine HTTPS lue côté serveur et utilisée dans les liens. | `https://shootareas.marvinl.com` |

Le code est le même partout. Modifier la variable puis redémarrer le conteneur suffit, sans nouveau build. Ouvrir sur DEV. En PROD, attendre la décision de Marvin.

Fermé, `GET /api/macomisyon/studio` répond `{ "open": false }` et les photos répondent 404. Le nom du projet, ses textes et ses objectifs existent uniquement dans `server/utils/studio-feed.mjs`. Un test vérifie qu’aucun fichier du navigateur ne les contient. L’accès direct `?lieu=studio` ramène à la fiche du lieu fermé.

## Étapes

Marvin a validé ces étapes et ces seuils le 22 décembre 2026. Ils se changent dans `stages`, dans `server/utils/studio-feed.mjs`. Retirer une ligne retire l’étape partout.

| Étape | Compteur | Seuil | Effet dans le studio |
| --- | --- | --- | --- |
| L’équipe au complet | comptes créés | 10 | les chaises vides trouvent leur équipe |
| La bonne lumière | avis publiés | 5 | projecteur, guirlande et lumière du soir |
| Le mur de repérages | lieux ajoutés par des éclaireurs | 5 | cartes, punaises et fil rouge |

Un compteur absent reste inconnu. L’étape affiche « À faire » et « Le compteur n’est pas encore branché », jamais un faux zéro. Le panneau Dev peut simuler chaque étape dans le navigateur. L’interface indique alors qu’il s’agit d’une simulation.

## Photos et compteurs

ShootAreas expose `GET /api/macomisyon/studio?offset=0&limit=48`, public, avec une entrée par photo visible, `total`, `nextOffset` et `counts` (`accounts`, `reviews`, `spots`). Le détail est dans le README de ShootAreas. Un avis est un commentaire sur un lieu existant, un lieu ajouté est une nouvelle fiche. Ceux des administrateurs ne comptent pas.

Le serveur de Maco’misyon lit toutes les pages, garde le résultat cinq minutes et le partage entre les visiteurs. Il recopie champ par champ, écarte les photos inutilisables et n’envoie jamais leur adresse d’origine, qui peut contenir un identifiant de compte. Seuls `cdn.macojaune.com` et le stockage R2 de ShootAreas sont acceptés.

Chaque visite reçoit douze photos mélangées et une graine. `GET /api/macomisyon/studio/photos?seed=…&offset=12` donne les suivantes. Toutes les photos sortent une fois avant de revenir, dans un nouvel ordre.

Tant que la route de ShootAreas ne répond pas correctement, le serveur utilise la photo de couverture des 35 lieux relevés le 22 décembre 2026, retire ceux qui ont quitté la liste publique et laisse les compteurs inconnus. DEV et PROD doivent chacun viser le ShootAreas du même environnement.

Le CDN n’autorise pas ses images dans WebGL. `GET /api/macomisyon/studio/photo/<id>` les sert depuis le même domaine, seulement pour les photos lues.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `server/utils/studio-feed.mjs` | Textes, étapes, lecture, validation, repli et tirage |
| `app/lib/macomisyon/studio/world.js` | Scène Three.js, rendue seulement quand elle change |
| `app/lib/macomisyon/studio/model.js` | État des étapes, simulation locale et réserve de photos |
| `app/components/macomisyon/StudioHouse.vue` | Interface de l’intérieur |
| `app/components/macomisyon/JournalStudio.vue` | Carnet sans carte, sans JavaScript |

## Vérifier

```sh
npm run test:macomisyon
SITE_URL=http://127.0.0.1:3000 node scripts/verify-macomisyon-studio.mjs
```

Le script s’adapte à l’état de la porte. Pour le parcours complet, lancer le serveur avec `NUXT_STUDIO_OPEN=true` et `NUXT_PUBLIC_MACOMISYON_DEV_TOOLS=true`. Sur `https://dev.macojaune.com`, fournir `MACOMISYON_DEV_USER` et `MACOMISYON_DEV_PASSWORD`. Les captures vont dans `/tmp/macomisyon-studio` ou `STUDIO_REVIEW_DIR`.
