using System.ComponentModel.DataAnnotations;
using AbpApi.Services.Orders;
using Xunit;

namespace AbpApi.Tests;

public class CheckoutInputTests
{
    [Theory]
    [InlineData("essai-01", true)]
    [InlineData("", false)]
    [InlineData("essai-1", false)]
    [InlineData("essai-01\n", false)]
    [InlineData("essai 01", false)]
    public void Forme_de_la_cle_d_essai(string attemptKey, bool isValid)
    {
        var input = new CheckoutInput { AttemptKey = attemptKey, PaymentToken = "tok_ok" };

        Assert.Equal(isValid, Validator.TryValidateObject(input, new ValidationContext(input), null, validateAllProperties: true));
    }
}
