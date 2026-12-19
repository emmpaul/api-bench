# ABP : notes

ABP 10.7.0, solution à une couche, .NET 10, EF Core 10.0.11. Mesures et messages relevés sur la machine de développement. Les mentions « lu dans le code » viennent des sources d'ABP 10.7.0 et n'ont pas été mesurées.

## Accès à la base

- **Pilote** : `Microsoft.Data.SqlClient` 6.1.6, amené par `Volo.Abp.EntityFrameworkCore.SqlServer`. L'app ASP.NET Core a EF Core 10.0.16 et SqlClient 6.1.8 : les deux apps n'ont pas exactement le même pilote.
- **Vues** : trois entités ABP (`Entity`, avec `GetKeys`) sur `ToView(...)`, lues par `IReadOnlyRepository<T>`, donc sans suivi. Filtres, tri et pagination en LINQ. `lang` part bien en `nchar(2)` et les prix en `decimal(12,2)`.
- **Procédures** : `CoreProcedures`, par `IDbContextProvider` et `Database.SqlQuery<T>`. Chaque valeur interpolée devient un paramètre, en `nvarchar(4000)` pour les chaînes.
- **Décimaux** : `decimal` partout, rendu en chaîne par un `JsonConverter`, arrondi `MidpointRounding.AwayFromZero`.
- **Allers-retours SQL par requête**, relevés par événements étendus, `GetBalance` du jeton compris :

| Route | ABP | ASP.NET Core |
| --- | --- | --- |
| Liste de produits | 3 | 3 |
| Détail | 2 | 2 |
| Panier | 4, plus début et fin de transaction | 4 |
| Achat, mode hold | 4 | 4 |
| Achat, mode lock | 4, plus début et fin de transaction | 4, plus début et fin de transaction |
| Commande | 2 | 2 |
| Réservation | 2 | 2 |

La colonne ASP.NET Core vient de ses notes.

## Unité de travail

ABP ouvre une unité de travail par action de contrôleur, avec transaction sauf pour les `GET`. Une première suite de conformité a tourné avec ce réglage d'office : 81 réussis, 4 ratés. Trois routes ont donc `[UnitOfWork(isTransactional: false)]`.

| Route | Ce qui arrivait avec la transaction d'ABP |
| --- | --- |
| `POST /sessions` | Le refus est une exception, qui annulait aussi l'essai raté inscrit par `EnterCode`. Le onzième essai recevait `403` au lieu de `429`. |
| `POST /bookings` | `BookVoucher` annule la transaction quand il n'y a plus de code, donc celle d'ABP : `500` au lieu de `409`. |
| `POST /checkout` | Une transaction restait ouverte pendant le paiement en mode hold. Une lecture du catalogue par la même session a pris 1 393 ms, contre 40 ms sans elle (une mesure de chaque). Le paiement refusé a aussi donné `201` au lieu de `402` pendant cette suite ; la cause exacte n'a pas été isolée, l'échec a disparu avec la transaction. |

- L'attribut est sur le contrôleur. Placé sur le service seulement, il serait ignoré : l'unité de travail déjà ouverte l'emporte (lu dans le code).
- `PUT /cart` garde la transaction d'ABP. Si un produit disparaît entre l'enregistrement et la lecture, le panier est annulé avec le `422`.
- **Mode hold**, vérifié avec 30 puis 60 paiements en attente : aucune transaction ouverte, et une lecture du catalogue répond en 24 ms et 8 ms.
- **Mode lock** : `IUnitOfWorkManager.Begin(requiresNew: true, isTransactional: true)`, une transaction et une connexion, paiement compris. Quitter sans `CompleteAsync` annule.
- **Isolation** : `READ COMMITTED` dans les deux modes, lu dans `sys.dm_exec_sessions`. ABP n'impose pas de niveau.

## Processus, threads, connexions

- Un processus, réserve de threads de .NET, aucun réglage. Deux processeurs vus dans le conteneur.
- Au repos : 18 threads, environ 170 Mo de mémoire résidente. Après une suite complète : 22 threads, environ 280 Mo. Après des rafales de 200 requêtes : 24 threads, environ 320 Mo.
- Démarrage mesuré par la campagne : 1,1 à 1,3 s, contre 0,5 à 1,0 s pour ASP.NET Core. Une première campagne a donné 2,6 s une fois.
- `CORE_DB_POOL` devient `Max Pool Size`. Un processus, une chaîne de connexion : c'est le plafond de toute l'app, reprise comprise. Vérifié avec 200 lectures simultanées, cinq fois de suite : 20 connexions au plus, 1 000 réponses `200`.
- Au-delà de 15 s d'attente d'une connexion libre, le pilote lève une erreur, donc `500`. Réglage non touché, cas non provoqué.
- `docker stop` : arrêt en moins d'une seconde, code 0. Après `docker kill` puis `docker start`, l'app répond de nouveau seule.

## Fourni d'office

