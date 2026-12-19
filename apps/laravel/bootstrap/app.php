<?php

use App\Enums\ApiError;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Foundation\Http\Middleware\ConvertEmptyStringsToNull;
use Illuminate\Foundation\Http\Middleware\TrimStrings;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        apiPrefix: '',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->remove([TrimStrings::class, ConvertEmptyStringsToNull::class]);
        $middleware->redirectGuestsTo(fn (): null => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(fn (ValidationException $exception) => ApiError::InvalidRequest->response(
            message: 'Entrée invalide : '.implode(', ', $exception->validator->errors()->keys()).'.',
        ));
        $exceptions->render(fn (AuthenticationException $exception) => ApiError::InvalidSession->response([
            'WWW-Authenticate' => 'Bearer',
        ]));
        $exceptions->render(fn (HttpExceptionInterface $exception) => ApiError::fromStatus($exception->getStatusCode())
            ->response($exception->getHeaders()));
        $exceptions->render(fn (Throwable $exception) => ApiError::InternalError->response());
    })->create();
