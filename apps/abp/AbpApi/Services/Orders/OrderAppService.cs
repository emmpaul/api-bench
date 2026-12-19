using AbpApi.Data;
using AbpApi.Services.Cart;
using Volo.Abp;

namespace AbpApi.Services.Orders;

public class OrderAppService(CoreProcedures procedures, ICheckoutFlow checkout) : AbpApiAppService, IOrderAppService
{
    public async Task<CheckoutResultDto> CheckoutAsync(CheckoutInput input)
    {
        using var clientDisconnectIgnored = Cancellation.Use(CancellationToken.None);

        var placed = await checkout.PlaceAsync(CurrentSession.Token, input.AttemptKey, input.PaymentToken);
        if (placed.Outcome is not (PlacedOrder.Placed or PlacedOrder.Replay))
        {
            throw AbpApiErrorCodes.FromOutcome(placed.Outcome);
        }

        var order = await FindAsync(placed.OrderNumber!)
            ?? throw new AbpException($"Reçu introuvable pour la commande {placed.OrderNumber}.");
        return order.Status == "declined"
            ? throw new BusinessException(AbpApiErrorCodes.PaymentDeclined)
            : new CheckoutResultDto(order, placed.Outcome == PlacedOrder.Replay);
    }

    public async Task<OrderDto> GetAsync(string number) =>
        await FindAsync(number) ?? throw new BusinessException(AbpApiErrorCodes.OrderNotFound);

    private async Task<OrderDto?> FindAsync(string orderNumber)
    {
        var rows = await procedures.GetReceiptAsync(CurrentSession.Token, orderNumber);
        var header = rows[0];
        if (header.Outcome != "ok")
        {
            return null;
        }

        return new OrderDto(
            header.OrderNumber!,
            header.Status!,
            [.. rows.Select(row => new OrderLineDto(row.ProductId!.Value, row.Quantity!.Value, row.UnitPrice!.Value, row.LineTotal!.Value))],
            header.Subtotal!.Value,
            [
                new TaxDto(header.Tax1Code!, header.Tax1Rate!.Value, header.Tax1Amount!.Value),
                new TaxDto(header.Tax2Code!, header.Tax2Rate!.Value, header.Tax2Amount!.Value),
            ],
            header.Total!.Value,
            header.GiftAmount!.Value,
            header.CreditAmount!.Value);
    }
}
