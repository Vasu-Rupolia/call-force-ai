<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Razorpay\Api\Api;
use Throwable;

class CheckoutController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'organization_id' => ['required', 'exists:organizations,id'],
            'package_id' => ['required', 'exists:packages,id'],
        ]);

        $package = Package::where('status', 'active')
            ->findOrFail($validated['package_id']);

        $key = config('services.razorpay.key');
        $secret = config('services.razorpay.secret');

        if (empty($key) || empty($secret)) {
            return response()->json([
                'message' => 'Razorpay API keys are not configured.',
            ], 500);
        }

        $purchase = PackagePurchase::create([
            'organization_id' => $validated['organization_id'],
            'package_id' => $package->id,
            'package_name' => $package->name,
            'amount' => $package->price,
            'credits' => $package->credits,
            'status' => 'pending',
        ]);

        try {
            $api = new Api($key, $secret);

            $order = $api->order->create([
                'receipt' => 'purchase_' . $purchase->id,
                'amount' => (int) round((float) $package->price * 100),
                'currency' => 'INR',
                'notes' => [
                    'purchase_id' => (string) $purchase->id,
                    'organization_id' => (string) $purchase->organization_id,
                    'package_name' => $package->name,
                ],
            ]);

            $purchase->update([
                'razorpay_order_id' => $order['id'],
            ]);

            return response()->json([
                'message' => 'Razorpay order created successfully.',
                'purchase' => $purchase,
                'razorpay' => [
                    'key' => $key,
                    'order_id' => $order['id'],
                    'amount' => $order['amount'],
                    'currency' => $order['currency'],
                    'name' => 'Call Force AI',
                    'description' => $package->name,
                ],
            ], 201);
        } catch (Throwable $exception) {
            $purchase->update(['status' => 'failed']);

            report($exception);

            return response()->json([
                'message' => 'Unable to create Razorpay order.',
            ], 500);
        }
    }

    public function verify(
        Request $request,
        WalletService $walletService
    ): JsonResponse {
        $validated = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        $key = config('services.razorpay.key');
        $secret = config('services.razorpay.secret');

        if (empty($key) || empty($secret)) {
            return response()->json([
                'message' => 'Razorpay API keys are not configured.',
            ], 500);
        }

        $purchase = PackagePurchase::where(
            'razorpay_order_id',
            $validated['razorpay_order_id']
        )->first();

        if (!$purchase) {
            return response()->json([
                'message' => 'Purchase not found.',
            ], 404);
        }

        $expectedSignature = hash_hmac(
            'sha256',
            $validated['razorpay_order_id'] . '|' .
                $validated['razorpay_payment_id'],
            $secret
        );

        if (!hash_equals($expectedSignature, $validated['razorpay_signature'])) {
            return response()->json([
                'message' => 'Invalid payment signature.',
            ], 400);
        }

        try {
            $api = new Api($key, $secret);

            $payment = $api->payment->fetch(
                $validated['razorpay_payment_id']
            );

            $expectedAmount = (int) round(
                (float) $purchase->amount * 100
            );

            if (
                $payment['order_id'] !== $purchase->razorpay_order_id ||
                $payment['status'] !== 'captured' ||
                (int) $payment['amount'] !== $expectedAmount ||
                strtoupper($payment['currency']) !== 'INR'
            ) {
                return response()->json([
                    'message' => 'Payment details do not match the purchase.',
                ], 400);
            }

            $walletService->creditPurchase(
                $purchase,
                $validated['razorpay_payment_id']
            );

            return response()->json([
                'message' => 'Payment verified and wallet credited successfully.',
                'purchase' => $purchase->fresh(),
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Unable to verify payment. Please check purchase history.',
            ], 500);
        }
    }
}