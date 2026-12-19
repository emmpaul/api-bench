using System.Text.Json.Serialization;
using AspNetCoreApi.Http;

namespace AspNetCoreApi.Contracts;

// Un decimal sort en chaîne à deux décimales (MoneyJsonConverter, posé pour toute l'app) ; un taux, à cinq.

public sealed record PingResponse(string Status);

public sealed record SessionResponse(string Token, string Kind, decimal? Balance, DateTimeOffset ExpiresAt);

public sealed record CategoryItem(int Id, string Name);

public sealed record CategoryList(IReadOnlyList<CategoryItem> Items);

public sealed record ProductItem(int Id, string Name, int CategoryId, int RegionId, string Supplier, decimal Price);

public sealed record ProductDetail(
    int Id, string Name, string Description, int CategoryId, int RegionId, string Supplier, decimal Price);

public sealed record ProductPage(IReadOnlyList<ProductItem> Items, int Page, int PageSize, int Total);

public sealed record Tax(
    string Code, [property: JsonConverter(typeof(RateJsonConverter))] decimal Rate, decimal Amount);

public sealed record CartLine(int ProductId, string Name, int Quantity, decimal UnitPrice, decimal LineTotal);

public sealed record CartResponse(
    IReadOnlyList<CartLine> Lines,
    decimal Subtotal,
    IReadOnlyList<Tax> Taxes,
    decimal Total,
    decimal Balance,
    decimal GiftAmount,
    decimal CreditAmount);

public sealed record OrderLine(int ProductId, int Quantity, decimal UnitPrice, decimal LineTotal);

public sealed record OrderResponse(
    string Number,
    string Status,
    IReadOnlyList<OrderLine> Lines,
    decimal Subtotal,
    IReadOnlyList<Tax> Taxes,
    decimal Total,
    decimal GiftAmount,
    decimal CreditAmount);

public sealed record BookingResponse(string Number, string SupplierCode, DateOnly? Date);
