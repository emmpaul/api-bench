# api-bench

## Commentaires

Écris du code sans commentaire : le sens passe par les noms, les types et les tests. Une raison que le code ne peut pas dire (contrainte, bizarrerie d'un outil, compromis) s'écrit dans le document qui la porte :

- propre à un framework : `apps/<app>/NOTES.md` ;
- règle HTTP, SQL ou paiement : `contract/README.md` ;
- base commune : `database/README.md` ;
- raison d'un cas de test : son titre ou le message d'assertion ;
- autre décision : un ADR court, `docs/adr/NNNN-sujet.md`.

Si tu veux expliquer un contournement, corrige d'abord le code : nomme la constante, resserre le type, renomme la variable. Les directives d'outil (`@ts-expect-error`, `eslint-disable`, shebang) restent dans le code.

Quand tu modifies un fichier qui a déjà des commentaires, corrige ou retire ceux que ton changement rend faux et laisse les autres : le nettoyage d'un dossier passe par `/delete-comment`, que l'utilisateur lance lui-même et qui attend son accord avant de modifier le code.
