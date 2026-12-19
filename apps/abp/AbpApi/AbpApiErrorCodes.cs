using Volo.Abp;

namespace AbpApi;

public static class AbpApiErrorCodes
{
    public const string Namespace = "AbpApi";

    public const string InvalidSession = Namespace + ":invalid_session";
    public const string CodeRefused = Namespace + ":code_refused";
    public const string TooManyAttempts = Namespace + ":too_many_attempts";
    public const string ProductNotFound = Namespace + ":product_not_found";
    public const string WrongSessionKind = Namespace + ":wrong_session_kind";
    public const string ProductUnavailable = Namespace + ":product_unavailable";
    public const string CartEmpty = Namespace + ":cart_empty";
    public const string PaymentDeclined = Namespace + ":payment_declined";
    public const string OrderNotFound = Namespace + ":order_not_found";
    public const string VoucherAlreadyBooked = Namespace + ":voucher_already_booked";
    public const string NoCodeAvailable = Namespace + ":no_code_available";

    public const string RetryAfterKey = "RetryAfterSeconds";

    public static Exception FromOutcome(string outcome) => outcome switch
    {
        "unknown_session" => new BusinessException(InvalidSession),
        "wrong_kind" => new BusinessException(WrongSessionKind),
        "cart_empty" => new BusinessException(CartEmpty),
        "product_unavailable" => new BusinessException(ProductUnavailable),
        _ => new AbpException($"Résultat inattendu de la porte SQL : {outcome}."),
    };
}
