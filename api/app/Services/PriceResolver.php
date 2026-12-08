<?php

namespace App\Services;

use App\Exceptions\DomainRuleException;
use App\Models\PriceItem;
use App\Models\PriceList;
use Carbon\CarbonInterface;

class PriceResolver
{
    public function currentList(int $licenseClassId, ?CarbonInterface $on = null): ?PriceList
    {
        return PriceList::query()
            ->where('license_class_id', $licenseClassId)
            ->whereDate('valid_from', '<=', ($on ?? now())->toDateString())
            ->orderByDesc('valid_from')
            ->with('items')
            ->first();
    }

    public function item(int $licenseClassId, string $key, ?CarbonInterface $on = null): PriceItem
    {
        $item = $this->currentList($licenseClassId, $on)?->items->firstWhere('key', $key);
        if (! $item) {
            throw new DomainRuleException('price_missing', ['key' => $key]);
        }

        return $item;
    }
}
