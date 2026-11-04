# Changelog

## v0.1 — 04/11/2026 — schéma, validateur, spécification, gouvernance, critères de déblocage. Aucun record réel publié à cette date.

- Premier schéma `schema/ohr-0.1.json`, limité aux champs dont la source est certaine.
- Validateur `ohr-validate` : schéma, ordre des horodatages, hash.
- Retirés du schéma cible faute de source certaine : `issuer.url`, `gap`, `timeline.detected_at`, `timeline.accepted_at`, `timeline.delivered_at`, `verdict.judged_by`, `verdict.dispute`, `publication`, `supersedes`.
- Ajoutés au schéma cible car présents en source : `reference`, `timeline.handoff_started_at`, `verdict.statement`.
- `verdict.outcome` réduit à `success` et `failure` : `rejected` n'existe pas en source.
