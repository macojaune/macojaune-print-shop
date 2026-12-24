# Audience de Maco’misyon

Dans Umami, filtrer le site Macojaune sur le domaine voulu (`dev.macojaune.com` ou `macojaune.com`). Pour les sorties, sélectionner **`mm_project`**, grouper par `project` puis par `view`, exclure `simulation=true`. Le nombre d’événements donne les clics. Pour les visiteurs, compter les sessions distinctes sur la période, sans additionner les groupes. Un clic ne confirme ni l’arrivée ni une inscription.

Une entrée directe, même avec `?lieu=…`, un rechargement ou un changement de chemin produit une vue de `/macomisyon` ou `/macomisyon/sans-carte`. Dans le carnet, les liens HTML de même chemin sont reconnus par le référent de même origine. Si le navigateur le masque, le chargement ressemble à une entrée directe. Sans JavaScript ou si Umami est bloqué, le carnet reste utilisable sans mesure.

Seule la vue d’arrivée conserve `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` et `utm_term`. Chaque valeur doit apparaître une seule fois et compter 1 à 64 caractères parmi `A-Z`, `a-z`, `0-9`, `.`, `_` et `-`. Utiliser des noms de campagne publics, par exemple `/macomisyon?utm_source=newsletter&utm_campaign=lancement`. Les autres paramètres et les ancres sont supprimés. Les événements, les rechargements et le passage au carnet ne reprennent pas la campagne. Si un lien HTML change de document avant le chargement du script, l’onglet peut reprendre la vue d’origine pendant 30 secondes via `sessionStorage`, à condition que le référent corresponde.

| Événement | Déclencheur et propriétés |
| --- | --- |
| `mm_project` | Chaque clic sortant. `project`, `place`, `button` (card, project, play, ranking, stage, spot), `step` si utile. Un lancement ou une relance de mini-jeu correspond à play. |
| `mm_map_ready`, `mm_map_error` | Carte prête ou panne 3D. `load` en secondes, moins de 1, 1 à 3, 3 à 8 ou 8 et plus. `place` si l’intérieur échoue. |
| `mm_guide_close`, `mm_place` | Guide quitté ou fiche ouverte. Pour la fiche, `place` et `source` (map, list, card, direct). |
| `mm_enter`, `mm_leave` | Intérieur disponible puis quitté. `place`, `source` à l’entrée (direct, card, list, history), `reason` à la sortie (world, list, journal, switch, page) et `duration` visible en secondes, moins de 10, 10 à 30, 30 à 120 ou 120 et plus. Une fermeture brutale peut perdre la sortie. |
| `mm_action` | `place`, `action` (photo, squash, step, inventory, project, spot, prints, play), `step` si utile. `count` vaut 1, 5 ou 20 par action et étape du lieu, par chargement de page. |
| `mm_feedback`, `mm_journal` | Clic sur le signalement ou passage au carnet. `source` du passage (link ou fallback). |

Tous les événements distinguent `view` (map ou journal). Les commandes du panneau Dev ne sont pas mesurées. Les actions dans un lieu simulé portent `simulation=true`. Aucun texte de fiche, nom de joueur, identifiant de photo, URL de destination ou message d’erreur dans les propriétés.

Les liens projet conservent chemin, paramètres et ancre. Ils ajoutent `utm_source=macomisyon` si aucune source n’existe. Le [compteur de Memebank](visites-umami.md) ne retient que son accueil, sans filtre de campagne. La banque ne révèle le lien qu’après ouverture.

Pour un nouveau lieu, renseigner son identifiant et son intérieur dans [places.js](../../app/lib/macomisyon/places.js) et signaler que la scène est prête comme les autres intérieurs. Utiliser `const { projectLink, interact } = useMacomisyonTracking()`, `v-bind="projectLink(url, 'project')"` sur le lien et `interact('step', id)` à l’ouverture d’une étape autorisée dans [tracking.js](../../app/lib/macomisyon/tracking.js). Les fiches externes utilisent automatiquement le lien de la carte et du carnet.
