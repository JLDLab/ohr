> **Remplacé par la [proposition 0003](0003-verification.md) (27/11/2026).** Ce brouillon est conservé pour l'historique et n'est plus discuté. Son champ `evidence_url` est écarté pour des raisons de confidentialité : une URL de preuve peut exposer l'hôte, le chemin, le compte ou les données du client, et son contenu peut changer après coup. La 0003 ne place aucune URL dans le record : la preuve reste chez l'émetteur ou le demandeur.

# Proposition OHR 0.2 : champ `verification`

*Proposition du 04/11/2026, non adoptée. `schema/ohr-0.1.json` n'est pas modifié. Méthodes définies dans [`docs/unblock-criteria.md`](../unblock-criteria.md).*

## Le champ

Optionnel en 0.2, à la racine du record :

```
verification  { method: "test_pass"|"schema_valid"|"http_2xx"|"file_hash"|"human",
                evidence_url: uri | null,
                verified_at: date-time }
```

```json
"verification": {
  "type": "object",
  "additionalProperties": false,
  "required": ["method", "evidence_url", "verified_at"],
  "properties": {
    "method": { "enum": ["test_pass", "schema_valid", "http_2xx", "file_hash", "human"] },
    "evidence_url": { "type": ["string", "null"], "format": "uri" },
    "verified_at": { "type": "string", "format": "date-time" }
  }
}
```

## Sens

- **Champ absent** : rien n'est déclaré. Ce n'est ni un échec, ni un jugement `human`.
- **`human`** : un humain a tranché, sans contrôle mécanique. `evidence_url` peut être `null`.
- **Les quatre autres méthodes** : `evidence_url` est non nul. Règle proposée, à encoder par `if`/`then`.
- **`verified_at`** : toujours présent, pour qu'aucune vérification ne s'affiche sans date. Écrit par la machine qui a contrôlé.

## Règles proposées pour le validateur

- `handoff_started_at ≤ verified_at ≤ verdict_at`.
- Le champ entre dans le calcul de `integrity.hash`, sans changement de l'algorithme.
- Le validateur **ne suit pas** `evidence_url` : il ne fait aucun appel réseau. Il contrôle la forme du champ, pas la réalité de la preuve.

## Compatibilité

`additionalProperties: false` fait échouer un record 0.2 contrôlé contre le schéma 0.1. C'est voulu : `ohr_version` détermine le schéma à appliquer, et le validateur devra choisir selon cette valeur.

## Points ouverts avant adoption

1. **Aucune source aujourd'hui.** Les données internes de la plateforme émettrice ne portent pas ces valeurs. Le champ n'entre dans le format qu'après une migration et une écriture réelle. Il n'est jamais simulé à l'export.
2. **Le critère n'est pas dans le record.** `gap.acceptance_criteria` a été retiré de la v0.1 : sans lui, `method: "http_2xx"` ne dit pas quel appel a été contrôlé. En attendant, le document à `evidence_url` doit reprendre le critère.
3. **La preuve peut changer.** Le record pointe vers une URL dont le contenu peut être modifié après coup. Une empreinte de la preuve réglerait ce point, mais ce serait un champ de plus, à décider sur des cas réels.
4. **Vérification tardive.** Un record est immuable et la v0.1 n'a plus `supersedes` : une vérification postérieure au verdict n'a donc aucune place. C'est pourquoi la règle impose `verified_at ≤ verdict_at`.
