<?php

use App\Http\Controllers\BookingController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PingController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\SessionController;
use Illuminate\Support\Facades\Route;

Route::get('/ping', PingController::class);
Route::post('/sessions', [SessionController::class, 'store']);
Route::get('/categories', [CategoryController::class, 'index']);

Route::middleware('auth')->group(function (): void {
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::put('/cart', [CartController::class, 'update']);
    Route::post('/checkout', [OrderController::class, 'store']);
    Route::get('/orders/{number}', [OrderController::class, 'show']);
    Route::post('/bookings', [BookingController::class, 'store']);
});
