using System.Globalization;
using AbpApi.Configuration;
using AbpApi.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Options;
using Volo.Abp;
using Volo.Abp.Caching;
using Volo.Abp.Domain.Repositories;

namespace AbpApi.Services.Catalog;

public class CatalogAppService(
    IReadOnlyRepository<Product> products,
    IReadOnlyRepository<Category> categories,
    IOptions<CatalogOptions> options) : AbpApiAppService, ICatalogAppService
{
    private readonly TimeSpan _lifetime = TimeSpan.FromSeconds(options.Value.CacheSeconds);

    public Task<CategoryListDto> GetCategoriesAsync(LangInput input) =>
        CachedAsync(input.Lang, async () => new CategoryListDto(
            await (await categories.GetQueryableAsync())
                .Where(c => c.Lang == input.Lang)
                .OrderBy(c => c.CategoryId)
                .Select(c => new CategoryDto(c.CategoryId, c.Name))
                .ToListAsync(Cancellation.Token)));

    public Task<ProductPageDto> GetProductsAsync(ProductListInput input)
    {
        var catalogId = CurrentSession.CatalogId;
        return CachedAsync($"{catalogId}:{input.ToCacheKey()}", () => LoadPageAsync(catalogId, input));
    }

    public Task<ProductDetailDto> GetProductAsync(int id, LangInput input)
    {
        var catalogId = CurrentSession.CatalogId;
        return CachedAsync($"{catalogId}:{id}:{input.Lang}", async () =>
            await (await products.GetQueryableAsync())
                .Where(p => p.CatalogId == catalogId && p.Lang == input.Lang && p.ProductId == id)
                .Select(p => new ProductDetailDto(p.ProductId, p.Name, p.Description, p.CategoryId, p.RegionId, p.Supplier, p.Price))
                .SingleOrDefaultAsync(Cancellation.Token)
            ?? throw new BusinessException(AbpApiErrorCodes.ProductNotFound));
    }

    private async Task<ProductPageDto> LoadPageAsync(int catalogId, ProductListInput input)
    {
        var query = (await products.GetQueryableAsync())
            .Where(p => p.CatalogId == catalogId && p.Lang == input.Lang)
            .WhereIf(input.Category != null, p => p.CategoryId == input.Category)
            .WhereIf(input.Region != null, p => p.RegionId == input.Region);
        if (input.MinPrice != null)
        {
            var minPrice = ParsePrice(input.MinPrice);
            query = query.Where(p => p.Price >= minPrice);
        }

        if (input.MaxPrice != null)
        {
            var maxPrice = ParsePrice(input.MaxPrice);
            query = query.Where(p => p.Price <= maxPrice);
        }

        if (input.Q is { } text)
        {
            query = query.Where(p => p.Name.Contains(text));
        }

        var total = await query.CountAsync(Cancellation.Token);
        var offset = (input.Page - 1L) * input.PageSize;
        if (offset >= total)
        {
            return new ProductPageDto([], input.Page, input.PageSize, total);
        }

        var sorted = input.Sort switch
        {
            "price" => query.OrderBy(p => p.Price),
            "-price" => query.OrderByDescending(p => p.Price),
            _ => query.OrderBy(p => p.Name),
        };
        var items = await sorted
            .ThenBy(p => p.ProductId)
            .PageBy((int)offset, input.PageSize)
            .Select(p => new ProductDto(p.ProductId, p.Name, p.CategoryId, p.RegionId, p.Supplier, p.Price))
            .ToListAsync(Cancellation.Token);
        return new ProductPageDto(items, input.Page, input.PageSize, total);
    }

    private static decimal ParsePrice(string price) =>
        decimal.Parse(price, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture);

    private async Task<T> CachedAsync<T>(string key, Func<Task<T>> load)
        where T : class
    {
        if (_lifetime <= TimeSpan.Zero)
        {
            return await load();
        }

        var cache = LazyServiceProvider.LazyGetRequiredService<IDistributedCache<T>>();
        var item = await cache.GetOrAddAsync(
            key, load, () => new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = _lifetime });
        return item!;
    }
}
