using AbpApi.Services.Orders;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Uow;

namespace AbpApi.Controllers;

[Authorize]
public class OrdersController(IOrderAppService orders) : AbpApiController
{
    [UnitOfWork(isTransactional: false)]
    [HttpPost("/checkout")]
    public async Task<ActionResult<OrderDto>> CheckoutAsync([FromBody] CheckoutInput input)
    {
        var result = await orders.CheckoutAsync(input);
        return result switch
        {
            { Order.Status: "pending" } => Accepted(result.Order),
            { IsReplay: true } => Ok(result.Order),
            _ => StatusCode(StatusCodes.Status201Created, result.Order),
        };
    }

    [HttpGet("/orders/{number}")]
    public Task<OrderDto> GetAsync([FromRoute] string number) => orders.GetAsync(number);
}
