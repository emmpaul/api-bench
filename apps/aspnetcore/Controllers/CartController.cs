using AspNetCoreApi.Cart;
using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Controllers;

[ApiController]
[Authorize]
[Route("cart")]
public sealed class CartController(AppDbContext db, CoreProcedures procedures) : ControllerBase
{
    [HttpPut]
    public async Task<ActionResult<CartResponse>> Replace(CartRequest request, CancellationToken cancellationToken)
    {
        var session = HttpContext.GetSession();
        var outcome = await procedures.SaveCartAsync(session.Token, request.Lines, cancellationToken);
        if (outcome != "ok")
        {
            return ApiError.FromOutcome(outcome);
        }

        var lines = await ReadLinesAsync(session.CatalogId, request.Lines, cancellationToken);
        if (lines.Count != request.Lines.Count)
        {
            // Un produit a été retiré juste après l'enregistrement.
            return ApiError.FromOutcome("product_unavailable");
        }

        var rates = await db.TaxRates.OrderBy(t => t.Position).ToListAsync(cancellationToken);
        return CartPricing.Price(lines, rates, session.Balance);
    }

    private async Task<List<CartLine>> ReadLinesAsync(
        int catalogId, IReadOnlyList<CartLineRequest> requested, CancellationToken cancellationToken)
    {
        if (requested.Count == 0)
        {
            return [];
        }

        var quantities = requested.ToDictionary(line => line.ProductId, line => line.Quantity);
        var productIds = quantities.Keys.ToList();
        var products = await db.Products
            .Where(p => p.CatalogId == catalogId && p.Lang == "fr" && productIds.Contains(p.ProductId))
            .OrderBy(p => p.ProductId)
            .Select(p => new { p.ProductId, p.Name, p.Price })
            .ToListAsync(cancellationToken);
        return products
            .Select(p => new CartLine(p.ProductId, p.Name, quantities[p.ProductId], p.Price, p.Price * quantities[p.ProductId]))
            .ToList();
    }
}
