<?php

namespace App\Http\Controllers;

use App\Actions\Catalog\FindProduct;
use App\Actions\Catalog\ListProducts;
use App\Auth\PortalSession;
use App\Http\Requests\ListProductsRequest;
use App\Http\Requests\ShowProductRequest;
use App\Http\Resources\ProductPageResource;
use App\Http\Resources\ProductResource;
use Illuminate\Container\Attributes\CurrentUser;

class ProductController extends Controller
{
    public function index(
        ListProductsRequest $request,
        #[CurrentUser] PortalSession $session,
        ListProducts $listProducts,
    ): ProductPageResource {
        return ProductPageResource::make($listProducts->handle($session->catalogId, $request->filters()));
    }

    public function show(
        ShowProductRequest $request,
        #[CurrentUser] PortalSession $session,
        FindProduct $findProduct,
    ): ProductResource {
        return ProductResource::make(
            $findProduct->handle($session->catalogId, $request->productId(), $request->lang()),
        );
    }
}
