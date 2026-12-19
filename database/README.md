# Base partagée `bench_core`

`scripts/db-build.sh` détruit et régénère la base au complet, dans l'ordre des numéros de fichiers. Les données viennent d'une graine fixe : deux générations donnent les mêmes rangées.

- `legacy` : l'ancien système. Aucune clé étrangère, aucun index secondaire. Sa procédure `UpdateProductPrice` est compilée avec `QUOTED_IDENTIFIER OFF` : une vue indexée ou un index filtré sur ces tables la ferait échouer (erreur 1934).
- `app` : la seule porte des API, en vues et en procédures (signatures dans `contract/README.md`). Le compte `bench_api` n'a aucun droit ailleurs.
- `bench` : état initial, vérifications, mesures. Invisible des API.

`SaveCart` verrouille la rangée de la session avant de remplacer les lignes du panier. Sans ce verrou, deux envois simultanés de la même session avec des paniers différents finissent parfois en interblocage (erreur 1205).

| Commande | Effet |
| --- | --- |
| `scripts/db-build.sh` | régénère tout, pose la variante A |
| `scripts/sql.sh variants/b.sql` | change de variante (`a`, `b`, `c`) sans toucher aux API |
| `scripts/sql.sh -Q "EXEC bench.Reset"` | remet les données à l'état initial |
| `scripts/sql.sh -Q "EXEC bench.CheckInvariants"` | une rangée par règle violée, aucune si tout est juste |
| `node --test database/tests/` | droits, procédure legacy, règles et vérifications |
