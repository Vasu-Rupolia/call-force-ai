<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Jobs\ProcessCampaignContact;

class CampaignController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $campaigns = Campaign::with(['organization:id,name', 'agent:id,name'])
            ->when($request->filled('organization_id'), function ($query) use ($request) {
                $query->where('organization_id', $request->organization_id);
            })
            ->when($request->filled('status'), function ($query) use ($request) {
                $query->where('status', $request->status);
            })
            ->latest()
            ->paginate($request->integer('per_page', 15));

        return response()->json($campaigns);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'organization_id' => ['required', 'integer', 'exists:organizations,id'],
            'agent_id' => ['required', 'integer', 'exists:agents,id'],
            'name' => ['required', 'string', 'max:255'],
            'contacts' => ['required', 'file', 'mimes:csv,txt', 'max:10240'],
        ]);

        $agent = Agent::where('id', $validated['agent_id'])
            ->where('organization_id', $validated['organization_id'])
            ->first();

        if (!$agent) {
            throw ValidationException::withMessages([
                'agent_id' => ['Selected agent does not belong to this organization.'],
            ]);
        }

        if ($agent->status !== 'active') {
            throw ValidationException::withMessages([
                'agent_id' => ['Selected agent must be active.'],
            ]);
        }

        $file = fopen($validated['contacts']->getRealPath(), 'r');

        if (!$file) {
            throw ValidationException::withMessages([
                'contacts' => ['Unable to read uploaded CSV file.'],
            ]);
        }

        $header = fgetcsv($file);

        if (!$header) {
            fclose($file);

            throw ValidationException::withMessages([
                'contacts' => ['CSV file is empty.'],
            ]);
        }

        $header = array_map(
            fn ($value) => strtolower(trim((string) $value)),
            $header
        );

        $phoneIndex = array_search('phone_number', $header);
        $nameIndex = array_search('name', $header);

        if ($phoneIndex === false) {
            fclose($file);

            throw ValidationException::withMessages([
                'contacts' => ['CSV must contain a phone_number column.'],
            ]);
        }

        $contacts = [];
        $seen = [];
        $invalidRows = 0;

        while (($row = fgetcsv($file)) !== false) {
            $phone = trim((string) ($row[$phoneIndex] ?? ''));

            if (!preg_match('/^\+[1-9]\d{7,14}$/', $phone)) {
                $invalidRows++;
                continue;
            }

            if (isset($seen[$phone])) {
                continue;
            }

            $seen[$phone] = true;

            $contacts[] = [
                'phone_number' => $phone,
                'name' => $nameIndex !== false
                    ? trim((string) ($row[$nameIndex] ?? '')) ?: null
                    : null,
            ];

            if (count($contacts) > 10000) {
                fclose($file);

                throw ValidationException::withMessages([
                    'contacts' => ['Maximum 10,000 unique contacts are allowed per campaign.'],
                ]);
            }
        }

        fclose($file);

        if (empty($contacts)) {
            throw ValidationException::withMessages([
                'contacts' => ['CSV contains no valid phone numbers. Use international E.164 format.'],
            ]);
        }

        $campaign = DB::transaction(function () use ($validated, $contacts) {
            $campaign = Campaign::create([
                'organization_id' => $validated['organization_id'],
                'agent_id' => $validated['agent_id'],
                'name' => $validated['name'],
                'status' => 'draft',
                'total_contacts' => count($contacts),
            ]);

            foreach (array_chunk($contacts, 500) as $chunk) {
                $records = array_map(function ($contact) use ($campaign) {
                    return [
                        'campaign_id' => $campaign->id,
                        'phone_number' => $contact['phone_number'],
                        'name' => $contact['name'],
                        'status' => 'pending',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }, $chunk);

                CampaignContact::insert($records);
            }

            return $campaign;
        });

        return response()->json([
            'message' => 'Campaign created and contacts imported successfully.',
            'campaign' => $campaign->load(['organization:id,name', 'agent:id,name']),
            'imported_contacts' => count($contacts),
            'invalid_rows_skipped' => $invalidRows,
        ], 201);
    }

    public function show(Campaign $campaign): JsonResponse
    {
        return response()->json(
            $campaign->load([
                'organization:id,name',
                'agent:id,name',
                'contacts' => fn ($query) => $query->latest()->limit(100),
            ])
        );
    }


    public function start(Campaign $campaign): JsonResponse
    {
        $contactIds = DB::transaction(function () use ($campaign) {
            $campaign = Campaign::whereKey($campaign->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (!in_array($campaign->status, ['draft'], true)) {
                abort(422, 'Only draft campaigns can be started.');
            }

            $activeCampaign = Campaign::where('agent_id', $campaign->agent_id)
                ->whereIn('status', ['queued', 'running', 'paused'])
                ->exists();

            if ($activeCampaign) {
                abort(422, 'This agent already has an active campaign.');
            }

            $duplicatePhone = DB::table('campaign_contacts as current')
                ->join('campaign_contacts as existing', 'current.phone_number', '=', 'existing.phone_number')
                ->join('campaigns', 'existing.campaign_id', '=', 'campaigns.id')
                ->where('current.campaign_id', $campaign->id)
                ->where('campaigns.organization_id', $campaign->organization_id)
                ->where('campaigns.id', '!=', $campaign->id)
                ->whereIn('campaigns.status', ['queued', 'running', 'paused'])
                ->exists();

            if ($duplicatePhone) {
                abort(422, 'Some phone numbers are already part of another active campaign for this organization.');
            }

            $campaign->contacts()
                ->where('status', 'pending')
                ->update(['status' => 'queued']);

            $campaign->update([
                'status' => 'running',
                'started_at' => now(),
            ]);

            return $campaign->contacts()
                ->where('status', 'queued')
                ->pluck('id')
                ->all();
        });

        foreach ($contactIds as $contactId) {
            ProcessCampaignContact::dispatch($contactId);
        }

        return response()->json([
            'message' => 'Campaign started successfully.',
            'queued_contacts' => count($contactIds),
            'campaign' => $campaign->fresh(),
        ]);
    }

    public function pause(Campaign $campaign): JsonResponse
    {
        if ($campaign->status !== 'running') {
            abort(422, 'Only running campaigns can be paused.');
        }

        $campaign->update(['status' => 'paused']);

        return response()->json([
            'message' => 'Campaign paused successfully.',
            'campaign' => $campaign->fresh(),
        ]);
    }

    public function resume(Campaign $campaign): JsonResponse
    {
        $contactIds = DB::transaction(function () use ($campaign) {
            $campaign = Campaign::whereKey($campaign->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($campaign->status !== 'paused') {
                abort(422, 'Only paused campaigns can be resumed.');
            }

            $campaign->update(['status' => 'running']);

            return $campaign->contacts()
                ->where('status', 'queued')
                ->pluck('id')
                ->all();
        });

        foreach ($contactIds as $contactId) {
            ProcessCampaignContact::dispatch($contactId);
        }

        return response()->json([
            'message' => 'Campaign resumed successfully.',
            'queued_contacts' => count($contactIds),
            'campaign' => $campaign->fresh(),
        ]);
    }

    public function stop(Campaign $campaign): JsonResponse
    {
        DB::transaction(function () use ($campaign) {
            $campaign = Campaign::whereKey($campaign->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (!in_array($campaign->status, ['running', 'paused', 'queued'], true)) {
                abort(422, 'This campaign cannot be stopped.');
            }

            $campaign->update([
                'status' => 'stopped',
                'completed_at' => now(),
            ]);

            $campaign->contacts()
                ->whereIn('status', ['pending', 'queued'])
                ->update(['status' => 'stopped']);
        });

        return response()->json([
            'message' => 'Campaign stopped successfully.',
            'campaign' => $campaign->fresh(),
        ]);
    }

    public function progress(Campaign $campaign): JsonResponse
    {
        $counts = $campaign->contacts()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $total = $campaign->total_contacts;
        $processed = $campaign->processed_contacts;

        return response()->json([
            'campaign_id' => $campaign->id,
            'name' => $campaign->name,
            'status' => $campaign->status,
            'total_contacts' => $total,
            'processed_contacts' => $processed,
            'pending_contacts' => (int) ($counts['pending'] ?? 0),
            'queued_contacts' => (int) ($counts['queued'] ?? 0),
            'calling_contacts' => (int) ($counts['calling'] ?? 0),
            'successful_calls' => $campaign->successful_calls,
            'failed_calls' => $campaign->failed_calls,
            'completion_percentage' => $total > 0
                ? round(($processed / $total) * 100, 2)
                : 0,
        ]);
    }

    public function contacts(Request $request, Campaign $campaign): JsonResponse
    {
        $validated = $request->validate([
            'status' => [
                'nullable',
                'in:pending,queued,calling,completed,failed,no_answer,busy,stopped',
            ],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $contacts = $campaign->contacts()
            ->when($request->filled('status'), function ($query) use ($validated) {
                $query->where('status', $validated['status']);
            })
            ->when($request->filled('search'), function ($query) use ($validated) {
                $query->where(function ($subQuery) use ($validated) {
                    $subQuery->where('phone_number', 'like', '%' . $validated['search'] . '%')
                        ->orWhere('name', 'like', '%' . $validated['search'] . '%');
                });
            })
            ->latest()
            ->paginate($validated['per_page'] ?? 20);

        return response()->json($contacts);
    }

}