/** The run the Tests and History demos show: one suite of a small project, with every status worth seeing. */
export type Status = 'passed' | 'failed' | 'flaky' | 'skipped'

/** The mode a run command names: a plain run, with the debugger, with coverage, or with mutation testing. */
export type RunMode = 'run' | 'debug' | 'coverage' | 'mutation'

export interface Leaf {
  id: string
  name: string
  status: Status
  ms: number
  /** What the Output tab shows for it. */
  output?: string[]
  /** Messages of a Testo channel, each in its own tab. */
  channels?: Record<string, string[]>
  /** Data sets of a test: shown as its children. */
  sets?: Leaf[]
}

export interface Case {
  name: string
  tests: Leaf[]
}

export const FAILURE = [
  'Failed assertion that `4` is the same as `5`: expected `5`, got `4`.',
  'Testo\\Assert\\State\\Assertion\\ComparisonFailure: Failed assertion that `4` is the same as `5`.',
  '',
  'Stack trace:',
  '#0 /app/tests/CalculatorTest.php(22): Testo\\Assert::same()',
  '#1 [internal function]: App\\Tests\\CalculatorTest->failsOnPurpose()',
  '[internal stacktrace 51 lines]',
  'Expected :5',
  'Actual   :4',
]

export const CASES: Case[] = [
  {
    name: 'CalculatorTest',
    tests: [
      { id: 'adds', name: 'adds', status: 'passed', ms: 0 },
      { id: 'failsOnPurpose', name: 'failsOnPurpose', status: 'failed', ms: 2, output: FAILURE },
      { id: 'skipped', name: 'skipped', status: 'skipped', ms: 0, output: ['not ready yet'] },
    ],
  },
  {
    name: 'DataProviderTest',
    tests: [
      {
        id: 'doubles', name: 'doubles', status: 'passed', ms: 1, sets: [
          { id: 'doubles#0', name: 'Dataset #0 [one]', status: 'passed', ms: 0 },
          { id: 'doubles#1', name: 'Dataset #1 [two]', status: 'passed', ms: 1 },
        ],
      },
    ],
  },
  {
    name: 'GreeterTest',
    tests: [
      { id: 'greetsByTrimmedName', name: 'greetsByTrimmedName', status: 'passed', ms: 1 },
      { id: 'greetsAStranger', name: 'greetsAStrangerWithoutName', status: 'passed', ms: 0 },
    ],
  },
  {
    name: 'RatesTest',
    tests: [
      {
        id: 'fetchesRates', name: 'fetchesRates', status: 'flaky', ms: 14,
        output: ['Failed assertion that `503` is the same as `200`: expected `200`, got `503`.'],
      },
    ],
  },
  {
    name: 'functions.php',
    tests: [
      { id: 'standaloneFunction', name: 'standaloneFunction', status: 'passed', ms: 0, channels: { stdout: ['Hello from a plain function'] } },
    ],
  },
]

export const STATUS_ORDER: Status[] = ['passed', 'failed', 'flaky', 'skipped']

/** The extension's own status icons, coloured, in `icons/testo/`. */
export const STATUS_ICON: Record<Status, string> = {
  passed: 'testo:passed',
  failed: 'testo:failed',
  flaky: 'testo:flaky',
  skipped: 'testo:skipped',
}

/** The worst status of a group, in Testo's order. */
export function worst(statuses: Status[]): Status {
  for (const s of ['failed', 'flaky', 'skipped'] as Status[]) if (statuses.includes(s)) return s
  return 'passed'
}

/** Every test that counts: a test with data sets counts each set. */
export function leaves(cases: Case[]): Leaf[] {
  return cases.flatMap(c => c.tests.flatMap(t => t.sets ?? [t]))
}
