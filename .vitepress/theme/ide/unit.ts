/**
 * The code of the tests in `tests/Unit`, by the name of their case. The failure of `capsAtFullPrice` in `run.ts` points
 * at line 31 of DiscountTest, so that line has to stay where it is.
 */
export const UNIT: Record<string, string> = {
  CartTest: String.raw`<?php

declare(strict_types=1);

namespace Tests\Unit;

use Testo\Assert;
use Testo\Filter\Group;
use Testo\Test;
use Tests\Support\Shop;

#[Group('db')]
final class CartTest
{
    #[Test]
    public function addsItem(): void
    {
        $cart = Shop::cart();

        $cart->put('green-tea', 2);

        Assert::same($cart->items(), ['green-tea' => 2]);
    }

    #[Test]
    public function sumsPrices(): void
    {
        $cart = Shop::cart();
        $cart->put('green-tea', 2);

        Assert::same($cart->priceOf('green-tea'), 750);
    }

    #[Test]
    public function rejectsEmptyCart(): void
    {
        Assert::true(Shop::cart()->isEmpty());
    }
}`,

  DiscountTest: String.raw`<?php

declare(strict_types=1);

namespace Tests\Unit;

use Testo\Assert;
use Testo\Test;
use Tests\Support\Shop;

final class DiscountTest
{
    #[Test]
    public function appliesPercent(): void
    {
        $discount = Shop::discount();

        Assert::same($discount->apply(1000, 10), 900);
    }

    /**
     * A discount of more than 100% must not
     * make the price negative.
     */
    #[Test]
    public function capsAtFullPrice(): void
    {
        $discount = Shop::discount();
        Assert::same($discount->apply(100, 50), 50);

        Assert::same($discount->apply(100, 150), 0);
    }
}`,

  RetryTest: String.raw`<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Order\RetryPolicy;
use Testo\Assert;
use Testo\Expect;
use Testo\Filter\Group;
use Testo\Retry;
use Testo\Test;
use Tests\Support\FakeClock;
use Tests\Support\Rates;

#[Group('network')]
final class RetryTest
{
    #[Test]
    #[Retry(maxAttempts: 2)]
    public function retriesOnError(): void
    {
        $policy = new RetryPolicy(new FakeClock());

        $status = $policy->run(static fn() => Rates::fetch()->status);

        Assert::same($status, 200);
    }

    #[Test]
    public function stopsAfterLimit(): void
    {
        $policy = new RetryPolicy(new FakeClock(), limit: 2);

        Assert::same($policy->limit(), 2);
        Expect::exception(\RuntimeException::class);

        $policy->run(static fn() => throw new \RuntimeException());
    }

    #[Test]
    public function logsEachAttempt(): void
    {
        $policy = new RetryPolicy(new FakeClock());

        $policy->run(static fn() => 'done');
    }
}`,

  RatesTest: String.raw`<?php

declare(strict_types=1);

namespace Tests\Unit;

use Testo\Assert;
use Testo\Filter\Group;
use Testo\Skip;
use Testo\Test;
use Tests\Support\Rates;

#[Group('network')]
final class RatesTest
{
    #[Test]
    #[Skip('The rates service is off in this environment')]
    public function loadsRates(): void
    {
        Assert::true(Rates::fetch()->rates !== []);
    }
}`,
}
