<?php

namespace App\Http\Controllers;

use App\Actions\Checkout\ReadReceipt;
use App\Auth\PortalSession;
use App\Contracts\PlacesOrders;
use App\Enums\ApiError;
use App\Exceptions\RefusedException;
use App\Http\Requests\CheckoutRequest;
use App\Http\Resources\OrderResource;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\JsonResponse;

class OrderController extends Controller
{
    public function store(
        CheckoutRequest $request,
        #[CurrentUser] PortalSession $session,
        PlacesOrders $placeOrder,
        ReadReceipt $readReceipt,
    ): JsonResponse {
        $placed = $placeOrder->handle($session, $request->validated('attemptKey'), $request->validated('paymentToken'));
        $receipt = $readReceipt->handle($session, $placed->number);

        $status = match ($receipt[0]->status) {
            'confirmed' => $placed->isReplay ? 200 : 201,
            'pending' => 202,
            default => throw new RefusedException(ApiError::PaymentDeclined),
        };

        return OrderResource::make($receipt)->response()->setStatusCode($status);
    }

    public function show(string $number, #[CurrentUser] PortalSession $session, ReadReceipt $readReceipt): OrderResource
    {
        return OrderResource::make($readReceipt->handle($session, $number));
    }
}
