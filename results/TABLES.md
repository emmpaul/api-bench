# Tableaux de mesure

Générés par `scripts/tables.mjs`. Médiane des passages, temps en millisecondes. Même machine pour k6, l'app et SQL Server, image SQL Server émulée : comparer les colonnes entre elles, pas à une production.

## Conformité

| App | Cas | Réussis | Ratés | Sautés | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 85 | 0 | 1 | respectées |
| aspnetcore | lock | 85 | 0 | 1 | respectées |
| aspnetcore | cache | 85 | 0 | 1 | respectées |
| aspnetcore | next | 85 | 0 | 1 | respectées |

## Variantes A, B, C sans API

L'horloge du serveur émulé avance par pas d'environ 4 ms : sous ce seuil, lire plutôt les appels par seconde.

| Charge | Clients | A p50 | A appels/s | B p50 | B appels/s | C p50 | C appels/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| list_name | 1 | 23 | 38,7 | 12 | 72,8 | < 4 | 330,3 |
| list_name | 16 | 63 | 200,0 | 25 | 389,1 | < 4 | 5603,7 |
| list_category | 1 | 12 | 68,0 | < 4 | 257,4 | < 4 | 381,4 |
| list_category | 16 | 28 | 366,9 | < 4 | 1997,5 | < 4 | 5752,6 |
| list_price | 1 | 2152 | 0,5 | 149 | 5,5 | < 4 | 316,3 |
| list_price | 16 | 6543 | 1,4 | 487 | 26,8 | < 4 | 5704,8 |
| search | 1 | 24 | 39,0 | 12 | 64,8 | < 4 | 232,9 |
| search | 16 | 64 | 212,4 | 32 | 378,5 | < 4 | 1394,8 |
| count | 1 | 5,8 | 154,3 | 5,7 | 165,8 | < 4 | 367,7 |
| count | 16 | 8,3 | 885,3 | 5,5 | 972,0 | < 4 | 3910,7 |
| detail | 1 | < 4 | 260,6 | < 4 | 367,5 | < 4 | 533,7 |
| detail | 16 | < 4 | 2807,6 | < 4 | 7770,0 | < 4 | 6014,4 |
| enter_card | 1 | 111 | 8,8 | 6,2 | 98,6 | 6,3 | 100,5 |
| enter_card | 16 | 1413 | 10,2 | 4,2 | 2184,8 | 4,2 | 2184,1 |
| enter_unknown | 1 | 70 | 13,5 | < 4 | 209,9 | < 4 | 211,6 |
| enter_unknown | 16 | 1274 | 11,3 | < 4 | 4180,3 | < 4 | 4080,8 |
| book_voucher | 1 | 75 | 12,6 | 4,2 | 117,9 | 4,3 | 123,3 |
| book_voucher | 16 | 1456 | 10,8 | 4,1 | 1725,1 | 4,1 | 1438,4 |

## Catalogue par paliers

Variante D : les vues de A, plus le cache du framework. Une lecture abandonne après 5 s et compte comme une erreur. La montée s'arrête au premier palier hors seuil (p95 de 500 ms ou 1 % d'erreurs).

| App | Variante | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | A | 20 | 115 | 0 | 38 | 97 | 4316 | 1,7 | **rupture** |
| aspnetcore | B | 20 | 113 | 0 | 18 | 621 | 968 | 0,0 | **rupture** |
| aspnetcore | C | 20 | 120 | 0 | 12 | 31 | 44 | 0,0 | tient |
| aspnetcore | C | 100 | 600 | 0 | 2,9 | 16 | 24 | 0,0 | tient |
| aspnetcore | C | 200 | 1200 | 0 | 2,1 | 12 | 19 | 0,0 | tient |
| aspnetcore | C | 400 | 2401 | 0 | 1,9 | 12 | 20 | 0,0 | tient |
| aspnetcore | C | 800 | 4801 | 0 | 2,1 | 14 | 40 | 0,0 | tient |
| aspnetcore | C | 1600 | 9600 | 0 | 5,6 | 40 | 92 | 0,0 | tient |
| aspnetcore | D | 20 | 99 | 0 | 5,5 | 89 | 5000 | 2,0 | **rupture** |

## Catalogue par paliers, sans tri par prix

| App | Variante | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | A | 20 | 120 | 0 | 29 | 45 | 63 | 0,0 | tient |
| aspnetcore | A | 100 | 601 | 0 | 18 | 41 | 61 | 0,0 | tient |
| aspnetcore | A | 200 | 1200 | 0 | 35 | 83 | 111 | 0,0 | tient |
| aspnetcore | A | 400 | 982 | 0 | 479 | 1076 | 1138 | 0,0 | **rupture** |
| aspnetcore | B | 20 | 121 | 0 | 16 | 40 | 59 | 0,0 | tient |
| aspnetcore | B | 100 | 600 | 0 | 4,4 | 27 | 34 | 0,0 | tient |
| aspnetcore | B | 200 | 1201 | 0 | 9,4 | 38 | 56 | 0,0 | tient |
| aspnetcore | B | 400 | 2400 | 0 | 21 | 83 | 104 | 0,0 | tient |
| aspnetcore | B | 800 | 897 | 0 | 298 | 661 | 715 | 0,0 | **rupture** |

