using Volo.Abp.Domain.Entities;

namespace AbpApi.Entities;

public class Product : Entity
{
    public int CatalogId { get; private set; }
    public string Lang { get; private set; } = "";
    public int ProductId { get; private set; }
    public string Name { get; private set; } = "";
    public string Description { get; private set; } = "";
    public int CategoryId { get; private set; }
    public int RegionId { get; private set; }
    public string Supplier { get; private set; } = "";
    public decimal Price { get; private set; }

    public override object[] GetKeys() => [CatalogId, Lang, ProductId];
}
