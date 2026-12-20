# ASP.NET Core : notes

.NET 10, contrôleurs MVC, EF Core 10.0.16. Mesures et messages relevés sur la variante B de la base.

## Accès à la base

- **Pilote** : `Microsoft.Data.SqlClient`, amené par `Microsoft.EntityFrameworkCore.SqlServer`, seul paquet NuGet de l'app. Connexion chiffrée (réglage par défaut du pilote), certificat non vérifié.
- **Vues** : trois entités sans clé (`HasNoKey().ToView(...)`), donc jamais suivies. Filtres, tri et pagination en LINQ, tout est paramétré. EF Core échappe lui-même `%`, `_` et `[` dans `Contains`.
- **Procédures** : `Database.SqlQuery<T>($"EXEC app.X @p = {valeur}")`. Chaque valeur interpolée devient un paramètre. `T` est une classe simple, sans déclaration dans le modèle ; `[Column]` donne le nom de la colonne.
- **Transactions** : `BeginTransactionAsync`, en mode lock seulement. Les `SqlQuery` du même `DbContext` y entrent d'office. Quitter sans `CommitAsync` annule.
- **Décimaux** : `decimal` partout, rendu en chaîne par un `JsonConverter`. `Math.Round` arrondit au pair par défaut : `MidpointRounding.AwayFromZero` est obligatoire.
- **Allers-retours SQL par requête**, `GetBalance` du jeton compris : liste 3 (2 si la page est après la fin), détail 2, panier 4 (3 s'il est vide), achat 4, commande 2, réservation 2. En mode lock s'ajoutent l'ouverture et la fin de la transaction.

## Processus, threads, connexions

- Un processus, réserve de threads de .NET, aucun réglage. Deux processeurs vus dans le conteneur. GC serveur, choisi d'office par le SDK web.
- Juste après quelques requêtes : 19 threads, environ 170 Mo de mémoire résidente. Après une suite complète : 31 threads, environ 210 Mo.
- `CORE_DB_POOL` devient `Max Pool Size`. Un seul processus et une seule chaîne de connexion : c'est le plafond de toute l'app, reprise comprise. Vérifié avec 200 requêtes simultanées : 20 connexions, 200 réponses `200`.
- En mode hold, aucune connexion n'est gardée pendant le paiement. En mode lock, chaque achat en garde une.
- Réglage non touché : au-delà de 15 s d'attente d'une connexion libre, le pilote lève une erreur, donc `500`.

## Fourni d'office

- Injection de dépendances, options typées vérifiées au démarrage, lecture des variables d'environnement.
- Validation par attributs, et `400` automatique avant l'action (`[ApiController]`).
- L'autorisation passe avant la lecture du corps : le `401` avant le `400` ne demande rien de plus.
- `IHttpClientFactory` avec délai, `BackgroundService` pour la reprise, `IMemoryCache` pour le catalogue.
- `DateOnly` en JSON n'accepte que `AAAA-MM-JJ`.

## Ajouté

- Un `AuthenticationHandler` qui appelle `GetBalance`.
- La forme d'erreur du contrat, à la place de `ProblemDetails` : réponse de validation, erreurs sans corps, erreurs non prévues.
- `JsonNumberHandling.Strict` : les réglages web acceptent `"2"` pour un entier.
- Un lecteur d'entiers pour l'URL : celui de MVC lit `category=` comme un paramètre absent et `0x10` comme 16.
- Les prix de filtre lus en chaîne avec une expression régulière : le lecteur de décimaux de MVC accepte `1e2` et `1,50`.
- `ConvertEmptyStringToNull = false` sur les filtres en texte : sinon `q=` vaut un paramètre absent.
- La recherche d'une ligne `null` dans `lines` : ni le JSON ni la validation ne la refusent.
- `[FromQuery(Name = "")]` sur l'objet des filtres : sinon un paramètre inconnu qui porte le nom de l'argument (`query=...`) ferait ignorer tous les autres.

## Frictions rencontrées

- `GetRequiredFeature` introuvable sans `using Microsoft.AspNetCore.Http.Features` : `error CS1061: 'IFeatureCollection' does not contain a definition for 'GetRequiredFeature'`.
- `AddAuthentication` démarre la protection des données, inutile ici. Deux avertissements à chaque démarrage, laissés tels quels : `Storing keys in a directory '/home/app/.aspnet/DataProtection-Keys' that may not be persisted outside of the container.` et `No XML encryptor configured.`
- Un client qui raccroche pendant une lecture produit une `SqlException`, pas une `OperationCanceledException`, et le cadre la note comme une panne : `A severe error occurred on the current command.  The results, if any, should be discarded. Operation cancelled by user.` Réglé par `SuppressDiagnosticsCallback`, nouveau dans .NET 10.

## Contournements prévus d'avance

Connus avant d'écrire le code ; les messages d'erreur n'ont pas été provoqués.

- Un `EXEC` ne se compose pas : `SingleAsync` est refusé sur `SqlQuery`, il faut lire la liste puis en prendre l'élément.
- `datetime2` arrive sans fuseau : `expiresAt` est construit en UTC à la main.
- Le schéma d'authentification par défaut s'exécute sur toutes les routes. Le gestionnaire s'arrête tout de suite sur les routes publiques, pour ne pas toucher la base.
- Une exception qui sort d'un `BackgroundService` arrête l'app : la reprise les attrape et les note.
- L'achat ignore l'annulation de la requête : un client qui raccroche n'interrompt pas une commande peut-être déjà encaissée. Vérifié dans les deux modes : une commande, un encaissement.

## Raisons des choix dans le code

- `ProductQuery` est un `record` : deux filtres égaux, langue comprise, donnent la même clé de cache.
- Le décalage de pagination est calculé en `long`, car `page` va jusqu'à 2147483647.
- `/products/{id}` n'a pas de contrainte `:int` : un identifiant mal formé doit donner `400`, pas `404`.
- Une propriété non annulable d'une entrée est obligatoire : MVC ajoute lui-même la règle `Required`.
- `PUT /cart` peut répondre `422` après l'enregistrement : un produit a pu être retiré entre l'écriture du panier et sa lecture.
- `HttpClient` signale un délai dépassé par une `TaskCanceledException` qui contient une `TimeoutException`. Une annulation demandée n'a pas cette cause et n'est pas prise pour un paiement injoignable.

## Limites

- `IMemoryCache` ne regroupe pas les lectures simultanées d'une même clé absente. `HybridCache` le fait, mais demande un paquet de plus. Le cache est borné à 5 000 entrées, parce que `q` est libre.
- `Retry-After` vaut toujours 60 : `EnterCode` ne dit pas combien de temps attendre.
- Mode lock : si le paiement est injoignable, même au `GET`, la commande est refusée. Le contrat ne tranche que le cas « introuvable ».
- La connexion à `bench_aspnetcore` et le paquet `Microsoft.AspNetCore.OpenApi` du gabarit ont été retirés : ils ne servaient plus.
