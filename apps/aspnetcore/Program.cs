using System.Text.Json.Serialization;
using AspNetCoreApi.Catalog;
using AspNetCoreApi.Checkout;
using AspNetCoreApi.Configuration;
using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
var configuration = builder.Configuration;

if (configuration["PORT"] is { Length: > 0 } port)
{
    builder.WebHost.UseUrls($"http://+:{port}");
}

builder.Services.AddOptions<CoreDbOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<PaymentOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<CheckoutOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<CatalogOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();

builder.Services.AddControllers(options => options.ModelBinderProviders.Insert(0, new StrictIntegerBinderProvider()))
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context => ApiError.FromModelState(context.ModelState);
        options.SuppressMapClientErrors = true;
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.NumberHandling = JsonNumberHandling.Strict;
        options.JsonSerializerOptions.Converters.Add(new MoneyJsonConverter());
    });

builder.Services.AddDbContextPool<AppDbContext>((services, options) =>
    options.UseSqlServer(services.GetRequiredService<IOptions<CoreDbOptions>>().Value.ToConnectionString()));
builder.Services.AddScoped<CoreProcedures>();

builder.Services.AddAuthentication(SessionAuthenticationHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationHandler.SchemeName, null);
builder.Services.AddAuthorization();

builder.Services.AddMemoryCache(options => options.SizeLimit = 5_000);
builder.Services.AddScoped<CatalogReader>();

builder.Services.AddHttpClient<PaymentClient>((services, client) =>
{
    client.BaseAddress = services.GetRequiredService<IOptions<PaymentOptions>>().Value.Url;
    client.Timeout = PaymentOptions.CallTimeout;
});
if ((configuration.Get<CheckoutOptions>() ?? new CheckoutOptions()).Mode == CheckoutMode.Lock)
{
    builder.Services.AddScoped<ICheckoutFlow, LockCheckout>();
}
else
{
    builder.Services.AddScoped<ICheckoutFlow, HoldCheckout>();
    builder.Services.AddHostedService<OrderRecovery>();
}

var app = builder.Build();

app.UseExceptionHandler(new ExceptionHandlerOptions
{
    ExceptionHandler = context =>
    {
        if (context.Features.Get<IExceptionHandlerFeature>()?.Error is BadHttpRequestException)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return context.Response.WriteAsJsonAsync(ApiError.InvalidRequest);
        }

        return context.Response.WriteAsJsonAsync(ApiError.Internal);
    },
    SuppressDiagnosticsCallback = context => context.HttpContext.RequestAborted.IsCancellationRequested,
});

app.UseStatusCodePages(context =>
{
    var response = context.HttpContext.Response;
    var (status, error) = response.StatusCode switch
    {
        StatusCodes.Status404NotFound => (response.StatusCode, ApiError.NotFound),
        StatusCodes.Status405MethodNotAllowed => (response.StatusCode, ApiError.MethodNotAllowed),
        >= 500 => (response.StatusCode, ApiError.Internal),
        _ => (StatusCodes.Status400BadRequest, ApiError.InvalidRequest),
    };
    response.StatusCode = status;
    return response.WriteAsJsonAsync(error);
});

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
