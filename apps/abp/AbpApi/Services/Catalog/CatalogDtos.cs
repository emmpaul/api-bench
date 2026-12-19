using System.ComponentModel.DataAnnotations;

namespace AbpApi.Services.Catalog;

public class LangInput
{
    [AllowedValues("fr", "en")]
    public string Lang { get; set; } = "fr";
}

public class ProductListInput : LangInput
{
    private const string PricePattern = @"^[0-9]{1,10}(\.[0-9]{1,2})?$";

    [Range(1, int.MaxValue)]
    public int? Category { get; set; }

    [Range(1, int.MaxValue)]
    public int? Region { get; set; }

    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 13), RegularExpression(PricePattern)]
    public string? MinPrice { get; set; }

    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 13), RegularExpression(PricePattern)]
    public string? MaxPrice { get; set; }

    [DisplayFormat(ConvertEmptyStringToNull = false), Length(1, 50)]
    public string? Q { get; set; }

    [AllowedValues("name", "price", "-price")]
    public string Sort { get; set; } = "name";

    [Range(1, int.MaxValue)]
    public int Page { get; set; } = 1;

    [Range(1, 100)]
    public int PageSize { get; set; } = 24;

    public string ToCacheKey() => $"{Lang}:{Category}:{Region}:{MinPrice}:{MaxPrice}:{Sort}:{Page}:{PageSize}:{Q}";
}

public record CategoryDto(int Id, string Name);

public record CategoryListDto(IReadOnlyList<CategoryDto> Items);

public record ProductDto(int Id, string Name, int CategoryId, int RegionId, string Supplier, decimal Price);

public record ProductPageDto(IReadOnlyList<ProductDto> Items, int Page, int PageSize, int Total);

public record ProductDetailDto(
    int Id, string Name, string Description, int CategoryId, int RegionId, string Supplier, decimal Price);
