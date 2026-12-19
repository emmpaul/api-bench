using AspNetCoreApi.Data;

namespace AspNetCoreApi.Checkout;

/// <summary>Reprise du mode hold : tranche les commandes restées en attente, toutes les 5 secondes.</summary>
public sealed class OrderRecovery(IServiceScopeFactory scopes, ILogger<OrderRecovery> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await RecoverAsync(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                // Une exception qui sort d'un BackgroundService arrête toute l'app.
                logger.LogError(exception, "Reprise interrompue ; nouvel essai au prochain tour.");
            }
        }
    }

    private async Task RecoverAsync(CancellationToken stoppingToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var procedures = scope.ServiceProvider.GetRequiredService<CoreProcedures>();
        var payments = scope.ServiceProvider.GetRequiredService<PaymentClient>();

        foreach (var order in await procedures.ListOpenOrdersAsync(stoppingToken))
        {
            var charge = order.CreditAmount > 0
                ? await payments.FindAsync(order.OrderNumber, stoppingToken)
                : ChargeResult.NotNeeded;
            if (charge.State == ChargeState.Unreachable)
            {
                // Les autres commandes échoueraient aussi : elles reviendront à un tour suivant.
                return;
            }

            try
            {
                await HoldCheckout.SettleAsync(procedures, order.OrderNumber, charge);
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "La commande {OrderNumber} n'a pas pu être tranchée.", order.OrderNumber);
            }
        }
    }
}
