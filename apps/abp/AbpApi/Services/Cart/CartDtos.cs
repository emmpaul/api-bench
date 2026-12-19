using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using AbpApi.Http;

namespace AbpApi.Services.Cart;

public class CartLineInput
{
    [Range(1, int.MaxValue)]
    public required int ProductId { get; set; }

    [Range(1, 99)]
    public required int Quantity { get; set; }
}

public class ReplaceCartInput : IValidatableObject
{
    [MaxLength(50)]
    public required List<CartLineInput> Lines { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Lines.Any(line => line is null))
        {
            yield return new ValidationResult("Une ligne est vide.", [nameof(Lines)]);
        }
        else if (Lines.DistinctBy(line => line.ProductId).Count() != Lines.Count)
        {
            yield return new ValidationResult("Un produit est répété.", [nameof(Lines)]);
        }
    }
}

public record CartLineDto(int ProductId, string Name, int Quantity, decimal UnitPrice, decimal LineTotal);

public record TaxDto(
    string Code, [property: JsonConverter(typeof(RateJsonConverter))] decimal Rate, decimal Amount);

public record CartDto(
    IReadOnlyList<CartLineDto> Lines,
    decimal Subtotal,
    IReadOnlyList<TaxDto> Taxes,
    decimal Total,
    decimal Balance,
    decimal GiftAmount,
    decimal CreditAmount);
