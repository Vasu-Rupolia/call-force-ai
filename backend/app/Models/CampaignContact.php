<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampaignContact extends Model
{
    protected $fillable = [
        'campaign_id',
        'phone_number',
        'name',
        'status',
        'attempts',
        'duration_seconds',
        'failure_reason',
        'called_at',
    ];

    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'duration_seconds' => 'integer',
            'called_at' => 'datetime',
        ];
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }
}