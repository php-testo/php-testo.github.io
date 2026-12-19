import type { Status, Timings } from './run'

export type Kind = 'run' | 'debug' | 'coverage' | 'mutation'

// [case, test, duration the tree shows, time it takes in the picture]
export const TESTS = ([
  ['CartTest', 'addsItem', 12, 350],
  ['CartTest', 'sumsPrices', 4, 300],
  ['CartTest', 'rejectsEmptyCart', 3, 300],
  ['DiscountTest', 'appliesPercent', 2, 350],
  ['DiscountTest', 'capsAtFullPrice', 5, 450],
  ['RetryTest', 'retriesOnError', 310, 1200],
  ['RetryTest', 'stopsAfterLimit', 205, 500],
  ['RetryTest', 'logsEachAttempt', 101, 450],
  ['RatesTest', 'loadsRates', 0, 250],
] as [string, string, number, number][]).map(([testCase, name, ms, shown], index) => ({ index, testCase, name, ms, shown }))
export const CASES = [...new Set(TESTS.map(t => t.testCase))]

export interface Run {
  kind: Kind
  time: string
  timings: Timings
  cancelled?: boolean
  /** In the order of TESTS; a cancelled run has fewer. */
  statuses: Status[]
}

export const summedOf = (statuses: Status[]) => statuses.reduce((ms, _, i) => ms + TESTS[i].ms, 0) / 1000
const timed = (startup: number, tests: number, post: number, statuses: Status[]) => ({ timings: { startup, tests, summed: summedOf(statuses), post }, statuses })

const fill = (changes: Record<number, Status>) => TESTS.map(t => changes[t.index] ?? 'passed')

// Newest first, as the history lists them; the first is the run the panel plays.
export const RUNS: Run[] = [
  { kind: 'run', time: '13:44', ...timed(.11, .75, .05, fill({ 5: 'flaky', 8: 'skipped' })) },
  { kind: 'mutation', time: '13:38', ...timed(.24, .76, .36, fill({ 8: 'skipped' })) },
  { kind: 'run', time: '13:31', ...timed(.11, .72, .05, fill({ 4: 'failed', 8: 'skipped' })) },
  { kind: 'coverage', time: '13:29', cancelled: true, ...timed(.13, .03, .02, ['passed', 'passed', 'passed']) },
  { kind: 'run', time: '13:26', cancelled: true, ...timed(.11, .04, .16, ['passed', 'passed', 'passed', 'passed', 'failed']) },
]

export const KIND_ICON: Record<Kind, string> = { run: 'kind-run', debug: 'debug', coverage: 'kind-coverage', mutation: 'mutation' }

/** How the history names a run. */
export function titleOf(entry: Run) {
  const broken = entry.statuses.filter(s => s === 'failed').length
  return `testo.php — 16.12.2026 ${entry.time}   ${entry.statuses.length} total, ${broken ? `${broken} failed` : 'all passed'}`
}
