using System.Net;
using System.Text.Json;
using AspNetCoreApi.Http;

namespace AspNetCoreApi.Checkout;

public enum ChargeState
{
    Approved,
    Declined,
    NotFound,
    Unreachable,
}

public sealed record ChargeResult(ChargeState State, string? ChargeId = null, decimal Amount = 0m)
{
    /// <summary>La carte couvre tout : rien à encaisser.</summary>
    public static readonly ChargeResult NotNeeded = new(ChargeState.Approved);
}

/// <summary>Service de paiement. Le délai de 3 secondes est celui du HttpClient (voir Program.cs).</summary>
public sealed class PaymentClient(HttpClient http)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerOptions.Web)
    {
        Converters = { new MoneyJsonConverter() },
    };

    /// <summary>Encaisse ; si la réponse ne vient pas, demande au service ce qu'il a enregistré.</summary>
    public async Task<ChargeResult> ChargeAsync(string orderNumber, decimal amount, string paymentToken)
    {
        try
        {
            using var response = await http.PostAsJsonAsync("charges", new ChargeRequest(orderNumber, amount, paymentToken), Json);
            if (response.StatusCode is HttpStatusCode.Created or HttpStatusCode.PaymentRequired)
            {
                return await ReadAsync(response, CancellationToken.None);
            }
        }
        catch (Exception exception) when (IsUnreachable(exception))
        {
            // Le GET qui suit tranche.
        }

        return await FindAsync(orderNumber, CancellationToken.None);
    }

    public async Task<ChargeResult> FindAsync(string orderNumber, CancellationToken cancellationToken)
    {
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

    // HttpClient signale un délai dépassé par une TaskCanceledException ; une annulation demandée passe, elle.
    private static bool IsUnreachable(Exception exception) => exception
        is HttpRequestException
        or JsonException
        or TaskCanceledException { InnerException: TimeoutException };

    private sealed record ChargeRequest(string OrderNumber, decimal Amount, string PaymentToken);

    private sealed record Charge(string ChargeId, decimal Amount, string Status);
}
