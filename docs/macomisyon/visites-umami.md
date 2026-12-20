# Visites de campagne de la banque

Le rideau de la banque s’ouvre à **25 visiteurs uniques** sur la [page d’accueil de Memebank](https://memebank.marvinl.com/) depuis le lancement de la [première campagne](memebank-paliers.md). Un visiteur correspond à un identifiant de session distinct dans Umami. Recharger la page pendant la même session ne fait pas progresser le compteur.

Seuls le domaine `memebank.marvinl.com` et le chemin exact `/` comptent, quelle que soit la provenance du visiteur. Le script de Memebank ignore les paramètres d’URL (`data-exclude-search="true"`). Il faut donc omettre le champ `campaign`. Consulter la carte ou le carnet sur Macojaune ne contribue pas au compteur.

## Avant activation

1. **La PROD de Memebank n’envoie pas encore de visites à Umami.** Attendre le déploiement du suivi côté Memebank et vérifier qu’une visite apparaît sous le bon site, domaine et chemin. Le compteur ne peut pas récupérer les visites jamais collectées.
2. Vérifier les droits de lecture du jeton sur le site Memebank, le filtrage des robots connus (`DISABLE_BOT_CHECK` absent ou vide) et la conservation des données sur toute la période.
3. Obtenir de Marvin la date et l’heure de lancement en UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`). Le serveur attend `startAt` avant d’interroger Umami.
4. Garder la synchronisation désactivée pendant la validation de la configuration à blanc. Aucune campagne n’est installée par défaut. Après validation, enregistrer la campagne, activer la synchronisation sur l’environnement visé et contrôler le journal.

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

Le fichier local `operation.json` exige `id`, `reason`, `place`, `hostname`, `paths` et `startAt`. Les deux champs facultatifs sont `websiteId` et `campaign`. La CLI vérifie le fichier avant tout envoi et renvoie `invalid_operation_file` en cas d’erreur. Le serveur applique les mêmes contrôles à chaque opération `configure`.

| Site Umami | Seules valeurs autorisées pour `websiteId` |
| --- | --- |
| Memebank | `843431ff-54a3-4b20-bcd6-00d495adc690` |
| Macojaune (par défaut si le champ est absent) | `0b0e019d-fed5-4e0d-aa0b-01c8811b7a53` |

Le serveur envoie le jeton Umami uniquement à `https://analytics.macojaune.com` et refuse les redirections. Les campagnes existantes sans `websiteId` continuent d’utiliser le site Macojaune et conservent leur journal.

Modèle pour Memebank à compléter avec la date fournie par Marvin avant le contrôle à blanc. La valeur de remplacement de `startAt` est volontairement invalide.

```json
{
  "id": "memebank-vague-1",
  "reason": "Ouverture de la banque à 25 visiteurs uniques sur l’accueil de Memebank",
  "place": "bank",
  "websiteId": "843431ff-54a3-4b20-bcd6-00d495adc690",
  "hostname": "memebank.marvinl.com",
  "paths": ["/"],
  "startAt": "<date et heure UTC à fournir par Marvin>"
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

Sur [Umami 3.0.3](https://github.com/umami-software/umami/blob/v3.0.3/src/queries/sql/getWebsiteStats.ts), le serveur lit `GET /api/websites/{websiteId}/stats` avec les [filtres](https://github.com/umami-software/umami/blob/v3.0.3/src/lib/schema.ts) de période, domaine, chemin et type de vue. `visitors` compte les identifiants de session distincts sur toute la période. Les vues brutes (`pageviews`) servent au diagnostic. On ne somme ni les jours, ni les sessions de chemins différents. La déduplication et la [détection des robots](https://github.com/umami-software/umami/blob/v3.0.3/src/app/api/send/route.ts) dépendent de la collecte Umami.

Sans `campaign`, le serveur omet le filtre `query` et refuse plusieurs chemins pour garantir la déduplication. Si `campaign` est renseigné, la chaîne de requête doit correspondre exactement à `utm_campaign=<valeur>`. Un paramètre supplémentaire comme `fbclid` ou `utm_source` exclut la vue.

Pour deux à cinq chemins, réserver un marqueur de campagne commun à ces seuls chemins. Le total dédupliqué est utilisé uniquement si toutes les vues attribuées au marqueur sur cet hôte correspondent aux chemins autorisés. Une seule vue en dehors de cette liste rend la période incohérente (`inconsistent_paths`). Vérifier alors la diffusion du lien et la liste validée avant toute reconfiguration.

La lecture à la demande évite un ordonnanceur et les appels quand personne ne consulte le lieu. Le cache en base couvre 60 secondes, échecs compris. La carte relit le flux toutes les 30 secondes si elle est visible et au retour au premier plan. Le carnet le lit au rendu serveur. Les réponses concurrentes obsolètes sont écartées. Une mesure remplace la précédente sans addition. Une panne conserve le dernier résultat et signale l’indisponibilité.

`GET /api/macomisyon/bank` expose uniquement `active`, `status` et `curiosity`. Une valeur inconnue reste `null`. La règle de la banque s’applique à la carte et au carnet. La sauvegarde du prototype ne déverrouille jamais la campagne. Les tests de simulation restent dans le panneau Dev. Une simulation pendant la campagne n’agit qu’en mémoire sur la carte et peut être quittée avec « Reprendre les visites de la campagne ».

Pour la recette, lancer `npm run test:macomisyon` puis, après compilation, `node scripts/verify-macomisyon-visits.mjs`. Ce dernier lance le bundle local et la CLI avec une base jetable et des **réponses Umami simulées**. Pour contrôler le serveur livré, utiliser `DEMO_URL=https://domaine/macomisyon node scripts/verify-macomisyon-journal.mjs` en remplaçant l’origine par celle de la cible. Une réponse simulée ne valide ni les droits ni le comptage réel.
