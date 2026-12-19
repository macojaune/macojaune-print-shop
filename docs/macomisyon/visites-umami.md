# Visites de campagne de la banque

La [règle de la première vague](memebank-paliers.md) ouvre le rideau à 25 sessions de campagne. La page teaser, son URL et sa date de publication restent à valider. Aucune correspondance ni date n’est installée par défaut. Ne pas activer un exemple comme campagne réelle.

| Lieu | Proposition à valider | Comptage |
| --- | --- | --- |
| Banque (`bank`) | `https://macojaune.com/teaser/banque?utm_campaign=banque-vague-1` | Sessions distinctes à partir de la publication UTC du teaser |
| Carte, carnet, liens | `/macomisyon`, `/macomisyon/sans-carte`, `/link` | Exclus de cette campagne |

Le site utilise son script existant. Le domaine historique `analytics.marvinl.com` redirige vers `analytics.macojaune.com`. Le serveur lit une seule fois le site déjà déclaré dans les layouts. Ni le carnet ni la carte n’envoient de nouvel événement de suivi.

## Avant activation

1. Confirmer que le lien mène à une page publiée avec le script existant, que le domaine et le chemin correspondent à ceux reçus par Umami et que le filtrage des robots connus est actif (`DISABLE_BOT_CHECK` absent ou vide). Vérifier que la période n’a pas été purgée dans Umami.
2. Choisir **un lien canonique**. Le filtre sur la chaîne de requête complète est strict. Un paramètre supplémentaire tel que `fbclid` ou `utm_source` exclut la vue. Tester le lien tel qu’il est effectivement distribué. Un accès sans la balise de campagne est exclu.
3. Noter l’heure de publication en UTC, par exemple au format `YYYY-MM-DDTHH:mm:ss.sssZ`. Le serveur ignore une campagne future jusqu’à cette heure.
4. Préparer l’administration et la configuration en gardant la lecture automatique désactivée. Après validation du lien, des droits et du début, activer la synchronisation sur l’environnement visé et contrôler le journal.

### Variables du serveur

| Variable | Rôle |
| --- | --- |
| `MACOMISYON_DB_URL` | Base dédiée déjà utilisée par le Dépôt Q. Avec SQLite, conserver le volume du répertoire. |
| `MACOMISYON_DB_AUTH_TOKEN` | Seulement si la base distante l’exige. |
| `MACOMISYON_UMAMI_TOKEN` | Jeton Bearer brut d’un compte Umami autorisé à lire le site, idéalement en lecture seule. Ne jamais utiliser le secret de signature ou le compte PostgreSQL du service. |
| `MACOMISYON_ADMIN_TOKEN_HASHES` | Objet JSON qui associe un nom de machine ou d’agent à son empreinte SHA-256 en hexadécimal minuscule. Sans empreinte valide, toute opération d’administration est refusée. |
| `MACOMISYON_VISITS_ENABLED` | Seule la chaîne `true` active les lectures Umami, y compris la synchronisation manuelle. Désactivé par défaut. |

Configurer les secrets uniquement à l’exécution côté serveur. Aucun secret dans les variables publiques, les fichiers de campagne, Git ou les logs. En PROD, laisser le panneau Dev désactivé. À la rotation d’un jeton, remplacer ou retirer l’empreinte correspondante puis redémarrer l’application.

## CLI pour agents

Utiliser Node 20. Sur la machine de l’opérateur, définir `MACOMISYON_ADMIN_URL` (origine HTTPS sans chemin, ou boucle locale HTTP via tunnel) et `MACOMISYON_ADMIN_TOKEN` (jeton aléatoire propre à cet agent, conservé dans son coffre). Pour calculer l’empreinte à installer sur le serveur sans afficher le jeton, une fois la variable injectée par le coffre, lancer

```sh
node -e 'const token = process.env.MACOMISYON_ADMIN_TOKEN; if (!token) process.exit(1); console.log(require("node:crypto").createHash("sha256").update(token).digest("hex"))'
```

Associer l’empreinte à un nom unique composé de lettres, chiffres, tirets ou soulignements, par exemple `{"agent-recette":"<empreinte hexadécimale>"}`. Le serveur déduit l’acteur du jeton. L’opérateur n’a besoin ni des identifiants Umami ni d’un accès direct à la base.

Le fichier local `operation.json` contient exactement sept champs. Cet **exemple fictif** sert au contrôle à blanc.

