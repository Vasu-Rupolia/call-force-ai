<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\Organization;
use Illuminate\Database\Seeder;

class AgentSeeder extends Seeder
{
    public function run(): void
    {
        $organizationIds = Organization::orderBy('id')->pluck('id')->all();

        if (empty($organizationIds)) {
            $this->command->warn('No organizations found. Run OrganizationSeeder first.');
            return;
        }

        $agents = [
            ['Rahul Sharma', '9876500001', 'male', ['English', 'Hindi'], 'active', 'inbound', 'sip'],
            ['Priya Verma', '9876500002', 'female', ['English', 'Hindi'], 'active', 'outbound', 'web'],
            ['Amit Patel', '9876500003', 'male', ['Hindi', 'Gujarati'], 'inactive', 'inbound', 'web'],
            ['Neha Singh', '9876500004', 'female', ['English'], 'active', 'outbound', 'sip'],
            ['Vikram Mehta', '9876500005', 'male', ['English', 'Hindi'], 'active', 'inbound', 'web'],
            ['Anjali Gupta', '9876500006', 'female', ['Hindi'], 'inactive', 'outbound', 'sip'],
            ['Rohit Kumar', '9876500007', 'male', ['English', 'Hindi'], 'active', 'outbound', 'web'],
            ['Sneha Joshi', '9876500008', 'female', ['English', 'Marathi'], 'active', 'inbound', 'sip'],
            ['Karan Malhotra', '9876500009', 'male', ['Hindi', 'Punjabi'], 'inactive', 'outbound', 'web'],
            ['Pooja Agarwal', '9876500010', 'female', ['English', 'Hindi'], 'active', 'inbound', 'web'],
            ['Arjun Reddy', '9876500011', 'male', ['English', 'Telugu'], 'active', 'outbound', 'sip'],
            ['Meera Nair', '9876500012', 'female', ['English', 'Malayalam'], 'inactive', 'inbound', 'web'],
            ['Sanjay Yadav', '9876500013', 'male', ['Hindi'], 'active', 'outbound', 'web'],
            ['Kavita Rao', '9876500014', 'female', ['English', 'Kannada'], 'active', 'inbound', 'sip'],
            ['Manish Jain', '9876500015', 'male', ['English', 'Hindi'], 'inactive', 'outbound', 'sip'],
        ];

        foreach ($agents as $index => $agent) {
            Agent::updateOrCreate(
                ['phone' => $agent[1]],
                [
                    'organization_id' => $organizationIds[$index % count($organizationIds)],
                    'name' => $agent[0],
                    'voice' => $agent[2],
                    'languages' => $agent[3],
                    'status' => $agent[4],
                    'direction' => $agent[5],
                    'call_type' => $agent[6],
                    'call_transfer_enabled' => $index % 3 === 0,
                    'call_transfer_number' => $index % 3 === 0 ? '9876599999' : null,
                    'system_prompt' => 'You are a helpful AI customer support agent.',
                ]
            );
        }

        // Add 185 more agents, using deterministic phone numbers.
        for ($i = 1; $i <= 185; $i++) {
            $phone = '98766' . str_pad((string) $i, 5, '0', STR_PAD_LEFT);
            $index = $i - 1;

            Agent::updateOrCreate(
                ['phone' => $phone],
                [
                    'organization_id' => $organizationIds[
                        ($index + count($agents)) % count($organizationIds)
                    ],
                    'name' => fake()->name(),
                    'voice' => fake()->randomElement(['male', 'female']),
                    'languages' => fake()->randomElement([
                        ['English', 'Hindi'],
                        ['English'],
                        ['Hindi', 'Gujarati'],
                        ['English', 'Marathi'],
                        ['English', 'Tamil'],
                    ]),
                    'status' => fake()->randomElement(['active', 'active', 'inactive']),
                    'direction' => fake()->randomElement(['inbound', 'outbound']),
                    'call_type' => fake()->randomElement(['sip', 'web']),
                    'call_transfer_enabled' => $index % 3 === 0,
                    'call_transfer_number' => $index % 3 === 0 ? '9876599999' : null,
                    'system_prompt' => 'You are a helpful AI customer support agent.',
                ]
            );
        }

        $this->command->info('200 sample agents created/updated successfully.');
    }
}