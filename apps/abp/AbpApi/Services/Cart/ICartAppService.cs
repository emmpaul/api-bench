using Volo.Abp.Application.Services;

namespace AbpApi.Services.Cart;

public interface ICartAppService : IApplicationService
{
    Task<CartDto> ReplaceAsync(ReplaceCartInput input);
}
