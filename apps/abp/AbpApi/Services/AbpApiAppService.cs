using AbpApi.Localization;
using AbpApi.Services.Sessions;
using Volo.Abp.Application.Services;
using Volo.Abp.Threading;

namespace AbpApi.Services;

public abstract class AbpApiAppService : ApplicationService
{
    protected CurrentSession CurrentSession => LazyServiceProvider.LazyGetRequiredService<CurrentSession>();

    protected ICancellationTokenProvider Cancellation => LazyServiceProvider.LazyGetRequiredService<ICancellationTokenProvider>();

    protected AbpApiAppService()
    {
        LocalizationResource = typeof(AbpApiResource);
    }
}
