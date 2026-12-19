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

// Réglages typés, vérifiés au démarrage.
builder.Services.AddOptions<CoreDbOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<PaymentOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<CheckoutOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<CatalogOptions>().Bind(configuration).ValidateDataAnnotations().ValidateOnStart();

builder.Services.AddControllers(options => options.ModelBinderProviders.Insert(0, new StrictIntegerBinderProvider()))
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context => ApiError.FromModelState(context.ModelState);
        // Sinon une erreur sans corps (415) sort en ProblemDetails.
        options.SuppressMapClientErrors = true;
    })
    .AddJsonOptions(options =>
    {
        // Les réglages web acceptent "2" pour un entier.
        options.JsonSerializerOptions.NumberHandling = JsonNumberHandling.Strict;
        options.JsonSerializerOptions.Converters.Add(new MoneyJsonConverter());
    });

builder.Services.AddDbContextPool<AppDbContext>((services, options) =>
    options.UseSqlServer(services.GetRequiredService<IOptions<CoreDbOptions>>().Value.ToConnectionString()));
builder.Services.AddScoped<CoreProcedures>();

builder.Services.AddAuthentication(SessionAuthenticationHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationHandler.SchemeName, null);
builder.Services.AddAuthorization();

// Une entrée compte pour 1. Le plafond borne la mémoire : la recherche libre « q » peut donner une infinité de clés.
builder.Services.AddMemoryCache(options => options.SizeLimit = 5_000);
builder.Services.AddScoped<CatalogReader>();

builder.Services.AddHttpClient<PaymentClient>((services, client) =>
{
    client.BaseAddress = services.GetRequiredService<IOptions<PaymentOptions>>().Value.Url;
    client.Timeout = TimeSpan.FromSeconds(3);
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
        // Le serveur a refusé la requête elle-même : corps trop gros, en-têtes invalides, etc.
        if (context.Features.Get<IExceptionHandlerFeature>()?.Error is BadHttpRequestException)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return context.Response.WriteAsJsonAsync(ApiError.InvalidRequest);
        }

        return context.Response.WriteAsJsonAsync(ApiError.Internal);
    },
    // Une requête SQL annulée parce que le client a raccroché lève une SqlException, que le cadre prend pour une panne.
    SuppressDiagnosticsCallback = context => context.HttpContext.RequestAborted.IsCancellationRequested,
});

// Réponses d'erreur sans corps, produites par le routage ou par MVC.
app.UseStatusCodePages(context =>
{
    var response = context.HttpContext.Response;
    var (status, error) = response.StatusCode switch
    {
        StatusCodes.Status404NotFound => (response.StatusCode, ApiError.NotFound),
        StatusCodes.Status405MethodNotAllowed => (response.StatusCode, ApiError.MethodNotAllowed),
        >= 500 => (response.StatusCode, ApiError.Internal),
        // 415 et autres : pour le contrat, une entrée invalide donne toujours 400.
        _ => (StatusCodes.Status400BadRequest, ApiError.InvalidRequest),
    };
    response.StatusCode = status;
    return response.WriteAsJsonAsync(error);
});

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
