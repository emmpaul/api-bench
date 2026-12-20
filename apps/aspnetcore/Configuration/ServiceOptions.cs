using System.ComponentModel.DataAnnotations;

namespace AspNetCoreApi.Configuration;

public sealed class PaymentOptions
{
    public static readonly TimeSpan CallTimeout = TimeSpan.FromSeconds(3);

    [Required, ConfigurationKeyName("PAYMENT_URL")]
    public Uri? Url { get; init; }
}

public enum CheckoutMode
{
    Hold,
    Lock,
}

public sealed class CheckoutOptions
{
    [EnumDataType(typeof(CheckoutMode)), ConfigurationKeyName("CHECKOUT_MODE")]
    public CheckoutMode Mode { get; init; } = CheckoutMode.Hold;
}

public sealed class CatalogOptions
{
    [Range(0, 86400), ConfigurationKeyName("CATALOG_CACHE_SECONDS")]
    public int CacheSeconds { get; init; }
}
