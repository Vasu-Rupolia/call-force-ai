<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agents', function (Blueprint $table) {
            $table->id();

            $table->foreignId('organization_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->string('name');
            $table->string('phone', 30);
            $table->string('voice')->nullable();
            $table->json('languages')->nullable();

            $table->string('status')->default('active');
            $table->string('direction');
            $table->string('call_type');

            $table->boolean('call_transfer_enabled')->default(false);
            $table->string('call_transfer_number', 30)->nullable();

            $table->text('system_prompt')->nullable();

            $table->timestamps();

            $table->index(['organization_id', 'status']);
            $table->index(['direction', 'call_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agents');
    }
};