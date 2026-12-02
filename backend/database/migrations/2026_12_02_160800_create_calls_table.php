<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('calls', function (Blueprint $table) {
            $table->id();

            $table->foreignId('organization_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->foreignId('agent_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();

            $table->string('phone_number', 30)->nullable();

            $table->string('direction'); // inbound / outbound

            $table->string('status')->default('completed');
            // completed / failed / no_answer / busy

            $table->unsignedInteger('duration_seconds')->default(0);

            $table->unsignedBigInteger('credits_used')->default(0);

            $table->decimal('cost', 12, 2)->default(0);
            $table->decimal('revenue', 12, 2)->default(0);

            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();

            $table->timestamps();

            $table->index(['organization_id', 'created_at']);
            $table->index(['agent_id', 'created_at']);
            $table->index(['status', 'created_at']);
            $table->index(['direction', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('calls');
    }
};