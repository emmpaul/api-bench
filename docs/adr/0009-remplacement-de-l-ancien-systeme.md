# 0009. Remplacement de l'ancien système

## Contexte

La question 3 demande si l'ancien système peut être remplacé sans toucher aux API.

## Décision

La variante `next` crée un autre modèle de tables dans `nextgen` et change seulement la source des vues. Ni les API ni les procédures ne bougent. Le solde, les ventes et les commandes restent dans `legacy` : ce sont des écritures, et les vues n'y passent pas.

## Conséquence

La conformité passe sur `next` comme sur l'ancien système. Remplacer aussi les écritures demanderait de réécrire les procédures. `bench.DropVariant` laisse le schéma `nextgen` en place ; `next.sql` le recrée à chaque passage.