- Modules, injection par convention (`ITransientDependency`, services applicatifs), Autofac.
- Validation des entrées par attributs et `IValidatableObject`.
- Exceptions métier : un code, un statut par code (`AbpExceptionHttpStatusCodeOptions`), un message traduit selon `Accept-Language`, en français et en anglais.
- Unité de travail et dépôts.
- Cache typé, `IDistributedCache<T>`, en mémoire.
- Tâche périodique, `AsyncPeriodicBackgroundWorkerBase` : les tours ne se chevauchent pas et une exception n'arrête pas l'app. Les 5 secondes se comptent après la fin du tour précédent. Cinq commandes en attente ont été reprises environ 18 s après leur création ; `ListOpenOrders` ne les rend qu'après 15 s.
- Identifiant de corrélation et en-têtes de sécurité sur chaque réponse (`X-Correlation-Id`, `X-Frame-Options`, etc.), gardés.

## Ajouté

- Des contrôleurs fins devant les services applicatifs : les contrôleurs automatiques d'ABP ont le préfixe `/api/app` et ne peuvent pas choisir `200`, `201` ou `202` selon le résultat.
- `ApiExceptionFilter`, dérivé de `AbpExceptionFilter`, pour la forme d'erreur du contrat et `Retry-After`.
- Un `AuthenticationHandler` qui appelle `GetBalance`. La session passe par l'utilisateur courant d'ABP (`ICurrentPrincipalAccessor`).
- Un JSON strict. ABP accepte les virgules finales et les commentaires ; les réglages web acceptent `"2"` pour un entier.
- Un lecteur d'entiers pour l'URL, les prix de filtre lus en chaîne, `ConvertEmptyStringToNull = false`, la recherche d'une ligne `null` dans le panier et `[FromQuery(Name = "")]`, pour les mêmes raisons que dans l'app ASP.NET Core.
- `Cancellation.Use(CancellationToken.None)` autour de l'achat. ABP annule tout quand le client raccroche, fin de transaction comprise. Essai en mode lock, client parti après 1 s : sans cette ligne, le paiement est encaissé et il n'y a pas de commande ; avec elle, une commande confirmée et un encaissement.

## Raisons des choix dans le code

**HTTP et entrées**

- `AbpApiErrorCodes` : le contrat montre la partie du code après « : ». Le préfixe `AbpApi` relie chaque code à son message dans `Localization/AbpApi`.
- Un refus du contrat est une `BusinessException`. Une réponse inattendue d'une procédure est une `AbpException`, donc `500`.
- `UseExceptionHandler` traite ce qui échappe au filtre de MVC, dont l'authentification. `UseStatusCodePages` donne un corps aux erreurs du routage et de MVC qui n'en ont pas.
- `PostConfigure<JsonOptions>` et non `Configure` : ABP ajoute ses propres réglages JSON dans un `Configure`, il faut passer après lui.
- `StrictIntegerBinder` : le convertisseur de MVC lit `category=` comme un paramètre absent et `0x10` comme 16.
- `[FromQuery(Name = "")]` : sinon un paramètre inconnu `input=...` serait pris pour le préfixe de l'objet.
- `/products/{id}` n'a pas de contrainte `:int` : un identifiant mal formé doit donner `400`, pas `404`.
- `SessionAuthenticationHandler` s'arrête sur les routes publiques, pour ne pas toucher la base. L'autorisation passe avant la lecture du corps : un mauvais jeton donne `401` même si le corps est invalide.
- `[Length]` en plus du motif sur `attemptKey` et les prix : `[RegularExpression]` accepte une chaîne vide.
- `required` sur les entiers du panier : absents du JSON, ils vaudraient 0.

**Base et cache**

- `CoreProcedures` a des méthodes virtuelles pour que l'intercepteur d'ABP ouvre une unité de travail quand il n'y en a pas, dans l'authentification et la reprise. Elle est sans transaction : chaque procédure gère la sienne.
- Un `EXEC` ne se compose pas en SQL : il faut lire la liste, puis en prendre l'élément.
- `ProcedureRows` : les colonnes autres que `outcome` sont nulles quand la procédure refuse.
- `GetReceipt` rend une rangée par ligne de commande, avec l'en-tête répété sur chacune.
- `expires_at` est un `datetime2` sans fuseau, écrit en UTC par la base.
- Le décalage de pagination est calculé en `long`, car `page` va jusqu'à 2147483647.
- Dans la clé de cache, la recherche libre est en dernier : elle peut contenir le séparateur.

**Achat**

- Le statut vient du reçu, relu après le paiement ou le rejeu : il a pu changer entre-temps.
- `PaymentClient` ne fait aucun appel quand la carte couvre tout. Sans réponse claire au `POST`, il demande au service ce qu'il a enregistré.
- `HttpClient` signale un délai dépassé par une `TaskCanceledException` qui contient une `TimeoutException` ; une annulation demandée n'est pas traitée comme un paiement injoignable.
- `not_pending` est accepté en mode hold : la reprise a tranché la commande la première, et le reçu donne le vrai statut.
- La reprise arrête son tour dès que le paiement est injoignable : les autres commandes échoueraient aussi.
- Mode lock : sans preuve d'encaissement, la commande est refusée.

