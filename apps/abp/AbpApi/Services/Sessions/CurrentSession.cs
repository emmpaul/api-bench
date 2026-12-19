using System.Globalization;
using System.Security.Claims;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Security.Claims;

namespace AbpApi.Services.Sessions;

public class CurrentSession(ICurrentPrincipalAccessor principals) : ITransientDependency
{
    private const string TokenClaim = "session_token";
    private const string CatalogClaim = "session_catalog";
    private const string BalanceClaim = "session_balance";

    public string Token => Find(TokenClaim);

    public int CatalogId => int.Parse(Find(CatalogClaim), CultureInfo.InvariantCulture);

    public decimal Balance => decimal.Parse(Find(BalanceClaim), CultureInfo.InvariantCulture);

    public static ClaimsIdentity CreateIdentity(string scheme, string token, int catalogId, decimal balance) => new(
        [
            new Claim(TokenClaim, token),
            new Claim(CatalogClaim, catalogId.ToString(CultureInfo.InvariantCulture)),
            new Claim(BalanceClaim, balance.ToString(CultureInfo.InvariantCulture)),
        ],
        scheme);

    private string Find(string claim) =>
        principals.Principal.FindFirst(claim)?.Value
        ?? throw new InvalidOperationException("Aucune session pour cette requête.");
}
