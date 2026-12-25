# Le disquaire de StayConnect

[Entre dans la boutique](/macomisyon?lieu=disquaire) et touche un bac ou choisis « Fouiller les bacs ». Chaque sortie a son bac, les plus récentes sont près de l’entrée. La caméra suit la sélection. Balaye l’écran ou utilise les flèches pour voir la suivante. Tu peux ouvrir directement la fiche ou poser le disque sur la platine au fond. Elle reste silencieuse. « Toute la boutique » ou Échap ramène à la vue d’ensemble.

Touche le disquaire, sa caisse ou « Les étapes » pour voir comment participer. Le [carnet](/macomisyon/sans-carte?lieu=disquaire) propose le catalogue, les trois étapes et les mêmes liens sans JavaScript.

## Ouverture

- `NUXT_RECORD_SHOP_OPEN=true` ouvre la boutique. Par défaut, la fiche reste visible et la porte fermée. Le flux répond `{"open":false}` et les images répondent 404.
- `NUXT_STAYCONNECT_ORIGIN` vaut `https://dev-stayconnect.marvinl.com` en DEV. La valeur par défaut est `https://stayconnect.marvinl.com`. Le serveur lit `GET /api/macomisyon/record-shop` à cette origine. La carte et la liste demandent uniquement `?door=1` à Macojaune.
- Dans [record-shop-feed.mjs](../../server/utils/record-shop-feed.mjs), `project` et `stages` portent les textes et le premier `goal` fixe le seuil. La jauge et l’enseigne suivent le total des abonnés actifs, y compris ceux déjà inscrits à l’ouverture. Un compteur inconnu laisse la jauge masquée. Les comptes puis les commentaires, avis et playlists restent annoncés sans action.
- Sur StayConnect, `MACOMISYON_NEWSLETTER_SINCE=1970-01-01T00:00:00.000Z` inclut tout l’historique de la liste. Macojaune reprend directement `newsletter.count`, sans ajouter de valeur de départ.

## Données et contrôle

Le serveur partage jusqu’à 24 sorties pendant cinq minutes. En cas de panne, il conserve les dernières sorties pendant une heure au maximum et marque les compteurs inconnus. Seules les pochettes déjà listées, de la forme `https://i.scdn.co/image/<40 hex>`, peuvent être lues sans redirection.

Après l’entrée, les bacs et les murs utilisent une planche WebP de 6 × 4 vignettes de 96 px, liée à l’ordre des sorties. Les cases indisponibles restent transparentes. Seuls le disque choisi et ses deux voisins chargent les WebP de 384 px au maximum. Toutes les images passent par Macojaune. Les exemplaires derrière les pochettes partagent un maillage instancié.

La [mesure commune](mesure-umami.md) distingue la fiche et l’entrée (`disquaire`), les disques posés (`vinyl-1`, `vinyl-5`, `vinyl-10`, `vinyl-25`) et les clics sortants (`newsletter`, `release`). Le compteur vient exclusivement de StayConnect.

Exécuter `npm run test:macomisyon` puis `SITE_URL=https://dev.macojaune.com node scripts/verify-macomisyon-record-shop.mjs` avec les identifiants DEV dans `MACOMISYON_DEV_USER` et `MACOMISYON_DEV_PASSWORD`. Les captures vont dans `.impeccable/review/disquaire/`.
