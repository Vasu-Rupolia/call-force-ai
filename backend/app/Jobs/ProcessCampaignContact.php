<?php

namespace App\Jobs;

use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class ProcessCampaignContact implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    // Lock contention can release and retry the job indefinitely.
    public int $tries = 0;

    public int $timeout = 30;

    // Actual exceptions are limited to three.
    public int $maxExceptions = 3;

    private const MAX_CONCURRENT_CALLS = 3;

    private const LOCK_SECONDS = 45;

    public function __construct(public int $contactId) {}

    public function handle(): void
    {
        // Prevent duplicate jobs from processing the same contact.
        $contactLock = Cache::lock(
            "campaign-contact-{$this->contactId}",
            self::LOCK_SECONDS
        );

        if (!$contactLock->get()) {
            // Do not discard the job when another worker owns the lock.
            $this->release(5);
            return;
        }

        $organizationLock = null;

        try {
            $contact = CampaignContact::with('campaign')
                ->find($this->contactId);

            if (!$contact || !$contact->campaign) {
                return;
            }

            if (!in_array($contact->status, ['queued', 'calling'], true)) {
                return;
            }

            $organizationId = $contact->campaign->organization_id;

            // Allow a maximum of three concurrent calls per organization.
            for (
                $slot = 1;
                $slot <= self::MAX_CONCURRENT_CALLS;
                $slot++
            ) {
                $candidate = Cache::lock(
                    "campaign-org-{$organizationId}-slot-{$slot}",
                    self::LOCK_SECONDS
                );

                if ($candidate->get()) {
                    $organizationLock = $candidate;
                    break;
                }
            }

            if (!$organizationLock) {
                $this->release(5);
                return;
            }

            $this->processCall();

        } finally {
            if ($organizationLock) {
                $organizationLock->release();
            }

            $contactLock->release();
        }
    }

    private function processCall(): void
    {
        $campaignId = CampaignContact::whereKey($this->contactId)
            ->value('campaign_id');

        if (!$campaignId) {
            return;
        }

        // Lock campaign first, then contact, consistently.
        $contactData = DB::transaction(function () use ($campaignId) {
            $campaign = Campaign::whereKey($campaignId)
                ->lockForUpdate()
                ->first();

            if (!$campaign) {
                return null;
            }

            $contact = CampaignContact::whereKey($this->contactId)
                ->lockForUpdate()
                ->first();

            if (!$contact) {
                return null;
            }

            if ($campaign->status === 'stopped') {
                if ($contact->status === 'calling') {
                    $contact->update(['status' => 'stopped']);
                }

                return null;
            }

            if ($campaign->status === 'paused') {
                if ($contact->status === 'calling') {
                    $contact->update(['status' => 'queued']);
                }

                return null;
            }

            if ($campaign->status !== 'running') {
                return null;
            }

            if ($contact->status === 'queued') {
                $contact->update([
                    'status' => 'calling',
                    'attempts' => $contact->attempts + 1,
                ]);
            } elseif ($contact->status !== 'calling') {
                return null;
            }

            return [
                'contact_id' => $contact->id,
                'campaign_id' => $campaign->id,
            ];
        });

        if (!$contactData) {
            return;
        }

        // Simulated dialer processing.
        sleep(2);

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

            if (!$campaign) {
                return;
            }

            $contact = CampaignContact::whereKey($contactData['contact_id'])
                ->lockForUpdate()
                ->first();

            if (!$contact || $contact->status !== 'calling') {
                return;
            }

            if ($campaign->status === 'paused') {
                $contact->update(['status' => 'queued']);
                return;
            }

            if ($campaign->status === 'stopped') {
                $contact->update(['status' => 'stopped']);
                return;
            }

            if ($campaign->status !== 'running') {
                return;
            }

            $contact->update([
                'status' => $status,
                'duration_seconds' => $duration,
                'called_at' => now(),
                'failure_reason' => $status === 'failed'
                    ? 'Simulated dialer failure.'
                    : null,
            ]);

            $campaign->increment('processed_contacts');

            if ($status === 'completed') {
                $campaign->increment('successful_calls');
            } else {
                $campaign->increment('failed_calls');
            }

            $campaign->refresh();

            $this->completeCampaignIfFinished($campaign);
        });
    }

    private function completeCampaignIfFinished(Campaign $campaign): void
    {
        if ($campaign->processed_contacts >= $campaign->total_contacts) {
            $campaign->update([
                'status' => 'completed',
                'completed_at' => now(),
            ]);
        }
    }

    public function failed(Throwable $exception): void
    {
        $campaignId = CampaignContact::whereKey($this->contactId)
            ->value('campaign_id');

        if (!$campaignId) {
            return;
        }

        DB::transaction(function () use ($exception, $campaignId) {
            $campaign = Campaign::whereKey($campaignId)
                ->lockForUpdate()
                ->first();

            if (!$campaign) {
                return;
            }

            $contact = CampaignContact::whereKey($this->contactId)
                ->lockForUpdate()
                ->first();

            if (!$contact || $contact->status !== 'calling') {
                return;
            }

            if ($campaign->status === 'stopped') {
                $contact->update([
                    'status' => 'stopped',
                    'failure_reason' => 'Campaign stopped.',
                ]);

                return;
            }

            if ($campaign->status === 'paused') {
                $contact->update([
                    'status' => 'queued',
                    'failure_reason' => null,
                ]);

                return;
            }

            if ($campaign->status !== 'running') {
                return;
            }

            $contact->update([
                'status' => 'failed',
                'failure_reason' => 'Dialer job failed: ' . $exception->getMessage(),
                'called_at' => now(),
            ]);

            $campaign->increment('processed_contacts');
            $campaign->increment('failed_calls');

            $campaign->refresh();

            $this->completeCampaignIfFinished($campaign);
        });
    }
}