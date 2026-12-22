import { highlightLog, highlightSql, QUERIES, SERVER_LOG } from './code'
import { assertions, broken, CAP_FAILURE, failure, framesOf, held, type Message, type Status } from './run'

const WORKER_FAILURE = failure({
  type: 'RuntimeException',
  message: 'The worker did not reply in time',
  at: 'src/Worker.php:42',
  trace: ['tests/Unit/WorkerTest.php(18)|App\\Worker->wait()', ...framesOf('WorkerTest::repliesInTime')],
})
const PIPELINE_FAILURE = failure({
  type: 'Testo\\Application\\Exception\\PipelineFailure',
  message: 'Error during test execution pipeline.',
  at: 'vendor/testo/testo/core/Application/Internal/Runner/TestRunner.php:130',
  trace: ['vendor/testo/testo/core/Application/Internal/Runner/CaseRunner.php(90)|Testo\\Application\\Internal\\Runner\\TestRunner->runTest()'],
  previous: {
    type: 'RuntimeException',
    message: 'Cannot create a temporary directory',
    at: 'tests/Support/TempDirInterceptor.php:24',
    trace: ['vendor/testo/testo/core/Pipeline/Pipeline.php(123)|Tests\\Support\\TempDirInterceptor->runTest()'],
  },
}, 'Test aborted')
const RISKY: Message = { lines: ['Warning: This test has been marked as risky'] }

export interface Test {
  name: string
  ms: number
  status: Status
  /** Why a test that did not run was left out: the IDE shows it in Output alone. */
  reason?: string
  /** With the second of the run each one appeared at. */
  messages: (Message & { at: number })[]
}

const at = (at: number, message: Message) => ({ ...message, at })

export const SUCCESS: Test[] = [
  { name: 'CartTest::addsItem', ms: 90, status: 'passed', messages: [at(.4, assertions(held(1)))] },
  { name: 'CartTest::sumsPrices', ms: 110, status: 'passed', messages: [at(.42, assertions(held(250), held(3)))] },
  {
    name: 'OrderTest::sendsReceipt',
    ms: 220,
    status: 'passed',
    messages: [
      at(.35, { channel: 'Log', level: 'debug', lines: ['Connecting to the mail server'] }),
      at(.61, { channel: 'Log', level: 'info', lines: ['Receipt sent'] }),
      at(.63, assertions(held(1))),
    ],
  },
  {
    name: 'UserTest::savesComments',
    ms: 60,
    status: 'passed',
    messages: [
      at(.7, { channel: 'Query.sql', level: 'info', code: true, lines: highlightSql(QUERIES) }),
      at(.71, assertions(held(2))),
    ],
  },
  { name: 'RetryTest::logsEachAttempt', ms: 170, status: 'risky', messages: [at(.58, assertions()), at(.58, RISKY)] },
  {
    name: 'RetryTest::retriesOnError',
    ms: 340,
    status: 'flaky',
    messages: [
      at(.5, assertions(`✗ ${broken(503, 200)}`)),
      at(.5, { channel: 'Retry', level: 'warning', lines: [`Attempt 1 failed: ${broken(503, 200)}`] }),
      at(.78, assertions(held(200))),
    ],
  },
  { name: 'RatesTest::loadsRates', ms: 0, status: 'skipped', reason: 'The rates service is off in this environment', messages: [at(.79, assertions())] },
]

export const FAILED: Test[] = [
  { name: 'DiscountTest::capsAtFullPrice', ms: 80, status: 'failed', messages: [at(.38, assertions(held(50), `✗ ${broken(-50, 0)}`)), at(.38, CAP_FAILURE)] },
  { name: 'WorkerTest::repliesInTime', ms: 210, status: 'error', messages: [at(.5, { channel: 'Stdout', level: 'stdout', lines: ['Waiting for the worker'] }), at(.59, { channel: 'Server.log', level: 'info', code: true, lines: highlightLog(SERVER_LOG) }), at(.6, assertions()), at(.6, WORKER_FAILURE)] },
  { name: 'RatesTest::convertsCurrency', ms: 0, status: 'cancelled', reason: 'There are no rates to convert with', messages: [at(.62, assertions())] },
  { name: 'ReportTest::buildsReport', ms: 120, status: 'aborted', messages: [at(.76, PIPELINE_FAILURE)] },
]
