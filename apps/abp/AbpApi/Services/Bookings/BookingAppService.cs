using AbpApi.Data;
using Volo.Abp;

namespace AbpApi.Services.Bookings;

public class BookingAppService(CoreProcedures procedures) : AbpApiAppService, IBookingAppService
{
    public async Task<BookingResultDto> CreateAsync(CreateBookingInput input)
    {
        var booked = await procedures.BookVoucherAsync(CurrentSession.Token, input.Date);
        return booked.Outcome switch
        {
            "booked" or "replay" => new BookingResultDto(
                new BookingDto(booked.BookingNumber!, booked.SupplierCode!, booked.OnDate), booked.Outcome == "replay"),
            "already_booked" or "refused" => throw new BusinessException(AbpApiErrorCodes.VoucherAlreadyBooked),
            "no_code" => throw new BusinessException(AbpApiErrorCodes.NoCodeAvailable),
            _ => throw AbpApiErrorCodes.FromOutcome(booked.Outcome),
        };
    }
}
