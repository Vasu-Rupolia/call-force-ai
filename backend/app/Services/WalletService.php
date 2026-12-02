<?php

namespace App\Services;

use App\Models\PackagePurchase;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;

class WalletService
{
    public function creditPurchase(
        PackagePurchase $purchase,
        ?string $razorpayPaymentId = null
    ): bool {
        return DB::transaction(function () use ($purchase, $razorpayPaymentId) {

            $lockedPurchase = PackagePurchase::whereKey($purchase->id)
                ->lockForUpdate()
                ->firstOrFail();

            // Prevent duplicate wallet credits.
            if (
                WalletTransaction::where(
                    'package_purchase_id',
                    $lockedPurchase->id
                )->exists()
            ) {
                return false;
            }

            $wallet = Wallet::firstOrCreate(
                ['organization_id' => $lockedPurchase->organization_id],
                ['balance' => 0]
            );

            $wallet = Wallet::whereKey($wallet->id)
                ->lockForUpdate()
                ->firstOrFail();

            $balanceBefore = $wallet->balance;
            $balanceAfter = $balanceBefore + $lockedPurchase->credits;

            $wallet->update([
                'balance' => $balanceAfter,
            ]);

            WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'package_purchase_id' => $lockedPurchase->id,
                'type' => 'credit',
                'credits' => $lockedPurchase->credits,
                'balance_before' => $balanceBefore,
                'balance_after' => $balanceAfter,
                'description' => 'Credits added for package: '
                    . $lockedPurchase->package_name,
            ]);

            $lockedPurchase->status = 'paid';
            $lockedPurchase->paid_at = now();

            if ($razorpayPaymentId) {
                $lockedPurchase->razorpay_payment_id = $razorpayPaymentId;
            }

            $lockedPurchase->save();

            return true;
        });
    }
}