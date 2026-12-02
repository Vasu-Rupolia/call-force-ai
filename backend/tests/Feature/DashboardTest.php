<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_view_dashboard_statistics(): void
    {
        $user = User::factory()->create([
            'role' => 'super_admin',
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/dashboard');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'statistics' => [
                    'organizations' => ['total', 'active'],
                    'agents' => ['total', 'active'],
                    'calls_this_month',
                    'completed_calls_this_month',
                    'revenue_this_month',
                    'cost_this_month',
                    'profit_this_month',
                ],
                'monthly_finance' => [
                    '*' => [
                        'month',
                        'revenue',
                        'cost',
                        'profit',
                    ],
                ],
            ]);

        $this->assertCount(
            6,
            $response->json('monthly_finance')
        );
    }

    public function test_unauthenticated_user_cannot_view_dashboard(): void
    {
        $this->getJson('/api/dashboard')
            ->assertUnauthorized();
    }
}