<?php

namespace Tests\Feature;

use App\Models\PackagePurchase;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RazorpayWebhookTest extends TestCase
{
    use RefreshDatabase;

    public function test_captured_payment_credits_wallet_only_once(): void
    {
        $webhookSecret = 'test-webhook-secret';

        config([
            'services.razorpay.webhook_secret' => $webhookSecret,
        ]);

        // Create organization
        $organizationId = DB::table('organizations')->insertGetId([
            'name' => 'Webhook Test Organization',
            'email' => 'webhook-test@example.com',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Create pending purchase
        $purchase = PackagePurchase::create([
            'organization_id' => $organizationId,
            'package_id' => null,
            'package_name' => 'Test Package',
            'amount' => 499,
            'credits' => 1000,
            'status' => 'pending',
            'razorpay_order_id' => 'order_test_123',
        ]);

        $payloadData = [
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_test_123',
                        'order_id' => 'order_test_123',
                        'status' => 'captured',
                        'amount' => 49900,
                        'currency' => 'INR',
                    ],
                ],
            ],
        ];

        $payload = json_encode($payloadData);

        $signature = hash_hmac(
            'sha256',
            $payload,
            $webhookSecret
        );

        // First webhook call
        $this->callWebhook($payload, $signature)
            ->assertOk();

        // Duplicate webhook call
        $this->callWebhook($payload, $signature)
            ->assertOk();

        $wallet = Wallet::where(
            'organization_id',
            $organizationId
        )->firstOrFail();

        // Wallet must be credited only once
        $this->assertEquals(1000, $wallet->balance);

        // Only one transaction should exist
        $this->assertEquals(
            1,
            WalletTransaction::where(
                'package_purchase_id',
                $purchase->id
            )->count()
        );

        $this->assertDatabaseHas('package_purchases', [
            'id' => $purchase->id,
            'status' => 'paid',
            'razorpay_payment_id' => 'pay_test_123',
        ]);
    }

    public function test_webhook_rejects_invalid_signature(): void
    {
        config([
            'services.razorpay.webhook_secret' => 'test-webhook-secret',
        ]);

        $payload = json_encode([
            'event' => 'payment.captured',
        ]);

        $this->callWebhook($payload, 'invalid-signature')
            ->assertStatus(400)
            ->assertJson([
                'message' => 'Invalid webhook signature.',
            ]);
    }

    private function callWebhook(
        string $payload,
        string $signature
    ) {
        return $this->call(
            'POST',
            '/api/razorpay/webhook',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_X_RAZORPAY_SIGNATURE' => $signature,
            ],
            $payload
        );
    }
}