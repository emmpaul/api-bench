---
name: delete-comment
description: Classe chaque commentaire du code en quatre cases, propose un rapport, puis nettoie après accord.
disable-model-invocation: true
argument-hint: "[dossier ou fichiers]"
---

# Supprimer les commentaires

Un commentaire survit seulement sous une autre forme : un type, un nom, un test, un document. Les étapes 1 à 3 sont en lecture seule ; le code change à partir de l'étape 4, une fois le rapport approuvé.

## 1. Inventorier

Cible : l'argument reçu. Sans argument, les fichiers modifiés par la branche :

```sh
git diff --name-only --diff-filter=d origin/main... | xargs node .claude/skills/delete-comment/comments.mjs
```

Le script sort une rangée par commentaire (`fichier:ligne | genre | texte`), puis les totaux. Il lit C#, TypeScript, JavaScript, PHP, Python, Ruby, SQL et shell, et saute le code généré. Ses rangées `directive` (`@ts-expect-error`, `eslint-disable`, shebang) vont dans leur propre liste.

Terminé quand le total de commentaires à classer est noté : c'est le nombre de rangées que le rapport doit contenir.

## 2. Classer

Lire le code autour de chaque commentaire et le mettre dans **une seule** case. Comparer chaque affirmation vérifiable (nombre, nom de paramètre, unité, « toujours », « seulement ») au code qu'elle décrit, appelants compris : c'est là que se cachent les Stale.

| Case | Le commentaire… | Action |
| --- | --- | --- |
| Tautology | répète un nom, un type ou le déroulement du code | supprimer |
| Stale | contredit le code actuel, même en partie | supprimer, en citant le code qui le contredit |
| Excuse | justifie un contournement, une conversion non sûre, une valeur magique, un mauvais nom ou un type trop large | corriger le code d'abord, supprimer dans le même commit |
| Decision Record | dit une contrainte, une bizarrerie externe ou un compromis que les types ne peuvent pas exprimer | l'écrire ailleurs d'abord, puis supprimer |

Où écrire un Decision Record, dans cet ordre :

1. Déjà écrit dans un document du dépôt : citer ce document.
2. Propre à un framework : `apps/<app>/NOTES.md`.
3. Règle du contrat, de la base ou de la suite de conformité : `contract/README.md` ou `database/README.md`.
4. Raison d'un cas de test : son titre ou le message d'assertion.
5. Le reste : un ADR court, `docs/adr/NNNN-sujet.md` (contexte, décision, conséquence), un par décision. Plusieurs commentaires peuvent y pointer.

Terminé quand chaque rangée de l'inventaire a une case et une action, et que chaque « déjà écrit » a été retrouvé dans le document cité.

## 3. Rapporter, puis attendre

- Lignes de commentaire, lignes de code, pourcentage, et lignes retirées estimées par case.
- Un tableau par case : `fichier:ligne | extrait | action proposée`.
- Les directives qui cachent un problème de type ou de règle, avec la correction proposée.

Terminé quand le rapport est montré et que l'accord est demandé. Finir le tour ici.

## 4. Appliquer

Sur une branche à part, une case à la fois, en petits commits dont la vérification passe (compilation ou typage du projet touché, et ses tests) :

1. Tautology et Stale.
2. Decision Record : le document, puis la suppression, dans le même commit.
3. Excuse : une correction par commit. Une correction abandonnée garde son commentaire.

Le code d'une app ou de la base est vérifié par `node scripts/conformance.mjs <app> --build`, celui de `database/` aussi par `node --test database/tests/`. Les deux écrivent dans la base commune : les lancer quand aucune conformité ni campagne ne tourne.

Terminé quand `comments.mjs`, relancé sur la cible, ne montre plus que les directives et les commentaires que le rapport approuvé garde.

## 5. Cliquet

Le cliquet est un plafond de lignes de commentaire par dossier, vérifié avec les autres contrôles du dépôt : un dossier nettoyé descend à son nouveau compte, un dossier non touché garde le sien, et un plafond ne fait que baisser. S'il n'existe pas encore, le créer à partir des totaux de `comments.mjs`.

Terminé quand la vérification passe sur la branche et échoue avec un commentaire ajouté exprès dans le dossier nettoyé.
