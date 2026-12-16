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
  aborted: { width: 84, en: 'The test was broken by an interceptor, not by its own code.', ru: 'Тест сломался не сам: ошибка произошла в интерцепторе.' },
}

export type Channel = 'Retry' | 'Log' | 'Query.sql' | 'Stdout' | 'Stderr' | 'Assert history'

export const CHANNELS: Record<Channel, { icon: string, tint?: string, width: number, en: string, ru: string }> = {
  'Retry': { icon: 'rerun', tint: '#c98a3d', width: 63, en: 'Why each failed attempt was repeated.', ru: 'Почему понадобилась каждая новая попытка.' },
  'Log': { icon: 'console', tint: '#7a8fd6', width: 55, en: 'What the test wrote to the log.', ru: 'Записи, которые тест оставил в журнале.' },
  'Query.sql': { icon: 'sql', width: 94, en: 'The queries the test sent to the database. A logger writes them to a channel of its own, and the extension in its name turns on the highlighting.', ru: 'Запросы, которые тест отправил в базу. Логгер пишет их в отдельный канал, а расширение в его имени включает подсветку.' },
  'Stdout': { icon: 'console', tint: '#3fa39b', width: 72, en: 'What the test printed.', ru: 'То, что напечатал тест.' },
  'Stderr': { icon: 'stderr', tint: '#408ca3', width: 72, en: 'Why the test failed.', ru: 'Почему тест упал.' },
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
  channel: Channel
}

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
export const broken = (actual: number, expected: number) =>
  `Failed assertion that \`${actual}\` is the same as \`${expected}\`: expected \`${expected}\`, got \`${actual}\`.`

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
