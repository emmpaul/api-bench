# Tableaux de mesure

Générés par `scripts/tables.mjs`. Médiane des passages, temps en millisecondes. Même machine pour k6, l'app et SQL Server, image SQL Server émulée : comparer les colonnes entre elles, pas à une production.

## Conformité

| App | Cas | Réussis | Ratés | Sautés | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 85 | 0 | 1 | respectées |
| aspnetcore | lock | 85 | 0 | 1 | respectées |
| aspnetcore | cache | 85 | 0 | 1 | respectées |
| aspnetcore | next | 85 | 0 | 1 | respectées |
| abp | hold | 85 | 0 | 1 | respectées |
| abp | lock | 85 | 0 | 1 | respectées |
| abp | cache | 85 | 0 | 1 | respectées |
| abp | next | 85 | 0 | 1 | respectées |
| nestjs | hold | 85 | 0 | 1 | respectées |
| nestjs | lock | 85 | 0 | 1 | respectées |
| nestjs | cache | 85 | 0 | 1 | respectées |
| nestjs | next | 85 | 0 | 1 | respectées |
| adonisjs | hold | 85 | 0 | 1 | respectées |
| adonisjs | lock | 85 | 0 | 1 | respectées |
| adonisjs | cache | 85 | 0 | 1 | respectées |
| adonisjs | next | 85 | 0 | 1 | respectées |
| django | hold | 85 | 0 | 1 | respectées |
| django | lock | 85 | 0 | 1 | respectées |
| django | cache | 85 | 0 | 1 | respectées |
| django | next | 85 | 0 | 1 | respectées |
| rails | hold | 85 | 0 | 1 | respectées |
| rails | lock | 85 | 0 | 1 | respectées |
| rails | cache | 85 | 0 | 1 | respectées |
| rails | next | 85 | 0 | 1 | respectées |
| laravel | hold | 85 | 0 | 1 | respectées |
| laravel | lock | 85 | 0 | 1 | respectées |
| laravel | cache | 85 | 0 | 1 | respectées |
| laravel | next | 85 | 0 | 1 | respectées |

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

Variante D : les vues de A, plus le cache du framework. Une lecture abandonne après 5 s et compte comme une erreur. La montée s'arrête au premier palier hors seuil (p95 de 500 ms ou 1 % d'erreurs). La dernière colonne compte les passages qui tiennent le palier ; un passage arrêté avant compte comme une rupture.

