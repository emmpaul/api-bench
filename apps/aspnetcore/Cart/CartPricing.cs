using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;

namespace AspNetCoreApi.Cart;

public static class CartPricing
{
    /// <summary>Calcule les montants du panier. Chaque taxe est arrondie une seule fois, sur le sous-total.</summary>
    public static CartResponse Price(IReadOnlyList<CartLine> lines, IReadOnlyList<TaxRate> rates, decimal balance)
    {
        var subtotal = lines.Sum(line => line.LineTotal);
        var taxes = rates
            .Select(tax => new Tax(tax.Code, tax.Rate, Math.Round(subtotal * tax.Rate, 2, MidpointRounding.AwayFromZero)))
            .ToList();
        var total = subtotal + taxes.Sum(tax => tax.Amount);
        var giftAmount = Math.Min(balance, total);
        return new CartResponse(lines, subtotal, taxes, total, balance, giftAmount, total - giftAmount);
    }
}
