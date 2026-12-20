using System.ComponentModel.DataAnnotations;

namespace AspNetCoreApi.Contracts;

public record LangQuery
{
    [AllowedValues("fr", "en")]
    public string Lang { get; init; } = "fr";
}

public sealed record ProductQuery : LangQuery
{
    [Range(1, int.MaxValue)]
    public int? Category { get; init; }

    [Range(1, int.MaxValue)]
    public int? Region { get; init; }

    public Price? MinPrice { get; init; }

    public Price? MaxPrice { get; init; }

    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 50)]
    public string? Q { get; init; }

    [AllowedValues("name", "price", "-price")]
    public string Sort { get; init; } = "name";

    [Range(1, int.MaxValue)]
    public int Page { get; init; } = 1;

    [Range(1, 100)]
    public int PageSize { get; init; } = 24;
}

public sealed record SessionRequest([Length(1, 40)] string Code, DateOnly? Date);

public sealed record CartLineRequest([Range(1, int.MaxValue)] int ProductId, [Range(1, 99)] int Quantity);

public sealed record CartRequest([MaxLength(50)] IReadOnlyList<CartLineRequest> Lines) : IValidatableObject
{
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

public sealed record CheckoutRequest(
    [RegularExpression("^[A-Za-z0-9_-]{8,64}$"), Length(8, 64)] string AttemptKey,
    [Length(1, 64)] string PaymentToken);

public sealed record BookingRequest(DateOnly? Date);
