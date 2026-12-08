<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Support\Tenant;
use Illuminate\Database\Eloquent\Model;

class AuditLogger
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public function log(string $action, ?Model $subject = null, array $meta = []): void
    {
        $ip = request()?->ip();
        AuditLog::create([
            'school_id' => Tenant::id(),
            'user_id' => auth()->id(),
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'meta' => $meta ?: null,
            // Pseudonymised: a salted hash instead of the raw IP address (DSGVO).
            'ip_hash' => $ip ? hash_hmac('sha256', $ip, (string) config('app.key')) : null,
            'created_at' => now(),
        ]);
    }
}
