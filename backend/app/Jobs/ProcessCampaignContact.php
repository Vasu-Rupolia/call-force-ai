<?php

namespace App\Jobs;

use App\Models\Call;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Services\Dialers\SimulatedDialer;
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

    public int $tries = 0;

    public int $timeout = 30;

    public int $maxExceptions = 3;

    private const MAX_CONCURRENT_CALLS = 3;

    private const LOCK_SECONDS = 45;

    public function __construct(public int $contactId) {}

    public function handle(SimulatedDialer $dialer): void
    {
        $contactLock = Cache::lock(
            "campaign-contact-{$this->contactId}",
            self::LOCK_SECONDS
        );

        if (!$contactLock->get()) {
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

            $this->processCall($dialer);

        } finally {
            if ($organizationLock) {
                $organizationLock->release();
            }

            $contactLock->release();
        }
    }

    private function processCall(SimulatedDialer $dialer): void
    {
        $campaignId = CampaignContact::whereKey($this->contactId)
            ->value('campaign_id');

        if (!$campaignId) {
            return;
        }

        $callData = DB::transaction(function () use ($campaignId) {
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

            // Reuse an existing in-progress call if the job is retried.
            $call = Call::where('campaign_contact_id', $contact->id)
                ->where('status', 'in_progress')
                ->latest('id')
                ->first();

            if (!$call) {
                $call = Call::create([
                    'organization_id' => $campaign->organization_id,
                    'agent_id' => $campaign->agent_id,
                    'campaign_id' => $campaign->id,
                    'campaign_contact_id' => $contact->id,
                    'phone_number' => $contact->phone_number,
                    'direction' => 'outbound',
                    'provider' => 'simulated',
                    'status' => 'in_progress',
                    'duration_seconds' => 0,
                    'credits_used' => 0,
                    'cost' => 0,
                    'revenue' => 0,
                    'started_at' => now(),
                ]);
            }

            return [
                'campaign_id' => $campaign->id,
                'contact_id' => $contact->id,
                'call_id' => $call->id,
                'phone_number' => $contact->phone_number,
            ];
        });

        if (!$callData) {
            return;
        }

        $result = $dialer->dial($callData['phone_number']);

        $this->finishCall($callData, $result);
    }

    private function finishCall(array $callData, array $result): void
    {
        DB::transaction(function () use ($callData, $result) {
            $campaign = Campaign::whereKey($callData['campaign_id'])
                ->lockForUpdate()
                ->first();

            if (!$campaign) {
                return;
            }

            $contact = CampaignContact::whereKey($callData['contact_id'])
                ->lockForUpdate()
                ->first();

            $call = Call::whereKey($callData['call_id'])
                ->lockForUpdate()
                ->first();

            if (!$contact || !$call || $call->status !== 'in_progress') {
                return;
            }

            if ($campaign->status === 'paused') {
                $contact->update([
                    'status' => 'queued',
                    'failure_reason' => null,
                ]);

                $call->update([
                    'status' => 'cancelled',
                    'ended_at' => now(),
                    'failure_reason' => 'Campaign was paused during dialing.',
                ]);

                return;
            }

            if ($campaign->status === 'stopped') {
                $contact->update([
                    'status' => 'stopped',
                    'failure_reason' => 'Campaign stopped.',
                ]);

                $call->update([
                    'status' => 'cancelled',
                    'ended_at' => now(),
                    'failure_reason' => 'Campaign was stopped during dialing.',
                ]);

                return;
            }

            if ($campaign->status !== 'running') {
                return;
            }

            $status = $result['status'];
            $duration = (int) $result['duration_seconds'];
            $failureReason = $result['failure_reason'];

            $call->update([
                'status' => $status,
                'duration_seconds' => $duration,
                'ended_at' => now(),
                'failure_reason' => $failureReason,
            ]);

            $contact->update([
                'status' => $status,
                'duration_seconds' => $duration,
                'called_at' => now(),
                'failure_reason' => $failureReason,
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
        if (
            $campaign->processed_contacts >= $campaign->total_contacts
            && $campaign->status === 'running'
        ) {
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

            $call = Call::where('campaign_contact_id', $contact->id)
                ->where('status', 'in_progress')
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if ($campaign->status === 'stopped') {
                $contact->update([
                    'status' => 'stopped',
                    'failure_reason' => 'Campaign stopped.',
                ]);

                $call?->update([
                    'status' => 'cancelled',
                    'ended_at' => now(),
                    'failure_reason' => 'Campaign stopped.',
                ]);

                return;
            }

            if ($campaign->status === 'paused') {
                $contact->update([
                    'status' => 'queued',
                    'failure_reason' => null,
                ]);

                $call?->update([
                    'status' => 'cancelled',
                    'ended_at' => now(),
                    'failure_reason' => 'Campaign paused.',
                ]);

                return;
            }

            if ($campaign->status !== 'running') {
                return;
            }

            $reason = 'Dialer job failed: ' . $exception->getMessage();

            $contact->update([
                'status' => 'failed',
                'failure_reason' => $reason,
                'called_at' => now(),
            ]);

            $call?->update([
                'status' => 'failed',
                'ended_at' => now(),
                'failure_reason' => $reason,
            ]);

            $campaign->increment('processed_contacts');
            $campaign->increment('failed_calls');

            $campaign->refresh();

            $this->completeCampaignIfFinished($campaign);
        });
    }
}