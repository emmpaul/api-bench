using Volo.Abp.Application.Services;

namespace AbpApi.Services.Orders;

public interface IOrderAppService : IApplicationService
{
    Task<CheckoutResultDto> CheckoutAsync(CheckoutInput input);

    Task<OrderDto> GetAsync(string number);
}
