<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\AgentController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\RazorpayWebhookController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\PackagePurchaseController;

Route::post('/login', [AuthController::class, 'login']);

// Public Stripe webhook (signature verified inside controller)
Route::post('/razorpay/webhook', [RazorpayWebhookController::class, 'handle']);

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Organization, Agent and Package management
    Route::middleware('role:super_admin,support')->group(function () {

        Route::apiResource('organizations', OrganizationController::class);

        Route::post('/organizations/bulk-status', [
            OrganizationController::class,
            'bulkUpdateStatus'
        ]);

        Route::get('/organizations-export', [
            OrganizationController::class,
            'export'
        ]);

        Route::apiResource('agents', AgentController::class);
        Route::apiResource('packages', PackageController::class);
    });

    // Checkout
    Route::middleware('role:super_admin')->post(
        '/checkout',
        [CheckoutController::class, 'store']
    );

    // Purchase history
    Route::middleware('role:super_admin,finance,support')->group(function () {
        Route::get('/package-purchases', [
            PackagePurchaseController::class,
            'index'
        ]);

        Route::get('/package-purchases/{id}', [
            PackagePurchaseController::class,
            'show'
        ]);
    });
});