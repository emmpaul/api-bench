# 0002. Ordre des verrous à l'achat

## Contexte

Deux achats peuvent viser la même carte, ou renvoyer la même tentative. La vue des prix peut être lente.

## Décision

`PlaceOrder` lit les prix avant de verrouiller la carte. Il prend ensuite un verrou sur la rangée de la carte, qui fait passer les achats d'une même carte un par un, deux envois de la même tentative compris.

`LockOrder` refuse de travailler sans transaction ouverte par l'appelant : le verrou tomberait sinon avant l'encaissement.

## Conséquence

Une vue lente retarde un achat, sans bloquer les autres achats de la carte. Le prix est celui lu juste avant le verrou.