## Fonctions d'ABP désactivées

- **Transaction d'office** sur trois routes : voir plus haut.
- **Journal d'audit** : aucune base où l'écrire, aucun utilisateur à y inscrire, et les paramètres notés contiendraient les codes des cartes.
- **Journal des refus** : ABP note chaque exception métier ou de validation en avertissement, ce qui ferait une ligne par refus.
- **Vérification de `wwwroot/libs`** : il n'y a pas de page web.

## Retiré du gabarit

- Modules Account, Identity, OpenIddict, Permission, Tenant, Feature et Setting Management, AuditLogging, BackgroundJobs, BlobStoring, thème LeptonX Lite, Swagger, HealthChecks et leur UI, Mapperly, ABP Studio.
- Leurs fichiers : `Migrations/`, migration et données de départ, `HealthChecks/`, `Permissions/`, `ObjectMapping/`, `wwwroot/`, paquets Node, `HomeController`, 19 des 21 langues, `etc/build`, `etc/docker`, `etc/scripts`.
- La connexion à `bench_abp` : plus rien ne l'utilise.
- `AddAppSettingsSecretsJson` : il n'y a pas de fichier `appsettings.secrets.json`.

Il reste 53 paquets `Volo.*`, dépendances indirectes comprises. Image : 352 Mo, contre 345 Mo pour ASP.NET Core.

## Frictions rencontrées

- Réservation sans code restant, dans la transaction d'ABP : `Transaction count after EXECUTE indicates a mismatching number of BEGIN and COMMIT statements. Previous count = 1, current count = 0.`
- `error CS0246: The type or namespace name 'AbpMvcLibsOptions' could not be found` : la classe est dans `Volo.Abp.AspNetCore.Mvc.Libs`.
- Un client qui raccroche pendant une lecture produit une `SqlException` de numéro 0 ou 3980, parfois enveloppée par EF Core dans `An exception has been raised that is likely due to a transient failure.` Le filtre les reconnaît et ne les note pas. Après correction, 3 000 lectures abandonnées n'ont laissé aucune ligne au journal.
- Deux avertissements de la protection des données à chaque démarrage, laissés tels quels, comme dans l'app ASP.NET Core : `Storing keys in a directory '/home/app/.aspnet/DataProtection-Keys' that may not be persisted outside of the container.` et `No XML encryptor configured.`
- Hors conteneur, sur macOS 27.0.1 avec .NET 10.0.16, l'app reste bloquée au démarrage sans rien écrire. Un programme de dix lignes qui lit un fichier JSON avec `reloadOnChange: true` bloque aussi : ABP n'est pas en cause. Contournement : `DOTNET_hostBuilder__reloadConfigOnChange=false`. Le conteneur n'est pas touché.

## Contournements prévus d'avance

Connus par la lecture du code d'ABP ; les erreurs n'ont pas été provoquées.

- Pas de `[ApiController]` : il répondrait avant la validation d'ABP. `[FromBody]` est donc écrit partout.
- La validation et le filtre d'exceptions d'ABP ne s'appliquent qu'aux actions qui déclarent un type de résultat : `ActionResult<T>` ou `T`, pas `IActionResult`.
- La validation d'ABP lit les attributs des propriétés, pas ceux des paramètres d'un `record` : les entrées sont des classes.

## Limites

- **Cache** : `GetOrAddAsync` a un seul verrou par type d'objet, toutes clés confondues (lu dans le code). Les lectures de pages absentes passent donc une à la fois. Pour 100 pages distinctes demandées ensemble : 470 à 1 060 ms quand elles sont absentes, 70 à 115 ms ensuite, et 160 à 250 ms sans cache du tout. ABP offre aussi `IHybridCache<T>`, non essayé.
- **Paniers simultanés sur une même session** : `SaveCart` finit parfois en interblocage (`Transaction (Process ID 94) was deadlocked on lock resources with another process`), donc `500`. Avec 200 `PUT /cart` simultanés, cinq fois de suite : 131 et 143 échecs sur 1 000 avec la transaction d'ABP, 9, 49 et 167 sans elle, 21 et 85 pour ASP.NET Core. L'écart entre deux essais est trop grand pour dire si la transaction d'ABP aggrave le cas. Avec 100 sessions distinctes : aucun échec sur 1 000.
- **Coût par appel** : intercepteurs (unité de travail, validation, audit, fonctions globales) sur chaque service applicatif, `DbContext` créé sans réserve. Non mesuré séparément.
- `Retry-After` vaut toujours 60 : `EnterCode` ne dit pas combien de temps attendre.
- Mode lock : si le paiement est injoignable, la commande est refusée, comme dans l'app ASP.NET Core. Après un arrêt brutal, des encaissements restent sans commande (3 dans la dernière campagne) ; ce mode n'a pas de reprise.
