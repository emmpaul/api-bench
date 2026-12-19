using Volo.Abp.Application.Services;

namespace AbpApi.Services.Catalog;

public interface ICatalogAppService : IApplicationService
{
    Task<CategoryListDto> GetCategoriesAsync(LangInput input);

    Task<ProductPageDto> GetProductsAsync(ProductListInput input);

    Task<ProductDetailDto> GetProductAsync(int id, LangInput input);
}
