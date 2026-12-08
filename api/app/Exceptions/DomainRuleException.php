<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * A business rule was violated. Rendered as RFC 9457 problem details with a
 * stable machine-readable code and a translated message.
 */
class DomainRuleException extends RuntimeException
{
    /**
     * @param  array<string, mixed>  $params
     * @param  array<string, mixed>  $extra
     */
    public function __construct(
        public readonly string $rule,
        public readonly array $params = [],
        public readonly int $status = 422,
        public readonly array $extra = [],
    ) {
        parent::__construct(__('rules.'.$rule, $params));
    }
}
