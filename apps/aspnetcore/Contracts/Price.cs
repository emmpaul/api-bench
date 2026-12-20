using System.Globalization;
using System.Text.RegularExpressions;

namespace AspNetCoreApi.Contracts;

public readonly partial record struct Price(decimal Amount)
{
    public static bool TryParse(string? text, out Price price)
    {
        var valid = text is not null && Format.IsMatch(text);
        price = valid ? new Price(decimal.Parse(text!, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture)) : default;
        return valid;
    }

    [GeneratedRegex(@"\A[0-9]{1,10}(\.[0-9]{1,2})?\z")]
    private static partial Regex Format { get; }
}
