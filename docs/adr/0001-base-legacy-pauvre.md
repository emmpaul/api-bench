# 0001. Une vieille base volontairement pauvre

## Contexte

Le banc mesure ce que coûte une API posée sur une vieille base partagée. Une base neuve et bien indexée ne montrerait rien.

## Décision

Le schéma `legacy` garde les défauts d'une base de cette époque :

- `READ_COMMITTED_SNAPSHOT` est désactivé : les lecteurs attendent les verrous.
- Rien n'empêche deux ventes de porter le même code.
- `legacy.fn_price` calcule le prix courant (prix de base, majoration du fournisseur, meilleure promotion du jour). Elle appelle `GETDATE()`, ce qui empêche SQL Server de l'intégrer à la requête : elle s'exécute une fois par rangée.
- La caisse externe débite la carte sans connaître le portail ni ses réservations.

Les codes d'une lettre sont ceux de l'ancien système :

| Colonne | Valeurs |
| --- | --- |
| `sale_registry.kind` | `C` carte, `V` bon |
| `sale_registry.status` | `A` actif, `U` utilisé, `X` annulé |
| `card.status` | `A` active, `I` inactive, `X` fermée |
| mouvement de carte, montant | positif pour un débit, négatif pour une remise du solde |
| mouvement de carte, origine | `WEB` ou `TILL` |
| `batch.supplier_id` | fournisseur imposé pour les codes ; `NULL` : n'importe lequel |
| `supplier.markup` | pourcentage ajouté au prix de base |
| `supplier_code.status` | `F` libre, `U` remis |

## Conséquence

Les tables d'état du portail sont dans `app`. Elles nous appartiennent, donc les contraintes et les index y sont permis. Aucune amélioration ne se fait dans `legacy` : elle passe par une variante.
