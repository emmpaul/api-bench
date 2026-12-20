# Base partagée `bench_core`

`scripts/db-build.sh` détruit et régénère la base au complet, dans l'ordre des numéros de fichiers. Les données viennent d'une graine fixe : deux générations donnent les mêmes rangées.

- `legacy` : l'ancien système. Aucune clé étrangère, aucun index secondaire. Sa procédure `UpdateProductPrice` est compilée avec `QUOTED_IDENTIFIER OFF` : une vue indexée ou un index filtré sur ces tables la ferait échouer (erreur 1934).
- `app` : la seule porte des API, en vues et en procédures (signatures dans `contract/README.md`). Le compte `bench_api` n'a aucun droit ailleurs.
- `bench` : état initial, vérifications, mesures. Invisible des API.

| Commande | Effet |
| --- | --- |
| `scripts/db-build.sh` | régénère tout, pose la variante A |
| `scripts/sql.sh variants/b.sql` | change de variante (`a`, `b`, `c`) sans toucher aux API |
| `scripts/sql.sh -Q "EXEC bench.Reset"` | remet les données à l'état initial |
| `scripts/sql.sh -Q "EXEC bench.CheckInvariants"` | une rangée par règle violée, aucune si tout est juste |
| `scripts/sql.sh -Q "EXEC bench.CheckInvariants 1"` | les mêmes règles, et aucune commande restée ouverte ; à lancer après la reprise |
| `node scripts/bench-sql.mjs a 3` | mesure la variante `a`, `b` ou `c` sans API, 3 s par palier |
| `node scripts/freshness.mjs` | variante C : délai entre une écriture de l'ancien système et sa visibilité, environ une minute |
| `node --test database/tests/` | droits, procédure legacy, règles et vérifications |

Les raisons des choix sont dans `docs/adr/` : base pauvre (0001), verrous (0002), recherche des codes (0003), tables de lecture (0004), données fixes (0005), mesures (0006), remplacement de l'ancien système (0009).
