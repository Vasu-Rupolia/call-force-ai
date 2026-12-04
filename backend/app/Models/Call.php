<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Call extends Model
{
    protected $fillable = [
        'organization_id',
        'agent_id',
        'campaign_id',
        'campaign_contact_id',
        'phone_number',
        'direction',
        'provider',
        'status',
        'duration_seconds',
        'credits_used',
        'cost',
        'revenue',
        'started_at',
        'ended_at',
        'failure_reason',
    ];

    protected function casts(): array
    {
        return [
            'duration_seconds' => 'integer',
            'credits_used' => 'integer',
            'cost' => 'decimal:2',
            'revenue' => 'decimal:2',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(Agent::class);
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }

    public function campaignContact(): BelongsTo
    {
        return $this->belongsTo(CampaignContact::class);
    }
}