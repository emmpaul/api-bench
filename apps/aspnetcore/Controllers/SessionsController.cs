using System.ComponentModel.DataAnnotations;
using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Mvc;

namespace AspNetCoreApi.Controllers;

[ApiController]
[Route("sessions")]
public sealed class SessionsController(CoreProcedures procedures) : ControllerBase
{
    // La porte ne dit pas combien attendre : la fenêtre entière est la seule borne sûre.
    private const int AttemptWindowSeconds = 60;

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromHeader(Name = "X-Client-Key"), Length(1, 64)] string clientKey,
        SessionRequest request,
        CancellationToken cancellationToken)
    {
        var session = await procedures.EnterCodeAsync(request.Code, clientKey, request.Date, cancellationToken);
        switch (session.Outcome)
        {
            case "ok":
                // datetime2 n'a pas de fuseau ; la porte écrit en UTC.
                var expiresAt = new DateTimeOffset(session.ExpiresAt!.Value, TimeSpan.Zero);
                return StatusCode(
                    StatusCodes.Status201Created,
                    new SessionResponse(session.Token!, session.Kind!, session.Balance, expiresAt));
            case "refused":
                return ApiError.Result(StatusCodes.Status403Forbidden, "code_refused", "Code refusé.");
            case "limited":
                Response.Headers.RetryAfter = AttemptWindowSeconds.ToString();
                return ApiError.Result(StatusCodes.Status429TooManyRequests, "too_many_attempts", "Trop d'essais ; réessayer plus tard.");
            default:
                throw new UnexpectedOutcomeException(session.Outcome);
        }
    }
}
