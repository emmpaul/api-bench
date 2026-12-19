using System.ComponentModel.DataAnnotations;

namespace AbpApi.Configuration;

public class PaymentOptions
{
    [Required, ConfigurationKeyName("PAYMENT_URL")]
    public Uri? Url { get; set; }
}

public enum CheckoutMode
{
    Hold,
    Lock,
}

public class CheckoutOptions
{
    [EnumDataType(typeof(CheckoutMode)), ConfigurationKeyName("CHECKOUT_MODE")]
    public CheckoutMode Mode { get; set; } = CheckoutMode.Hold;
}

public class CatalogOptions
{
    [Range(0, 86400), ConfigurationKeyName("CATALOG_CACHE_SECONDS")]
    public int CacheSeconds { get; set; }
}
