<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Call;
use App\Models\Organization;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $startOfMonth = now()->startOfMonth();
        $endOfMonth = now()->endOfMonth();

        // Organization statistics
        $totalOrganizations = Organization::count();

        $activeOrganizations = Organization::where(
            'status',
            'active'
        )->count();

        // Agent statistics
        $totalAgents = Agent::count();

        $activeAgents = Agent::where(
            'status',
            'active'
        )->count();

        // Current month call statistics
        $monthlyCalls = Call::whereBetween('created_at', [
            $startOfMonth,
            $endOfMonth,
        ]);

        $totalCalls = (clone $monthlyCalls)->count();

        $completedCalls = (clone $monthlyCalls)
            ->where('status', 'completed')
            ->count();

        $revenue = (float) (clone $monthlyCalls)->sum('revenue');

        $cost = (float) (clone $monthlyCalls)->sum('cost');

        $profit = $revenue - $cost;

        // Last 6 months revenue vs cost
        $monthlyFinance = [];

        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->subMonths($i);

            $monthStart = $month->copy()->startOfMonth();
            $monthEnd = $month->copy()->endOfMonth();

            $monthCalls = Call::whereBetween('created_at', [
                $monthStart,
                $monthEnd,
            ]);

            $monthRevenue = (float) (clone $monthCalls)->sum('revenue');
            $monthCost = (float) (clone $monthCalls)->sum('cost');

            $monthlyFinance[] = [
                'month' => $month->format('M Y'),
                'revenue' => $monthRevenue,
                'cost' => $monthCost,
                'profit' => round($monthRevenue - $monthCost, 2),
            ];
        }

        return response()->json([
            'statistics' => [
                'organizations' => [
                    'total' => $totalOrganizations,
                    'active' => $activeOrganizations,
                ],
                'agents' => [
                    'total' => $totalAgents,
                    'active' => $activeAgents,
                ],
                'calls_this_month' => $totalCalls,
                'completed_calls_this_month' => $completedCalls,
                'revenue_this_month' => round($revenue, 2),
                'cost_this_month' => round($cost, 2),
                'profit_this_month' => round($profit, 2),
            ],
            'monthly_finance' => $monthlyFinance,
        ]);
    }
}