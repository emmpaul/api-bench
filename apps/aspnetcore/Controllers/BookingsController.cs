using AspNetCoreApi.Contracts;
using AspNetCoreApi.Data;
using AspNetCoreApi.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AspNetCoreApi.Controllers;

[ApiController]
[Authorize]
[Route("bookings")]
public sealed class BookingsController(CoreProcedures procedures) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Create(BookingRequest request, CancellationToken cancellationToken)
    {
        var booking = await procedures.BookVoucherAsync(HttpContext.GetSession().Token, request.Date, cancellationToken);
        return booking.Outcome switch
        {
            "booked" => StatusCode(StatusCodes.Status201Created, ToResponse(booking)),
            "replay" => Ok(ToResponse(booking)),
            "already_booked" or "refused" =>
                ApiError.Result(StatusCodes.Status409Conflict, "voucher_already_booked", "Ce bon ne peut plus être réservé."),
            "no_code" => ApiError.Result(StatusCodes.Status409Conflict, "no_code_available", "Plus aucun code chez le fournisseur."),
            _ => ApiError.FromOutcome(booking.Outcome),
        };
    }

    private static BookingResponse ToResponse(BookedVoucher booking) =>
        new(booking.BookingNumber!, booking.SupplierCode!, booking.OnDate);
}
