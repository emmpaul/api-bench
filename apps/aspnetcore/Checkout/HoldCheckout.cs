using AspNetCoreApi.Data;
using AspNetCoreApi.Http;

namespace AspNetCoreApi.Checkout;

public sealed class HoldCheckout(CoreProcedures procedures, PaymentClient payments) : ICheckoutFlow
{
    public async Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken)
    {
        var order = await procedures.HoldOrderAsync(token, attemptKey);
        if (order.Outcome != "held")
        {
            return new PlacedOrder(order.Outcome, order.OrderNumber);
        }

        var orderNumber = order.OrderNumber!;
        var creditAmount = order.CreditAmount!.Value;
        var charge = creditAmount > 0
            ? await payments.ChargeAsync(orderNumber, creditAmount, paymentToken)
            : ChargeResult.NotNeeded;

        if (charge.State is ChargeState.Approved or ChargeState.Declined)
        {
            await SettleAsync(procedures, orderNumber, charge);
        }

        return new PlacedOrder(PlacedOrder.Placed, orderNumber);
    }

    public static async Task SettleAsync(CoreProcedures procedures, string orderNumber, ChargeResult charge)
    {
        var outcome = charge.State == ChargeState.Approved
            ? await procedures.ConfirmOrderAsync(orderNumber, charge.ChargeId, charge.Amount)
            : await procedures.ReleaseOrderAsync(orderNumber);

        if (outcome is not ("confirmed" or "released" or "not_pending"))
        {
            throw new UnexpectedOutcomeException(outcome);
        }
    }
}
