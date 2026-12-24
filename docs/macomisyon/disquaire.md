# Le disquaire de StayConnect

Depuis la [carte](/macomisyon?lieu=disquaire), feuillette les pochettes avec les flèches ou par glissement. Touche la pochette, glisse le disque sur la platine ou active « Poser le disque » au clavier. Le bras se pose et le lien vers la sortie apparaît. La platine reste silencieuse. Le [carnet](/macomisyon/sans-carte?lieu=disquaire) propose le catalogue, les trois étapes et les mêmes liens sans JavaScript.

## Ouverture

- `NUXT_RECORD_SHOP_OPEN=true` ouvre la boutique. Par défaut, sa fiche reste visible, la porte est fermée, le flux répond `{"open":false}` et les pochettes répondent 404.
- `NUXT_STAYCONNECT_ORIGIN` vaut `https://dev-stayconnect.marvinl.com` en DEV. La valeur par défaut est `https://stayconnect.marvinl.com`. Le serveur lit `GET /api/macomisyon/record-shop` à cette origine. La carte et la liste demandent uniquement `?door=1` à Macojaune.
- Dans [record-shop-feed.mjs](../../server/utils/record-shop-feed.mjs), `project` et `stages` portent les textes et le premier `goal` fixe le seuil. Les nouvelles inscriptions depuis l’ouverture allument l’enseigne. Un compteur inconnu laisse la jauge masquée. Les comptes puis les commentaires, avis et playlists restent annoncés sans action.

## Données et contrôle

Le serveur partage les 24 sorties les plus récentes du flux pendant cinq minutes. En cas de panne, il conserve les dernières sorties pendant une heure au maximum et marque les compteurs inconnus. Seules les pochettes déjà listées, de la forme `https://i.scdn.co/image/<40 hex>`, peuvent être lues sans redirection. Macojaune sert des WebP de 384 px au maximum par `/api/macomisyon/record-shop/cover/<id>`. La scène ne garde que trois pochettes en mémoire.

La [mesure commune](mesure-umami.md) distingue la fiche et l’entrée (`disquaire`), les disques posés (`vinyl-1`, `vinyl-5`, `vinyl-10`, `vinyl-25`) et les clics sortants (`newsletter`, `release`). Le compteur vient exclusivement de StayConnect.

Exécuter `npm run test:macomisyon` puis `SITE_URL=https://dev.macojaune.com node scripts/verify-macomisyon-record-shop.mjs` avec les identifiants DEV dans `MACOMISYON_DEV_USER` et `MACOMISYON_DEV_PASSWORD`. Les captures vont dans `.impeccable/review/disquaire/`.
