# Changelog

## 21/11/2026 — gouvernance des schémas. Format v0.1 inchangé.

- Création de [`docs/registry/schemes.md`](docs/registry/schemes.md) : mainteneur, procédure d'ajout, journal des ajouts, règle de compatibilité. Raison : répondre publiquement à la question « qui possède la liste des schémas acceptés, et comment un émetteur apprend-il qu'un nouveau a été ajouté ? ».
- [Proposition 0002](docs/proposals/0002-auth-block-context.md) : `block.auth_scheme` devient un texte libre, pas une énumération stricte. Les valeurs connues sont des valeurs recommandées. Une valeur inconnue produit un avertissement du validateur, jamais une erreur. Raison : la règle de compatibilité du registre et le validateur doivent dire la même chose.

## v0.1 — 04/11/2026 — schéma, validateur, spécification, gouvernance, critères de déblocage. Aucun record réel publié à cette date.

- Premier schéma `schema/ohr-0.1.json`, limité aux champs dont la source est certaine.
- Validateur `ohr-validate` : schéma, ordre des horodatages, hash.
- Retirés du schéma cible faute de source certaine : `issuer.url`, `gap`, `timeline.detected_at`, `timeline.accepted_at`, `timeline.delivered_at`, `verdict.judged_by`, `verdict.dispute`, `publication`, `supersedes`.
- Ajoutés au schéma cible car présents en source : `reference`, `timeline.handoff_started_at`, `verdict.statement`.
- `verdict.outcome` réduit à `success` et `failure` : `rejected` n'existe pas en source.
