<?php

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AgentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Organization $organization;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'super_admin',
        ]);

        $organizationId = DB::table('organizations')->insertGetId([
            'name' => 'Test Organization',
            'contact_person' => 'Test Contact',
            'email' => 'test@example.com',
            'phone' => '9876543210',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->organization = Organization::findOrFail($organizationId);

        $this->actingAs($this->admin, 'sanctum');
    }

    public function test_admin_can_create_agent(): void
    {
        $response = $this->postJson('/api/agents', [
            'organization_id' => $this->organization->id,
            'name' => 'Test Agent',
            'phone' => '9876543210',
            'voice' => 'alloy',
            'languages' => ['English', 'Hindi'],
            'status' => 'active',
            'direction' => 'outbound',
            'call_type' => 'web',
            'call_transfer_enabled' => false,
            'system_prompt' => 'You are a helpful assistant.',
        ]);

        $response->assertSuccessful();

        $this->assertDatabaseHas('agents', [
            'organization_id' => $this->organization->id,
            'name' => 'Test Agent',
            'phone' => '9876543210',
        ]);
    }

    public function test_agent_requires_transfer_number_when_transfer_is_enabled(): void
    {
        $response = $this->postJson('/api/agents', [
            'organization_id' => $this->organization->id,
            'name' => 'Transfer Agent',
            'phone' => '9876543211',
            'voice' => 'alloy',
            'languages' => ['English'],
            'status' => 'active',
            'direction' => 'outbound',
            'call_type' => 'web',
            'call_transfer_enabled' => true,
            'system_prompt' => 'Test prompt.',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('call_transfer_number');
    }

    public function test_disabling_call_transfer_clears_transfer_number(): void
    {
        $agent = Agent::create([
            'organization_id' => $this->organization->id,
            'name' => 'Transfer Agent',
            'phone' => '9876543212',
            'voice' => 'alloy',
            'languages' => ['English'],
            'status' => 'active',
            'direction' => 'outbound',
            'call_type' => 'web',
            'call_transfer_enabled' => true,
            'call_transfer_number' => '9876543213',
            'system_prompt' => 'Test prompt.',
        ]);

        $response = $this->putJson("/api/agents/{$agent->id}", [
            'call_transfer_enabled' => false,
        ]);

        $response->assertSuccessful();

        $this->assertDatabaseHas('agents', [
            'id' => $agent->id,
            'call_transfer_enabled' => false,
            'call_transfer_number' => null,
        ]);
    }

    public function test_admin_can_list_and_filter_agents(): void
    {
        Agent::create([
            'organization_id' => $this->organization->id,
            'name' => 'Outbound Agent',
            'phone' => '9876543214',
            'voice' => 'alloy',
            'languages' => ['English'],
            'status' => 'active',
            'direction' => 'outbound',
            'call_type' => 'web',
            'call_transfer_enabled' => false,
            'system_prompt' => 'Test prompt.',
        ]);

        Agent::create([
            'organization_id' => $this->organization->id,
            'name' => 'Inbound Agent',
            'phone' => '9876543215',
            'voice' => 'alloy',
            'languages' => ['Hindi'],
            'status' => 'inactive',
            'direction' => 'inbound',
            'call_type' => 'web',
            'call_transfer_enabled' => false,
            'system_prompt' => 'Test prompt.',
        ]);

        $response = $this->getJson('/api/agents?direction=outbound');

        $response->assertSuccessful()
            ->assertJsonFragment([
                'name' => 'Outbound Agent',
            ])
            ->assertJsonMissing([
                'name' => 'Inbound Agent',
            ]);
    }

    public function test_admin_can_delete_agent(): void
    {
        $agent = Agent::create([
            'organization_id' => $this->organization->id,
            'name' => 'Delete Agent',
            'phone' => '9876543216',
            'voice' => 'alloy',
            'languages' => ['English'],
            'status' => 'active',
            'direction' => 'outbound',
            'call_type' => 'web',
            'call_transfer_enabled' => false,
            'system_prompt' => 'Test prompt.',
        ]);

        $response = $this->deleteJson("/api/agents/{$agent->id}");

        $response->assertSuccessful();

        $this->assertDatabaseMissing('agents', [
            'id' => $agent->id,
        ]);
    }
}