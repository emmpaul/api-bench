using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using AspNetCoreApi.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.Options;

namespace AspNetCoreApi.Http;

/// <summary>Session de la requête, telle que la base l'a donnée au moment de vérifier le jeton.</summary>
public sealed record CurrentSession(string Token, int CatalogId, decimal Balance);

/// <summary>
/// Vérifie le jeton par app.GetBalance. L'autorisation passe avant la liaison du modèle : un mauvais jeton
/// donne 401 même si le corps est invalide.
/// </summary>
public sealed class SessionAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    CoreProcedures procedures) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Session";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        // Le schéma par défaut s'exécute pour toutes les routes ; les routes publiques ne touchent pas la base.
        if (Context.GetEndpoint()?.Metadata.GetMetadata<IAuthorizeData>() is null)
        {
            return AuthenticateResult.NoResult();
        }

        if (!AuthenticationHeaderValue.TryParse(Request.Headers.Authorization, out var header)
            || !string.Equals(header.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase)
            || header.Parameter is not { Length: > 0 } token)
        {
            return AuthenticateResult.NoResult();
        }

        var session = await procedures.GetBalanceAsync(token, Context.RequestAborted);
        if (session.Outcome != "ok")
        {
            return AuthenticateResult.Fail("Session inconnue ou expirée.");
        }

        Context.Features.Set(new CurrentSession(token, session.CatalogId!.Value, session.Balance ?? 0m));
        return AuthenticateResult.Success(
            new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity(SchemeName)), SchemeName));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = StatusCodes.Status401Unauthorized;
        Response.Headers.WWWAuthenticate = "Bearer";
        return Response.WriteAsJsonAsync(ApiError.InvalidSession);
    }
}

public static class CurrentSessionExtensions
{
    public static CurrentSession GetSession(this HttpContext context) => context.Features.GetRequiredFeature<CurrentSession>();
}