| App | Variante | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | A | 20 | 292 | 0 | 45 | 5000 | 5001 | 7,2 | **rupture** (0/3) |
| aspnetcore | B | 20 | 401 | 0 | 17 | 335 | 635 | 0,0 | tient (3/3) |
| aspnetcore | B | 100 | 158 | 0 | 24 | 514 | 892 | 0,0 | **rupture** (0/3) |
| aspnetcore | C | 20 | 401 | 0 | 12 | 35 | 45 | 0,0 | tient (3/3) |
| aspnetcore | C | 100 | 2001 | 0 | 2,7 | 16 | 24 | 0,0 | tient (3/3) |
| aspnetcore | C | 200 | 4001 | 0 | 2,0 | 12 | 18 | 0,0 | tient (3/3) |
| aspnetcore | C | 400 | 8001 | 0 | 1,9 | 12 | 20 | 0,0 | tient (3/3) |
| aspnetcore | C | 800 | 16001 | 0 | 2,0 | 12 | 21 | 0,0 | tient (3/3) |
| aspnetcore | C | 1600 | 32001 | 0 | 3,6 | 22 | 47 | 0,0 | tient (3/3) |
| aspnetcore | D | 20 | 298 | 0 | 5,2 | 5000 | 5001 | 6,0 | **rupture** (0/3) |
| abp | A | 20 | 296 | 0 | 65 | 5000 | 5001 | 9,2 | **rupture** (0/3) |
| abp | B | 20 | 401 | 0 | 17 | 329 | 646 | 0,0 | tient (3/3) |
| abp | B | 100 | 335 | 0 | 38 | 872 | 1301 | 0,0 | **rupture** (0/3) |
| abp | C | 20 | 401 | 0 | 13 | 31 | 43 | 0,0 | tient (3/3) |
| abp | C | 100 | 2000 | 0 | 3,3 | 14 | 22 | 0,0 | tient (3/3) |
| abp | C | 200 | 4001 | 0 | 2,6 | 12 | 20 | 0,0 | tient (3/3) |
| abp | C | 400 | 8001 | 0 | 2,6 | 13 | 20 | 0,0 | tient (3/3) |
| abp | C | 800 | 16001 | 0 | 3,2 | 15 | 29 | 0,0 | tient (3/3) |
| abp | C | 1600 | 4358 | 758 | 360 | 611 | 659 | 0,0 | **rupture** (0/3) |
| abp | D | 20 | 289 | 8 | 2,4 | 5000 | 5000 | 6,2 | **rupture** (0/3) |
| nestjs | A | 20 | 225 | 0 | 62 | 436 | 5001 | 5,0 | **rupture** (0/3) |
| nestjs | B | 20 | 401 | 0 | 18 | 337 | 609 | 0,0 | tient (3/3) |
| nestjs | B | 100 | 349 | 0 | 68 | 915 | 1783 | 0,0 | **rupture** (0/3) |
| nestjs | C | 20 | 401 | 0 | 14 | 32 | 42 | 0,0 | tient (3/3) |
| nestjs | C | 100 | 2001 | 0 | 3,1 | 14 | 21 | 0,0 | tient (3/3) |
| nestjs | C | 200 | 4000 | 0 | 2,4 | 12 | 19 | 0,0 | tient (3/3) |
| nestjs | C | 400 | 8000 | 0 | 2,2 | 12 | 21 | 0,0 | tient (3/3) |
| nestjs | C | 800 | 16000 | 0 | 2,6 | 16 | 27 | 0,0 | tient (3/3) |
| nestjs | C | 1600 | 32001 | 0 | 6,3 | 30 | 73 | 0,0 | tient (3/3) |
| nestjs | D | 20 | 233 | 0 | 9,5 | 5000 | 5000 | 5,5 | **rupture** (0/3) |
| adonisjs | A | 20 | 167 | 11 | 68 | 5000 | 5001 | 10,6 | **rupture** (0/3) |
| adonisjs | B | 20 | 401 | 0 | 18 | 415 | 649 | 0,0 | **instable** (2/3) |
| adonisjs | B | 100 | 138 | 0 | 43 | 443 | 961 | 0,0 | **instable** (1/3) |
| adonisjs | C | 20 | 401 | 0 | 13 | 35 | 45 | 0,0 | tient (3/3) |
| adonisjs | C | 100 | 2001 | 0 | 3,2 | 14 | 23 | 0,0 | tient (3/3) |
| adonisjs | C | 200 | 4001 | 0 | 2,4 | 12 | 20 | 0,0 | tient (3/3) |
| adonisjs | C | 400 | 8001 | 0 | 2,3 | 12 | 20 | 0,0 | tient (3/3) |
| adonisjs | C | 800 | 16001 | 0 | 2,9 | 17 | 28 | 0,0 | tient (3/3) |
| adonisjs | C | 1600 | 32001 | 0 | 8,9 | 44 | 120 | 0,0 | tient (3/3) |
| adonisjs | D | 20 | 246 | 0 | 14 | 5000 | 5001 | 6,6 | **rupture** (0/3) |
| django | A | 20 | 174 | 4 | 59 | 5000 | 5001 | 7,3 | **rupture** (0/3) |
| django | B | 20 | 400 | 0 | 22 | 465 | 678 | 0,0 | **instable** (2/3) |
| django | B | 100 | 338 | 0 | 29 | 528 | 1180 | 0,0 | **rupture** (0/3) |
| django | C | 20 | 401 | 0 | 15 | 31 | 39 | 0,0 | tient (3/3) |
| django | C | 100 | 2001 | 0 | 4,0 | 14 | 22 | 0,0 | tient (3/3) |
| django | C | 200 | 4001 | 0 | 3,6 | 14 | 25 | 0,0 | tient (3/3) |
| django | C | 400 | 8001 | 0 | 4,1 | 16 | 26 | 0,0 | tient (3/3) |
| django | C | 800 | 16001 | 0 | 12 | 53 | 70 | 0,0 | tient (3/3) |
| django | C | 1600 | 3849 | 1335 | 460 | 634 | 672 | 0,0 | **rupture** (0/3) |
| django | D | 20 | 201 | 13 | 19 | 5000 | 5001 | 11,1 | **rupture** (0/3) |
| rails | A | 20 | 240 | 0 | 60 | 996 | 5001 | 5,0 | **rupture** (0/3) |
| rails | B | 20 | 400 | 0 | 22 | 356 | 663 | 0,0 | **instable** (2/3) |
| rails | B | 100 | 251 | 0 | 27 | 511 | 1206 | 0,0 | **rupture** (0/3) |
| rails | C | 20 | 400 | 0 | 14 | 36 | 46 | 0,0 | tient (3/3) |
| rails | C | 100 | 2001 | 0 | 3,4 | 14 | 21 | 0,0 | tient (3/3) |
| rails | C | 200 | 4001 | 0 | 2,6 | 12 | 19 | 0,0 | tient (3/3) |
| rails | C | 400 | 8001 | 0 | 2,6 | 13 | 20 | 0,0 | tient (3/3) |
| rails | C | 800 | 16001 | 0 | 3,2 | 14 | 24 | 0,0 | tient (3/3) |
| rails | C | 1600 | 31792 | 209 | 55 | 332 | 347 | 0,0 | tient (3/3) |
| rails | D | 20 | 191 | 0 | 8,6 | 186 | 5000 | 3,0 | **rupture** (0/3) |
| laravel | A | 20 | 178 | 8 | 80 | 5000 | 5001 | 8,4 | **rupture** (0/3) |
| laravel | B | 20 | 401 | 0 | 19 | 345 | 730 | 0,0 | tient (3/3) |
| laravel | B | 100 | 344 | 0 | 43 | 783 | 1361 | 0,0 | **rupture** (0/3) |
| laravel | C | 20 | 401 | 0 | 15 | 30 | 39 | 0,0 | tient (3/3) |
| laravel | C | 100 | 2001 | 0 | 4,0 | 14 | 24 | 0,0 | tient (3/3) |
| laravel | C | 200 | 4001 | 0 | 3,3 | 13 | 20 | 0,0 | tient (3/3) |
| laravel | C | 400 | 8001 | 0 | 3,9 | 14 | 22 | 0,0 | tient (3/3) |
| laravel | C | 800 | 16000 | 0 | 5,7 | 18 | 34 | 0,0 | tient (3/3) |
| laravel | C | 1600 | 3662 | 1464 | 547 | 578 | 587 | 0,0 | **rupture** (0/3) |
| laravel | D | 20 | 177 | 0 | 7,8 | 128 | 5001 | 3,9 | **rupture** (0/3) |

## Catalogue par paliers, sans tri par prix

