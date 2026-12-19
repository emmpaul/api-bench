using AbpApi.Services.Cart;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AbpApi.Controllers;

[Authorize]
public class CartController(ICartAppService cart) : AbpApiController
{
    [HttpPut("/cart")]
    public Task<CartDto> ReplaceAsync([FromBody] ReplaceCartInput input) => cart.ReplaceAsync(input);
}
