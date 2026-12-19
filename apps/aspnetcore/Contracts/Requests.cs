using System.ComponentModel.DataAnnotations;

namespace AspNetCoreApi.Contracts;

// Une propriété non annulable est obligatoire : MVC ajoute lui-même la règle « Required ».

public record LangQuery
{
    [AllowedValues("fr", "en")]
    public string Lang { get; init; } = "fr";
}

public sealed record ProductQuery : LangQuery
{
    // Sans DisplayFormat, MVC lit un paramètre vide comme un paramètre absent.
    private const string PricePattern = @"^[0-9]{1,10}(\.[0-9]{1,2})?$";

    [Range(1, int.MaxValue)]
    public int? Category { get; init; }

    [Range(1, int.MaxValue)]
    public int? Region { get; init; }

    // En chaîne : le convertisseur de décimaux de MVC accepte « 1e2 » et « 1,50 ».
    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 13), RegularExpression(PricePattern)]
    public string? MinPrice { get; init; }

    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 13), RegularExpression(PricePattern)]
    public string? MaxPrice { get; init; }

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
        // Ni MVC ni System.Text.Json ne refusent un élément null dans une liste.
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