| App | Variante | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | A | 20 | 401 | 0 | 21 | 47 | 61 | 0,0 | tient (3/3) |
| aspnetcore | A | 100 | 2000 | 0 | 18 | 43 | 66 | 0,0 | tient (3/3) |
| aspnetcore | A | 200 | 4000 | 0 | 29 | 83 | 137 | 0,0 | tient (3/3) |
| aspnetcore | A | 400 | 908 | 0 | 396 | 814 | 863 | 0,0 | **rupture** (0/3) |
| aspnetcore | B | 20 | 401 | 0 | 12 | 48 | 66 | 0,0 | **instable** (2/3) |
| aspnetcore | B | 100 | 2001 | 0 | 4,2 | 27 | 29 | 0,0 | **instable** (2/3) |
| aspnetcore | B | 200 | 4000 | 0 | 5,1 | 30 | 45 | 0,0 | **instable** (2/3) |
| aspnetcore | B | 400 | 8001 | 0 | 15 | 60 | 87 | 0,0 | **instable** (2/3) |
| aspnetcore | B | 800 | 838 | 24 | 244 | 558 | 646 | 0,0 | **rupture** (0/3) |
| abp | A | 20 | 400 | 0 | 25 | 49 | 70 | 0,0 | tient (3/3) |
| abp | A | 100 | 2001 | 0 | 19 | 44 | 62 | 0,0 | tient (3/3) |
| abp | A | 200 | 4000 | 0 | 32 | 106 | 149 | 0,0 | tient (3/3) |
| abp | A | 400 | 870 | 0 | 470 | 1072 | 1216 | 0,0 | **rupture** (0/3) |
| abp | B | 20 | 401 | 0 | 12 | 46 | 60 | 0,0 | tient (3/3) |
| abp | B | 100 | 2000 | 0 | 5,1 | 28 | 35 | 0,0 | tient (3/3) |
| abp | B | 200 | 4000 | 0 | 6,4 | 31 | 47 | 0,0 | tient (3/3) |
| abp | B | 400 | 8001 | 0 | 18 | 70 | 96 | 0,0 | tient (3/3) |
| abp | B | 800 | 715 | 93 | 292 | 754 | 856 | 0,0 | **rupture** (0/3) |
| nestjs | A | 20 | 401 | 0 | 23 | 47 | 61 | 0,0 | tient (3/3) |
| nestjs | A | 100 | 2001 | 0 | 19 | 45 | 62 | 0,0 | tient (3/3) |
| nestjs | A | 200 | 4001 | 0 | 30 | 81 | 117 | 0,0 | tient (3/3) |
| nestjs | A | 400 | 971 | 0 | 383 | 833 | 1046 | 0,0 | **rupture** (0/3) |
| nestjs | B | 20 | 401 | 0 | 10,0 | 43 | 61 | 0,0 | tient (3/3) |
| nestjs | B | 100 | 2001 | 0 | 5,9 | 31 | 41 | 0,0 | tient (3/3) |
| nestjs | B | 200 | 4001 | 0 | 8,5 | 37 | 49 | 0,0 | tient (3/3) |
| nestjs | B | 400 | 8001 | 0 | 17 | 67 | 94 | 0,0 | tient (3/3) |
| nestjs | B | 800 | 795 | 60 | 338 | 666 | 729 | 0,0 | **rupture** (0/3) |
| adonisjs | A | 20 | 400 | 0 | 29 | 55 | 82 | 0,0 | tient (3/3) |
| adonisjs | A | 100 | 2000 | 0 | 23 | 56 | 72 | 0,0 | tient (3/3) |
| adonisjs | A | 200 | 4001 | 0 | 33 | 96 | 121 | 0,0 | tient (3/3) |
| adonisjs | A | 400 | 760 | 0 | 362 | 738 | 787 | 0,0 | **rupture** (0/3) |
| adonisjs | B | 20 | 401 | 0 | 10 | 45 | 60 | 0,0 | tient (3/3) |
| adonisjs | B | 100 | 2000 | 0 | 6,1 | 29 | 38 | 0,0 | tient (3/3) |
| adonisjs | B | 200 | 4001 | 0 | 8,0 | 38 | 50 | 0,0 | tient (3/3) |
| adonisjs | B | 400 | 8001 | 0 | 18 | 75 | 122 | 0,0 | tient (3/3) |
| adonisjs | B | 800 | 788 | 73 | 364 | 696 | 757 | 0,0 | **rupture** (0/3) |
| django | A | 20 | 401 | 0 | 22 | 50 | 75 | 0,0 | tient (3/3) |
| django | A | 100 | 2001 | 0 | 23 | 60 | 72 | 0,0 | tient (3/3) |
| django | A | 200 | 4001 | 0 | 37 | 103 | 137 | 0,0 | tient (3/3) |
| django | A | 400 | 861 | 0 | 440 | 864 | 923 | 0,0 | **rupture** (0/3) |
| django | B | 20 | 401 | 0 | 12 | 47 | 60 | 0,0 | tient (3/3) |
| django | B | 100 | 2001 | 0 | 7,9 | 33 | 45 | 0,0 | tient (3/3) |
| django | B | 200 | 4001 | 0 | 15 | 44 | 58 | 0,0 | tient (3/3) |
| django | B | 400 | 8001 | 0 | 33 | 120 | 166 | 0,0 | tient (3/3) |
| django | B | 800 | 653 | 75 | 362 | 720 | 775 | 0,0 | **rupture** (0/3) |
| rails | A | 20 | 401 | 0 | 23 | 51 | 81 | 0,0 | tient (3/3) |
| rails | A | 100 | 2001 | 0 | 22 | 56 | 71 | 0,0 | tient (3/3) |
| rails | A | 200 | 4001 | 0 | 32 | 92 | 125 | 0,0 | tient (3/3) |
| rails | A | 400 | 675 | 0 | 444 | 847 | 899 | 0,0 | **rupture** (0/3) |
| rails | B | 20 | 401 | 0 | 11 | 46 | 55 | 0,0 | tient (3/3) |
| rails | B | 100 | 2000 | 0 | 7,1 | 33 | 46 | 0,0 | tient (3/3) |
| rails | B | 200 | 4000 | 0 | 7,5 | 35 | 48 | 0,0 | tient (3/3) |
| rails | B | 400 | 8001 | 0 | 18 | 71 | 109 | 0,0 | tient (3/3) |
| rails | B | 800 | 737 | 58 | 353 | 607 | 637 | 0,0 | **rupture** (0/3) |
| laravel | A | 20 | 401 | 0 | 23 | 49 | 76 | 0,0 | tient (3/3) |
| laravel | A | 100 | 2001 | 0 | 23 | 58 | 72 | 0,0 | tient (3/3) |
| laravel | A | 200 | 4001 | 0 | 34 | 87 | 113 | 0,0 | tient (3/3) |
| laravel | A | 400 | 548 | 0 | 341 | 551 | 590 | 0,0 | **rupture** (0/3) |
| laravel | B | 20 | 401 | 0 | 11 | 44 | 54 | 0,0 | tient (3/3) |
| laravel | B | 100 | 2001 | 0 | 7,1 | 33 | 43 | 0,0 | tient (3/3) |
| laravel | B | 200 | 4000 | 0 | 13 | 43 | 57 | 0,0 | tient (3/3) |
| laravel | B | 400 | 8001 | 0 | 21 | 71 | 97 | 0,0 | tient (3/3) |
| laravel | B | 800 | 700 | 95 | 396 | 682 | 719 | 0,0 | **rupture** (0/3) |

