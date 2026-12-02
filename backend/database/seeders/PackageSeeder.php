<?php

namespace Database\Seeders;

use App\Models\Package;
use Illuminate\Database\Seeder;

class PackageSeeder extends Seeder
{
    public function run(): void
    {
        $packages = [
            [
                'name' => 'Starter',
                'description' => 'For small businesses getting started with AI calling.',
                'price' => 499,
                'credits' => 1000,
                'status' => 'active',
            ],
            [
                'name' => 'Growth',
                'description' => 'For growing businesses with regular calling needs.',
                'price' => 1999,
                'credits' => 5000,
                'status' => 'active',
            ],
            [
                'name' => 'Business',
                'description' => 'For businesses with higher calling volumes.',
                'price' => 4999,
                'credits' => 15000,
                'status' => 'active',
            ],
            [
                'name' => 'Enterprise',
                'description' => 'For large-scale AI calling operations.',
                'price' => 9999,
                'credits' => 40000,
                'status' => 'active',
            ],
        ];

        foreach ($packages as $package) {
            Package::updateOrCreate(
                ['name' => $package['name']],
                $package
            );
        }

        $this->command->info('4 sample packages created/updated successfully.');
    }
}