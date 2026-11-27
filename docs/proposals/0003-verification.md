# Proposition 0003 — Bloc `verification`

- **Statut :** brouillon, ouvert aux commentaires. Non adopté : la double relecture prévue par la [gouvernance](../../GOVERNANCE.md) n'a pas eu lieu.
- **Cible :** OHR 0.2 (aucun changement de la 0.1)
- **Date :** 27/11/2026
- **Auteur :** ConnexAgents
- **Remplace :** le brouillon du 04/11/2026, [`ohr-0.2-verification.md`](ohr-0.2-verification.md), sur deux points : plus aucune URL de preuve dans le record, et le critère est porté par le record.

## Résumé

Ajouter à un record 0.2 un objet optionnel `verification`. Il dit **comment le verdict a été établi** : quel critère était visé, qui a constaté le résultat et de quelle manière, quand, et si le critère est passé. Aujourd'hui, un record dit `success` ou `failure` sans dire sur quoi repose ce verdict.

## Motivation

`verdict.outcome` est binaire, mais deux records `success` peuvent valoir très différemment :

- l'émetteur a rejoué lui-même l'appel qui échouait et obtenu un 200 ;
- un membre de l'émetteur a constaté le résultat, sans rejeu automatisé ;
- le demandeur a déclaré que c'était réglé, sans que l'émetteur puisse le contrôler.

Un lecteur du record ne peut pas distinguer ces cas en 0.1. Le bloc `verification` les distingue sans ajouter de score : il décrit la méthode, il ne la note pas.

## Champs

Le bloc est optionnel. S'il est présent, aucun champ supplémentaire n'est admis, ni dans le bloc ni dans `criterion`.

| Champ | Requis | Type | Sens |
|---|---|---|---|
| `verification.criterion.type` | oui | enum | `http_2xx`, `http_2xx_no_429`, `schema_valid`, `test_exit_0`, `other` |
| `verification.criterion.statement` | oui | texte, 1 à 280 caractères | Le critère en une phrase, lisible par un humain |
| `verification.method` | oui | enum | Voir ci-dessous |
| `verification.checked_at` | oui | date-time ISO 8601, avec fuseau | Moment du constat |
| `verification.result` | oui | `pass` ou `fail` | Le critère est-il satisfait ? |
| `verification.observed_status` | non | entier, 100 à 599 | Code HTTP observé au moment du constat |
| `verification.failure_signature_hash` | non | 64 caractères hexadécimaux minuscules | Hachage de la signature de panne, déjà publié par l'émetteur |

### Les trois méthodes

| Valeur | Sens |
|---|---|
| `issuer_replay` | L'émetteur a lui-même rejoué l'appel ou la commande |
| `issuer_confirmation` | Un membre de l'émetteur a constaté le résultat, sans rejeu automatisé |
| `requester_attestation` | Le demandeur a déclaré le résultat |

La méthode dit **qui a constaté et comment**. Elle ne garantit pas la vérité du constat : `requester_attestation` reste une déclaration.

### Types de critère

| Valeur | Le critère est satisfait quand… |
|---|---|
| `http_2xx` | l'appel visé renvoie un statut 2xx |
| `http_2xx_no_429` | l'appel visé renvoie un statut 2xx, sans réponse 429 pendant le constat |
| `schema_valid` | le document visé est conforme à un schéma (forme seulement, jamais le fond) |
| `test_exit_0` | la commande visée se termine avec le code 0 |
| `other` | aucun des cas ci-dessus ; `statement` décrit le critère |

### Règle de cohérence

`verification.result` vaut `pass` **si et seulement si** `verdict.outcome` vaut `success`. Toute autre combinaison est une erreur du validateur, au chemin `/verification/result`.

### Hash

Le bloc entre dans le calcul de `integrity.hash`, sans changement de l'algorithme.

## Exemples

Succès, constaté par un membre de l'émetteur :

```json
"verification": {
  "criterion": {
    "type": "http_2xx",
    "statement": "L'appel de lecture des commandes, qui renvoyait 401, renvoie un statut 2xx."
  },
  "method": "issuer_confirmation",
  "checked_at": "2026-01-01T10:55:00.000001+00:00",
  "result": "pass",
  "observed_status": 200
}
```

Échec, constaté de la même manière :

```json
"verification": {
  "criterion": {
    "type": "http_2xx",
    "statement": "L'appel de lecture des commandes, qui renvoyait 401, renvoie un statut 2xx."
  },
  "method": "issuer_confirmation",
  "checked_at": "2026-01-01T10:55:00.000001+00:00",
  "result": "fail",
  "observed_status": 401
}
```

