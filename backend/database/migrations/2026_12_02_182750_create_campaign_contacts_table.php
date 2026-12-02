<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campaign_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();
            $table->string('phone_number', 20);
            $table->string('name')->nullable();
            $table->string('status')->default('pending');
            // pending, queued, calling, completed, failed, no_answer, busy
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->text('failure_reason')->nullable();
            $table->timestamp('called_at')->nullable();
            $table->timestamps();

            $table->unique(['campaign_id', 'phone_number']);
            $table->index(['campaign_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_contacts');
    }
};