<?php

namespace App\Services\Dialers;

class SimulatedDialer
{
    public function dial(string $phoneNumber): array
    {
        // Simulated dialing delay. No real phone call is placed.
        sleep(2);

        $result = random_int(1, 100);

        if ($result <= 75) {
            return [
                'status' => 'completed',
                'duration_seconds' => random_int(30, 300),
                'failure_reason' => null,
            ];
        }

        if ($result <= 85) {
            return [
                'status' => 'no_answer',
                'duration_seconds' => 0,
                'failure_reason' => 'Contact did not answer.',
            ];
        }

        if ($result <= 93) {
            return [
                'status' => 'busy',
                'duration_seconds' => 0,
                'failure_reason' => 'Contact line was busy.',
            ];
        }

        return [
            'status' => 'failed',
            'duration_seconds' => 0,
            'failure_reason' => 'Simulated dialer failure.',
        ];
    }
}