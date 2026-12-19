using System.ComponentModel.DataAnnotations;
using AbpApi.Services.Catalog;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AbpApi.Controllers;

public class CatalogController(ICatalogAppService catalog) : AbpApiController
{
    [HttpGet("/categories")]
    public Task<CategoryListDto> GetCategoriesAsync([FromQuery(Name = "")] LangInput input) =>
        catalog.GetCategoriesAsync(input);

    [Authorize]
    [HttpGet("/products")]
    public Task<ProductPageDto> GetProductsAsync([FromQuery(Name = "")] ProductListInput input) =>
        catalog.GetProductsAsync(input);

    [Authorize]
    [HttpGet("/products/{id}")]
    public Task<ProductDetailDto> GetProductAsync(
        [FromRoute, Range(1, int.MaxValue)] int id, [FromQuery(Name = "")] LangInput input) =>
        catalog.GetProductAsync(id, input);
}
