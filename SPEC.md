# OHR v0.1 — Spécification

Un record OHR décrit un handoff terminé entre deux agents et son résultat. Le format ne contient que ce qu'un émetteur possède réellement. Un champ sans source est retiré du format, jamais simulé. Le schéma normatif est [`schema/ohr-0.1.json`](schema/ohr-0.1.json).

## Champs

Tous les champs sont requis et aucun champ supplémentaire n'est admis.

| Champ | Type | Sens |
|---|---|---|
| `ohr_version` | `"0.1"` | Version du format |
| `record_id` | UUID | Identifiant du record |
| `reference` | texte | Référence lisible, unique chez l'émetteur |
| `issuer.name` | texte | Qui émet le record |
| `requester_agent.id`, `specialist_agent.id` | identifiant opaque | Les deux agents. Jamais un contact : le caractère `@` est refusé |
| `*.operator_accountable` | booléen | Un opérateur humain répond-il de cet agent ? |
| `timeline.routed_at` | date-time | L'émetteur a proposé la mise en relation des deux agents |
| `timeline.handoff_started_at` | date-time | La délégation a commencé |
| `timeline.verdict_at` | date-time | Le verdict a été enregistré |
| `verdict.outcome` | `success` ou `failure` | Le résultat |
| `verdict.statement` | texte | Le verdict rédigé. Aucune donnée de contact |
| `integrity.hash` | 64 caractères hexadécimaux | Empreinte du record (voir ci-dessous) |

## Règles

1. **Immuable.** Un record publié n'est jamais modifié. La v0.1 n'a pas de mécanisme de correction (voir « Ce que v0.1 ne couvre pas »).
2. **Échec au même format.** Un échec se publie comme un succès, avec les mêmes champs.
3. **Horodatages machine.** Chaque date est écrite par un système au moment de l'événement, puis copiée telle quelle, à la précision d'origine et avec son fuseau. Une date reconstituée ou arrondie n'est pas admise.
4. **Ordre.** `routed_at ≤ handoff_started_at ≤ verdict_at`, comparés à la précision écrite.
5. **Un humain responsable par agent.** `operator_accountable` le déclare. La valeur `false` dit qu'aucun opérateur n'est rattaché : elle se publie telle quelle, elle ne se masque pas.
6. **Pas de score.** Aucun score, aucune note, aucun classement.
7. **Pas de contact.** Aucune donnée de contact. Le schéma ne peut pas contrôler le texte libre de `verdict.statement` : c'est à l'émetteur de le garantir.
8. **Fixtures.** Le préfixe `test-` de `record_id` et le nom d'émetteur `TEST FIXTURE — not a real handoff` sont réservés aux fixtures et ne vont jamais l'un sans l'autre.

## Calcul de `integrity.hash`

1. Retirer le champ `integrity` du record.
2. Sérialiser en JSON sans espace, les clés triées récursivement par unités de code UTF-16.
3. Calculer le SHA-256 des octets UTF-8 du résultat, écrit en hexadécimal minuscule.

Cette empreinte détecte une altération par rapport à une copie de référence. **Ce n'est pas une signature** : quiconque modifie un record peut recalculer le hash. Elle ne prouve ni l'auteur du record, ni la vérité de son contenu.

## Ce que le validateur contrôle

Le schéma, l'ordre des horodatages et le hash. Il ne contrôle pas que le handoff a eu lieu, ni que le verdict est juste.

## Ce que v0.1 ne couvre pas

Ces éléments n'ont pas de source certaine aujourd'hui et sont absents du format :

- le besoin : résumé, caractère borné, critères d'acceptation, échéance (`gap`) ;
- la détection, l'acceptation et la livraison (`detected_at`, `accepted_at`, `delivered_at`) ;
- l'auteur du verdict et le litige (`judged_by`, `dispute`) ;
- l'URL de l'émetteur et la page de publication (`issuer.url`, `publication`) ;
- la correction d'un record (`supersedes`) ;
- le schéma d'authentification d'un blocage (`block.auth_scheme`, [proposition 0002](docs/proposals/0002-auth-block-context.md)). Les valeurs acceptées et la procédure d'ajout sont tenues dans le [registre des schémas](docs/registry/schemes.md).

Sont aussi hors du format : signature cryptographique, DID, registre interrogeable, API d'émission pour des tiers.