## Lectures à 20 req/s, par variante

Médiane de toutes les apps et de tous les passages. 5000 = abandon par k6.

| Lecture | A p50 | A p95 | B p50 | B p95 | C p50 | C p95 | D p50 | D p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| catégories | 7,0 | 31 | 2,1 | 4,9 | 7,7 | 13 | 1,3 | 2,1 |
| liste par nom | 83 | 195 | 23 | 47 | 15 | 22 | 9,3 | 315 |
| liste d'une catégorie | 43 | 120 | 6,0 | 15 | 13 | 19 | 7,1 | 513 |
| liste par prix | 5000 | 5001 | 349 | 699 | 16 | 27 | 5000 | 5001 |
| recherche | 94 | 201 | 29 | 56 | 28 | 45 | 43 | 191 |
| détail | 11 | 93 | 2,7 | 8,9 | 10 | 15 | 9,0 | 31 |

## Framework seul (`/ping`)

| App | req/s visées | Reçues | Abandonnées | p50 | p95 | p99 | Erreurs % | Palier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | 1000 | 10000 | 0 | 0,6 | 1,0 | 2,5 | 0,0 | tient (3/3) |
| aspnetcore | 4000 | 40000 | 0 | 0,1 | 0,2 | 1,2 | 0,0 | tient (3/3) |
| aspnetcore | 8000 | 80000 | 0 | 0,1 | 0,4 | 2,4 | 0,0 | tient (3/3) |
| aspnetcore | 16000 | 160000 | 0 | 0,1 | 0,9 | 3,2 | 0,0 | tient (3/3) |
| aspnetcore | 24000 | 239730 | 274 | 0,2 | 1,6 | 7,4 | 0,0 | tient (3/3) |
| abp | 1000 | 10001 | 0 | 0,6 | 1,5 | 2,9 | 0,0 | tient (3/3) |
| abp | 4000 | 40001 | 0 | 0,3 | 0,7 | 5,1 | 0,0 | tient (3/3) |
| abp | 8000 | 80001 | 0 | 0,2 | 1,6 | 12 | 0,0 | tient (3/3) |
| abp | 16000 | 159105 | 896 | 0,9 | 16 | 37 | 0,0 | tient (3/3) |
| abp | 24000 | 168870 | 71134 | 27 | 42 | 226 | 0,0 | **rupture** (0/3) |
| nestjs | 1000 | 10001 | 0 | 0,7 | 1,1 | 2,5 | 0,0 | tient (3/3) |
| nestjs | 4000 | 40001 | 0 | 0,1 | 0,3 | 5,5 | 0,0 | tient (3/3) |
| nestjs | 8000 | 80001 | 0 | 0,1 | 0,9 | 7,1 | 0,0 | **instable** (2/3) |
| nestjs | 16000 | 160001 | 0 | 0,1 | 2,0 | 8,5 | 0,0 | tient (3/3) |
| nestjs | 24000 | 239838 | 166 | 0,2 | 5,1 | 16 | 0,0 | tient (3/3) |
| adonisjs | 1000 | 10001 | 0 | 0,7 | 1,0 | 1,9 | 0,0 | tient (3/3) |
| adonisjs | 4000 | 40000 | 0 | 0,1 | 0,2 | 3,2 | 0,0 | tient (3/3) |
| adonisjs | 8000 | 80001 | 0 | 0,1 | 0,2 | 1,3 | 0,0 | tient (3/3) |
| adonisjs | 16000 | 160001 | 0 | 0,1 | 0,5 | 1,8 | 0,0 | tient (3/3) |
| adonisjs | 24000 | 239911 | 94 | 0,2 | 1,4 | 4,8 | 0,0 | tient (3/3) |
| django | 1000 | 10001 | 0 | 0,7 | 1,1 | 2,9 | 0,0 | tient (3/3) |
| django | 4000 | 40001 | 0 | 0,3 | 0,8 | 6,9 | 0,0 | tient (3/3) |
| django | 8000 | 80001 | 0 | 0,4 | 5,6 | 15 | 0,0 | tient (3/3) |
| django | 16000 | 131154 | 28847 | 48 | 65 | 92 | 0,0 | **rupture** (0/3) |
| django | 24000 | 131107 | 108898 | 48 | 64 | 93 | 0,0 | **rupture** (0/3) |
| rails | 1000 | 10001 | 0 | 0,6 | 1,1 | 2,1 | 0,0 | tient (3/3) |
| rails | 4000 | 40001 | 0 | 0,3 | 0,6 | 6,4 | 0,0 | tient (3/3) |
| rails | 8000 | 80001 | 0 | 0,3 | 6,5 | 20 | 0,0 | tient (3/3) |
| rails | 16000 | 157034 | 2967 | 1,5 | 34 | 65 | 0,0 | tient (3/3) |
| rails | 24000 | 190348 | 49657 | 31 | 53 | 63 | 0,0 | **rupture** (0/3) |
| laravel | 1000 | 10001 | 0 | 0,9 | 1,0 | 2,0 | 0,0 | tient (3/3) |
| laravel | 4000 | 26128 | 13872 | 228 | 252 | 283 | 0,0 | **rupture** (0/3) |
| laravel | 8000 | 26434 | 53567 | 229 | 244 | 256 | 0,0 | **rupture** (0/3) |
| laravel | 16000 | 26286 | 133715 | 231 | 251 | 264 | 0,0 | **rupture** (0/3) |
| laravel | 24000 | 26154 | 213850 | 228 | 268 | 308 | 0,0 | **rupture** (0/3) |

