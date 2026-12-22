import { SOURCES } from './sources'

export type Tally = [covered: number, total: number]

export interface Node {
  path: string
  name: string
  icon: string
  depth: number
  files?: Tally
  lines: Tally
  branches?: Tally
  tests: number
  msi?: Tally
  children?: Node[]
}

/** The code of every file of the table, by its path under `src`. */
export const CODE: Record<string, string> = {
  ...SOURCES,
  'Order/OrderStatus.php': String.raw`<?php

declare(strict_types=1);

namespace App\Order;

enum OrderStatus: string
{
    case New = 'new';
    case Paid = 'paid';
    case Shipped = 'shipped';
    case Cancelled = 'cancelled';

    /** Whether the order can no longer change. */
    public function isFinal(): bool
    {
        return $this === self::Shipped || $this === self::Cancelled;
    }
}`,
  'Order/Clock.php': String.raw`<?php

declare(strict_types=1);

namespace App\Order;

interface Clock
{
    public function sleep(int $ms): void;
}`,
}

/**
 * The lines that run, by the reports: `covered` ran in at least one test, `missed` in none.
 * The mutated lines of `mutants.ts` are covered: Infection only mutates what the tests reach.
 */
const LINES: Record<string, {
  covered: number[]
  missed?: number[]
  /** The lines that branch, with how many of their branches ran: a line short of some is partly covered. */
  branches?: Record<number, Tally>
  /** The tests that cover a function, by the line that declares it. */
  tests?: Record<number, string[]>
  /** Lines run more than once per test, or by only some of the tests of their function: the hits and those tests. */
  hits?: Record<number, [hits: number, tests?: string[]]>
}> = {
  'Cart/Cart.php': {
    covered: [16, 21, 31, 32, 35, 36, 40, 46, 47, 52, 53, 54],
    branches: { 31: [1, 2] },
    tests: {
      12: ['CartTest::addsItem', 'CartTest::sumsPrices', 'CartTest::rejectsEmptyCart'],
      19: ['CartTest::addsItem'],
      28: ['CartTest::addsItem', 'CartTest::sumsPrices'],
      38: ['CartTest::rejectsEmptyCart'],
      44: ['CartTest::sumsPrices'],
      50: ['CartTest::rejectsEmptyCart'],
    },
  },
  'Cart/Discount.php': {
    covered: [12, 18, 19, 22, 23, 26, 31, 33, 34],
    branches: { 18: [2, 2] },
    tests: Object.fromEntries([9, 15, 29].map(line => [line, ['DiscountTest::appliesPercent', 'DiscountTest::capsAtFullPrice']])),
  },
  'Order/RetryPolicy.php': {
    covered: [13, 27, 37, 40, 42, 43, 44, 45, 49],
    missed: [17, 22],
    branches: { 40: [1, 2] },
    tests: {
      9: ['RetryTest::retriesOnError', 'RetryTest::stopsAfterLimit', 'RetryTest::logsEachAttempt'],
      25: ['RetryTest::stopsAfterLimit'],
      35: ['RetryTest::retriesOnError', 'RetryTest::stopsAfterLimit', 'RetryTest::logsEachAttempt'],
    },
    // The loop: one retry in retriesOnError, two attempts and the way out in stopsAfterLimit, one try in logsEachAttempt.
    hits: {
      40: [6],
      42: [5],
      ...Object.fromEntries([43, 44, 45].map(line => [line, [3, ['RetryTest::retriesOnError', 'RetryTest::stopsAfterLimit']]])),
      49: [1, ['RetryTest::stopsAfterLimit']],
    },
  },
  'Order/OrderStatus.php': { covered: [], missed: [17] },
  'Order/Clock.php': { covered: [] },
}

