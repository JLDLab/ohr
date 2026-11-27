# Open Handoff Record (OHR)

OHR est un format ouvert qui décrit un handoff entre deux agents et son résultat, succès ou échec.
Il ne contient que des données qu'un émetteur possède réellement : voir [SPEC.md](SPEC.md) et [schema/ohr-0.1.json](schema/ohr-0.1.json).
Ce dépôt fournit le schéma, la spécification et un validateur en ligne de commande, sous licence Apache 2.0.
Les valeurs de schéma d'authentification acceptées, leur mainteneur et la procédure d'ajout sont dans le [registre des schémas](docs/registry/schemes.md).

Avec Node 20 ou plus (testé sous Node 24), en remplaçant `<url-du-dépôt>` par l'adresse de ce dépôt :

```
git clone -b ohr-v0 <url-du-dépôt> ohr
cd ohr
npm install
npx ohr-validate test/fixtures/valid-success.json
```

La commande affiche `VALID`. Pour voir un refus, remplacez le fichier par `test/fixtures/invalid-wrong-hash.json` : elle affiche `INVALID` et la liste des erreurs (chemin, raison).

Pour votre propre record :

1. Copiez `test/fixtures/valid-success.json` vers `mon-record.json`, à la racine du dépôt.
2. Remplacez les valeurs par les vôtres (champs et règles : [SPEC.md](SPEC.md)). `record_id` devient un UUID sans le préfixe `test-` et `issuer.name` votre nom : ces deux marques de fixture se retirent ensemble.
3. Lancez `npx ohr-validate mon-record.json`. Le hash étant devenu faux, l'erreur `/integrity/hash` affiche la valeur recalculée : reportez-la dans `integrity.hash`, puis relancez pour obtenir `VALID`.

Le paquet n'est pas publié sur npm : lancez toujours la commande depuis la racine de ce dépôt. Ailleurs, `npx` chercherait un paquet de ce nom sur le registre.

## OHR 0.2 (brouillon, non adopté)

La version 0.2 ajoute un bloc optionnel `verification`, qui dit comment le verdict a été établi : critère visé, méthode de constat (`issuer_replay`, `issuer_confirmation`, `requester_attestation`), date du constat et résultat (`pass` ou `fail`). Champs, exemples et questions ouvertes : [proposition 0003](docs/proposals/0003-verification.md). Schéma : [schema/ohr-0.2.json](schema/ohr-0.2.json).

- Le validateur applique le schéma de la version déclarée dans `ohr_version` (`"0.1"` ou `"0.2"`). Tout record 0.1 valide le reste.
- En 0.2, `verification.result` vaut `pass` si et seulement si `verdict.outcome` vaut `success` ; sinon le record est refusé.
- Elle ajoute aussi un bloc optionnel `block` ([proposition 0002](docs/proposals/0002-auth-block-context.md)) : statut de l'appel refusé, source du code d'erreur, schéma d'authentification (`auth_scheme`, texte libre au motif `^[a-z0-9_-]{1,32}$`) et date du refus. Une valeur hors motif (une URL, une chaîne longue) est refusée. Une valeur conforme mais absente du [registre](docs/registry/schemes.md) produit un avertissement sur la sortie d'erreur ; le record reste `VALID`.
- Ces blocs ne contiennent aucune donnée client : ni URL, ni hôte, ni identifiant de compte, ni secret.
- Aucun record réel ne porte encore ce bloc. La 0.2 n'est pas taguée.

Exemples : `npx ohr-validate test/fixtures/valid-0.2-success.json` affiche `VALID` ; `test/fixtures/invalid-0.2-inconsistent-result.json` affiche `INVALID` avec l'erreur `/verification/result`.
