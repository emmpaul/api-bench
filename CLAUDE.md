# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Banc d'essai : la même API dans sept frameworks (`apps/`), sur une même base SQL Server, comparée sous charge avec k6. Le but est de mesurer les choix de base de données et le coût de chaque framework. Installation, ports, variantes et commandes de campagne : `README.md`.

## Commandes

```sh
docker compose up -d --build mssql mssql-init payment   # services communs
scripts/db-build.sh                                     # détruit et régénère bench_core ; demande 12 Go libres
scripts/sql.sh -Q "SELECT ..."                          # requête en sa dans bench_core
scripts/sql.sh variants/b.sql                           # change la source des vues (a, b, c ou next)
node --test database/tests/                             # droits, procédure legacy, règles SQL
node scripts/comment-ceiling.mjs                        # plafond de commentaires par dossier ; --lower l'abaisse après un nettoyage

node scripts/conformance.mjs <app> --build              # hold, lock, cache, next ; une app est finie quand les quatre passent
node scripts/conformance.mjs <app> --cases hold         # un seul cas ; détail des échecs dans results/raw/conformance-<app>-<cas>.tap
node scripts/campaign.mjs --apps <app> --tests smoke    # un seul test de charge
node scripts/tables.mjs                                 # régénère results/TABLES.md
```

Un seul test de conformité, sur une app déjà lancée. Les fixtures se dépensent : les régénérer avant chaque passage.

```sh
docker compose -f compose.yaml -f apps/<app>/compose.yaml up -d --build <app>
node scripts/fixtures.mjs
BASE_URL=http://localhost:5011 CHECKOUT_MODE=hold node --test --test-name-pattern='paiement refusé' contract/conformance/checkout.test.mjs
```

## Architecture

- `contract/README.md` fait autorité : HTTP, signatures des procédures SQL, paiement, variables d'environnement. La suite de `contract/conformance/` est la même pour toutes les apps ; une app s'y plie, la suite ne s'adapte jamais à une app.
- Dans `bench_core`, `legacy` est l'ancien système, `app` la seule porte des API (vues et procédures) et `bench` l'outillage. Les apps s'y connectent avec `bench_api`, qui ne voit que `app`. Les règles métier et les verrous sont dans les procédures de `database/07-app-procedures.sql` ; les apps valident, appellent, calculent le panier et parlent au service de paiement.
- Les variantes A, B, C et `next` changent la source des vues sans toucher aux apps. D est A avec le cache du framework.
- `CHECKOUT_MODE` choisit la stratégie d'achat. `hold` écrit la commande, encaisse hors transaction, puis une tâche de fond reprend les commandes ouvertes. `lock` garde une transaction ouverte pendant le paiement ; un arrêt brutal y laisse des encaissements sans commande, et c'est un résultat attendu.
- `scripts/lib/stack.mjs` lance une seule app à la fois avec les limites de `docker/app-base.yaml`. Après chaque écriture, `bench.CheckInvariants` vérifie soldes, réservations et encaissements.
- `apps/aspnetcore` est l'app de référence pour le comportement. Chaque app suit l'idiome de son framework et note ses frictions dans `NOTES.md`.

## Règles du dépôt

- Dépôt public, domaine fictif : aucun nom réel de client, d'entreprise, de personne ou de projet, aucun chemin local.
- Noms de code en anglais ; documentation, messages, commits et PR en français.
- Une seule app et une seule mesure à la fois : la base est commune. Conformité et campagne remettent ses données à l'état initial ; vérifie que rien d'autre ne tourne avant de les lancer.
- Les sept apps ont les mêmes vues, les mêmes procédures et les mêmes limites. Une optimisation propre à une app se note dans son `NOTES.md`.
- Aucune vue indexée ni index filtré sur les tables `legacy` : la procédure `UpdateProductPrice` échouerait (erreur 1934).
- `campaign.mjs` ajoute à `results/runs.json`. Pars d'un fichier vide avant une campagne finale, sinon les médianes mélangent les essais.
- Ne rapporte que des chiffres mesurés ; un test raté ou sauté est écrit comme tel.
- Docker : jamais de `prune`, et ne supprime que les volumes et images créés pour ce projet. Arrête-toi sous 8 Go libres.
- `main` est protégée : une branche et une PR par sujet. Les mesures de `results/` partent dans leur propre PR.
- Le hook jscpd signale le copier-coller à l'intérieur d'une app. Factorise, ou dis pourquoi le doublon reste.
- Règles propres à un framework : `apps/nestjs/AGENTS.md`, `apps/laravel/CLAUDE.md`, `apps/abp/.cursor/rules/`.

## Commentaires

Écris du code sans commentaire : le sens passe par les noms, les types et les tests. Une raison que le code ne peut pas dire (contrainte, bizarrerie d'un outil, compromis) s'écrit dans le document qui la porte :

- propre à un framework : `apps/<app>/NOTES.md` ;
- règle HTTP, SQL ou paiement : `contract/README.md` ;
- base commune : `database/README.md` ;
- raison d'un cas de test : son titre ou le message d'assertion ;
- autre décision : un ADR court, `docs/adr/NNNN-sujet.md`.

Si tu veux expliquer un contournement, corrige d'abord le code : nomme la constante, resserre le type, renomme la variable. Les directives d'outil (`@ts-expect-error`, `eslint-disable`, shebang) restent dans le code.

Quand tu modifies un fichier qui a déjà des commentaires, corrige ou retire ceux que ton changement rend faux et laisse les autres : le nettoyage d'un dossier passe par `/delete-comment`, que l'utilisateur lance lui-même et qui attend son accord avant de modifier le code.