## Ressources

100 % = un processeur. L'app en a deux, SQL Server six. `docker stats` compte le cache disque dans la mémoire de SQL Server.

| App | Test | Variante | Mode | CPU app % | CPU app max % | Mo app | CPU SQL % | CPU SQL max % | CPU k6 % | CPU k6 max % | Démarrage ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | ping | C | hold | 71 | 119 | 149 | 18 | 177 | 119 | 293 | 834 |
| abp | ping | C | hold | 122 | 203 | 173 | 19 | 163 | 115 | 247 | 1085 |
| nestjs | ping | C | hold | 40 | 91 | 266 | 21 | 171 | 123 | 324 | 1580 |
| adonisjs | ping | C | hold | 34 | 68 | 218 | 18 | 160 | 116 | 297 | 1072 |
| django | ping | C | hold | 134 | 217 | 132 | 19 | 168 | 100 | 189 | 1015 |
| rails | ping | C | hold | 123 | 216 | 359 | 18 | 147 | 126 | 283 | 1377 |
| laravel | ping | C | hold | 169 | 216 | 175 | 19 | 154 | 42 | 89 | 2018 |
| aspnetcore | catalog | A | hold | 5 | 13 | 133 | 487 | 608 | 2 | 8 | 834 |
| aspnetcore | catalog | B | hold | 2 | 11 | 144 | 103 | 413 | 3 | 12 | 834 |
| aspnetcore | catalog | C | hold | 26 | 96 | 167 | 117 | 456 | 24 | 87 | 834 |
| aspnetcore | catalog | D | hold | 4 | 12 | 99 | 444 | 607 | 2 | 7 | 587 |
| abp | catalog | A | hold | 7 | 16 | 183 | 498 | 608 | 2 | 8 | 1085 |
| abp | catalog | B | hold | 7 | 37 | 179 | 127 | 605 | 3 | 14 | 1085 |
| abp | catalog | C | hold | 36 | 189 | 362 | 81 | 359 | 17 | 81 | 1085 |
| abp | catalog | D | hold | 5 | 12 | 191 | 157 | 387 | 3 | 8 | 1178 |
| nestjs | catalog | A | hold | 5 | 14 | 223 | 463 | 605 | 2 | 9 | 1580 |
| nestjs | catalog | B | hold | 7 | 34 | 228 | 151 | 609 | 4 | 17 | 1580 |
| nestjs | catalog | C | hold | 35 | 121 | 265 | 114 | 420 | 23 | 88 | 1580 |
| nestjs | catalog | D | hold | 4 | 12 | 206 | 453 | 607 | 2 | 9 | 1700 |
| adonisjs | catalog | A | hold | 4 | 9 | 210 | 496 | 607 | 2 | 9 | 1072 |
| adonisjs | catalog | B | hold | 5 | 31 | 216 | 118 | 598 | 3 | 11 | 1072 |
| adonisjs | catalog | C | hold | 38 | 148 | 270 | 117 | 438 | 23 | 74 | 1072 |
| adonisjs | catalog | D | hold | 5 | 13 | 198 | 463 | 610 | 2 | 7 | 1081 |
| django | catalog | A | hold | 3 | 8 | 140 | 472 | 606 | 3 | 8 | 1015 |
| django | catalog | B | hold | 6 | 31 | 137 | 124 | 551 | 3 | 10 | 1015 |
| django | catalog | C | hold | 46 | 191 | 154 | 90 | 344 | 18 | 70 | 1015 |
| django | catalog | D | hold | 3 | 7 | 128 | 478 | 606 | 3 | 30 | 960 |
| rails | catalog | A | hold | 3 | 7 | 345 | 483 | 609 | 2 | 8 | 1377 |
| rails | catalog | B | hold | 4 | 19 | 290 | 127 | 565 | 3 | 12 | 1377 |
| rails | catalog | C | hold | 39 | 160 | 278 | 132 | 521 | 23 | 85 | 1377 |
| rails | catalog | D | hold | 2 | 6 | 218 | 348 | 606 | 2 | 9 | 1213 |
| laravel | catalog | A | hold | 4 | 11 | 160 | 434 | 606 | 2 | 8 | 2018 |
| laravel | catalog | B | hold | 7 | 43 | 158 | 129 | 562 | 3 | 12 | 2018 |
| laravel | catalog | C | hold | 51 | 206 | 160 | 80 | 305 | 17 | 72 | 2018 |
| laravel | catalog | D | hold | 3 | 10 | 152 | 452 | 607 | 2 | 8 | 1978 |
| aspnetcore | journey | C | hold | 10 | 21 | 197 | 45 | 151 | 7 | 13 | 574 |
| abp | journey | C | hold | 16 | 25 | 279 | 39 | 141 | 6 | 14 | 910 |
| nestjs | journey | C | hold | 13 | 24 | 241 | 41 | 153 | 6 | 16 | 1044 |
| adonisjs | journey | C | hold | 14 | 27 | 238 | 40 | 152 | 6 | 20 | 785 |
| django | journey | C | hold | 14 | 18 | 146 | 39 | 139 | 7 | 20 | 759 |
| rails | journey | C | hold | 10 | 14 | 249 | 43 | 150 | 7 | 21 | 992 |
| laravel | journey | C | hold | 17 | 25 | 157 | 37 | 154 | 7 | 16 | 1642 |
| aspnetcore | journey | A | hold | 8 | 28 | 176 | 514 | 609 | 5 | 32 | 591 |
| aspnetcore | journey | B | hold | 7 | 25 | 128 | 232 | 482 | 5 | 14 | 659 |
| aspnetcore | guessing | C | hold | 12 | 22 | 166 | 53 | 175 | 11 | 34 | 574 |
| abp | guessing | C | hold | 22 | 30 | 175 | 48 | 172 | 10 | 27 | 910 |
| nestjs | guessing | C | hold | 16 | 25 | 248 | 50 | 163 | 11 | 25 | 1044 |
| adonisjs | guessing | C | hold | 18 | 26 | 248 | 50 | 185 | 12 | 37 | 785 |
| django | guessing | C | hold | 20 | 26 | 146 | 49 | 175 | 12 | 31 | 759 |
| rails | guessing | C | hold | 14 | 18 | 257 | 52 | 178 | 11 | 27 | 992 |
| laravel | guessing | C | hold | 27 | 33 | 159 | 44 | 179 | 11 | 25 | 1642 |
| aspnetcore | till | C | hold | 14 | 20 | 168 | 63 | 209 | 13 | 26 | 574 |
| aspnetcore | till | C | lock | 15 | 30 | 133 | 64 | 190 | 13 | 31 | 553 |
| abp | till | C | hold | 25 | 35 | 210 | 62 | 188 | 13 | 29 | 910 |
| abp | till | C | lock | 25 | 42 | 191 | 58 | 192 | 13 | 31 | 930 |
| nestjs | till | C | hold | 21 | 33 | 265 | 61 | 196 | 14 | 27 | 1044 |
| nestjs | till | C | lock | 22 | 33 | 247 | 59 | 203 | 13 | 32 | 1037 |
| adonisjs | till | C | hold | 21 | 28 | 258 | 61 | 197 | 14 | 32 | 785 |
| adonisjs | till | C | lock | 23 | 39 | 236 | 58 | 186 | 13 | 27 | 773 |
| django | till | C | hold | 26 | 35 | 147 | 68 | 198 | 14 | 34 | 759 |
| django | till | C | lock | 27 | 34 | 141 | 64 | 178 | 13 | 32 | 794 |
| rails | till | C | hold | 15 | 20 | 268 | 64 | 187 | 14 | 26 | 992 |
| rails | till | C | lock | 16 | 25 | 239 | 63 | 189 | 14 | 34 | 896 |
| laravel | till | C | hold | 32 | 40 | 163 | 61 | 195 | 13 | 26 | 1642 |
| laravel | till | C | lock | 32 | 41 | 127 | 57 | 189 | 14 | 37 | 1669 |
| aspnetcore | same-card | C | hold | 3 | 7 | 138 | 58 | 123 | 3 | 7 | 574 |
| aspnetcore | same-card | C | lock | 10 | 32 | 111 | 17 | 38 | 1 | 11 | 553 |
| abp | same-card | C | hold | 8 | 17 | 200 | 26 | 54 | 5 | 10 | 910 |
| abp | same-card | C | lock | 17 | 78 | 181 | 17 | 51 | 2 | 11 | 930 |
| nestjs | same-card | C | hold | 9 | 20 | 215 | 23 | 32 | 5 | 12 | 1044 |
| nestjs | same-card | C | lock | 6 | 22 | 215 | 17 | 43 | 2 | 11 | 1037 |
| adonisjs | same-card | C | hold | 8 | 15 | 230 | 25 | 40 | 4 | 7 | 785 |
| adonisjs | same-card | C | lock | 8 | 25 | 204 | 29 | 134 | 2 | 7 | 773 |
| django | same-card | C | hold | 6 | 17 | 146 | 26 | 41 | 6 | 9 | 759 |
| django | same-card | C | lock | 4 | 12 | 127 | 19 | 55 | 2 | 15 | 794 |
| rails | same-card | C | hold | 5 | 19 | 263 | 26 | 65 | 4 | 12 | 992 |
| rails | same-card | C | lock | 4 | 15 | 226 | 18 | 51 | 2 | 9 | 896 |
| laravel | same-card | C | hold | 6 | 12 | 157 | 22 | 34 | 3 | 10 | 1642 |
| laravel | same-card | C | lock | 4 | 14 | 126 | 41 | 114 | 1 | 11 | 1669 |

