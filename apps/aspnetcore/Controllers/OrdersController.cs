using AspNetCoreApi.Checkout;
using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AspNetCoreApi.Controllers;

[ApiController]
[Authorize]
public sealed class OrdersController(CoreProcedures procedures) : ControllerBase
{
    [HttpPost("/checkout")]
    public async Task<IActionResult> Checkout(CheckoutRequest request, [FromServices] ICheckoutFlow checkout)
    {
        var token = HttpContext.GetSession().Token;
        var placed = await checkout.PlaceAsync(token, request.AttemptKey, request.PaymentToken);
        if (placed.Outcome is not (PlacedOrder.Placed or PlacedOrder.Replay))
        {
            return ApiError.FromOutcome(placed.Outcome);
        }

        // Le statut vient du reçu, relu après coup : il a pu changer depuis le rejeu ou le paiement.
        var order = await ReadOrderAsync(token, placed.OrderNumber!, CancellationToken.None)
            ?? throw new InvalidOperationException($"Reçu introuvable pour la commande {placed.OrderNumber}.");
        return order.Status switch
        {
            "confirmed" when placed.Outcome == PlacedOrder.Replay => Ok(order),
            "confirmed" => StatusCode(StatusCodes.Status201Created, order),
            "pending" => Accepted(order),
            _ => ApiError.Result(StatusCodes.Status402PaymentRequired, "payment_declined", "Paiement refusé."),
        };
    }

    [HttpGet("/orders/{number}")]
    public async Task<ActionResult<OrderResponse>> Get(string number, CancellationToken cancellationToken)
    {
        var order = await ReadOrderAsync(HttpContext.GetSession().Token, number, cancellationToken);
        return order is null
            ? ApiError.Result(StatusCodes.Status404NotFound, "order_not_found", "Commande inconnue.")
            : order;
    }

    private async Task<OrderResponse?> ReadOrderAsync(string token, string orderNumber, CancellationToken cancellationToken)
    {
        // Une rangée par ligne de commande ; l'en-tête est répété sur chacune.
        var rows = await procedures.GetReceiptAsync(token, orderNumber, cancellationToken);
        var header = rows[0];
        if (header.Outcome != "ok")
        {
            return null;
        }

        return new OrderResponse(
            header.OrderNumber!,
            header.Status!,
            [.. rows.Select(row => new OrderLine(row.ProductId!.Value, row.Quantity!.Value, row.UnitPrice!.Value, row.LineTotal!.Value))],
            header.Subtotal!.Value,
            [
                new Tax(header.Tax1Code!, header.Tax1Rate!.Value, header.Tax1Amount!.Value),
                new Tax(header.Tax2Code!, header.Tax2Rate!.Value, header.Tax2Amount!.Value),
            ],
            header.Total!.Value,
            header.GiftAmount!.Value,
            header.CreditAmount!.Value);
    }
}
