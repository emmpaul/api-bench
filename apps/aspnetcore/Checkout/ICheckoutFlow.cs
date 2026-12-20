namespace AspNetCoreApi.Checkout;

public sealed record PlacedOrder(string Outcome, string? OrderNumber)
{
    public const string Placed = "placed";
    public const string Replay = "replay";
}

public interface ICheckoutFlow
{
    Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken);
}
