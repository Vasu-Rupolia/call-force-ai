<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\Call;
use App\Models\Organization;
use Illuminate\Database\Seeder;

class CallSeeder extends Seeder
{
    public function run(): void
    {
        // Avoid duplicate sample calls when seeder runs again.
        if (Call::exists()) {
            $this->command->info('Call records already exist. Skipping seeder.');
            return;
        }

        $organizations = Organization::all();

        if ($organizations->isEmpty()) {
            $this->command->warn('No organizations found. Run OrganizationSeeder first.');
            return;
        }

        $created = 0;

        for ($i = 0; $i < 500; $i++) {
            $organization = $organizations->random();

            // Select an agent belonging to this organization.
            $agent = Agent::where(
                'organization_id',
                $organization->id
            )->inRandomOrder()->first();

            $status = fake()->randomElement([
                'completed',
                'completed',
                'completed',
                'failed',
                'no_answer',
                'busy',
            ]);

            $duration = $status === 'completed'
                ? fake()->numberBetween(30, 900)
                : 0;

            $cost = $status === 'completed'
                ? round($duration * 0.08, 2)
                : 0;

            $revenue = $status === 'completed'
                ? round($duration * 0.15, 2)
                : 0;

            $startedAt = fake()->dateTimeBetween(
                '-6 months',
                'now'
            );

            Call::create([
                'organization_id' => $organization->id,
                'agent_id' => $agent?->id,
                'phone_number' => '+91' . fake()->numerify('##########'),
                'direction' => fake()->randomElement([
                    'inbound',
                    'outbound',
                ]),
                'status' => $status,
                'duration_seconds' => $duration,
                'credits_used' => $status === 'completed'
                    ? (int) ceil($duration / 60)
                    : 0,
                'cost' => $cost,
                'revenue' => $revenue,
                'started_at' => $startedAt,
                'ended_at' => $status === 'completed'
                    ? date('Y-m-d H:i:s', strtotime($startedAt->format('Y-m-d H:i:s') . " +{$duration} seconds"))
                    : null,
                'created_at' => $startedAt,
                'updated_at' => $startedAt,
            ]);

            $created++;
        }

        $this->command->info("{$created} sample call records created successfully.");
    }
}