```json
{
  "id": "simulation-1",
  "reason": "Exemple fictif pour valider la configuration",
  "place": "bank",
  "hostname": "example.test",
  "paths": ["/simulation"],
  "campaign": "simulation",
  "startAt": "2026-03-01T12:15:00Z"
}
```

```sh
node scripts/macomisyon-visits.mjs state
node scripts/macomisyon-visits.mjs configure operation.json --dry-run
# Seulement avec le fichier validé pour cet environnement
node scripts/macomisyon-visits.mjs configure operation.json
node scripts/macomisyon-visits.mjs state
# Une fois la lecture activée
node scripts/macomisyon-visits.mjs sync --dry-run
node scripts/macomisyon-visits.mjs sync
node scripts/macomisyon-visits.mjs journal
```

Les commandes appellent `POST /api/macomisyon/admin/visits`. Le résultat est en JSON sur stdout. Une erreur sort en JSON sur stderr avec un code de sortie non nul. HTTP 401 indique un jeton d’administration absent ou refusé, 400 une opération invalide et 409 un identifiant réutilisé avec des paramètres différents ou une campagne indisponible pour la synchronisation. Pour 503, vérifier `state` et `journal`.

- `configure` enregistre une nouvelle configuration horodatée. La relance à l’identique est sans effet. Un nouvel identifiant remplace la configuration courante et repart sans compteur jusqu’à la prochaine mesure. Les révisions et mesures antérieures restent en base. Pour revenir à un réglage précédent, le soumettre avec un nouvel identifiant.
- `sync` force une lecture de la période complète. Avec `--dry-run`, elle consulte Umami sans modifier la projection ni le journal. Le mode à blanc de `configure` vérifie les paramètres et les conflits sans créer de campagne.
- `state` donne la configuration courante, le dernier contrôle et la dernière synchronisation réussie. `journal` montre les 100 dernières décisions, y compris les mesures par chemin. `until_ms`, `checked_at` et `synced_at` sont des horodatages Unix en millisecondes. `failure` distingue les problèmes de jeton, d’accès, de réponse et de périmètre sans conserver les erreurs brutes.

## Lecture et contrôle

Sur [Umami 3.0.3](https://github.com/umami-software/umami/blob/v3.0.3/src/queries/sql/getWebsiteStats.ts), le serveur lit `GET /api/websites/{id}/stats` avec les [filtres](https://github.com/umami-software/umami/blob/v3.0.3/src/lib/schema.ts) de période, domaine, chemin, requête et type de vue. `visitors` compte les identifiants de session distincts sur toute la période. Les vues brutes (`pageviews`) servent au diagnostic. On ne somme ni les jours, ni les sessions de chemins différents. La déduplication et la [détection des robots](https://github.com/umami-software/umami/blob/v3.0.3/src/app/api/send/route.ts) dépendent de la collecte Umami.

Pour deux à cinq chemins, réserver un marqueur de campagne commun à ces seuls chemins. Le total dédupliqué est utilisé uniquement si toutes les vues attribuées au marqueur sur cet hôte correspondent aux chemins autorisés. Une seule vue en dehors de cette liste rend la période incohérente (`inconsistent_paths`). Vérifier alors la diffusion du lien et la liste validée avant toute reconfiguration.

La lecture à la demande évite un ordonnanceur et les appels quand personne ne consulte le lieu. Le cache en base couvre 60 secondes, échecs compris. La carte relit le flux toutes les 30 secondes si elle est visible et au retour au premier plan. Le carnet le lit au rendu serveur. Les réponses concurrentes obsolètes sont écartées. Une mesure remplace la précédente sans addition. Une panne conserve le dernier résultat et signale l’indisponibilité.

`GET /api/macomisyon/bank` expose uniquement `active`, `status` et `curiosity`. Une valeur inconnue reste `null`. La règle de la banque s’applique à la carte et au carnet. La sauvegarde du prototype ne déverrouille jamais la campagne. Les tests de simulation restent dans le panneau Dev. Une simulation pendant la campagne n’agit qu’en mémoire sur la carte et peut être quittée avec « Reprendre les visites de la campagne ».

Pour la recette, lancer `npm run test:macomisyon` puis, après compilation, `node scripts/verify-macomisyon-visits.mjs`. Ce dernier lance le bundle local et la CLI avec une base jetable et des **réponses Umami simulées**. Pour contrôler le serveur livré, utiliser `DEMO_URL=https://domaine/macomisyon node scripts/verify-macomisyon-journal.mjs` en remplaçant l’origine par celle de la cible. Une réponse simulée ne valide ni les droits ni le comptage réel.
