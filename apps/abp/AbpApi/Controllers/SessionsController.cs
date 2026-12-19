using System.ComponentModel.DataAnnotations;
using AbpApi.Services.Sessions;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Uow;

namespace AbpApi.Controllers;

public class SessionsController(ISessionAppService sessions) : AbpApiController
{
    [UnitOfWork(isTransactional: false)]
    [HttpPost("/sessions")]
    public async Task<ActionResult<SessionDto>> CreateAsync(
        [FromHeader(Name = "X-Client-Key"), Length(1, 64)] string clientKey, [FromBody] CreateSessionInput input) =>
        StatusCode(StatusCodes.Status201Created, await sessions.CreateAsync(clientKey, input));
}
