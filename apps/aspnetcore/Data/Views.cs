namespace AspNetCoreApi.Data;

public sealed class Product
{
    public int CatalogId { get; init; }
    public required string Lang { get; init; }
    public int ProductId { get; init; }
    public required string Name { get; init; }
    public required string Description { get; init; }
    public int CategoryId { get; init; }
    public int RegionId { get; init; }
    public required string Supplier { get; init; }
    public decimal Price { get; init; }
}

public sealed class Category
{
    public required string Lang { get; init; }
    public int CategoryId { get; init; }
    public required string Name { get; init; }
}

public sealed class TaxRate
{
    public required string Code { get; init; }
    public decimal Rate { get; init; }
    public int Position { get; init; }
}
