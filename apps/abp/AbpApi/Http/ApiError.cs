using Volo.Abp.Http;

namespace AbpApi.Http;

public record ApiError(string Error, string Message)
{
    public static readonly ApiError InvalidSession = new("invalid_session", "Session absente, inconnue ou expirée.");
    public static readonly ApiError InvalidRequest = new("invalid_request", "Requête invalide.");
    public static readonly ApiError NotFound = new("not_found", "Route inconnue.");
    public static readonly ApiError MethodNotAllowed = new("method_not_allowed", "Méthode non permise sur cette route.");
    public static readonly ApiError Internal = new("internal_error", "Erreur interne.");

    public static (int Status, ApiError Error) FromStatus(int status) => status switch
    {
        StatusCodes.Status404NotFound => (status, NotFound),
        StatusCodes.Status405MethodNotAllowed => (status, MethodNotAllowed),
        >= 500 => (status, Internal),
        _ => (StatusCodes.Status400BadRequest, InvalidRequest),
    };

    public static ApiError FromErrorInfo(RemoteServiceErrorInfo info)
    {
        if (info.ValidationErrors is { Length: > 0 } errors)
        {
            var members = errors.SelectMany(error => error.Members ?? []).Where(member => member != "").Distinct();
            return InvalidRequest with { Message = $"{info.Message} ({string.Join(", ", members)})" };
        }

        return info.Code is { } code
            ? new ApiError(code.Split(':')[^1], info.Message ?? "")
            : Internal with { Message = info.Message ?? Internal.Message };
    }
}