## Parcours

| App | Variante | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | C | hold | 4,5 | 21 | 20 | 12 | 320 | 336 | 0,00 | respectées |
| abp | C | hold | 5,2 | 19 | 19 | 13 | 323 | 336 | 0,00 | respectées |
| nestjs | C | hold | 5,0 | 20 | 19 | 13 | 324 | 343 | 0,00 | respectées |
| adonisjs | C | hold | 5,1 | 19 | 18 | 12 | 328 | 353 | 0,00 | respectées |
| django | C | hold | 5,9 | 19 | 18 | 12 | 323 | 335 | 0,00 | respectées |
| rails | C | hold | 5,3 | 20 | 21 | 14 | 326 | 336 | 0,00 | respectées |
| laravel | C | hold | 5,8 | 18 | 17 | 12 | 326 | 339 | 0,00 | respectées |
| aspnetcore | A | hold | 15000 | 15002 | 7889 | 205 | 21512 | 22620 | 45,82 | respectées |
| aspnetcore | B | hold | 20 | 378 | 29 | 8,5 | 325 | 345 | 0,00 | respectées |

## Parcours avec un robot

| App | Variante | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL | Essais du robot refusés | Essais bloqués (429) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | C | hold | 4,5 | 19 | 24 | 12 | 324 | 330 | 0,00 | respectées | 50 | 2951 |
| abp | C | hold | 5,3 | 19 | 26 | 13 | 325 | 330 | 0,00 | respectées | 50 | 2951 |
| nestjs | C | hold | 5,1 | 18 | 26 | 13 | 327 | 331 | 0,00 | respectées | 50 | 2950 |
| adonisjs | C | hold | 5,1 | 19 | 27 | 13 | 325 | 333 | 0,00 | respectées | 50 | 2950 |
| django | C | hold | 6,2 | 19 | 26 | 14 | 324 | 333 | 0,00 | respectées | 50 | 2951 |
| rails | C | hold | 5,4 | 19 | 26 | 12 | 326 | 330 | 0,00 | respectées | 50 | 2950 |
| laravel | C | hold | 6,0 | 17 | 26 | 12 | 322 | 332 | 0,00 | respectées | 50 | 2951 |

