using Volo.Abp.Application.Services;

namespace AbpApi.Services.Sessions;

public interface ISessionAppService : IApplicationService
{
    Task<SessionDto> CreateAsync(string clientKey, CreateSessionInput input);
}
