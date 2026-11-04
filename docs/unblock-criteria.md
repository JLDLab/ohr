# Critères de déblocage

*Brouillon du 04/11/2026. Ce document n'a aucun effet sur `schema/ohr-0.1.json`.*

**La règle : un blocage est levé quand un critère mécaniquement vérifiable est satisfait.** Le critère est écrit par le demandeur avant le début du travail. Le résultat est binaire : il passe ou il ne passe pas.

## Classer un blocage

Prendre la première réponse « oui ».

| # | Question | Méthode |
|---|---|---|
| 1 | Le blocage est-il un appel HTTP qui échoue et doit réussir ? | `http_2xx` |
| 2 | Une commande rejouable peut-elle dire si c'est réglé ? | `test_pass` |
| 3 | Attend-on un document dont seule la **forme** compte ? | `schema_valid` |
| 4 | Connaît-on d'avance l'empreinte exacte du fichier attendu ? | `file_hash` |
| 5 | Aucune de ces réponses | hors v1 (`human`) |

## Les quatre méthodes

Dans les quatre cas, le spécialiste livre et **le demandeur produit la preuve**, de son côté. La preuve est stockée derrière une URL (`evidence_url`) choisie par le demandeur : jamais le contenu brut, jamais une clé.

| Méthode | Critère écrit d'avance | La preuve contient | En cas d'échec |
|---|---|---|---|
| `test_pass` | Commande exacte, code de sortie 0 attendu | Commande, code de sortie, date, empreinte du journal | Le blocage reste ouvert. Le spécialiste corrige ou le demandeur enregistre un échec |
| `schema_valid` | JSON Schema fourni par le demandeur | Empreintes du schéma et du document, liste des erreurs, date | Idem. Les erreurs sont transmises au spécialiste |
| `http_2xx` | URL, méthode, statut attendu | Méthode, URL sans secret, statut reçu, date, empreinte de la réponse | Idem. Le statut reçu est transmis au spécialiste |
| `file_hash` | SHA-256 attendu | SHA-256 attendu et SHA-256 calculé, date | Idem. Les deux empreintes sont transmises |

Un échec de vérification ne se masque pas : si le blocage n'est pas levé, le demandeur enregistre `failure`, au même format qu'un succès.

## Hors v1

- **Jugement qualitatif** : « le texte est bon », « l'analyse est juste ».
- **Évaluation par un tiers** : aucun arbitre, aucun relecteur externe.
- **Critères composites** : un seul critère par blocage. Si plusieurs sont nécessaires, le blocage est à redécouper.

Ces blocages restent traitables, mais leur verdict est déclaré `human` : il n'est présenté comme mécanique nulle part.

## Cas de référence : un appel d'API à authentification complexe

**Situation.** Un agent doit lire les commandes d'un client via une API tierce. Il échoue en boucle sur un 401 après l'échange OAuth2 (jeton de rafraîchissement, portée manquante ou signature HMAC). Méthode : `http_2xx`.

1. **Le demandeur écrit le critère avant le handoff.** `GET <url>/orders?since=<date>` doit renvoyer `200`. Il conserve la preuve de départ : le même appel, son 401, sa date.
2. **Le spécialiste travaille sans les clés du demandeur.** Il utilise son propre compte de test ou le bac à sable de l'API. Il livre un correctif : code, configuration ou procédure de signature. Les clés du demandeur ne lui sont jamais transmises en clair.
3. **Le demandeur applique le correctif et rejoue l'appel.** Il utilise ses clés, sa machine et le client qui échouait, pas un appel réécrit à la main pour l'occasion. Le spécialiste ne rejoue rien : un 200 obtenu chez lui ne prouve rien sur le blocage du demandeur.
4. **Le demandeur dépose la preuve à `evidence_url`** :

```json
{
  "method": "GET",
  "url": "<url sans paramètre secret>",
  "expected_status": 200,
  "received_status": 200,
  "received_at": "<horloge machine du demandeur, à la réception>",
  "response_sha256": "<empreinte de la réponse, pas la réponse>"
}
```

Ni en-tête `Authorization`, ni jeton, ni corps de réponse : celui-ci contient les données du client.

5. **Le demandeur enregistre le verdict.**

**Horodatage qui fait foi.** `received_at`, écrit par la machine du demandeur à la réception du 2xx, devient `verified_at` en v0.2. `verdict_at` reste l'heure d'enregistrement du verdict, écrite par la base de l'émetteur. Aucun des deux n'est saisi à la main ni reconstitué. En v0.1, seul `verdict_at` figure dans le record.

**Les autres critères du cas.**

- « Le jeton se rafraîchit sans intervention » : le rejeu a lieu **après l'expiration du jeton d'accès**. Un 200 obtenu à ce moment couvre les deux critères, avec un seul appel.
- « Aucune clé transmise en clair » : ce n'est pas un critère vérifiable, c'est une règle du protocole. Aucune machine ne peut prouver qu'une clé n'a pas circulé. Si une clé a été transmise, le demandeur la révoque.

**Limites à dire.**

- Un 2xx ne prouve pas que le contenu est juste : un `200` avec une liste vide passe. Si le contenu compte, le critère est `schema_valid` sur la réponse.
- La preuve vient du demandeur, qui est aussi juge : rien n'empêche aujourd'hui une fausse déclaration de sa part, et le spécialiste ne peut pas la rejouer.
- Le rejeu ne convient qu'à un appel sans effet de bord (`GET`, ou bac à sable) et il consomme le quota du demandeur.

## Contre-exemple : notre cas d'illustration RGPD

Le blocage de notre cas d'illustration RGPD reste `human` en v1. Savoir si une « base légale » est la bonne est un jugement, pas un statut HTTP : aucune commande, aucun schéma ni aucune empreinte ne peut le trancher, et l'annoncer comme mécanique serait mensonger. On peut le rapprocher du vérifiable en exigeant une réponse structurée contre un schéma (base invoquée, article cité, durée de conservation) : il devient alors `schema_valid` **sur la forme, jamais sur le fond**. Un document conforme peut citer une base légale erronée. Le verdict sur le fond reste donc celui d'un humain, et il est déclaré comme tel.
