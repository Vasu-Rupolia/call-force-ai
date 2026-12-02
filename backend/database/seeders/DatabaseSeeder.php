<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Test User',
                'password' => bcrypt('Password@123'),
            ]
        );

        $this->call([
            AdminUserSeeder::class,
            OrganizationSeeder::class,
            AgentSeeder::class,
            PackageSeeder::class,
            WalletTransactionSeeder::class,
            CallSeeder::class,
        ]);
    }
}