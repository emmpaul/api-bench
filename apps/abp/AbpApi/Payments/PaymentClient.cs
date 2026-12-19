using System.Net;
using System.Text.Json;
using AbpApi.Http;

namespace AbpApi.Payments;

public enum ChargeState
{
    Approved,
    Declined,
    NotFound,
    Unreachable,
}

public record ChargeResult(ChargeState State, string? ChargeId = null, decimal Amount = 0m);

public class PaymentClient(HttpClient http)
{
    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(3);

    private static readonly ChargeResult NothingToCharge = new(ChargeState.Approved);

    private static readonly JsonSerializerOptions Json = new(JsonSerializerOptions.Web)
    {
        Converters = { new MoneyJsonConverter() },
    };

    public async Task<ChargeResult> ChargeAsync(string orderNumber, decimal amount, string paymentToken)
    {
        if (amount <= 0)
        {
            return NothingToCharge;
        }

        return await TryChargeAsync(new ChargeRequest(orderNumber, amount, paymentToken))
            ?? await FindAsync(orderNumber, amount, CancellationToken.None);
    }

    public async Task<ChargeResult> FindAsync(string orderNumber, decimal amount, CancellationToken cancellationToken)
    {
        if (amount <= 0)
        {
            return NothingToCharge;
        }

        try
        {
            using var response = await http.GetAsync($"charges/{Uri.EscapeDataString(orderNumber)}", cancellationToken);
            return response.StatusCode switch
            {
                HttpStatusCode.OK => await ReadAsync(response, cancellationToken),
                HttpStatusCode.NotFound => new ChargeResult(ChargeState.NotFound),
                _ => new ChargeResult(ChargeState.Unreachable),
            };
        }
        catch (Exception exception) when (IsUnreachable(exception))
        {
            return new ChargeResult(ChargeState.Unreachable);
        }
    }

    private async Task<ChargeResult?> TryChargeAsync(ChargeRequest request)
    {
        try
        {
            using var response = await http.PostAsJsonAsync("charges", request, Json);
            return response.StatusCode is HttpStatusCode.Created or HttpStatusCode.PaymentRequired
                ? await ReadAsync(response, CancellationToken.None)
                : null;
        }
        catch (Exception exception) when (IsUnreachable(exception))
        {
            return null;
        }
    }

    private static async Task<ChargeResult> ReadAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var charge = await response.Content.ReadFromJsonAsync<Charge>(Json, cancellationToken);
        return charge?.Status switch
        {
            "approved" => new ChargeResult(ChargeState.Approved, charge.ChargeId, charge.Amount),
            "declined" => new ChargeResult(ChargeState.Declined, charge.ChargeId, charge.Amount),
            _ => throw new JsonException("Réponse du paiement illisible."),
        };
    }

    private static bool IsUnreachable(Exception exception) => exception
        is HttpRequestException
        or JsonException
        or TaskCanceledException { InnerException: TimeoutException };

    private record ChargeRequest(string OrderNumber, decimal Amount, string PaymentToken);

    private record Charge(string ChargeId, decimal Amount, string Status);
}
