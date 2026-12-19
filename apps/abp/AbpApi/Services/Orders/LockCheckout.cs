using AbpApi.Data;
using AbpApi.Payments;
using Volo.Abp;
using Volo.Abp.Domain.Services;
using Volo.Abp.Uow;

namespace AbpApi.Services.Orders;

public class LockCheckout(
    CoreProcedures procedures, PaymentClient payments, IUnitOfWorkManager unitOfWorkManager) : DomainService, ICheckoutFlow
{
    public async Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken)
    {
        using var transaction = unitOfWorkManager.Begin(requiresNew: true, isTransactional: true);

        var order = await procedures.LockOrderAsync(token, attemptKey);
        if (order.Outcome != "locked")
        {
            return new PlacedOrder(order.Outcome, order.OrderNumber);
        }

        var orderNumber = order.OrderNumber!;
        var charge = await payments.ChargeAsync(orderNumber, order.CreditAmount!.Value, paymentToken);

        var approved = charge.State == ChargeState.Approved;
        var outcome = await procedures.FinishLockedOrderAsync(orderNumber, approved, charge.ChargeId, charge.Amount);
        if (outcome is not ("confirmed" or "declined"))
        {
            throw new AbpException($"Commande {orderNumber} : résultat inattendu, {outcome}.");
        }

        await transaction.CompleteAsync();
        return new PlacedOrder(PlacedOrder.Placed, orderNumber);
    }
}
