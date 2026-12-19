using Volo.Abp.Domain.Entities;

namespace AbpApi.Entities;

public class TaxRate : Entity
{
    public string Code { get; private set; } = "";
    public decimal Rate { get; private set; }
    public int Position { get; private set; }

    public override object[] GetKeys() => [Code];
}