/** The path of a node under `src`, as `CODE` knows it. */
export const fileOf = (path: string) => path.replace(/^\/src\//, '')

export type LineCoverage = 'covered' | 'partial' | 'missed'

/** How each line that runs is covered, by its number. Without the branches a line is either covered or not. */
export function coverageOf(file: string, branches = true): Map<number, LineCoverage> {
  const { covered, missed = [] } = LINES[file]
  const partial = (line: number) => branches && LINES[file].branches?.[line]?.[0] !== LINES[file].branches?.[line]?.[1]
  return new Map([
    ...covered.map(line => [line, partial(line) ? 'partial' : 'covered'] as const),
    ...missed.map(line => [line, 'missed'] as const),
  ])
}

/**
 * What the tests reach in a file: the tests that cover each of its functions, by the line that declares it, and the
 * lines where the IDE puts its icon that runs them, the declaration of the type among them.
 */
export function coveringOf(file: string) {
  const tests = new Map(Object.entries(LINES[file].tests ?? {}).map(([line, names]) => [Number(line), names]))
  const type = CODE[file].split('\n').findIndex(line => /^(final |abstract )?(class|enum|interface|trait) /.test(line)) + 1
  return { tests, gutter: tests.size ? [type, ...tests.keys()] : [] }
}

/** How many times a line ran and in which tests; by default once in each test of its function. */
export function hitsOf(file: string, line: number): { hits: number, tests: string[], branches?: Tally } {
  const branches = LINES[file].branches?.[line]
  if (!LINES[file].covered.includes(line)) return { hits: 0, tests: [], branches }
  const own = Object.entries(LINES[file].tests ?? {}).filter(([head]) => Number(head) < line).at(-1)![1]
  const [hits, tests = own] = LINES[file].hits?.[line] ?? [own.length]
  return { hits, tests, branches }
}

type Leaf = Pick<Node, 'name' | 'icon' | 'branches' | 'tests' | 'msi'>
// The tests of a directory are a union, not a sum: one test may cover several files.
type Dir = { name: string, tests: number, children: (Dir | Leaf)[] }

export const sum = (tallies: (Tally | undefined)[]): Tally | undefined => {
  const known = tallies.filter(t => t !== undefined)
  return known.length ? known.reduce(([a, b], [c, d]) => [a + c, b + d]) : undefined
}

function build(source: Dir | Leaf, parent = '', depth = 0): Node {
  const path = `${parent}/${source.name}`
  if (!('children' in source)) {
    const lines = [...coverageOf(fileOf(path)).values()]
    return { ...source, path, depth, lines: [lines.filter(line => line !== 'missed').length, lines.length] }
  }
  const children = source.children.map(child => build(child, path, depth + 1))
  return {
    path,
    name: source.name,
    icon: 'folder',
    depth,
    // A file without a line to run, such as an interface, is neither covered nor missed.
    files: sum(children.map(child => child.files ?? (child.lines[1] ? [child.lines[0] ? 1 : 0, 1] : undefined))),
    lines: sum(children.map(child => child.lines))!,
    branches: sum(children.map(child => child.branches)),
    tests: source.tests,
    children,
  }
}

// The same three files the Mutations scene mutates, with the score it ends with.
export const ROOT = build({
  name: 'src',
  tests: 8,
  children: [
    {
      name: 'Cart',
      tests: 5,
      children: [
        { name: 'Cart.php', icon: 'class', branches: [10, 12], tests: 3, msi: [4, 4] },
        { name: 'Discount.php', icon: 'class', branches: [6, 6], tests: 2, msi: [2, 4] },
      ],
    },
    {
      name: 'Order',
      tests: 3,
      children: [
        { name: 'Clock.php', icon: 'interface', tests: 0 },
        { name: 'OrderStatus.php', icon: 'enum', tests: 0 },
        { name: 'RetryPolicy.php', icon: 'class', branches: [7, 10], tests: 3, msi: [3, 4] },
      ],
    },
  ],
})

export const leaves = (node: Node): Node[] => node.children?.flatMap(leaves) ?? [node]
export const flatten = (node: Node): Node[] => [node, ...node.children?.flatMap(flatten) ?? []]
// Floored, as in the plugin: only a complete tally reads 100%.
export const text = (tally?: Tally) => tally?.[1] ? `${Math.floor(tally[0] * 100 / tally[1])}% (${tally[0]}/${tally[1]})` : undefined
