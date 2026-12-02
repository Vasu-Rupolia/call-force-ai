<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\Wallet;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class WalletTransactionSeeder extends Seeder
{
    private const TARGET_TRANSACTIONS = 20000;
    private const CHUNK_SIZE = 500;

    public function run(): void
    {
        $existingCount = DB::table('wallet_transactions')
            ->where('description', 'like', 'Sample ledger transaction #%')
            ->count();

        if ($existingCount >= self::TARGET_TRANSACTIONS) {
            $this->command->info('20,000 sample wallet transactions already exist. Skipping.');
            return;
        }

        $organizations = Organization::orderBy('id')->get();

        if ($organizations->isEmpty()) {
            $this->command->warn('No organizations found. Run OrganizationSeeder first.');
            return;
        }

        DB::transaction(function () use ($organizations, $existingCount) {
            foreach ($organizations as $organization) {
                Wallet::firstOrCreate(
                    ['organization_id' => $organization->id],
                    ['balance' => 0]
                );
            }

            $wallets = Wallet::orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($wallets->isEmpty()) {
                return;
            }

            $balances = [];

            foreach ($wallets as $wallet) {
                $balances[$wallet->id] = (int) $wallet->balance;
            }

            $remaining = self::TARGET_TRANSACTIONS - $existingCount;
            $transactionNumber = $existingCount + 1;
            $rows = [];

            for ($i = 0; $i < $remaining; $i++) {
                $wallet = $wallets->random();
                $balanceBefore = $balances[$wallet->id];

                $type = fake()->randomElement(['credit', 'credit', 'debit']);
                $credits = random_int(10, 500);

                // Avoid negative wallet balances.
                if ($type === 'debit' && $balanceBefore < $credits) {
                    $type = 'credit';
                }

                $balanceAfter = $type === 'credit'
                    ? $balanceBefore + $credits
                    : $balanceBefore - $credits;

                $balances[$wallet->id] = $balanceAfter;

                $createdAt = now()->subDays(random_int(0, 180));

                $rows[] = [
                    'wallet_id' => $wallet->id,
                    'package_purchase_id' => null,
                    'type' => $type,
                    'credits' => $credits,
                    'balance_before' => $balanceBefore,
                    'balance_after' => $balanceAfter,
                    'description' => sprintf(
                        'Sample ledger transaction #%05d',
                        $transactionNumber
                    ),
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ];

                $transactionNumber++;

                if (count($rows) >= self::CHUNK_SIZE) {
                    DB::table('wallet_transactions')->insert($rows);
                    $rows = [];
                }
            }

            if (!empty($rows)) {
                DB::table('wallet_transactions')->insert($rows);
            }

            foreach ($balances as $walletId => $balance) {
                Wallet::whereKey($walletId)->update([
                    'balance' => $balance,
                ]);
            }
        });

        $this->command->info(
            self::TARGET_TRANSACTIONS . ' sample wallet transactions created successfully.'
        );
    }
}