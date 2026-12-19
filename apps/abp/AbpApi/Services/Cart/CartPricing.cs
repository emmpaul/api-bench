namespace AbpApi.Services.Cart;

public static class CartPricing
{
    public static CartDto Price(
        IReadOnlyList<CartLineDto> lines, IEnumerable<(string Code, decimal Rate)> rates, decimal balance)
    {
        var subtotal = lines.Sum(line => line.LineTotal);
        var taxes = rates
            .Select(tax => new TaxDto(tax.Code, tax.Rate, Math.Round(subtotal * tax.Rate, 2, MidpointRounding.AwayFromZero)))
            .ToList();
        var total = subtotal + taxes.Sum(tax => tax.Amount);
        var giftAmount = Math.Min(balance, total);
        return new CartDto(lines, subtotal, taxes, total, balance, giftAmount, total - giftAmount);
    }
}
