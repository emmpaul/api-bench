# 0003. Recherche des codes et limite des essais

## Contexte

Un code peut être en double, deviné par un robot, ou changer entre l'ouverture de la session et la réservation. La recherche lit toute la table des ventes avec la variante A.

## Décision

- Les vues internes `app.sale_code` et `app.card_code` servent seulement à trouver un code. Elles rendent l'identifiant, et pour une vente le type et le lot. Le statut, la validité et le solde se lisent toujours dans la vraie table.
- `MIN` et `COUNT` ensemble trouvent la vente et voient un doublon en un seul passage.
- `EnterCode` inscrit l'essai comme raté avant de le compter : des essais simultanés ne passent pas tous sous la limite.
- L'expiration de la session part de la fin de la recherche, qui peut durer des secondes avec la variante A.
- `BookVoucher` cherche de nouveau le code : un doublon a pu apparaître depuis l'ouverture de la session.
- Le jeton et le numéro de commande sont déclarés plus longs que leur vraie taille. SQL Server coupe sans erreur une valeur trop longue, et un bon jeton suivi de caractères en trop serait accepté.

## Conséquence

Les API n'ont aucun droit sur les deux vues internes. Un paramètre de procédure raccourci « pour faire propre » rouvrirait le défaut du jeton ; un test de conformité et un test de base le couvrent.
