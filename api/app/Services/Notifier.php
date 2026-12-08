<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\User;
use Illuminate\Support\Facades\Log;

/**
 * In-app notifications. E-mail is written to the mail log channel in the demo;
 * a real SMTP transport is a configuration change only.
 */
class Notifier
{
    public function notify(?User $user, string $type, string $title, ?string $body = null, ?string $link = null): void
    {
        if (! $user) {
            return;
        }
        AppNotification::create([
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'link' => $link,
            'created_at' => now(),
        ]);
        Log::channel(config('mail.default') === 'log' ? config('mail.mailers.log.channel') ?? 'stack' : 'stack')
            ->info('notification', ['user' => $user->id, 'type' => $type]);
    }
}
