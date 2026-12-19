using AbpApi.Localization;
using Volo.Abp.AspNetCore.Mvc;

namespace AbpApi.Controllers;

public abstract class AbpApiController : AbpControllerBase
{
    protected AbpApiController()
    {
        LocalizationResource = typeof(AbpApiResource);
    }
}
