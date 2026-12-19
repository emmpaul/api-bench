using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using AbpApi.Configuration;
using AbpApi.Data;
using AbpApi.Http;
using AbpApi.Localization;
using AbpApi.Payments;
using AbpApi.Services.Orders;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Volo.Abp;
using Volo.Abp.AspNetCore.ExceptionHandling;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.Libs;
using Volo.Abp.AspNetCore.Serilog;
using Volo.Abp.Auditing;
using Volo.Abp.Autofac;
using Volo.Abp.BackgroundWorkers;
using Volo.Abp.Caching;
using Volo.Abp.Data;
using Volo.Abp.EntityFrameworkCore;
using Volo.Abp.EntityFrameworkCore.SqlServer;
using Volo.Abp.Localization;
using Volo.Abp.Localization.ExceptionHandling;
using Volo.Abp.Modularity;
using Volo.Abp.Validation;
using Volo.Abp.VirtualFileSystem;

namespace AbpApi;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(AbpAspNetCoreSerilogModule),
    typeof(AbpAutofacModule),
    typeof(AbpBackgroundWorkersModule),
    typeof(AbpCachingModule),
    typeof(AbpEntityFrameworkCoreSqlServerModule)
)]
public class AbpApiModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();

        ConfigureSettings(context.Services, configuration);
        ConfigureLocalization();
        ConfigureErrors();
        ConfigureMvc(context.Services);
        ConfigureAuthentication(context.Services);
        ConfigureEfCore(context.Services);
        ConfigureCheckout(context.Services, configuration);

        Configure<AbpAuditingOptions>(options => options.IsEnabled = false);
    }

    private static void ConfigureSettings(IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<CoreDbOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<PaymentOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<CheckoutOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<CatalogOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
    }

    private void ConfigureLocalization()
    {
        Configure<AbpVirtualFileSystemOptions>(options => options.FileSets.AddEmbedded<AbpApiModule>());

        Configure<AbpLocalizationOptions>(options =>
        {
            options.Resources
                .Add<AbpApiResource>("fr")
                .AddVirtualJson("/Localization/AbpApi");
            options.DefaultResourceType = typeof(AbpApiResource);
            options.Languages.Add(new LanguageInfo("fr", "fr", "Français"));
            options.Languages.Add(new LanguageInfo("en", "en", "English"));
        });

        Configure<AbpExceptionLocalizationOptions>(options =>
            options.MapCodeNamespace(AbpApiErrorCodes.Namespace, typeof(AbpApiResource)));
    }

    private void ConfigureErrors()
    {
        Configure<AbpExceptionHttpStatusCodeOptions>(options =>
        {
            options.Map(AbpApiErrorCodes.InvalidSession, HttpStatusCode.Unauthorized);
            options.Map(AbpApiErrorCodes.CodeRefused, HttpStatusCode.Forbidden);
            options.Map(AbpApiErrorCodes.TooManyAttempts, HttpStatusCode.TooManyRequests);
            options.Map(AbpApiErrorCodes.ProductNotFound, HttpStatusCode.NotFound);
            options.Map(AbpApiErrorCodes.WrongSessionKind, HttpStatusCode.Conflict);
            options.Map(AbpApiErrorCodes.ProductUnavailable, HttpStatusCode.UnprocessableEntity);
            options.Map(AbpApiErrorCodes.CartEmpty, HttpStatusCode.Conflict);
            options.Map(AbpApiErrorCodes.PaymentDeclined, HttpStatusCode.PaymentRequired);
            options.Map(AbpApiErrorCodes.OrderNotFound, HttpStatusCode.NotFound);
            options.Map(AbpApiErrorCodes.VoucherAlreadyBooked, HttpStatusCode.Conflict);
            options.Map(AbpApiErrorCodes.NoCodeAvailable, HttpStatusCode.Conflict);
        });

        Configure<AbpExceptionHandlingOptions>(options =>
            options.ExcludeExceptionFromLoggerSelectors.Add(
                exception => exception is IBusinessException or AbpValidationException));
    }

    private void ConfigureMvc(IServiceCollection services)
    {
        Configure<AbpMvcLibsOptions>(options => options.CheckLibs = false);
        Configure<MvcOptions>(options => options.ModelBinderProviders.Insert(0, new StrictIntegerBinderProvider()));

        services.PostConfigure<JsonOptions>(options =>
        {
            options.JsonSerializerOptions.NumberHandling = JsonNumberHandling.Strict;
            options.JsonSerializerOptions.ReadCommentHandling = JsonCommentHandling.Disallow;
            options.JsonSerializerOptions.AllowTrailingCommas = false;
            options.JsonSerializerOptions.Converters.Add(new MoneyJsonConverter());
        });
    }

    private static void ConfigureAuthentication(IServiceCollection services)
    {
        services.AddAuthentication(SessionAuthenticationHandler.SchemeName)
            .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationHandler.SchemeName, null);
    }

    private void ConfigureEfCore(IServiceCollection services)
    {
        services.AddOptions<AbpDbConnectionOptions>()
            .Configure<IOptions<CoreDbOptions>>((options, core) =>
                options.ConnectionStrings.Default = core.Value.ToConnectionString());

        services.AddAbpDbContext<AbpApiDbContext>(options => options.AddDefaultRepositories(includeAllEntities: true));

        Configure<AbpDbContextOptions>(options => options.UseSqlServer());
    }

    private static void ConfigureCheckout(IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpClient<PaymentClient>((provider, client) =>
        {
            client.BaseAddress = provider.GetRequiredService<IOptions<PaymentOptions>>().Value.Url;
            client.Timeout = PaymentClient.Timeout;
        });

        if (IsLockMode(configuration))
        {
            services.AddTransient<ICheckoutFlow, LockCheckout>();
        }
        else
        {
            services.AddTransient<ICheckoutFlow, HoldCheckout>();
        }
    }

    private static bool IsLockMode(IConfiguration configuration) =>
        (configuration.Get<CheckoutOptions>() ?? new CheckoutOptions()).Mode == CheckoutMode.Lock;

    public override async Task OnApplicationInitializationAsync(ApplicationInitializationContext context)
    {
        var app = context.GetApplicationBuilder();

        app.UseExceptionHandler(new ExceptionHandlerOptions
        {
            ExceptionHandler = WriteErrorRaisedOutsideMvcAsync,
            SuppressDiagnosticsCallback = handler => handler.HttpContext.RequestAborted.IsCancellationRequested,
        });
        app.UseStatusCodePages(pages =>
        {
            var response = pages.HttpContext.Response;
            (response.StatusCode, var error) = ApiError.FromStatus(response.StatusCode);
            return response.WriteAsJsonAsync(error);
        });

        app.UseAbpRequestLocalization();
        app.UseCorrelationId();
        app.UseRouting();
        app.UseAbpSecurityHeaders();
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseAbpSerilogEnrichers();
        app.UseConfiguredEndpoints();

        if (!IsLockMode(context.GetConfiguration()))
        {
            await context.AddBackgroundWorkerAsync<OrderRecoveryWorker>();
        }
    }

    private static Task WriteErrorRaisedOutsideMvcAsync(HttpContext context)
    {
        var isBadRequest = context.Features.Get<IExceptionHandlerFeature>()?.Error is BadHttpRequestException;
        (context.Response.StatusCode, var error) = ApiError.FromStatus(isBadRequest ? 400 : 500);
        return context.Response.WriteAsJsonAsync(error);
    }
}
