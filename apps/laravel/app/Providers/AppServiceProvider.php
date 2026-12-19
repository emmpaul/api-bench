<?php

namespace App\Providers;

use App\Actions\Checkout\PlaceHeldOrder;
use App\Actions\Checkout\PlaceLockedOrder;
use App\Actions\Sessions\ResolveSession;
use App\Auth\PortalSession;
use App\Contracts\PlacesOrders;
use App\Database\CoreConnection;
use App\Database\DriverConnectionLoss;
use App\Enums\CheckoutMode;
use App\Validation\StrictValidator;
use Illuminate\Database\Connection;
use Illuminate\Database\LostConnectionDetector;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Factory;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PlacesOrders::class, match (config('portal.checkout_mode')) {
            CheckoutMode::Hold => PlaceHeldOrder::class,
            CheckoutMode::Lock => PlaceLockedOrder::class,
        });

        Connection::resolverFor('sqlsrv', fn (...$arguments) => new CoreConnection(...$arguments));
        LostConnectionDetector::detectUsing(DriverConnectionLoss::matches(...));

        $this->callAfterResolving('validator', function (Factory $validator): void {
            $validator->resolver(fn (...$arguments) => new StrictValidator(...$arguments));
        });
    }

    public function boot(): void
    {
        JsonResource::withoutWrapping();

        Auth::viaRequest(
            'portal-session',
            fn (Request $request): ?PortalSession => $this->app->make(ResolveSession::class)->handle($request),
        );
    }
}
