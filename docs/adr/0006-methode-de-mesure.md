# 0006. Méthode de mesure

## Contexte

k6, les apps et SQL Server partagent la même machine. Une mesure doit montrer la rupture, sans que le démarrage ou l'ordre des apps la fausse.

## Décision

**Charge HTTP**

- Le catalogue reçoit un nombre fixe de requêtes par seconde, par paliers. Les seuils regardent chaque palier à part : une moyenne sur tout le test cacherait la rupture.
- Une lecture abandonne après 5 s et compte comme une erreur. L'écart entre deux paliers est plus long que ce délai, donc aucune requête lente ne disparaît des résultats.
- `PRICE_SORT=off` retire le tri par prix. On voit alors ce que A et B tiennent quand la fonction de prix ne s'exécute que sur la page affichée.
- Le parcours fait 80 % de navigation. `BUY_SHARE` règle la part des achats et `CARD_POOL` le nombre de cartes. Le test de la caisse les porte à 18 % et à 20 cartes ; avec les valeurs de départ, les achats ne se croisent presque jamais.
- `GUESS=1` ajoute un robot qui essaie des codes au hasard. Il n'a que cinq clés de client : la limite doit l'arrêter presque tout de suite.

**Arrêt brutal**

- Après une erreur réseau, le client renvoie la même clé de tentative, comme une page qui se recharge.
- Chaque achat a sa session : deux achats sur la même se videraient le panier l'un à l'autre.
- Le panier est renvoyé tant qu'il n'est pas enregistré, parce que l'app peut être morte à cet instant. Sans panier, l'achat ne testerait rien.

**Campagne**

- Un préchauffage précède les mesures : compilation à la volée, réserves de connexions, plans d'exécution, pages en mémoire.
- L'ordre des apps tourne d'un passage à l'autre : aucune n'est toujours mesurée en premier.
- Le temps SQL vient du Query Store. Les requêtes du banc (schéma `bench`, vues `sys`) sont exclues. Comparé au temps HTTP total, il répond à la question 5.

**SQL direct**

- `bench.RunWorkload` rejoue les requêtes que les apps envoient par leur ORM. Les paramètres changent à chaque appel, et leur tirage n'est pas chronométré.
- Pour la réservation, la session est créée à la main : seul `BookVoucher` est mesuré.
- La caisse simulée abandonne après 5 s d'attente, comme une vraie caisse devant un client.

## Conséquence

Les chiffres comparent des options entre elles. Ils ne prédisent pas une production.
