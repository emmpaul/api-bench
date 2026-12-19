using System.ComponentModel.DataAnnotations;
using AspNetCoreApi.Catalog;
using AspNetCoreApi.Contracts;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AspNetCoreApi.Controllers;

// Name = "" : sans cela, MVC prendrait un paramètre inconnu « query=… » pour le préfixe de l'objet.
[ApiController]
public sealed class CatalogController(CatalogReader catalog) : ControllerBase
{
    [HttpGet("/categories")]
    public Task<CategoryList> ListCategories([FromQuery(Name = "")] LangQuery query, CancellationToken cancellationToken) =>
        catalog.ListCategoriesAsync(query.Lang, cancellationToken);

    [Authorize]
    [HttpGet("/products")]
    public Task<ProductPage> ListProducts([FromQuery(Name = "")] ProductQuery query, CancellationToken cancellationToken) =>
        catalog.ListProductsAsync(HttpContext.GetSession().CatalogId, query, cancellationToken);

    // Pas de contrainte {id:int} : un identifiant mal formé doit donner 400, pas 404.
    [Authorize]
    [HttpGet("/products/{id}")]
    public async Task<ActionResult<ProductDetail>> GetProduct(
        [Range(1, int.MaxValue)] int id, [FromQuery(Name = "")] LangQuery query, CancellationToken cancellationToken)
    {
        var product = await catalog.FindProductAsync(HttpContext.GetSession().CatalogId, id, query.Lang, cancellationToken);
        return product is null
            ? ApiError.Result(StatusCodes.Status404NotFound, "product_not_found", "Produit inconnu.")
            : product;
    }
}
