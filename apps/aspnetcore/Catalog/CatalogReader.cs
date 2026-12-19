using System.Globalization;
using AspNetCoreApi.Configuration;
using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace AspNetCoreApi.Catalog;

/// <summary>Lecture du catalogue, derrière le cache mémoire quand CATALOG_CACHE_SECONDS est positif.</summary>
public sealed class CatalogReader(AppDbContext db, IMemoryCache cache, IOptions<CatalogOptions> options)
{
    private readonly TimeSpan _lifetime = TimeSpan.FromSeconds(options.Value.CacheSeconds);

    public Task<CategoryList> ListCategoriesAsync(string lang, CancellationToken cancellationToken) =>
        CachedAsync(("categories", lang), async () => new CategoryList(
            await db.Categories
                .Where(c => c.Lang == lang)
                .OrderBy(c => c.CategoryId)
                .Select(c => new CategoryItem(c.CategoryId, c.Name))
                .ToListAsync(cancellationToken)));

    // ProductQuery est un record : deux filtres égaux donnent la même clé, langue comprise.
    public Task<ProductPage> ListProductsAsync(int catalogId, ProductQuery query, CancellationToken cancellationToken) =>
        CachedAsync(("products", catalogId, query), () => LoadPageAsync(catalogId, query, cancellationToken));

    public Task<ProductDetail?> FindProductAsync(int catalogId, int productId, string lang, CancellationToken cancellationToken) =>
        CachedAsync(("product", catalogId, productId, lang), () => db.Products
            .Where(p => p.CatalogId == catalogId && p.Lang == lang && p.ProductId == productId)
            .Select(p => new ProductDetail(p.ProductId, p.Name, p.Description, p.CategoryId, p.RegionId, p.Supplier, p.Price))
            .SingleOrDefaultAsync(cancellationToken));

    private async Task<ProductPage> LoadPageAsync(int catalogId, ProductQuery query, CancellationToken cancellationToken)
    {
        var products = db.Products.Where(p => p.CatalogId == catalogId && p.Lang == query.Lang);
        if (query.Category is { } category)
        {
            products = products.Where(p => p.CategoryId == category);
        }

        if (query.Region is { } region)
        {
            products = products.Where(p => p.RegionId == region);
        }

        if (query.MinPrice is not null)
        {
            var minPrice = ParsePrice(query.MinPrice);
            products = products.Where(p => p.Price >= minPrice);
        }

        if (query.MaxPrice is not null)
        {
            var maxPrice = ParsePrice(query.MaxPrice);
            products = products.Where(p => p.Price <= maxPrice);
        }

        if (query.Q is { } text)
        {
            // EF Core échappe lui-même %, _ et [ dans le motif LIKE.
            products = products.Where(p => p.Name.Contains(text));
        }

        var total = await products.CountAsync(cancellationToken);
        // Calculé en long : la page peut aller jusqu'à 2147483647.
        var offset = (query.Page - 1L) * query.PageSize;
        if (offset >= total)
        {
            return new ProductPage([], query.Page, query.PageSize, total);
        }

        var sorted = query.Sort switch
        {
            "price" => products.OrderBy(p => p.Price),
            "-price" => products.OrderByDescending(p => p.Price),
            _ => products.OrderBy(p => p.Name),
        };
        var items = await sorted
            .ThenBy(p => p.ProductId)
            .Skip((int)offset)
            .Take(query.PageSize)
            .Select(p => new ProductItem(p.ProductId, p.Name, p.CategoryId, p.RegionId, p.Supplier, p.Price))
            .ToListAsync(cancellationToken);
        return new ProductPage(items, query.Page, query.PageSize, total);
    }

    private static decimal ParsePrice(string price) =>
        decimal.Parse(price, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture);

    private Task<T> CachedAsync<T>(object key, Func<Task<T>> load)
    {
        if (_lifetime <= TimeSpan.Zero)
        {
            return load();
        }

        return cache.GetOrCreateAsync(key, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = _lifetime;
            entry.Size = 1;
            return load();
        })!;
    }
}
