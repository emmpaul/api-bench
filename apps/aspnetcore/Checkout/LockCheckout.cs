using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Checkout;

public sealed class LockCheckout(AppDbContext db, CoreProcedures procedures, PaymentClient payments) : ICheckoutFlow
{
    public async Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();

        var order = await procedures.LockOrderAsync(token, attemptKey);
        if (order.Outcome != "locked")
        {
            return new PlacedOrder(order.Outcome, order.OrderNumber);
        }

        var orderNumber = order.OrderNumber!;
        var creditAmount = order.CreditAmount!.Value;
        var charge = creditAmount > 0
            ? await payments.ChargeAsync(orderNumber, creditAmount, paymentToken)
            : ChargeResult.NotNeeded;

        var approved = charge.State == ChargeState.Approved;
        var outcome = await procedures.FinishLockedOrderAsync(orderNumber, approved, charge.ChargeId, charge.Amount);
        if (outcome is not ("confirmed" or "declined"))
        {
            throw new UnexpectedOutcomeException(outcome);
        }

        await transaction.CommitAsync();
        return new PlacedOrder(PlacedOrder.Placed, orderNumber);
    }
}
