<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\AgentController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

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

        // Route::apiResource('agents', AgentController::class);
        Route::apiResource('organizations', OrganizationController::class);
        Route::apiResource('agents', AgentController::class);
    });
});