using AspNetCoreApi.Contracts;
using Microsoft.AspNetCore.Mvc;

namespace AspNetCoreApi.Controllers;

[ApiController]
public sealed class PingController : ControllerBase
{
    [HttpGet("/ping")]
    public PingResponse Get() => new("ok");
}
