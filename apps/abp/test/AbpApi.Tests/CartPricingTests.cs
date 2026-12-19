using System.Globalization;
using System.Text.Json;
using AbpApi.Services.Cart;
using Xunit;

namespace AbpApi.Tests;

public class CartPricingTests
{
    private static readonly (string Code, decimal Rate)[] Rates = [("T1", 0.06000m), ("T2", 0.08875m)];

    private static readonly List<PricingCase> Cases = LoadCases();

    public static TheoryData<string> CaseNames => new(Cases.Select(pricing => pricing.Name));

    [Fact]
    public void Tous_les_cas_du_contrat_sont_lus() => Assert.Equal(13, Cases.Count);

    [Theory]
    [MemberData(nameof(CaseNames))]
    public void Montants_du_contrat(string name)
    {
        var expected = Cases.Single(pricing => pricing.Name == name);
        var lines = expected.Lines
            .Select(line => new CartLineDto(line.ProductId, "", line.Quantity, Money(line.UnitPrice), Money(line.LineTotal)))
            .ToList();

        var cart = CartPricing.Price(lines, Rates, balance: 0m);

        Assert.Equal(Money(expected.Subtotal), cart.Subtotal);
        Assert.Equal([Money(expected.Tax1), Money(expected.Tax2)], cart.Taxes.Select(tax => tax.Amount));
        Assert.Equal(Money(expected.Total), cart.Total);
        Assert.Equal(Money(expected.Total), cart.CreditAmount);
    }

    [Theory]
    [InlineData("50.00", "13.79", "0.00")]
    [InlineData("10.00", "10.00", "3.79")]
    public void Le_solde_paie_d_abord(string balance, string giftAmount, string creditAmount)
    {
        var cart = CartPricing.Price([new CartLineDto(1, "", 1, 12.00m, 12.00m)], Rates, Money(balance));

        Assert.Equal(Money(giftAmount), cart.GiftAmount);
        Assert.Equal(Money(creditAmount), cart.CreditAmount);
    }

    private static decimal Money(string amount) => decimal.Parse(amount, CultureInfo.InvariantCulture);

    private static List<PricingCase> LoadCases()
    {
        var json = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "pricing-cases.json"));
        return JsonSerializer.Deserialize<PricingFile>(json, JsonSerializerOptions.Web)!.Cases;
    }

    private record PricingFile(List<PricingCase> Cases);

    private record PricingCase(
        string Name, List<PricingLine> Lines, string Subtotal, string Tax1, string Tax2, string Total);

    private record PricingLine(int ProductId, int Quantity, string UnitPrice, string LineTotal);
}
