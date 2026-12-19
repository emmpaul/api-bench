using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AspNetCoreApi.Http;

/// <summary>Un decimal s'écrit en chaîne à nombre fixe de décimales, jamais en nombre JSON.</summary>
public abstract class FixedDecimalJsonConverter(string format) : JsonConverter<decimal>
{
    public override decimal Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.String
        && decimal.TryParse(reader.GetString(), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value)
            ? value
            : throw new JsonException("Montant en chaîne attendu.");

    public override void Write(Utf8JsonWriter writer, decimal value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.ToString(format, CultureInfo.InvariantCulture));
}

public sealed class MoneyJsonConverter() : FixedDecimalJsonConverter("F2");

public sealed class RateJsonConverter() : FixedDecimalJsonConverter("F5");
