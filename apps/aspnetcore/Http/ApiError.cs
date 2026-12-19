using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace AspNetCoreApi.Http;

/// <summary>Forme unique des erreurs, et traduction des refus de la porte SQL en réponses HTTP.</summary>
public sealed record ApiError(string Error, string Message)
{
    public static readonly ApiError InvalidSession = new("invalid_session", "Session absente, inconnue ou expirée.");
    public static readonly ApiError InvalidRequest = new("invalid_request", "Requête invalide.");
    public static readonly ApiError NotFound = new("not_found", "Route inconnue.");
    public static readonly ApiError MethodNotAllowed = new("method_not_allowed", "Méthode non permise sur cette route.");
    public static readonly ApiError Internal = new("internal_error", "Erreur interne.");

    public static ObjectResult Result(int status, string error, string message) => Result(status, new ApiError(error, message));

    public static ObjectResult Result(int status, ApiError error) => new(error) { StatusCode = status };

    public static ObjectResult FromModelState(ModelStateDictionary modelState)
    {
        var fields = modelState.Where(entry => entry.Value?.Errors.Count > 0).Select(entry => entry.Key).Where(key => key != "");
        return Result(StatusCodes.Status400BadRequest, InvalidRequest with { Message = $"Entrée invalide : {string.Join(", ", fields)}." });
    }

    public static ObjectResult FromOutcome(string outcome) => outcome switch
    {
        "unknown_session" => Result(StatusCodes.Status401Unauthorized, InvalidSession),
        "wrong_kind" => Result(StatusCodes.Status409Conflict, "wrong_session_kind", "Cette session ne permet pas cette opération."),
        "cart_empty" => Result(StatusCodes.Status409Conflict, "cart_empty", "Le panier est vide."),
        "product_unavailable" => Result(StatusCodes.Status422UnprocessableEntity, "product_unavailable", "Un produit n'est pas disponible."),
        _ => throw new UnexpectedOutcomeException(outcome),
    };
}

public sealed class UnexpectedOutcomeException(string outcome)
    : Exception($"Résultat inattendu de la porte SQL : {outcome}.");
