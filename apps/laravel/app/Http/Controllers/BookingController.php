<?php

namespace App\Http\Controllers;

use App\Actions\Vouchers\BookVoucher;
use App\Auth\PortalSession;
use App\Http\Requests\BookVoucherRequest;
use App\Http\Resources\BookingResource;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\JsonResponse;

class BookingController extends Controller
{
    public function store(
        BookVoucherRequest $request,
        #[CurrentUser] PortalSession $session,
        BookVoucher $bookVoucher,
    ): JsonResponse {
        $booking = $bookVoucher->handle($session, $request->validated('date'));

        return BookingResource::make($booking)
            ->response()
            ->setStatusCode($booking->outcome === 'replay' ? 200 : 201);
    }
}
