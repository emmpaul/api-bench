using AbpApi.Data;
using AbpApi.Payments;
using Volo.Abp;
using Volo.Abp.Domain.Services;

namespace AbpApi.Services.Orders;

public class HoldCheckout(CoreProcedures procedures, PaymentClient payments) : DomainService, ICheckoutFlow
{
    public async Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken)
    {
        var order = await procedures.HoldOrderAsync(token, attemptKey);
        if (order.Outcome != "held")
        {
            return new PlacedOrder(order.Outcome, order.OrderNumber);
        }

        var orderNumber = order.OrderNumber!;
        var charge = await payments.ChargeAsync(orderNumber, order.CreditAmount!.Value, paymentToken);

        if (charge.State is ChargeState.Approved or ChargeState.Declined)
        {
            await SettleAsync(orderNumber, charge);
        }

        return new PlacedOrder(PlacedOrder.Placed, orderNumber);
    }

    public async Task SettleAsync(string orderNumber, ChargeResult charge)
    {
        var outcome = charge.State == ChargeState.Approved
            ? await procedures.ConfirmOrderAsync(orderNumber, charge.ChargeId, charge.Amount)
            : await procedures.ReleaseOrderAsync(orderNumber);

        if (outcome is not ("confirmed" or "released" or "not_pending"))
        {
            throw new AbpException($"Commande {orderNumber} : résultat inattendu, {outcome}.");
        }
    }
}
