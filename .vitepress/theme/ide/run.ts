export type Status = 'passed' | 'failed' | 'error' | 'risky' | 'flaky' | 'skipped' | 'cancelled' | 'aborted'

/** In the order the plugin counts them. `width` is that of a counter with a single digit. */
export const STATUSES: Record<Status, { width: number, en: string, ru: string }> = {
  passed: { width: 86, en: 'Every assertion held.', ru: 'Все проверки выполнились.' },
  failed: { width: 72, en: 'An assertion or an expectation did not hold.', ru: 'Не выполнилась проверка или ожидание.' },
  error: { width: 64, en: 'The test threw an exception it did not expect.', ru: 'Тест выбросил исключение, которого не ожидал.' },
  risky: { width: 68, en: 'The test finished but looks suspicious, for example it checked nothing.', ru: 'Тест завершился, но вызывает подозрения: например, ничего не проверил.' },
  flaky: { width: 68, en: 'The test passed, but not on the first attempt.', ru: 'Тест прошёл, но не с первой попытки.' },
  skipped: { width: 87, en: 'The test was not run.', ru: 'Тест не запускался.' },
  cancelled: { width: 96, en: 'The test was stopped before it finished.', ru: 'Тест остановили до завершения.' },
  aborted: { width: 84, en: 'The test was broken not by its own code but by its infrastructure.', ru: 'Тест сломался не сам: ошибка произошла в его инфраструктуре.' },
}

export type Channel = 'Retry' | 'Log' | 'Query.sql' | 'Server.log' | 'Http.log' | 'Stdout' | 'Assert history'

export const CHANNELS: Record<Channel, { icon: string, tint?: string, width: number, en: string, ru: string }> = {
  'Retry': { icon: 'rerun', tint: '#c98a3d', width: 63, en: 'Why each failed attempt was repeated.', ru: 'Почему понадобилась каждая новая попытка.' },
  'Log': { icon: 'console', tint: '#7a8fd6', width: 55, en: 'What the test wrote to the log.', ru: 'Записи, которые тест оставил в журнале.' },
  'Query.sql': { icon: 'sql', width: 94, en: 'The queries the test sent to the database. A logger writes them to a channel of its own, and the extension in its name turns on the highlighting.', ru: 'Запросы, которые тест отправил в базу. Логгер пишет их в отдельный канал, а расширение в его имени включает подсветку.' },
  'Server.log': { icon: 'console', tint: '#5fa36a', width: 96, en: 'The log of the server the test works with. The IDE highlights it because the name of the channel ends with .log.', ru: 'Журнал сервера, с которым работает тест. IDE подсвечивает его, потому что имя канала заканчивается на .log.' },
  'Http.log': { icon: 'web', width: 82, en: 'The requests of the HTTP client the test works with. The IDE highlights them because the name of the channel ends with .log.', ru: 'Запросы HTTP-клиента, с которым работает тест. IDE подсвечивает их, потому что имя канала заканчивается на .log.' },
  'Stdout': { icon: 'console', tint: '#3fa39b', width: 72, en: 'What the test wrote to the output buffer, for example with echo or print.', ru: 'То, что тест вывел в буфер вывода, например через echo или print.' },
  'Assert history': { icon: 'assert', tint: '#a550a7', width: 116, en: 'Every assertion of the test, in order.', ru: 'Все проверки теста по порядку.' },
}

/** PSR-3 levels, most severe first. */
export const LEVELS = ['emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug']

/** A line of the console, in parts when they differ in style. */
export type Line = string | [text: string, style?: string][]

export interface Card {
  /** Names the test the lines belong to; without it they go as they are. */
  title?: string
  /** A PSR-3 level, or the name of a standard stream, which no level hides. */
  level?: string
  /** Source code: its lines are numbered. */
  code?: boolean
  lines: Line[]
}

export interface Message extends Card {
  /** Without one the message is only in Output and All. */
  channel?: Channel
}

export const broken = (actual: number, expected: number) =>
  `Failed assertion that \`${actual}\` is the same as \`${expected}\`: expected \`${expected}\`, got \`${actual}\`.`

export const nameOf = (test: string) => `\\Tests\\Unit\\${test}`

interface Failure {
  type: string
  message: string
  at: string
  trace: string[]
  previous?: Failure
}

/** The frames below the line of a test that threw; the bottom of the stack is the same for every failure. */
export const framesOf = (test: string) => [
  `[internal function]|${nameOf(test).slice(1).replace('::', '->')}()`,
  'vendor/testo/testo/core/Core/Internal/DefaultTestHandler.php(23)|ReflectionMethod->invoke()',
  'vendor/testo/testo/core/Application/Internal/Runner/TestRunner.php(86)|Testo\\Core\\Internal\\DefaultTestHandler->__invoke()',
  'vendor/testo/testo/core/Pipeline/Pipeline.php(118)|Testo\\Application\\Internal\\Runner\\TestRunner->{closure}()',
]

const details = ({ type, message, at, trace, previous }: Failure): Line[] => [
  [[`${type}: ${message}`, 'is-error']],
  [['File: ', 'is-error'], [at, 'is-link']],
  [],
  [['Stack trace:', 'is-error']],
  ...[...trace, 'vendor/bin/testo(119)|include()'].map((frame, i): Line => {
    const [file, call] = frame.split('|')
    return [[`#${i} `, 'is-error'], [file, file[0] === '[' ? 'is-error' : 'is-link'], [`: ${call}`, 'is-error']]
  }),
  ...previous ? [[], [['Caused by:', 'is-error']] as Line, ...details(previous)] : [],
]

/** How Testo reports a test that did not pass: a summary, then the exception with everything that led to it. */
export const failure = (failure: Failure, summary = failure.message): Message => ({
  level: 'stderr',
  lines: [[[summary, 'is-error']], ...details(failure)],
})

export const CAP_FAILURE = failure({
  type: 'Testo\\Assert\\State\\Assertion\\ComparisonFailure',
  message: broken(-50, 0),
  at: 'tests/Unit/DiscountTest.php:31',
  trace: ['tests/Unit/DiscountTest.php(31)|Testo\\Assert::same()', ...framesOf('DiscountTest::capsAtFullPrice')],
})

/** What Testo opens the output of a run with. */
export const banner = (time: string): Line[] => [
  'php vendor/bin/testo run --teamcity',
  `Testing started at ${time} ...`,
  [['Testo', 'is-bold'], [' v0.10.61']],
  [['PHP:', 'is-key'], [' 8.4.23 NTS (cli, memory: 2G)']],
  [['  OPcache:', 'is-key'], [' off']],
  [],
]

export const held = (value: number) => `✓ Successful assertion that \`${value}\` is the same.`

/** Seconds of a run by phase; the phases add up to the total. */
export interface Timings {
  startup: number
  /** From the first test to the last, by the wall clock. */
  tests: number
  /** The tests' own durations added up: above `tests` when they ran concurrently. */
  summed: number
  post: number
}

export const totalOf = ({ startup, tests, post }: Timings) => startup + tests + post

/** Null until a test has reported. A repeated test counts only the assertions of its last attempt. */
export const assertionsIn = (reported: Message[][]) => reported.length
  ? reported.reduce((sum, messages) => sum + (messages.filter(m => m.channel === 'Assert history').at(-1)?.lines.filter(line => /^ +[✓✗]/.test(String(line))).length ?? 0), 0)
  : null

export const assertions = (...lines: string[]): Message => ({
  channel: 'Assert history',
  level: 'info',
  lines: ['Assertion history:', ...(lines.length ? lines : ['No assertions were made.']).map(line => `  ${line}`)],
})