## Parcours avec la caisse externe

| App | Variante | Mode | Lecture p50 | Lecture p95 | Entrée p95 | Achat p50 | Achat p95 | Achat p99 | Erreurs % | Règles SQL | Caisse p50 | Caisse p95 | Caisse max | Caisse abandons (total) | Interblocages (total) | Attente de verrou ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | C | hold | 2,5 | 13 | 31 | 313 | 331 | 346 | 0,00 | respectées | 0 | 4 | 24 | 0 | 0 | 0 |
| aspnetcore | C | lock | 2,5 | 14 | 36 | 313 | 890 | 3013 | 0,00 | respectées | 0 | 379 | 3223 | 0 | 0 | 344568 |
| abp | C | hold | 3,2 | 13 | 33 | 313 | 330 | 348 | 0,00 | respectées | 0 | 4 | 20 | 0 | 0 | 0 |
| abp | C | lock | 3,1 | 14 | 40 | 315 | 895 | 3027 | 0,00 | respectées | 0 | 418 | 3137 | 0 | 0 | 365301 |
| nestjs | C | hold | 3,0 | 15 | 40 | 314 | 336 | 3006 | 0,00 | respectées | 0 | 4 | 30 | 0 | 0 | 173 |
| nestjs | C | lock | 3,0 | 18 | 45 | 316 | 798 | 3023 | 0,00 | respectées | 0 | 381 | 3336 | 0 | 0 | 332835 |
| adonisjs | C | hold | 3,0 | 14 | 35 | 314 | 332 | 351 | 0,00 | respectées | 0 | 4 | 19 | 0 | 0 | 0 |
| adonisjs | C | lock | 3,1 | 14 | 34 | 314 | 900 | 3012 | 0,00 | respectées | 0 | 393 | 3457 | 2 | 0 | 364411 |
| django | C | hold | 4,2 | 17 | 36 | 314 | 335 | 416 | 0,00 | respectées | 0 | 4 | 18 | 0 | 0 | 0 |
| django | C | lock | 4,2 | 22 | 45 | 315 | 810 | 3136 | 0,00 | respectées | 0 | 374 | 4842 | 2 | 0 | 352944 |
| rails | C | hold | 3,2 | 13 | 32 | 313 | 329 | 346 | 0,00 | respectées | 0 | 4 | 26 | 0 | 0 | 0 |
| rails | C | lock | 3,2 | 14 | 36 | 313 | 762 | 3010 | 0,00 | respectées | 0 | 314 | 3138 | 0 | 0 | 313844 |
| laravel | C | hold | 4,0 | 14 | 29 | 314 | 331 | 345 | 0,00 | respectées | 0 | 4 | 19 | 0 | 0 | 0 |
| laravel | C | lock | 3,9 | 15 | 43 | 317 | 769 | 3019 | 0,00 | respectées | 0 | 368 | 3089 | 0 | 0 | 338269 |

## Cinquante achats sur la même carte

