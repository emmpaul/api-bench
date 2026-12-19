using AbpApi.Data;
using Volo.Abp;

namespace AbpApi.Services.Sessions;

public class SessionAppService(CoreProcedures procedures) : AbpApiAppService, ISessionAppService
{
    private const int AttemptWindowSeconds = 60;

    public async Task<SessionDto> CreateAsync(string clientKey, CreateSessionInput input)
    {
        var session = await procedures.EnterCodeAsync(input.Code, clientKey, input.Date);
        return session.Outcome switch
        {
            "ok" => new SessionDto(
                session.Token!, session.Kind!, session.Balance, new DateTimeOffset(session.ExpiresAtUtc!.Value, TimeSpan.Zero)),
            "refused" => throw new BusinessException(AbpApiErrorCodes.CodeRefused),
            "limited" => throw new BusinessException(AbpApiErrorCodes.TooManyAttempts)
                .WithData(AbpApiErrorCodes.RetryAfterKey, AttemptWindowSeconds),
            _ => throw AbpApiErrorCodes.FromOutcome(session.Outcome),
        };
    }
}
