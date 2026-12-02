<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Call;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FinanceController extends Controller
{
    private function filteredCalls(Request $request): Builder
    {
        return Call::query()
            ->with([
                'organization:id,name',
                'agent:id,name',
            ])
            ->when($request->filled('organization_id'), function ($query) use ($request) {
                $query->where('organization_id', $request->organization_id);
            })
            ->when($request->filled('status'), function ($query) use ($request) {
                $query->where('status', $request->status);
            })
            ->when($request->filled('direction'), function ($query) use ($request) {
                $query->where('direction', $request->direction);
            })
            ->when($request->filled('from'), function ($query) use ($request) {
                $query->whereDate('started_at', '>=', $request->from);
            })
            ->when($request->filled('to'), function ($query) use ($request) {
                $query->whereDate('started_at', '<=', $request->to);
            })
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->search;

                $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('phone_number', 'like', "%{$search}%")
                        ->orWhereHas('organization', function ($orgQuery) use ($search) {
                            $orgQuery->where('name', 'like', "%{$search}%");
                        });
                });
            });
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'status' => ['nullable', 'in:completed,failed,no_answer,busy'],
            'direction' => ['nullable', 'in:inbound,outbound'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $calls = $this->filteredCalls($request)
            ->latest('started_at')
            ->paginate($validated['per_page'] ?? 15);

        return response()->json($calls);
    }

    public function export(Request $request): StreamedResponse
    {
        $request->validate([
            'organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'status' => ['nullable', 'in:completed,failed,no_answer,busy'],
            'direction' => ['nullable', 'in:inbound,outbound'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $calls = $this->filteredCalls($request)->latest('started_at');

        return response()->streamDownload(function () use ($calls) {
            $output = fopen('php://output', 'w');

            fputcsv($output, [
                'Call ID',
                'Organization',
                'Agent',
                'Phone Number',
                'Direction',
                'Status',
                'Duration (Seconds)',
                'Credits Used',
                'Cost',
                'Revenue',
                'Profit',
                'Started At',
            ]);

            $calls->chunk(500, function ($records) use ($output) {
                foreach ($records as $call) {
                    fputcsv($output, [
                        $call->id,
                        $call->organization?->name,
                        $call->agent?->name,
                        $call->phone_number,
                        $call->direction,
                        $call->status,
                        $call->duration_seconds,
                        $call->credits_used,
                        $call->cost,
                        $call->revenue,
                        round((float) $call->revenue - (float) $call->cost, 2),
                        $call->started_at,
                    ]);
                }
            });

            fclose($output);
        }, 'finance-ledger.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function summary(Request $request): JsonResponse
    {
        $request->validate([
            'organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $calls = $this->filteredCalls($request);

        $totals = (clone $calls)
            ->reorder()
            ->selectRaw('
                COALESCE(SUM(revenue), 0) as revenue,
                COALESCE(SUM(cost), 0) as cost,
                COUNT(*) as total_calls
            ')
            ->first();

        $revenue = (float) $totals->revenue;
        $cost = (float) $totals->cost;

        $organizations = (clone $calls)
            ->reorder()
            ->join('organizations', 'calls.organization_id', '=', 'organizations.id')
            ->selectRaw('
                organizations.id,
                organizations.name,
                COUNT(calls.id) as total_calls,
                COALESCE(SUM(calls.revenue), 0) as revenue,
                COALESCE(SUM(calls.cost), 0) as cost
            ')
            ->groupBy('organizations.id', 'organizations.name')
            ->orderByDesc('revenue')
            ->get()
            ->map(function ($organization) {
                $organization->profit = round(
                    (float) $organization->revenue - (float) $organization->cost,
                    2
                );

                $organization->margin_percentage = (float) $organization->revenue > 0
                    ? round(($organization->profit / (float) $organization->revenue) * 100, 2)
                    : 0;

                return $organization;
            });

        $monthly = (clone $calls)
            ->reorder()
            ->whereNotNull('started_at')
            ->selectRaw("
                DATE_FORMAT(started_at, '%Y-%m') as month,
                COALESCE(SUM(revenue), 0) as revenue,
                COALESCE(SUM(cost), 0) as cost
            ")
            ->groupBy('month')
            ->orderBy('month')
            ->get()
            ->map(function ($item) {
                $item->profit = round(
                    (float) $item->revenue - (float) $item->cost,
                    2
                );

                return $item;
            });

        return response()->json([
            'totals' => [
                'total_calls' => (int) $totals->total_calls,
                'revenue' => round($revenue, 2),
                'cost' => round($cost, 2),
                'profit' => round($revenue - $cost, 2),
                'margin_percentage' => $revenue > 0
                    ? round((($revenue - $cost) / $revenue) * 100, 2)
                    : 0,
            ],
            'organizations' => $organizations,
            'monthly_profit_loss' => $monthly,
        ]);
    }
}