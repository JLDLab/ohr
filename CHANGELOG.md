# Changelog

## 0.2 — non taguée — 27/11/2026 — blocs `verification` et `block` (brouillon, non adopté). Aucun record réel publié à cette date.

- [Proposition 0002](docs/proposals/0002-auth-block-context.md) : bloc optionnel `block` dans le schéma 0.2, réduit à `http_status`, `error_source`, `auth_scheme` et `observed_at`. `auth_scheme` est un texte libre : une valeur absente du [registre](docs/registry/schemes.md) produit un avertissement sur la sortie d'erreur, jamais un rejet. Raison : appliquer au format la règle de compatibilité du registre. `issuer`, `error_code` et `requested_scope` sont laissés hors du schéma. Raison : aucune donnée client dans le format (un hôte, un identifiant de locataire ou d'application). Fixture `valid-0.2-block.json`.
- `block.auth_scheme` reste un texte libre, mais doit respecter le motif `^[a-z0-9_-]{1,32}$` ; une valeur hors motif est une erreur. Valeurs recommandées et avertissement inchangés. Raison : empêcher qu'une URL, un en-tête ou un secret soit écrit dans ce champ.

- [Proposition 0003](docs/proposals/0003-verification.md) : bloc optionnel `verification` (`criterion.type`, `criterion.statement`, `method`, `checked_at`, `result`, `observed_status`, `failure_signature_hash`). Raison : un record dit `success` ou `failure` sans dire comment ce verdict a été établi. Elle remplace le brouillon du 04/11 ([`ohr-0.2-verification.md`](docs/proposals/ohr-0.2-verification.md)), qui plaçait une URL de preuve dans le record.
- Nouveau schéma [`schema/ohr-0.2.json`](schema/ohr-0.2.json). `schema/ohr-0.1.json` est inchangé.
- Validateur : choisit le schéma d'après `ohr_version` (`"0.1"` ou `"0.2"`) ; contrôle que `verification.result` vaut `pass` si et seulement si `verdict.outcome` vaut `success`. Raison : un constat qui contredit le verdict rendrait le record incohérent.
- Champs inconnus toujours refusés, y compris dans `verification` et `criterion`. Tout record 0.1 valide reste valide.
- Fixtures 0.2 : succès, échec, sans `verification`, `result` incohérent.
- En attente avant adoption : double relecture ([gouvernance](GOVERNANCE.md)) et source réelle des valeurs (question ouverte n° 1 de la 0003).

## 21/11/2026 — gouvernance des schémas. Format v0.1 inchangé.

- Création de [`docs/registry/schemes.md`](docs/registry/schemes.md) : mainteneur, procédure d'ajout, journal des ajouts, règle de compatibilité. Raison : répondre publiquement à la question « qui possède la liste des schémas acceptés, et comment un émetteur apprend-il qu'un nouveau a été ajouté ? ».
- [Proposition 0002](docs/proposals/0002-auth-block-context.md) : `block.auth_scheme` devient un texte libre, pas une énumération stricte. Les valeurs connues sont des valeurs recommandées. Une valeur inconnue produit un avertissement du validateur, jamais une erreur. Raison : la règle de compatibilité du registre et le validateur doivent dire la même chose.

## v0.1 — 04/11/2026 — schéma, validateur, spécification, gouvernance, critères de déblocage. Aucun record réel publié à cette date.

- Premier schéma `schema/ohr-0.1.json`, limité aux champs dont la source est certaine.
- Validateur `ohr-validate` : schéma, ordre des horodatages, hash.
- Retirés du schéma cible faute de source certaine : `issuer.url`, `gap`, `timeline.detected_at`, `timeline.accepted_at`, `timeline.delivered_at`, `verdict.judged_by`, `verdict.dispute`, `publication`, `supersedes`.
- Ajoutés au schéma cible car présents en source : `reference`, `timeline.handoff_started_at`, `verdict.statement`.
- `verdict.outcome` réduit à `success` et `failure` : `rejected` n'existe pas en source.
