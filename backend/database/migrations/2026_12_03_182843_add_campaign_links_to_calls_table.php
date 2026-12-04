<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('calls', function (Blueprint $table) {
            $table->foreignId('campaign_id')
                ->nullable()
                ->after('agent_id')
                ->constrained()
                ->nullOnDelete();

            $table->foreignId('campaign_contact_id')
                ->nullable()
                ->after('campaign_id')
                ->constrained('campaign_contacts')
                ->nullOnDelete();

            $table->string('provider')->default('simulated')->after('direction');
            $table->text('failure_reason')->nullable()->after('ended_at');

            $table->index(['campaign_id', 'created_at']);
            $table->index('campaign_contact_id');
        });
    }

    public function down(): void
    {
        Schema::table('calls', function (Blueprint $table) {
            $table->dropForeign(['campaign_id']);
            $table->dropForeign(['campaign_contact_id']);

            $table->dropIndex(['campaign_id', 'created_at']);
            $table->dropIndex(['campaign_contact_id']);

            $table->dropColumn([
                'campaign_id',
                'campaign_contact_id',
                'provider',
                'failure_reason',
            ]);
        });
    }
};