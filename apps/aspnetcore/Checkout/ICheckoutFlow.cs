namespace AspNetCoreApi.Checkout;

/// <summary>Issue d'un envoi : un refus, ou une commande dont le reçu donne le statut.</summary>
public sealed record PlacedOrder(string Outcome, string? OrderNumber)
{
    public const string Placed = "placed";
    public const string Replay = "replay";
}

/// <summary>
/// Un mode d'achat (CHECKOUT_MODE). Aucun jeton d'annulation : un client qui raccroche ne doit pas
/// interrompre une commande dont le paiement est peut-être déjà encaissé.
/// </summary>
public interface ICheckoutFlow
{
    Task<PlacedOrder> PlaceAsync(string token, string attemptKey, string paymentToken);
}
