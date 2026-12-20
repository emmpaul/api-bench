# 0008. Outillage du banc

## Contexte

Les scripts doivent tourner sur un hôte qui n'a que Node, Docker et k6.

## Décision

- Les scripts parlent à SQL Server par `sqlcmd`, dans le conteneur : aucun pilote à installer sur l'hôte.
- Les encaissements sont importés avec un encaissement par ligne, parce que `sqlcmd` coupe les lignes trop longues au milieu du JSON.
- Le hook `scripts/hooks/jscpd.mjs` cherche le copier-coller dans l'app du fichier modifié, ou dans le code commun. Deux apps qui se ressemblent sont voulues : elles suivent le même contrat.

## Conséquence

Les valeurs lues par `sqlcmd` arrivent en chaînes ; chaque script les convertit.
