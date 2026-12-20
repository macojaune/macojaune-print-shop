# Quels paliers pour la première vague MemeBank ?

Cadrage approuvé par Marvin pour [MAR-384](https://linear.app/marvinl/issue/MAR-384). Ces seuils s’appliquent à la première campagne. Le prototype DEV utilise 10 visites, 8 préinscriptions et 5 dossiers.

| Étape | Ce qui compte depuis le lancement de la campagne | Effet visible |
| --- | --- | --- |
| Découverte | 25 visiteurs uniques sur [l’accueil de Memebank](https://memebank.marvinl.com/), toutes provenances confondues. Une visite par session Umami, rechargements et robots connus exclus. | La banque est visible sur la carte, puis le rideau se lève au 25e visiteur. |
| Newsletter | 10 nouvelles adresses distinctes inscrites avec consentement et acceptées par Brevo. | Le courrier déborde au guichet. |
| Candidatures | 5 personnes distinctes ont envoyé un formulaire Tally complet. Un renvoi technique ou une seconde réponse de la même personne compte une seule fois. | Les dossiers s’empilent sur le bureau. |

**Point de départ.** Utiliser la date et l’heure UTC de lancement fournies par Marvin pour le [compteur Umami](visites-umami.md). Les inscriptions et dossiers antérieurs en sont exclus. Les deux compteurs démarrent ensemble à cet instant et accumulent les contributions avant même que le rideau se lève.

**Accès à la bêta.** Un formulaire complet compte comme reçu. Marvin qualifie les candidats disponibles pour essayer le produit et donner un retour, puis invite jusqu’à trois personnes pour la première vague. Il ouvre le coffre après le premier accès accordé. Atteindre les quotas de newsletter ou de dossiers ne déclenche aucune invitation.

**Mise en œuvre.** Le raccordement des visites et des contributions est suivi dans [MAR-386](https://linear.app/marvinl/issue/MAR-386) et [MAR-387](https://linear.app/marvinl/issue/MAR-387). Le lancement du produit relève de [MAR-369](https://linear.app/marvinl/issue/MAR-369). Le [concept de la banque](../macomisyon-banque-concept.md) décrit le décor et la simulation.
