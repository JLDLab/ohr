# Registre des schémas d'authentification

Ce fichier répond à deux questions : qui tient la liste des valeurs de schéma acceptées, et comment un émetteur apprend qu'une valeur a été ajoutée.

**Mainteneur : ConnexAgents (JLDLab). Toute personne peut proposer un ajout.**

## Valeurs acceptées aujourd'hui

**Aucune.** OHR v0.1 ([SPEC.md](../../SPEC.md), [`schema/ohr-0.1.json`](../../schema/ohr-0.1.json)) n'a pas de champ de schéma. Un record v0.1 qui en contient un est refusé, car aucun champ supplémentaire n'est admis.

### Valeurs proposées, non acceptées

La [proposition 0002](../proposals/0002-auth-block-context.md) (brouillon ouvert aux commentaires, cible OHR 0.2) introduit le champ optionnel `block.auth_scheme` avec ces valeurs :

| Valeur | Statut |
|---|---|
| `oauth2` | proposée (0002) |
| `api_key` | proposée (0002) |
| `hmac` | proposée (0002) |
| `jwt` | proposée (0002) |
| `mtls` | proposée (0002) |
| `other` | proposée (0002) |

Si la proposition 0002 est adoptée, ces valeurs passent dans la liste des valeurs acceptées et leur entrée est datée dans le journal ci-dessous.

## Proposer un ajout

1. **Proposition.** Ouvrir une proposition numérotée dans [`docs/proposals/`](../proposals/), au même format que la [0002](../proposals/0002-auth-block-context.md) : statut, cible, date, auteur, résumé, motivation, valeur proposée, compatibilité, questions ouvertes. Comme le demande la [gouvernance](../../GOVERNANCE.md), la proposition indique la source réelle de la valeur : un émetteur qui l'observe aujourd'hui.
2. **Discussion publique.** La proposition est discutée dans une issue sur ce dépôt.
3. **Décision.** Le mainteneur accepte ou refuse la proposition et publie sa raison dans l'issue. La double relecture prévue par la [gouvernance](../../GOVERNANCE.md) s'applique avant la décision.
4. **Ajout daté.** Une valeur acceptée entre dans le tableau ci-dessus et dans le journal en bas de ce fichier, avec sa date et le numéro de sa proposition.

## Apprendre qu'une valeur a été ajoutée

- **Journal.** Chaque ajout est inscrit dans le journal en bas de ce fichier, daté, avec le lien vers sa proposition.
- **Version taggée.** Chaque ajout est publié dans une version taggée du dépôt, nommée `schemes-AAAA-MM-JJ` d'après la date de l'ajout. Pour être prévenu, un émetteur suit les tags ou les versions de ce dépôt.

## Compatibilité

Un lecteur ne doit jamais échouer sur une valeur de schéma qu'il ne connaît pas. Il la conserve et l'affiche telle quelle. Une valeur ajoutée au registre ne rend donc invalide aucun lecteur existant.

## Journal des changements

| Date | Changement | Proposition |
|---|---|---|
| 21/11/2026 | Création du registre. Aucune valeur acceptée. Valeurs de `block.auth_scheme` listées comme proposées. | [0002](../proposals/0002-auth-block-context.md) |
