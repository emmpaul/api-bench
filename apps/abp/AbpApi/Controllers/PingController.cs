using Microsoft.AspNetCore.Mvc;

namespace AbpApi.Controllers;

public record PingDto(string Status);

public class PingController : AbpApiController
{
    [HttpGet("/ping")]
    public PingDto Get() => new("ok");
}
