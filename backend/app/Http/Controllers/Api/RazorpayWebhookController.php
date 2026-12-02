<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PackagePurchase;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class RazorpayWebhookController extends Controller
{
    public function handle(
        Request $request,
        WalletService $walletService
    ): JsonResponse {
        $webhookSecret = config('services.razorpay.webhook_secret');

        if (empty($webhookSecret)) {
            return response()->json([
                'message' => 'Razorpay webhook secret is not configured.',
            ], 500);
        }

        $payload = $request->getContent();

        $expectedSignature = hash_hmac(
            'sha256',
            $payload,
            $webhookSecret
        );

        $receivedSignature = $request->header(
            'X-Razorpay-Signature',
            ''
        );

        if (
            empty($receivedSignature) ||
            !hash_equals($expectedSignature, $receivedSignature)
        ) {
            return response()->json([
                'message' => 'Invalid webhook signature.',
            ], 400);
        }

        $event = $request->input('event');

        // We process only captured payments.
        if ($event !== 'payment.captured') {
            return response()->json([
                'received' => true,
                'message' => 'Event ignored.',
            ]);
        }

        $payment = $request->input('payload.payment.entity');

        if (!$payment) {
            return response()->json([
                'message' => 'Payment information missing.',
            ], 400);
        }

        $orderId = $payment['order_id'] ?? null;
        $paymentId = $payment['id'] ?? null;

        if (!$orderId || !$paymentId) {
            return response()->json([
                'message' => 'Payment or order ID missing.',
            ], 400);
        }

        $purchase = PackagePurchase::where(
            'razorpay_order_id',
            $orderId
        )->first();

        if (!$purchase) {
            return response()->json([
                'message' => 'Purchase not found.',
            ], 404);
        }

        $expectedAmount = (int) round(
            (float) $purchase->amount * 100
        );

        if (
            ($payment['status'] ?? '') !== 'captured' ||
            (int) ($payment['amount'] ?? 0) !== $expectedAmount ||
            strtoupper($payment['currency'] ?? '') !== 'INR'
        ) {
            return response()->json([
                'message' => 'Payment details do not match the purchase.',
            ], 400);
        }

        try {
            $walletService->creditPurchase(
                $purchase,
                $paymentId
            );

            return response()->json([
                'received' => true,
                'message' => 'Payment processed successfully.',
            ]);

        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Unable to process payment.',
            ], 500);
        }
    }
}