# Registre des schémas d'authentification

Ce fichier répond à deux questions : qui tient la liste des valeurs de schéma acceptées, et comment un émetteur apprend qu'une valeur a été ajoutée.

**Mainteneur : ConnexAgents (JLDLab). Toute personne peut proposer un ajout.**

## Valeurs acceptées aujourd'hui

**Aucune.** OHR v0.1 ([SPEC.md](../../SPEC.md), [`schema/ohr-0.1.json`](../../schema/ohr-0.1.json)) n'a pas de champ de schéma. Un record v0.1 qui en contient un est refusé, car aucun champ supplémentaire n'est admis. Le brouillon 0.2 ([`schema/ohr-0.2.json`](../../schema/ohr-0.2.json)) porte `block.auth_scheme`, mais il n'est ni adopté ni tagué : aucune valeur n'est donc acceptée à ce jour.

### Valeurs proposées, non acceptées

La [proposition 0002](../proposals/0002-auth-block-context.md) (brouillon ouvert aux commentaires, cible OHR 0.2) introduit le champ optionnel `block.auth_scheme`. C'est un texte libre, pas une énumération stricte. Ces valeurs y sont documentées comme valeurs recommandées :

| Valeur | Statut |
|---|---|
| `oauth2` | recommandée, proposée (0002) |
| `api_key` | recommandée, proposée (0002) |
| `hmac` | recommandée, proposée (0002) |
| `jwt` | recommandée, proposée (0002) |
| `mtls` | recommandée, proposée (0002) |
| `other` | recommandée, proposée (0002) |

Si la proposition 0002 est adoptée, ces valeurs deviennent les valeurs recommandées de `block.auth_scheme`, et leur entrée est datée dans le journal ci-dessous. Le registre liste les valeurs recommandées. Il ne ferme pas la liste des valeurs possibles.

## Proposer un ajout

1. **Proposition.** Ouvrir une proposition numérotée dans [`docs/proposals/`](../proposals/), au même format que la [0002](../proposals/0002-auth-block-context.md) : statut, cible, date, auteur, résumé, motivation, valeur proposée, compatibilité, questions ouvertes. Comme le demande la [gouvernance](../../GOVERNANCE.md), la proposition indique la source réelle de la valeur : un émetteur qui l'observe aujourd'hui.
2. **Discussion publique.** La proposition est discutée dans une issue sur ce dépôt.
3. **Décision.** Le mainteneur accepte ou refuse la proposition et publie sa raison dans l'issue. La double relecture prévue par la [gouvernance](../../GOVERNANCE.md) s'applique avant la décision.
4. **Ajout daté.** Une valeur acceptée entre dans le tableau ci-dessus et dans le journal en bas de ce fichier, avec sa date et le numéro de sa proposition.

## Apprendre qu'une valeur a été ajoutée

- **Journal.** Chaque ajout est inscrit dans le journal en bas de ce fichier, daté, avec le lien vers sa proposition.
- **Version taggée.** Chaque ajout est publié dans une version taggée du dépôt, nommée `schemes-AAAA-MM-JJ` d'après la date de l'ajout. Pour être prévenu, un émetteur suit les tags ou les versions de ce dépôt.

## Compatibilité

Un lecteur ne doit jamais échouer sur une valeur de schéma qu'il ne connaît pas. Il la conserve et l'affiche telle quelle.

Le validateur suit la même règle :

- **Schéma JSON 0.2.** `block.auth_scheme` est déclaré `"type": "string"`, avec les valeurs recommandées en `examples` ou dans la description, sans `enum`.
- **Validateur.** Une valeur absente de ce registre produit un avertissement, jamais une erreur. Le record reste valide.

Une valeur ajoutée au registre ne rend donc invalide aucun record, aucun validateur ni aucun lecteur existant.

## Journal des changements

| Date | Changement | Proposition |
|---|---|---|
| 21/11/2026 | Création du registre. Aucune valeur acceptée. Valeurs de `block.auth_scheme` listées comme proposées. | [0002](../proposals/0002-auth-block-context.md) |
| 21/11/2026 | `block.auth_scheme` est un texte libre. Les valeurs connues deviennent des valeurs recommandées. Une valeur inconnue produit un avertissement du validateur, jamais une erreur. | [0002](../proposals/0002-auth-block-context.md) |
| 27/11/2026 | Aucune valeur de schéma d'authentification ajoutée. La proposition 0003 (brouillon, cible 0.2, non adoptée) introduit le bloc `verification`, dont `criterion.type` et `method` sont des énumérations strictes, distinctes de `block.auth_scheme`. Faut-il les tenir dans un registre comme celui-ci : question ouverte n° 4 de la 0003. | [0003](../proposals/0003-verification.md) |
| 27/11/2026 | Le brouillon de schéma 0.2 porte `block.auth_scheme` : texte libre, valeurs recommandées en `examples`, une valeur inconnue produit un avertissement (sur la sortie d'erreur), jamais une erreur. Le brouillon reprend seulement `http_status`, `error_source`, `auth_scheme` et `observed_at` de la 0002. `issuer` (un hôte), `error_code` et `requested_scope` (textes libres qui peuvent nommer un locataire ou une application) n'y sont pas, faute de garantie qu'ils ne portent aucune donnée client. Aucune valeur acceptée tant que la 0.2 n'est pas adoptée. | [0002](../proposals/0002-auth-block-context.md) |
| 27/11/2026 | Dans le brouillon de schéma 0.2, `block.auth_scheme` reste un texte libre mais doit respecter le motif `^[a-z0-9_-]{1,32}$` : une valeur hors motif (URL, espace, majuscule, plus de 32 caractères) est une erreur. Les valeurs recommandées respectent le motif et ne changent pas. Une valeur conforme mais absente de ce registre produit toujours un avertissement, jamais une erreur. Une valeur proposée à l'ajout doit respecter ce motif. | [0002](../proposals/0002-auth-block-context.md) |
