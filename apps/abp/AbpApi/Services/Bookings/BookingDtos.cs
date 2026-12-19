namespace AbpApi.Services.Bookings;

public class CreateBookingInput
{
    public DateOnly? Date { get; set; }
}

public record BookingDto(string Number, string SupplierCode, DateOnly? Date);

public record BookingResultDto(BookingDto Booking, bool IsReplay);
