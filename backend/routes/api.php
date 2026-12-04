<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\AgentController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\RazorpayWebhookController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\PackagePurchaseController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\CampaignController;
use App\Http\Controllers\Api\CallsController;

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

    Route::middleware('role:super_admin')->post(
        '/checkout/verify',
        [CheckoutController::class, 'verify']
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

    Route::middleware('role:super_admin,finance,support')->get(
        '/dashboard',
        [DashboardController::class, 'index']
    );

    Route::middleware('role:super_admin,finance')->group(function () {
        Route::get('/finance/ledger', [FinanceController::class, 'index']);
        Route::get('/finance/export', [FinanceController::class, 'export']);
        Route::get('/finance/summary', [FinanceController::class, 'summary']);
    });

    Route::middleware('role:super_admin,support')->group(function () {
        Route::get('/campaigns', [CampaignController::class, 'index']);
        Route::post('/campaigns', [CampaignController::class, 'store']);
        Route::get('/campaigns/{campaign}', [CampaignController::class, 'show']);
        Route::post('/campaigns/{campaign}/start', [CampaignController::class, 'start']);
        Route::post('/campaigns/{campaign}/pause', [CampaignController::class, 'pause']);
        Route::post('/campaigns/{campaign}/resume', [CampaignController::class, 'resume']);
        Route::post('/campaigns/{campaign}/stop', [CampaignController::class, 'stop']);
        Route::get('/campaigns/{campaign}/progress', [CampaignController::class, 'progress']);
        Route::get('/campaigns/{campaign}/contacts', [CampaignController::class, 'contacts']);
    });

    Route::middleware('role:super_admin,support,finance')->group(function () {
        Route::get('/calls', [CallsController::class, 'index']);
        Route::get('/calls/{call}', [CallsController::class, 'show']);
    });
});