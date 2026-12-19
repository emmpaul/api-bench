using Volo.Abp.Application.Services;
using AbpApi.Localization;

namespace AbpApi.Services;

/* Inherit your application services from this class. */
public abstract class AbpApiAppService : ApplicationService
{
    protected AbpApiAppService()
    {
        LocalizationResource = typeof(AbpApiResource);
    }
}