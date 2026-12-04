<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Call;
use Illuminate\Http\Request;

class CallsController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'campaign_id' => ['nullable', 'integer', 'exists:campaigns,id'],
            'agent_id' => ['nullable', 'integer', 'exists:agents,id'],
            'status' => ['nullable', 'string', 'max:30'],
            'direction' => ['nullable', 'in:inbound,outbound'],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Call::with([
            'organization',
            'agent',
            'campaign',
            'campaignContact',
        ]);

        $query->when(
            $filters['organization_id'] ?? null,
            fn ($q, $id) => $q->where('organization_id', $id)
        );

        $query->when(
            $filters['campaign_id'] ?? null,
            fn ($q, $id) => $q->where('campaign_id', $id)
        );

        $query->when(
            $filters['agent_id'] ?? null,
            fn ($q, $id) => $q->where('agent_id', $id)
        );

        $query->when(
            $filters['status'] ?? null,
            fn ($q, $status) => $q->where('status', $status)
        );

        $query->when(
            $filters['direction'] ?? null,
            fn ($q, $direction) => $q->where('direction', $direction)
        );

        $query->when(
            $filters['search'] ?? null,
            function ($q, $search) {
                $q->where('phone_number', 'like', "%{$search}%");
            }
        );

        $calls = $query
            ->latest()
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return response()->json($calls);
    }

    public function show(Call $call)
    {
        $call->load([
            'organization',
            'agent',
            'campaign',
            'campaignContact',
        ]);

        return response()->json([
            'call' => $call,
        ]);
    }
}