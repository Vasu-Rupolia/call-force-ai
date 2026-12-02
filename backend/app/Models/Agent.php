<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Agent extends Model
{
    protected $fillable = [
        'organization_id',
        'name',
        'phone',
        'voice',
        'languages',
        'status',
        'direction',
        'call_type',
        'call_transfer_enabled',
        'call_transfer_number',
        'system_prompt',
    ];

    protected function casts(): array
    {
        return [
            'languages' => 'array',
            'call_transfer_enabled' => 'boolean',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function calls(): HasMany
    {
        return $this->hasMany(Call::class);
    }
}