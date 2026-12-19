using AbpApi.Data;
using AbpApi.Entities;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Domain.Repositories;

namespace AbpApi.Services.Cart;

public class CartAppService(
    CoreProcedures procedures,
    IReadOnlyRepository<Product> products,
    IReadOnlyRepository<TaxRate> taxRates) : AbpApiAppService, ICartAppService
{
    public async Task<CartDto> ReplaceAsync(ReplaceCartInput input)
    {
        var outcome = await procedures.SaveCartAsync(CurrentSession.Token, input.Lines);
        if (outcome != "ok")
        {
            throw AbpApiErrorCodes.FromOutcome(outcome);
        }

        var lines = await ReadLinesAsync(input.Lines);
        if (lines.Count != input.Lines.Count)
        {
            throw AbpApiErrorCodes.FromOutcome("product_unavailable");
        }

        var rates = await (await taxRates.GetQueryableAsync()).OrderBy(t => t.Position).ToListAsync(Cancellation.Token);
        return CartPricing.Price(lines, rates.Select(tax => (tax.Code, tax.Rate)), CurrentSession.Balance);
    }

    private async Task<List<CartLineDto>> ReadLinesAsync(List<CartLineInput> requested)
    {
        if (requested.Count == 0)
        {
            return [];
        }

        var catalogId = CurrentSession.CatalogId;
        var quantities = requested.ToDictionary(line => line.ProductId, line => line.Quantity);
        var productIds = quantities.Keys.ToList();
        var found = await (await products.GetQueryableAsync())
            .Where(p => p.CatalogId == catalogId && p.Lang == "fr" && productIds.Contains(p.ProductId))
            .OrderBy(p => p.ProductId)
            .Select(p => new { p.ProductId, p.Name, p.Price })
            .ToListAsync(Cancellation.Token);
        return found
            .Select(p => new CartLineDto(p.ProductId, p.Name, quantities[p.ProductId], p.Price, p.Price * quantities[p.ProductId]))
            .ToList();
    }
}
