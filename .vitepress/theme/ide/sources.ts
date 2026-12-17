/**
 * The code the mutants of `mutants.ts` live in, by its path in the report of Infection. The numbers of their lines are
 * shown in other pictures too, so nothing here may move.
 */
export const SOURCES: Record<string, string> = {
  'Cart/Cart.php': String.raw`<?php

declare(strict_types=1);

namespace App\Cart;

final class Cart
{
    /** @var array<string, int> Quantity by product. */
    private array $items = [];

    public function __construct(
        private readonly Prices $prices,
        private readonly Journal $journal,
        private readonly int $limit = 10,
    ) {}

    /** @return array<string, int> */
    public function items(): array
    {
        return $this->items;
    }

    /**
     * Puts a product in the cart. One order cannot hold
     * more of the same product than the limit.
     */
    public function put(string $product, int $quantity = 1): void
    {
        // The limit itself is still allowed.
        if ($quantity > $this->limit) {
            throw new \OverflowException('Too many of one product');
        }

        $this->items[$product] = $quantity;
    }

    public function isEmpty(): bool
    {
        return $this->items === [];
    }

    /** The price of a product with its packing, in cents. */
    public function priceOf(string $product): int
    {
        $price = $this->prices->of($product);
        return $price * $this->items[$product] + $this->prices->packing();
    }

    public function clear(): void
    {
        $this->journal->write('The cart is empty');
        $this->items = [];
    }
}`,

  'Cart/Discount.php': String.raw`<?php

declare(strict_types=1);

namespace App\Cart;

final class Discount
{
    public function __construct(
        private readonly Journal $journal,
        private readonly int $packing = 0,
    ) {}

    /** The price after a discount, in cents. */
    public function apply(int $price, int $percent): int
    {
        // A full discount is still a discount.
        if ($percent > 100) {
            throw new \InvalidArgumentException('Too big a discount');
        }

        $off = \intdiv($price * $percent, 100);
        $this->log($off);

        // Packing is never discounted.
        return $price - $off + $this->packing;
    }

    private function log(int $off): void
    {
        $message = \sprintf('%d cents off', $off);

        $this->journal->write($message);
    }
}`,

  'Order/RetryPolicy.php': String.raw`<?php

declare(strict_types=1);

namespace App\Order;

final class RetryPolicy
{
    public function __construct(
        private readonly Clock $clock,
        private readonly int $limit = 3,
        private readonly int $delay = 100,
    ) {}

    public static function once(Clock $clock): self
    {
        return new self($clock, limit: 1);
    }

    public function withDelay(int $delay): self
    {
        return new self($this->clock, $this->limit, $delay);
    }

    public function limit(): int
    {
        return $this->limit;
    }

    /**
     * Repeats the action until it succeeds.
     *
     * @throws \RuntimeException when every attempt failed
     */
    public function run(\Closure $action): mixed
    {
        $attempt = 0;

        // The first attempt counts too.
        while ($this->limit > $attempt) {
            try {
                return $action();
            } catch (\RuntimeException) {
                $attempt = $attempt + 1;
                $this->clock->sleep($this->delay);
            }
        }

        throw new \RuntimeException('Every attempt failed');
    }
}`,
}

/** What a mutator does to a line: the code it takes and what it leaves instead. */
const MUTATIONS: Record<string, (line: string) => [code: string, replacement: string]> = {
  GreaterThan: line => {
    const code = line.match(/\((.+)\)/)![1]
    return [code, code.replace(' > ', ' >= ')]
  },
  Plus: line => {
    const code = line.match(/(?:return|=) (.+);/)![1]
    return [code, code.replace(' + ', ' - ')]
  },
  MethodCallRemoval: line => [line.trim(), ''],
  Throw_: line => [line.trim(), line.trim().replace('throw ', '')],
}

export function mutate(file: string, line: number, mutator: string) {
  const original = SOURCES[file].split('\n')[line - 1]
  const [code, replacement] = MUTATIONS[mutator](original)
  const start = original.indexOf(code)
  return { start, length: code.length, mutated: original.slice(0, start) + replacement + original.slice(start + code.length) }
}
