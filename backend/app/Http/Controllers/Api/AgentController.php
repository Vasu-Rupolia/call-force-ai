<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AgentController extends Controller
{
    public function index(Request $request)
    {
        $validated = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'organization_id' => ['sometimes', 'integer', 'exists:organizations,id'],
            'status' => ['sometimes', Rule::in(['active', 'inactive'])],
            'direction' => ['sometimes', Rule::in(['inbound', 'outbound'])],
            'call_type' => ['sometimes', Rule::in(['sip', 'web'])],
            'search' => ['sometimes', 'string', 'max:255'],
        ]);

        $agents = Agent::with('organization')
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->search;

                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhereHas('organization', function ($orgQuery) use ($search) {
                            $orgQuery->where('name', 'like', "%{$search}%");
                        });
                });
            })
            ->when($request->filled('organization_id'), fn ($query) =>
                $query->where('organization_id', $request->organization_id)
            )
            ->when($request->filled('status'), fn ($query) =>
                $query->where('status', $request->status)
            )
            ->when($request->filled('direction'), fn ($query) =>
                $query->where('direction', $request->direction)
            )
            ->when($request->filled('call_type'), fn ($query) =>
                $query->where('call_type', $request->call_type)
            )
            ->latest()
            ->paginate($request->integer('per_page', 10));

        return response()->json($agents);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'organization_id' => ['required', 'exists:organizations,id'],
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'voice' => ['nullable', 'string', 'max:100'],
            'languages' => ['nullable', 'array'],
            'languages.*' => ['string', 'max:100'],
            'status' => ['sometimes', Rule::in(['active', 'inactive'])],
            'direction' => ['required', Rule::in(['inbound', 'outbound'])],
            'call_type' => ['required', Rule::in(['sip', 'web'])],
            'call_transfer_enabled' => ['sometimes', 'boolean'],
            'call_transfer_number' => [
                'nullable',
                'required_if:call_transfer_enabled,true',
                'string',
                'max:30',
            ],
            'system_prompt' => ['nullable', 'string', 'max:10000'],
        ]);

        if (empty($validated['call_transfer_enabled'])) {
            $validated['call_transfer_number'] = null;
        }

        $agent = Agent::create($validated);

        return response()->json([
            'message' => 'Agent created successfully.',
            'data' => $agent->load('organization'),
        ], 201);
    }

    public function show(Agent $agent)
    {
        return response()->json([
            'data' => $agent->load('organization'),
        ]);
    }

    public function update(Request $request, Agent $agent)
    {
        $validated = $request->validate([
            'organization_id' => ['sometimes', 'required', 'exists:organizations,id'],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'required', 'string', 'max:30'],
            'voice' => ['sometimes', 'nullable', 'string', 'max:100'],
            'languages' => ['sometimes', 'nullable', 'array'],
            'languages.*' => ['string', 'max:100'],
            'status' => ['sometimes', Rule::in(['active', 'inactive'])],
            'direction' => ['sometimes', 'required', Rule::in(['inbound', 'outbound'])],
            'call_type' => ['sometimes', 'required', Rule::in(['sip', 'web'])],
            'call_transfer_enabled' => ['sometimes', 'boolean'],
            'call_transfer_number' => [
                'nullable',
                'required_if:call_transfer_enabled,true',
                'string',
                'max:30',
            ],
            'system_prompt' => ['sometimes', 'nullable', 'string', 'max:10000'],
        ]);

        $transferEnabled = $validated['call_transfer_enabled']
            ?? $agent->call_transfer_enabled;

        if (!$transferEnabled) {
            $validated['call_transfer_number'] = null;
        }

        $agent->update($validated);

        return response()->json([
            'message' => 'Agent updated successfully.',
            'data' => $agent->fresh()->load('organization'),
        ]);
    }

    public function destroy(Agent $agent)
    {
        $agent->delete();

        return response()->json([
            'message' => 'Agent deleted successfully.',
        ]);
    }
}