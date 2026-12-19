using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Data.SqlClient;
using Volo.Abp.AspNetCore.ExceptionHandling;
using Volo.Abp.AspNetCore.Mvc.ExceptionHandling;
using Volo.Abp.DependencyInjection;

namespace AbpApi.Http;

[Dependency(ReplaceServices = true)]
[ExposeServices(typeof(AbpExceptionFilter))]
public class ApiExceptionFilter(IHttpExceptionStatusCodeFinder statusCodes) : AbpExceptionFilter
{
    private const int SqlCancelledByClient = 0;
    private const int SqlBatchAborted = 3980;

    protected override Task HandleAndWrapException(ExceptionContext context)
    {
        context.ExceptionHandled = true;
        var exception = context.Exception;
        if (IsCausedByClientHangingUp(context))
        {
            context.Result = new StatusCodeResult(StatusCodes.Status499ClientClosedRequest);
            return Task.CompletedTask;
        }

        if (exception is BadHttpRequestException)
        {
            context.Result = new BadRequestObjectResult(ApiError.InvalidRequest);
            return Task.CompletedTask;
        }

        LogException(context, out var errorInfo);
        if (exception.Data[AbpApiErrorCodes.RetryAfterKey] is int seconds)
        {
            context.HttpContext.Response.Headers.RetryAfter = seconds.ToString(CultureInfo.InvariantCulture);
        }

        context.Result = new ObjectResult(ApiError.FromErrorInfo(errorInfo))
        {
            StatusCode = (int)statusCodes.GetStatusCode(context.HttpContext, exception),
        };
        return Task.CompletedTask;
    }

    private static bool IsCausedByClientHangingUp(ExceptionContext context) =>
        context.HttpContext.RequestAborted.IsCancellationRequested
        && context.Exception.GetBaseException()
            is OperationCanceledException
            or SqlException { Number: SqlCancelledByClient or SqlBatchAborted };
}
