using AbpApi.Services.Bookings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Uow;

namespace AbpApi.Controllers;

[Authorize]
public class BookingsController(IBookingAppService bookings) : AbpApiController
{
    [UnitOfWork(isTransactional: false)]
    [HttpPost("/bookings")]
    public async Task<ActionResult<BookingDto>> CreateAsync([FromBody] CreateBookingInput input)
    {
        var result = await bookings.CreateAsync(input);
        return result.IsReplay ? Ok(result.Booking) : StatusCode(StatusCodes.Status201Created, result.Booking);
    }
}
