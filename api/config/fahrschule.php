<?php

return [
    // Public demo: read-only demo accounts and the nightly reset are active.
    'demo_mode' => (bool) env('DEMO_MODE', false),
    // Europe/Berlin. Other demos on the same server reset at 03:00–04:10.
    // Tests only: switch rate limits off.
    'throttle_disabled' => (bool) env('THROTTLE_DISABLED', false),
    'demo_reset_at' => env('DEMO_RESET_AT', '04:30'),
];
