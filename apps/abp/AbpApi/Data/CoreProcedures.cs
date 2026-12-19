using System.Text.Json;
using AbpApi.Services.Cart;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.DependencyInjection;
using Volo.Abp.EntityFrameworkCore;
using Volo.Abp.Threading;
using Volo.Abp.Uow;

namespace AbpApi.Data;

[UnitOfWork(isTransactional: false)]
public class CoreProcedures(
    IDbContextProvider<AbpApiDbContext> dbContexts, ICancellationTokenProvider cancellation) : ITransientDependency
{
    public virtual Task<EnteredCode> EnterCodeAsync(string code, string clientKey, DateOnly? date) =>
        SingleAsync<EnteredCode>($"EXEC app.EnterCode @code = {code}, @client_key = {clientKey}, @on_date = {date}");

    public virtual Task<SessionBalance> GetBalanceAsync(string token) =>
        SingleAsync<SessionBalance>($"EXEC app.GetBalance @token = {token}");

    public virtual Task<string> SaveCartAsync(string token, IReadOnlyList<CartLineInput> lines)
    {
        var json = JsonSerializer.Serialize(lines, JsonSerializerOptions.Web);
        return SingleAsync<string>($"EXEC app.SaveCart @token = {token}, @lines = {json}");
    }

    public virtual Task<StartedOrder> HoldOrderAsync(string token, string attemptKey) =>
        SingleAsync<StartedOrder>($"EXEC app.HoldOrder @token = {token}, @attempt_key = {attemptKey}");

    public virtual Task<string> ConfirmOrderAsync(string orderNumber, string? chargeId, decimal chargedAmount) =>
        SingleAsync<string>(
            $"EXEC app.ConfirmOrder @order_number = {orderNumber}, @charge_id = {chargeId}, @charged_amount = {chargedAmount}");

    public virtual Task<string> ReleaseOrderAsync(string orderNumber) =>
        SingleAsync<string>($"EXEC app.ReleaseOrder @order_number = {orderNumber}");

    public virtual Task<List<OpenOrder>> ListOpenOrdersAsync() => ListAsync<OpenOrder>($"EXEC app.ListOpenOrders");

    public virtual Task<StartedOrder> LockOrderAsync(string token, string attemptKey) =>
        SingleAsync<StartedOrder>($"EXEC app.LockOrder @token = {token}, @attempt_key = {attemptKey}");

    public virtual Task<string> FinishLockedOrderAsync(
        string orderNumber, bool approved, string? chargeId, decimal chargedAmount) =>
        SingleAsync<string>(
            $"EXEC app.FinishLockedOrder @order_number = {orderNumber}, @approved = {approved}, @charge_id = {chargeId}, @charged_amount = {chargedAmount}");

    public virtual Task<List<ReceiptRow>> GetReceiptAsync(string token, string orderNumber) =>
        ListAsync<ReceiptRow>($"EXEC app.GetReceipt @token = {token}, @order_number = {orderNumber}");

    public virtual Task<BookedVoucher> BookVoucherAsync(string token, DateOnly? date) =>
        SingleAsync<BookedVoucher>($"EXEC app.BookVoucher @token = {token}, @on_date = {date}");

    private async Task<T> SingleAsync<T>(FormattableString sql) => (await ListAsync<T>(sql)).Single();

    private async Task<List<T>> ListAsync<T>(FormattableString sql)
    {
        var db = await dbContexts.GetDbContextAsync();
        return await db.Database.SqlQuery<T>(sql).ToListAsync(cancellation.Token);
    }
}
