using Microsoft.Extensions.Localization;
using AbpApi.Localization;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Ui.Branding;

namespace AbpApi;

[Dependency(ReplaceServices = true)]
public class AbpApiBrandingProvider : DefaultBrandingProvider
{
    private IStringLocalizer<AbpApiResource> _localizer;

    public AbpApiBrandingProvider(IStringLocalizer<AbpApiResource> localizer)
    {
        _localizer = localizer;
    }

    public override string AppName => _localizer["AppName"];

    public override string? LogoUrl => "~/images/logo/leptonxlite/logo-light-thumbnail.png";

    public override string? LogoIconUrl => "~/images/logo/leptonxlite/logo-dark-thumbnail.png";
}