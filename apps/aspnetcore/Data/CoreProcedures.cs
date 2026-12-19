using System.Text.Json;
using AspNetCoreApi.Contracts;
using Microsoft.EntityFrameworkCore;

namespace AspNetCoreApi.Data;

/// <summary>Les procédures de la porte SQL. Chaque valeur interpolée devient un paramètre.</summary>
public sealed class CoreProcedures(AppDbContext db)
{
    public Task<EnteredCode> EnterCodeAsync(string code, string clientKey, DateOnly? date, CancellationToken cancellationToken) =>
        SingleAsync<EnteredCode>(
            $"EXEC app.EnterCode @code = {code}, @client_key = {clientKey}, @on_date = {date}", cancellationToken);

    public Task<SessionBalance> GetBalanceAsync(string token, CancellationToken cancellationToken) =>
        SingleAsync<SessionBalance>($"EXEC app.GetBalance @token = {token}", cancellationToken);

    public Task<string> SaveCartAsync(string token, IReadOnlyList<CartLineRequest> lines, CancellationToken cancellationToken)
    {
        var json = JsonSerializer.Serialize(lines, JsonSerializerOptions.Web);
        return SingleAsync<string>($"EXEC app.SaveCart @token = {token}, @lines = {json}", cancellationToken);
    }

    public Task<StartedOrder> HoldOrderAsync(string token, string attemptKey) =>
        SingleAsync<StartedOrder>($"EXEC app.HoldOrder @token = {token}, @attempt_key = {attemptKey}");

    public Task<string> ConfirmOrderAsync(string orderNumber, string? chargeId, decimal chargedAmount) =>
        SingleAsync<string>(
            $"EXEC app.ConfirmOrder @order_number = {orderNumber}, @charge_id = {chargeId}, @charged_amount = {chargedAmount}");

    public Task<string> ReleaseOrderAsync(string orderNumber) =>
        SingleAsync<string>($"EXEC app.ReleaseOrder @order_number = {orderNumber}");

    public Task<List<OpenOrder>> ListOpenOrdersAsync(CancellationToken cancellationToken) =>
        db.Database.SqlQuery<OpenOrder>($"EXEC app.ListOpenOrders").ToListAsync(cancellationToken);

    public Task<StartedOrder> LockOrderAsync(string token, string attemptKey) =>
        SingleAsync<StartedOrder>($"EXEC app.LockOrder @token = {token}, @attempt_key = {attemptKey}");

    public Task<string> FinishLockedOrderAsync(string orderNumber, bool approved, string? chargeId, decimal chargedAmount) =>
        SingleAsync<string>(
            $"EXEC app.FinishLockedOrder @order_number = {orderNumber}, @approved = {approved}, @charge_id = {chargeId}, @charged_amount = {chargedAmount}");

    public Task<List<ReceiptRow>> GetReceiptAsync(string token, string orderNumber, CancellationToken cancellationToken) =>
        db.Database.SqlQuery<ReceiptRow>($"EXEC app.GetReceipt @token = {token}, @order_number = {orderNumber}")
            .ToListAsync(cancellationToken);

    public Task<BookedVoucher> BookVoucherAsync(string token, DateOnly? date, CancellationToken cancellationToken) =>
        SingleAsync<BookedVoucher>($"EXEC app.BookVoucher @token = {token}, @on_date = {date}", cancellationToken);

    // Un EXEC ne se compose pas en SQL : EF Core refuse SingleAsync, il faut lire la liste puis en prendre l'élément.
    private async Task<T> SingleAsync<T>(FormattableString sql, CancellationToken cancellationToken = default) =>
        (await db.Database.SqlQuery<T>(sql).ToListAsync(cancellationToken)).Single();
}
