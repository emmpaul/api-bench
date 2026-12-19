using System.Globalization;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace AspNetCoreApi.Http;

/// <summary>
/// Entiers de l'URL. Le convertisseur de MVC lit « category= » comme un paramètre absent et « 0x10 » comme 16 ;
/// le contrat en fait des entrées invalides.
/// </summary>
public sealed class StrictIntegerBinder : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext context)
    {
        var value = context.ValueProvider.GetValue(context.ModelName);
        if (value == ValueProviderResult.None)
        {
            return Task.CompletedTask;
        }

        context.ModelState.SetModelValue(context.ModelName, value);
        if (int.TryParse(value.FirstValue, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
        {
            context.Result = ModelBindingResult.Success(number);
        }
        else
        {
            context.ModelState.TryAddModelError(context.ModelName, "Entier attendu.");
        }

        return Task.CompletedTask;
    }
}

public sealed class StrictIntegerBinderProvider : IModelBinderProvider
{
    private static readonly StrictIntegerBinder Binder = new();

    public IModelBinder? GetBinder(ModelBinderProviderContext context) =>
        context.Metadata.UnderlyingOrModelType == typeof(int) ? Binder : null;
}
