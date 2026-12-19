# api-bench

![ASP.NET Core](https://img.shields.io/badge/ASP.NET_Core-10-512BD4?logo=dotnet&logoColor=white)
![ABP](https://img.shields.io/badge/ABP-10.7-292D33)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![AdonisJS](https://img.shields.io/badge/AdonisJS-7-5A45FF?logo=adonisjs&logoColor=white)
![Django](https://img.shields.io/badge/Django-6.1-092E20?logo=django&logoColor=white)
![Rails](https://img.shields.io/badge/Rails-8.1-D30001?logo=rubyonrails&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL_Server-2022-CC2927)
![Node.js](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)

Sept frameworks web, un même serveur SQL Server et une base par projet. Le but est d'implémenter la même API dans chacun, puis de comparer leurs performances sous charge.

Le cas simulé, entièrement fictif : un portail de cartes-cadeaux posé sur une vieille base partagée, qu'une caisse externe modifie en parallèle. La question n'est pas « quel framework gagne », mais « les choix de base de données tiennent-ils la charge, et que coûte chaque framework ? ».

| Dossier | Contenu |
| --- | --- |
| `contract/` | contrat HTTP, porte SQL, cas de calcul, suite de conformité |
| `database/` | base commune `bench_core` : 6 millions de ventes, vues, procédures, variantes, vérifications |
| `payment/` | service de paiement simulé |
| `k6/`, `scripts/` | scénarios de charge, campagne, tableaux |
| `results/` | mesures ; le brut de k6 est ignoré par Git |
| `apps/` | une implémentation par framework, avec ses notes dans `NOTES.md` |

## Projets

| Dossier | Framework | Accès à SQL Server | Port | Base |
| --- | --- | --- | --- | --- |
| `apps/aspnetcore` | ASP.NET Core (.NET 10) | EF Core | 5001 | `bench_aspnetcore` |
| `apps/abp` | ABP, une seule couche, sans UI | EF Core | 5002 | `bench_abp` |
| `apps/nestjs` | NestJS | TypeORM, `mssql` | 5003 | `bench_nestjs` |
| `apps/adonisjs` | AdonisJS | Lucid, `tedious` | 5004 | `bench_adonisjs` |
| `apps/django` | Django, Django REST framework | `mssql-django`, `mssql-python` | 5005 | `bench_django` |
| `apps/rails` | Rails, mode API | `activerecord-sqlserver-adapter`, `tiny_tds` | 5006 | `bench_rails` |
| `apps/laravel` | Laravel | `sqlsrv` par `pdo_dblib` | 5007 | `bench_laravel` |

## Prérequis

- Docker
- [mise](https://mise.jdx.dev), qui installe Node, pnpm, .NET, Python et Ruby aux versions de `mise.toml`
- [uv](https://docs.astral.sh/uv/) pour Django
- FreeTDS pour Rails (`brew install freetds`)
- PHP 8.3 ou plus avec `pdo_dblib` ou `pdo_sqlsrv`, et Composer, pour Laravel
- Le CLI ABP 3.x, compatible .NET 10 : `dotnet tool install -g Volo.Abp.Studio.Cli --version 3.1.6`

## Démarrage

```sh
mise install
docker compose up -d     # SQL Server, puis création des bases
pnpm install             # NestJS et AdonisJS
```

Ensuite, un projet à la fois, depuis la racine :

```sh
# ASP.NET Core
(cd apps/aspnetcore && dotnet run --launch-profile http)

# ABP
(cd apps/abp/AbpApi && abp install-libs && dotnet run --migrate-database && dotnet run)

# NestJS
pnpm --filter nestjs start:dev

# AdonisJS
(cd apps/adonisjs && cp .env.example .env && node ace generate:key && node ace migration:run && pnpm dev)

# Django
(cd apps/django && uv sync && uv run python manage.py migrate && uv run python manage.py runserver 5005)

# Rails
(cd apps/rails && bundle install && bin/rails db:migrate && bin/rails server)

# Laravel
(cd apps/laravel && composer install && cp .env.example .env && php artisan key:generate && php artisan migrate && php artisan serve --port=5007)
```

## Campagne de charge

Il faut [k6](https://k6.io) sur l'hôte et environ 12 Go de disque libres.

```sh
docker compose up -d --build mssql mssql-init payment
scripts/db-build.sh                                # génère bench_core, environ 2 minutes
node --test database/tests/                        # droits, procédure legacy, règles

node scripts/conformance.mjs aspnetcore --build    # hold, lock, cache, puis autre système derrière les vues
node scripts/campaign.mjs                          # version courte, toutes les apps présentes
node scripts/campaign.mjs --profile long           # trois passages, ordre alterné
node scripts/tables.mjs                            # results/TABLES.md
```

`--apps`, `--tests`, `--variants` et `--modes` réduisent la campagne. La campagne lance une seule app à la fois.

Chaque app tourne dans un conteneur limité à deux processeurs, 1 Go et 20 connexions SQL au total (`docker/app-base.yaml`). L'hôte la voit sur les ports 5011 à 5017 ; 5001 à 5007 restent aux serveurs de développement. SQL Server a six processeurs réservés et 4 Go de mémoire.

| Variante | Source des vues |
| --- | --- |
| A | les vieilles tables, sans index ajouté |
| B | les mêmes vues, avec des index ordinaires |
| C | des tables de lecture, remplies chaque minute par une tâche de SQL Server Agent |
| D | A, plus le cache du framework |

Après chaque test d'écriture, `bench.CheckInvariants` vérifie les soldes, les réservations et les encaissements. Une violation fait échouer l'app, quelle que soit sa vitesse.

## Base de données

SQL Server écoute sur `127.0.0.1:1433`, utilisateur `sa`, mot de passe `ApiBench_Local1`. Les API utilisent le compte restreint `bench_api`, qui ne voit que le schéma `app` de `bench_core` ; les bases `bench_<app>` ne servent qu'aux besoins internes des frameworks. Ces identifiants et les clés versionnées dans les configurations servent au développement local seulement.

Sur Apple Silicon, l'image SQL Server est émulée (amd64). De plus, k6, l'app et SQL Server partagent la même machine. Les résultats comparent donc les options entre elles ; ils ne prédisent pas la production.
