# 0007. Service de paiement simulé

## Contexte

Le service doit tenir la charge, rendre la même issue à deux envois simultanés et ne pas créer de faux délais dépassés.

## Décision

- L'issue est enregistrée de façon synchrone, avant toute attente : deux envois simultanés du même numéro ne peuvent pas tirer deux issues.
- Les montants restent des chaînes du début à la fin.
- `GET /charges` exporte par lots, pour ne pas bloquer les paiements en cours.
- Le délai des connexions gardées ouvertes est plus long que celui des clients. Sinon le service ferme une connexion au moment où l'app la réutilise, et l'`ECONNRESET` passe pour un délai dépassé.
- Le service écoute lui-même les signaux d'arrêt. Node est le processus 1 du conteneur : `docker stop` attendrait 10 s sans cela.

## Conséquence

Tout est en mémoire : redémarrer le service efface les encaissements.
