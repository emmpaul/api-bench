# AbpApi

Solution ABP à une seule couche, réduite à l'API du contrat commun (`contract/README.md`). Elle se bâtit avec le SDK .NET seul, sans le CLI ABP ni Node.

En local, sur le port 5002, avec la base et le paiement de compose :

```sh
dotnet run --project AbpApi
```

Tests du calcul du panier et des entrées de l'achat :

```sh
dotnet test
```

Dans le conteneur, depuis la racine du dépôt :

```sh
docker compose -f compose.yaml -f apps/abp/compose.yaml up -d --build abp
```

| Dossier | Contenu |
| --- | --- |
| `AbpApi/AbpApiModule.cs` | le module : dépendances, réglages d'ABP, chaîne HTTP, choix du mode d'achat |
| `AbpApi/Controllers/` | routes et statuts du contrat |
| `AbpApi/Services/` | services applicatifs, un dossier par domaine ; achat et reprise dans `Orders/` |
| `AbpApi/Data/`, `AbpApi/Entities/` | `DbContext`, procédures de la porte SQL, vues |
| `AbpApi/Http/` | forme d'erreur, jeton, JSON, lecture stricte des entiers |
| `AbpApi/Localization/` | messages d'erreur en français et en anglais |

Choix, frictions et limites : `NOTES.md`.
