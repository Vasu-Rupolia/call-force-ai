<?php

namespace App\Jobs;

use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;

class ProcessCampaignContact implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(
        public int $contactId
    ) {}

    public function handle(): void
    {
        $contactData = DB::transaction(function () {
            $contact = CampaignContact::whereKey($this->contactId)
                ->lockForUpdate()
                ->first();

            if (!$contact || $contact->status !== 'queued') {
                return null;
            }

            $campaign = Campaign::whereKey($contact->campaign_id)
                ->lockForUpdate()
                ->first();

            if (!$campaign || $campaign->status !== 'running') {
                return null;
            }

            $contact->update([
                'status' => 'calling',
                'attempts' => $contact->attempts + 1,
            ]);

            return [
                'contact_id' => $contact->id,
                'campaign_id' => $campaign->id,
            ];
        });

        if (!$contactData) {
            return;
        }

        // Simulate a fake dialer outcome.
        $result = random_int(1, 100);

        if ($result <= 75) {
            $status = 'completed';
            $duration = random_int(30, 300);
        } elseif ($result <= 85) {
            $status = 'no_answer';
            $duration = 0;
        } elseif ($result <= 93) {
            $status = 'busy';
            $duration = 0;
        } else {
            $status = 'failed';
            $duration = 0;
        }

        DB::transaction(function () use (
            $contactData,
            $status,
            $duration
        ) {
            $campaign = Campaign::whereKey($contactData['campaign_id'])
                ->lockForUpdate()
                ->first();

            $contact = CampaignContact::whereKey($contactData['contact_id'])
                ->lockForUpdate()
                ->first();

            if (!$campaign || !$contact || $contact->status !== 'calling') {
                return;
            }

            // Do not update results after a campaign has been stopped.
            if ($campaign->status === 'stopped') {
                $contact->update(['status' => 'pending']);
                return;
            }

            $contact->update([
                'status' => $status,
                'duration_seconds' => $duration,
                'called_at' => now(),
            ]);

            $campaign->increment('processed_contacts');

            if ($status === 'completed') {
                $campaign->increment('successful_calls');
            } else {
                $campaign->increment('failed_calls');
            }

            $campaign->refresh();

            if ($campaign->processed_contacts >= $campaign->total_contacts) {
                $campaign->update([
                    'status' => 'completed',
                    'completed_at' => now(),
                ]);
            }
        });
    }
}