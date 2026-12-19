<?php

namespace App\Http\Controllers;

use App\Actions\Cart\ReplaceCart;
use App\Auth\PortalSession;
use App\Http\Requests\ReplaceCartRequest;
use App\Http\Resources\CartResource;
use Illuminate\Container\Attributes\CurrentUser;

class CartController extends Controller
{
    public function update(
        ReplaceCartRequest $request,
        #[CurrentUser] PortalSession $session,
        ReplaceCart $replaceCart,
    ): CartResource {
        return CartResource::make($replaceCart->handle($session, $request->lines()));
    }
}
