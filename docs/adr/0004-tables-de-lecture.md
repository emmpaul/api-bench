# 0004. Tables de lecture de la variante C

## Contexte

Le prix calculé à chaque lecture sature SQL Server. Une vue indexée est exclue, parce que `UpdateProductPrice` échouerait (erreur 1934).

## Décision

Une tâche remplit des tables de lecture chaque minute.

- Elle n'écrit que les différences, pour ne pas bloquer longtemps les lecteurs.
- Le prix se calcule une fois par produit. Le calculer par catalogue et par langue multiplierait les appels à `legacy.fn_price`.
- Les ventes et les cartes ne font que s'ajouter : seules les nouvelles sont copiées. `app.RefreshCodes @full = 1` refait tout, pour rattraper un code corrigé ou supprimé à la main.

## Conséquence

Un prix ou un code peut avoir une minute de retard. Le solde d'une carte ne passe jamais par ces tables : `GetBalance` lit la vraie carte, que la caisse a pu débiter depuis la dernière requête.
