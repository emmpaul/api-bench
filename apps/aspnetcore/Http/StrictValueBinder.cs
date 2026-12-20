using System.Globalization;
using AspNetCoreApi.Contracts;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace AspNetCoreApi.Http;

public delegate bool TryRead<T>(string? text, out T value);

public sealed class StrictValueBinder<T>(TryRead<T> tryRead, string expected) : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext context)
    {
        var value = context.ValueProvider.GetValue(context.ModelName);
        if (value == ValueProviderResult.None)
        {
            return Task.CompletedTask;
        }

        context.ModelState.SetModelValue(context.ModelName, value);
        if (tryRead(value.FirstValue, out var read))
        {
            context.Result = ModelBindingResult.Success(read);
        }
        else
        {
            context.ModelState.TryAddModelError(context.ModelName, expected);
        }

        return Task.CompletedTask;
    }
}

public sealed class StrictValueBinderProvider : IModelBinderProvider
{
    private static readonly StrictValueBinder<int> Integers = new(
        (string? text, out int number) => int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out number),
        "Entier attendu.");

    private static readonly StrictValueBinder<Price> Prices = new(Price.TryParse, "Prix attendu, à deux décimales au plus.");

    public IModelBinder? GetBinder(ModelBinderProviderContext context) =>
        context.Metadata.UnderlyingOrModelType switch
        {
            var type when type == typeof(int) => Integers,
            var type when type == typeof(Price) => Prices,
            _ => null,
        };
}
