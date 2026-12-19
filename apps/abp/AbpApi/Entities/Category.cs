using Volo.Abp.Domain.Entities;

namespace AbpApi.Entities;

public class Category : Entity
{
    public string Lang { get; private set; } = "";
    public int CategoryId { get; private set; }
    public string Name { get; private set; } = "";

    public override object[] GetKeys() => [Lang, CategoryId];
}
