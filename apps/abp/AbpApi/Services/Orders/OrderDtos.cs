using System.ComponentModel.DataAnnotations;
using AbpApi.Services.Cart;

namespace AbpApi.Services.Orders;

public class CheckoutInput
{
    [RegularExpression("^[A-Za-z0-9_-]{8,64}$"), Length(8, 64)]
    public required string AttemptKey { get; set; }

    [Length(1, 64)]
    public required string PaymentToken { get; set; }
}

public record OrderLineDto(int ProductId, int Quantity, decimal UnitPrice, decimal LineTotal);

public record OrderDto(
    string Number,
    string Status,
    IReadOnlyList<OrderLineDto> Lines,
    decimal Subtotal,
    IReadOnlyList<TaxDto> Taxes,
    decimal Total,
    decimal GiftAmount,
    decimal CreditAmount);

public record CheckoutResultDto(OrderDto Order, bool IsReplay);
