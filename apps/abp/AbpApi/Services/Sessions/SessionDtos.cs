using System.ComponentModel.DataAnnotations;

namespace AbpApi.Services.Sessions;

public class CreateSessionInput
{
    [Length(1, 40)]
    public required string Code { get; set; }

    public DateOnly? Date { get; set; }
}

public record SessionDto(string Token, string Kind, decimal? Balance, DateTimeOffset ExpiresAt);