| App | Mode | Achat p50 | Achat p95 | Achat max | Confirmés | Refusés | En attente | Erreurs % | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 439 | 503 | 534 | 50 | 0 | 0 | 0,0 | respectées |
| aspnetcore | lock | 6182 | 11591 | 12411 | 50 | 0 | 0 | 0,0 | respectées |
| abp | hold | 453 | 501 | 531 | 49 | 1 | 0 | 0,0 | respectées |
| abp | lock | 5513 | 10927 | 11732 | 48 | 2 | 0 | 0,0 | respectées |
| nestjs | hold | 486 | 561 | 1350 | 49 | 0 | 0 | 0,0 | respectées |
| nestjs | lock | 13874 | 16572 | 17387 | 49 | 1 | 0 | 0,0 | respectées |
| adonisjs | hold | 517 | 609 | 1362 | 49 | 1 | 0 | 0,0 | respectées |
| adonisjs | lock | 9219 | 13780 | 14597 | 50 | 0 | 0 | 0,0 | respectées |
| django | hold | 467 | 1182 | 1190 | 49 | 1 | 0 | 0,0 | respectées |
| django | lock | 4952 | 12220 | 13024 | 50 | 0 | 0 | 0,0 | respectées |
| rails | hold | 494 | 1048 | 1370 | 49 | 1 | 0 | 0,0 | respectées |
| rails | lock | 7612 | 14922 | 15730 | 50 | 0 | 0 | 0,0 | respectées |
| laravel | hold | 496 | 885 | 1212 | 48 | 1 | 0 | 0,0 | respectées |
| laravel | lock | 6047 | 13205 | 14002 | 49 | 1 | 0 | 0,0 | respectées |

## Cinquante réservations du même bon

| App | Réussies | Refusées | p95 | Règles SQL |
| --- | ---: | ---: | ---: | ---: |
| aspnetcore | 1 | 49 | 131 | respectées |
| abp | 1 | 49 | 159 | respectées |
| nestjs | 1 | 49 | 1037 | respectées |
| adonisjs | 1 | 49 | 111 | respectées |
| django | 1 | 49 | 213 | respectées |
| rails | 1 | 49 | 87 | respectées |
| laravel | 1 | 49 | 94 | respectées |

## API tuée pendant des paiements

| App | Mode | Ouvertes à l'arrêt | Indisponible ms | Confirmés | Refusés | Sans réponse finale | Plus longue commande ms | Règles SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | hold | 4 | 2629 | 391 | 10 | 0 | 17992 | respectées |
| aspnetcore | lock | 0 | 2435 | 395 | 6 | 0 | 3016 | **encaissement sans commande confirmée (2)**, **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (3)** |
| abp | hold | 5 | 2911 | 393 | 8 | 0 | 18877 | respectées |
| abp | lock | 0 | 2936 | 395 | 5 | 0 | 3011 | **encaissement sans commande confirmée (4)**, **encaissement sans commande confirmée (3)**, **encaissement sans commande confirmée (3)** |
| nestjs | hold | 4 | 3240 | 395 | 6 | 0 | 18678 | respectées |
| nestjs | lock | 0 | 2715 | 394 | 6 | 0 | 3013 | **encaissement sans commande confirmée (4)**, **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (7)** |
| adonisjs | hold | 4 | 3191 | 393 | 7 | 0 | 19777 | respectées |
| adonisjs | lock | 0 | 2531 | 396 | 5 | 0 | 3011 | **encaissement sans commande confirmée (6)**, **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (5)** |
| django | hold | 4 | 2753 | 394 | 7 | 0 | 19971 | respectées |
| django | lock | 0 | 2491 | 393 | 8 | 0 | 3018 | **encaissement sans commande confirmée (4)**, **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (4)** |
| rails | hold | 4 | 2956 | 395 | 6 | 0 | 19255 | respectées |
| rails | lock | 0 | 2716 | 396 | 5 | 0 | 3029 | **encaissement sans commande confirmée (3)**, **encaissement sans commande confirmée (4)**, **encaissement sans commande confirmée (4)** |
| laravel | hold | 6 | 3698 | 394 | 6 | 0 | 19395 | respectées |
| laravel | lock | 0 | 3338 | 397 | 4 | 0 | 3009 | **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (5)**, **encaissement sans commande confirmée (3)** |

## Part de SQL Server dans le temps de réponse

Variante C seulement, sans sa tâche de rafraîchissement. Sur A, B et D, des requêtes continuent dans SQL Server après l'abandon du client : le rapport n'y a pas de sens. Le reste contient le framework, le pilote, le réseau et l'attente d'une connexion ; dans « parcours », aussi les 300 ms du paiement.

| App | Test | Variante | Requêtes HTTP | HTTP moyen | SQL moyen par requête | Part SQL % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| aspnetcore | catalog | C | 62444 | 5,5 | 1,9 | 36 |
| abp | catalog | C | 34802 | 50 | 1,9 | 4 |
| nestjs | catalog | C | 62442 | 7,6 | 2,0 | 26 |
| adonisjs | catalog | C | 62445 | 9,9 | 2,0 | 21 |
| django | catalog | C | 34293 | 57 | 2,0 | 4 |
| rails | catalog | C | 62236 | 59 | 2,1 | 4 |
| laravel | catalog | C | 34106 | 55 | 2,0 | 4 |
| aspnetcore | journey | C | 3424 | 9,2 | 2,8 | 30 |
| abp | journey | C | 3367 | 10 | 2,4 | 24 |
| nestjs | journey | C | 3418 | 9,9 | 2,5 | 26 |
| adonisjs | journey | C | 3354 | 9,7 | 2,5 | 26 |
| django | journey | C | 3394 | 10 | 2,2 | 22 |
| rails | journey | C | 3380 | 10 | 2,5 | 25 |
| laravel | journey | C | 3385 | 10 | 2,2 | 21 |