## Framework seul (`/ping`)

| App | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | 1000 | 5000 | 0 | 0,5 | 1,0 | 1,9 | 0,0 | tient |
| aspnetcore | 4000 | 20000 | 0 | 0,2 | 0,2 | 3,4 | 0,0 | tient |
| aspnetcore | 8000 | 40001 | 0 | 0,1 | 0,2 | 1,9 | 0,0 | tient |
| aspnetcore | 16000 | 79700 | 0 | 0,2 | 2,0 | 20 | 0,0 | tient |
| aspnetcore | 24000 | 119905 | 0 | 0,2 | 2,1 | 7,3 | 0,0 | tient |

## Ressources

100 % = un processeur. L'app en a deux, SQL Server six. `docker stats` compte le cache disque dans la mémoire de SQL Server.

| App | Test | Variante | Mode | CPU app % | Mo app | CPU SQL % | CPU k6 % | Démarrage ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | ping | C | hold | 67 | 117 | 6 | 113 | 957 |
| aspnetcore | catalog | A | hold | 3 | 129 | 326 | 2 | 957 |
| aspnetcore | catalog | B | hold | 2 | 134 | 162 | 4 | 957 |
| aspnetcore | catalog | C | hold | 19 | 172 | 89 | 15 | 957 |
| aspnetcore | catalog | D | hold | 6 | 92 | 397 | 2 | 943 |
| aspnetcore | journey | C | hold | 12 | 123 | 34 | 7 | 875 |
| aspnetcore | guessing | C | hold | 11 | 123 | 43 | 12 | 875 |
| aspnetcore | till | C | hold | 14 | 134 | 50 | 15 | 875 |
| aspnetcore | till | C | lock | 14 | 132 | 66 | 14 | 527 |
| aspnetcore | same-card | C | hold | 6 | 124 | 2 | 3 | 875 |
| aspnetcore | same-card | C | lock | 9 | 106 | 15 | 1 | 527 |

## Parcours

| App | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 4,5 | 18 | 18 | 13 | 320 | 366 | 0,00 | respectées |

## Parcours avec un robot

| App | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL | Essais du robot refusés | Essais bloqués (429) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 4,4 | 20 | 25 | 12 | 318 | 342 | 0,00 | respectées | 50 | 950 |

## Parcours avec la caisse externe

| App | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL | Caisse p50 | Caisse p95 | Caisse max | Caisse abandons | Interblocages | Attente de verrou ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 2,3 | 12 | 23 | 311 | 323 | 335 | 0,00 | respectées | 0 | 5 | 24 | 0 | 0 | 90 |
| aspnetcore | lock | 2,4 | 13 | 28 | 310 | 615 | 2829 | 0,00 | respectées | 0 | 301 | 2855 | 0 | 0 | 93880 |

## Cinquante achats sur la même carte

| App | Mode | Achat p50 | Achat p95 | Achat max | Confirmés | Refusés | En attente | Erreurs % | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 449 | 487 | 497 | 49 | 1 | 0 | 0,0 | respectées |
| aspnetcore | lock | 9863 | 15171 | 15972 | 49 | 1 | 0 | 0,0 | respectées |

## Cinquante réservations du même bon

| App | Réussies | Refusées | p95 | Règles SQL |
| --- | ---: | ---: | ---: | ---: |
| aspnetcore | 1 | 49 | 206 | respectées |

## API tuée pendant des paiements

| App | Mode | Ouvertes à l'arrêt | Indisponible ms | Confirmés | Refusés | Sans réponse finale | Plus longue commande ms | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 5 | 2411 | 396 | 5 | 0 | 19433 | respectées |
| aspnetcore | lock | 0 | 2397 | 395 | 5 | 0 | 3016 | **encaissement sans commande confirmée (3)** |

## Part de SQL Server dans le temps de réponse

Variante C seulement, sans sa tâche de rafraîchissement. Sur A, B et D, des requêtes continuent dans SQL Server après l'abandon du client : le rapport n'y a pas de sens. Le reste contient le framework, le pilote, le réseau et l'attente d'une connexion ; dans « parcours », aussi les 300 ms du paiement.

| App | Test | Variante | Requêtes HTTP | HTTP moyen | SQL moyen par requête | Part SQL % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | catalog | C | 18762 | 7,7 | 2,0 | 26 |
| aspnetcore | journey | C | 1204 | 9,2 | 2,3 | 25 |

