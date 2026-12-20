# 0005. Données fixes de la conformité

## Contexte

La suite compare des montants exacts. Les données doivent être les mêmes à chaque génération, et chaque refus du contrat doit pouvoir être provoqué.

## Décision

Chaque valeur vient d'une empreinte de « graine:numéro », et les dates sont fixes. Certaines rangées sont réservées :

| Données | Raison |
| --- | --- |
| produits 1 à 12 | noms et prix fixes, sans promotion, pour `contract/pricing-cases.json` |
| fournisseur 1 | aucune majoration : il porte ces produits |
| catégories 1 et 2 | visibles dans les quatre catalogues, jamais en promotion de catégorie |
| promotions | 2 950 par produit, dont une sur trois est passée, et 50 par catégorie |
| cartes | 500 000, dont une sur dix est active avec un solde ; les 250 dernières reprennent le code d'une autre |
| registre des ventes | 500 000 cartes, 5 440 000 bons, puis 60 000 bons en double (1 %) |
| quarante cartes à 50,00 | achats de la suite |
| une carte qui expire le 30 juin 2027 | validité à une date demandée |
| un lot dont le fournisseur n'a aucun code | seul moyen de vérifier le refus « plus de code » |
| deux sessions toutes faites | une expirée, une dont le panier contient un produit retiré |

`bench.card_pool` et `bench.voucher_pool` listent les codes actifs, valides et sans doublon. Les numéros 1 à 1000 vont à la conformité et aux tests ciblés ; k6 prend la suite.

`scripts/fixtures.mjs` choisit un bon du catalogue 2, parce que ce catalogue cache des produits. Le catalogue 1 voit tout : seul un produit retiré y est caché.

## Conséquence

Changer une de ces rangées demande de changer les cas de calcul ou la suite avec elle.