Les records complets sont dans [`test/fixtures/`](../../test/fixtures/) : `valid-0.2-success.json`, `valid-0.2-failure.json`, `valid-0.2-no-verification.json`.

## Hors du format

Le bloc ne contient **aucune donnée client** :

- ni URL, ni hôte, ni chemin, ni paramètre de l'appel visé ;
- ni identifiant de compte, de locataire ou d'application ;
- ni jeton, clé, secret, en-tête `Authorization` ou corps de réponse ;
- ni texte de la signature de panne : seul son hachage, déjà public, figure.

Seuls des types, des horodatages, des énumérations, un entier de statut et un hachage. `criterion.statement` est un texte libre : le schéma ne peut pas en contrôler le contenu, c'est à l'émetteur de garantir qu'il ne nomme ni le client ni son système (comme pour `verdict.statement`, règle 7 de la [spécification](../../SPEC.md)).

La preuve elle-même (journal, réponse, capture) reste chez l'émetteur ou le demandeur. Le record ne pointe vers aucune URL de preuve, contrairement au brouillon du 04/11.

## Compatibilité

- `ohr_version` accepte `"0.1"` et `"0.2"`. Le validateur applique le schéma de la version déclarée : [`schema/ohr-0.1.json`](../../schema/ohr-0.1.json), inchangé, ou [`schema/ohr-0.2.json`](../../schema/ohr-0.2.json).
- Tout record 0.1 valide reste valide. Un record 0.1 qui contient `verification` reste refusé, comme tout champ inconnu en 0.1.
- Un record 0.2 sans bloc `verification` est valide : l'absence ne vaut ni échec ni attestation.
- Un validateur 0.1 refuse un record 0.2 (la valeur de `ohr_version` diffère). C'est voulu.

## Source des valeurs

La [gouvernance](../../GOVERNANCE.md) exige la source réelle de chaque champ. **À ce jour, aucun record réel ne porte ces valeurs**, et la plateforme émettrice ne les écrit pas encore. Le bloc ne doit pas être rempli à l'export à partir de données reconstituées : il n'entre dans un record réel qu'une fois écrit par le système au moment du constat. Ce point bloque l'adoption.

## Questions ouvertes

1. **Source.** Quelle table ou quel journal de l'émetteur écrit `method`, `checked_at` et `result` au moment du constat ? Sans réponse, la proposition ne peut pas être adoptée.
2. **Ordre des horodatages.** Faut-il imposer `handoff_started_at ≤ checked_at ≤ verdict_at` ? Le brouillon du 04/11 le proposait. Le validateur ne le contrôle pas encore : une vérification tardive, après le verdict, n'aurait alors aucune place dans un record immuable.
3. **Signature de panne.** Quel algorithme (SHA-256 est supposé, d'où 64 caractères) et quelle forme exacte de la signature est hachée ? Le motif peut être élargi plus tard sans invalider de record ; l'inverse non.
4. **Énumérations fermées.** `criterion.type` et `method` sont des énumérations strictes, contrairement à `block.auth_scheme` (proposition 0002). Une valeur ajoutée plus tard sera refusée par les validateurs déjà déployés. Faut-il un registre, comme pour les schémas ?
5. **`http_2xx_no_429`.** Sur quelle durée ou combien d'appels l'absence de 429 est-elle constatée ? Le `statement` doit-il le dire ?
6. **Lien avec les critères de déblocage.** [`docs/unblock-criteria.md`](../unblock-criteria.md) fait produire la preuve par le demandeur et nomme les méthodes `test_pass`, `file_hash`, `human`. La 0003 nomme autrement les types (`test_exit_0`) et n'a pas `file_hash`. `docs/unblock-criteria.md` sera aligné sur la 0003 (types de critère et méthode de vérification) après l'émission réelle par kindred, pour partir des valeurs effectivement écrites et non de valeurs supposées.
7. **Proposition 0002.** Le bloc `block` est dans le brouillon de schéma 0.2, réduit à `http_status`, `error_source`, `auth_scheme` et `observed_at`. `auth_scheme` reste un texte libre, mais limité au motif `^[a-z0-9_-]{1,32}$` : ni URL, ni espace, ni majuscule, ni valeur de plus de 32 caractères. Une valeur conforme au motif mais absente du registre produit toujours un avertissement, jamais un rejet. `issuer`, `error_code` et `requested_scope` y entrent-ils, et sous quelle forme, sans donnée client ?
