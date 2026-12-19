using AbpApi.Data;
using AbpApi.Payments;
using Volo.Abp.BackgroundWorkers;
using Volo.Abp.Threading;

namespace AbpApi.Services.Orders;

public class OrderRecoveryWorker : AsyncPeriodicBackgroundWorkerBase
{
    private const int DelayBetweenRoundsMs = 5_000;

    public OrderRecoveryWorker(AbpAsyncTimer timer, IServiceScopeFactory serviceScopeFactory)
        : base(timer, serviceScopeFactory)
    {
        Timer.Period = DelayBetweenRoundsMs;
    }

    protected override async Task DoWorkAsync(PeriodicBackgroundWorkerContext workerContext)
    {
        var procedures = workerContext.ServiceProvider.GetRequiredService<CoreProcedures>();
        var payments = workerContext.ServiceProvider.GetRequiredService<PaymentClient>();
        var checkout = workerContext.ServiceProvider.GetRequiredService<HoldCheckout>();

        foreach (var order in await procedures.ListOpenOrdersAsync())
        {
            var charge = await payments.FindAsync(order.OrderNumber, order.CreditAmount, workerContext.CancellationToken);
            if (charge.State == ChargeState.Unreachable)
            {
                return;
            }

            try
            {
                await checkout.SettleAsync(order.OrderNumber, charge);
            }
            catch (Exception exception)
            {
                Logger.LogError(exception, "La commande {OrderNumber} n'a pas pu être tranchée.", order.OrderNumber);
            }
        }
    }
}
