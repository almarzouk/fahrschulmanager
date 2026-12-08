<?php

namespace Tests\Unit;

use App\Support\Money;
use PHPUnit\Framework\TestCase;

class MoneyTest extends TestCase
{
    public function test_splits_gross_into_net_and_vat(): void
    {
        $this->assertSame(['net' => 5462, 'vat' => 1038, 'gross' => 6500], Money::splitGross(6500, 1900));
        $this->assertSame(['net' => 2500, 'vat' => 0, 'gross' => 2500], Money::splitGross(2500, 0));
        $split = Money::splitGross(-6500, 1900);
        $this->assertSame(-6500, $split['net'] + $split['vat']);
    }

    public function test_percent_and_format(): void
    {
        $this->assertSame(3250, Money::percentOf(6500, 50));
        $this->assertSame('1.234,50 €', Money::format(123450));
    }
}
