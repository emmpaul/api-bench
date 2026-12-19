using Volo.Abp.Application.Services;

namespace AbpApi.Services.Bookings;

public interface IBookingAppService : IApplicationService
{
    Task<BookingResultDto> CreateAsync(CreateBookingInput input);
}
