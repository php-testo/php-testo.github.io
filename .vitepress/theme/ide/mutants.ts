export type MutantStatus = 'Killed' | 'Escaped' | 'Timed out'

export const MUTATORS: Record<string, { className: string, en: string, ru: string }> = {
  GreaterThan: { className: 'Boundary\\GreaterThan', en: 'Replaces > with >=.', ru: 'Заменяет > на >=.' },
  Plus: { className: 'Arithmetic\\Plus', en: 'Replaces + with -.', ru: 'Заменяет + на -.' },
  MethodCallRemoval: { className: 'Removal\\MethodCallRemoval', en: 'Removes a method call.', ru: 'Удаляет вызов метода.' },
  Throw_: { className: 'Operator\\Throw_', en: 'Removes throw: the exception is created but never thrown.', ru: 'Убирает throw: исключение создаётся, но не выбрасывается.' },
}

export const MUTANTS = ([
  ['src/Cart/Cart.php', 'GreaterThan', 31, 'Killed', 1500],
  ['src/Cart/Cart.php', 'Throw_', 32, 'Killed', 2100],
  ['src/Cart/Cart.php', 'Plus', 47, 'Killed', 1300],
  ['src/Cart/Cart.php', 'MethodCallRemoval', 52, 'Killed', 1900],
  ['src/Cart/Discount.php', 'GreaterThan', 18, 'Escaped', 1700],
  ['src/Cart/Discount.php', 'Throw_', 19, 'Killed', 1200],
  ['src/Cart/Discount.php', 'Plus', 26, 'Killed', 2300],
  ['src/Cart/Discount.php', 'MethodCallRemoval', 33, 'Escaped', 1400],
  ['src/Order/RetryPolicy.php', 'GreaterThan', 40, 'Killed', 1800],
  ['src/Order/RetryPolicy.php', 'Plus', 44, 'Timed out', 4600],
  ['src/Order/RetryPolicy.php', 'MethodCallRemoval', 45, 'Escaped', 1600],
  ['src/Order/RetryPolicy.php', 'Throw_', 49, 'Killed', 1300],
] as [string, string, number, MutantStatus, number][]).map(([file, mutator, line, status, ms], index) => ({ index, file, mutator, line, status, ms }))

// Infection checks a few mutants at once: each goes to the first free thread, so they finish out of order.
const threads = [0, 150, 300, 450]
export const SCHEDULE = MUTANTS.map(({ ms }) => {
  const thread = threads.indexOf(Math.min(...threads))
  const startedAt = threads[thread]
  threads[thread] += ms
  return { startedAt, finishedAt: startedAt + ms }
})
export const DURATION = Math.max(...threads)
