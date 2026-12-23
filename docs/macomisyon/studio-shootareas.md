# La maison sur l’eau · ShootAreas

Un studio photo sur pilotis. Le grand fond montre un vrai lieu de ShootAreas. On déclenche, le pélican rate la pose, le tirage part sécher sur le fil et un autre lieu prend place derrière lui.

## Ouvrir ou fermer

| Variable serveur | Rôle | Défaut |
| --- | --- | --- |
| `NUXT_STUDIO_OPEN` | `true` ouvre la porte. Toute autre valeur la laisse fermée. | fermé |
| `NUXT_SHOOTAREAS_ORIGIN` | Origine HTTPS lue côté serveur et utilisée dans les liens. | `https://shootareas.marvinl.com` |

Le code est le même partout. Modifier la variable puis redémarrer le conteneur suffit, sans nouveau build. Ouvrir sur DEV. En PROD, attendre la décision de Marvin.

Fermé, `GET /api/macomisyon/studio` répond `{ "open": false }` et les photos répondent 404. Le nom du projet, ses textes et ses objectifs existent uniquement dans `server/utils/studio-feed.mjs`. Un test vérifie qu’aucun fichier du navigateur ne les contient. L’accès direct `?lieu=studio` ramène à la fiche du lieu fermé.

## Étapes proposées

Les seuils sont à valider. Ils se changent dans `stages`, dans `server/utils/studio-feed.mjs`. Retirer une ligne retire l’étape partout.

| Étape | Compteur | Seuil proposé | Effet dans le studio |
| --- | --- | --- | --- |
| Les curieux sur l’eau | visites de ShootAreas | 100 | deux barques de spectateurs |
| L’équipe au complet | comptes créés | 10 | les chaises vides trouvent leur équipe |
| La bonne lumière | avis publiés | 5 | projecteur, guirlande et lumière du soir |
| Le mur de repérages | lieux ajoutés par des visiteurs | 5 | cartes, punaises et fil rouge |

Un compteur absent reste inconnu. L’étape affiche « À faire » et « Le compteur n’est pas encore branché », jamais un faux zéro. Le panneau Dev peut simuler chaque étape dans le navigateur. L’interface indique alors qu’il s’agit d’une simulation.

## Contrat à exposer par ShootAreas

`GET /api/macomisyon/studio`, public, sans redirection, réponse en moins de 2,5 s :

```json
{
  "spots": [{
    "slug": "plage-paul-thomas-dite-bosco",
    "title": "Plage Paul Thomas, dite Bosco",
    "city": "Deshaies",
    "image": "https://cdn.macojaune.com/pictures/runs/…/detail-1280.webp",
    "creditName": "Macojaune",
    "creditUrl": "https://macojaune.com/series/secret-spot"
  }],
  "counts": { "visits": 0, "accounts": 0, "reviews": 0, "spots": 0 }
}
```

- `spots` : uniquement des lieux publiés (`hidden_at` vide), six au plus sont affichés. Les images viennent du CDN `cdn.macojaune.com`. Préférer des photos où le lieu domine.
- `counts.visits` : visites depuis l’ouverture, selon l’outil de mesure de ShootAreas.
- `counts.accounts` : comptes créés, `users.getCount()` chez Clerk.
- `counts.reviews` : `place_reviews` avec `hidden_at` vide, hors avis de l’éditeur du site.
- `counts.spots` : `places` avec `hidden_at` vide, hors lieux ajoutés par l’éditeur du site.
- Un compteur peut manquer. Les autres restent affichés.
- Ne pas envoyer d’adresse, de position, de note d’accès, d’identifiant de compte ou d’email. Maco’misyon recopie champ par champ et ignore le reste.

Tant que cette route n’existe pas ou renvoie des données invalides, le serveur utilise six lieux relevés sur ShootAreas le 22 décembre 2026. Il vérifie leur fiche publique et retire ceux qui répondent 404. La lecture est gardée cinq minutes et partagée entre les visiteurs.

Le CDN n’autorise pas ses images dans WebGL. `GET /api/macomisyon/studio/photo/<slug>` les sert depuis le même domaine, seulement pour les lieux affichés.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `server/utils/studio-feed.mjs` | Textes, étapes, lecture, validation et repli |
| `app/lib/macomisyon/studio/world.js` | Scène Three.js, rendue seulement quand elle change |
| `app/lib/macomisyon/studio/model.js` | État des étapes et simulation locale |
| `app/components/macomisyon/StudioHouse.vue` | Interface de l’intérieur |
| `app/components/macomisyon/JournalStudio.vue` | Carnet sans carte, sans JavaScript |

## Vérifier

```sh
npm run test:macomisyon
SITE_URL=http://127.0.0.1:3000 node scripts/verify-macomisyon-studio.mjs
```

Le script s’adapte à l’état de la porte. Pour le parcours complet, lancer le serveur avec `NUXT_STUDIO_OPEN=true` et `NUXT_PUBLIC_MACOMISYON_DEV_TOOLS=true`. Sur `https://dev.macojaune.com`, fournir `MACOMISYON_DEV_USER` et `MACOMISYON_DEV_PASSWORD`. Les captures vont dans `/tmp/macomisyon-studio` ou `STUDIO_REVIEW_DIR`.
