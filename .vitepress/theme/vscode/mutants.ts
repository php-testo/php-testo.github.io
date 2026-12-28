/** The sample project of the demos: its classes under test and the mutants Infection makes of them. */
export interface Mutant {
  mutator: string
  line: number
  status: 'Killed' | 'Escaped'
  /** The line as the mutant has it; null when the mutant removes it. */
  mutated: string | null
}

export interface SourceFile {
  path: string
  code: string[]
  mutants: Mutant[]
}

const header = (name: string) => ['<?php', '', 'declare(strict_types=1);', '', 'namespace App;', '', `final class ${name}`, '{']

export const FILES: SourceFile[] = [
  {
    path: 'src/Discount.php',
    code: [
      ...header('Discount'),
      '    public function rate(int $orders): int',
      '    {',
      '        if ($orders > 10) {',
      '            return 15;',
      '        }',
      '',
      '        return 0;',
      '    }',
      '}',
    ],
    mutants: [
      { mutator: 'GreaterThan', line: 11, status: 'Escaped', mutated: '        if ($orders >= 10) {' },
      { mutator: 'GreaterThanNegotiation', line: 11, status: 'Killed', mutated: '        if ($orders <= 10) {' },
      { mutator: 'ReturnRemoval', line: 12, status: 'Killed', mutated: null },
      { mutator: 'IntegerNegation', line: 12, status: 'Killed', mutated: '            return -15;' },
      { mutator: 'DecrementInteger', line: 12, status: 'Killed', mutated: '            return 14;' },
      { mutator: 'IncrementInteger', line: 12, status: 'Killed', mutated: '            return 16;' },
      { mutator: 'DecrementInteger', line: 15, status: 'Killed', mutated: '        return -1;' },
      { mutator: 'IncrementInteger', line: 15, status: 'Killed', mutated: '        return 1;' },
    ],
  },
  {
    path: 'src/Grader.php',
    code: [
      ...header('Grader'),
      '    public function grade(int $score): string',
      '    {',
      '        if ($score >= 90) {',
      "            return 'excellent';",
      '        }',
      '',
      '        if ($score >= 50) {',
      "            return 'pass';",
      '        }',
      '',
      "        return 'fail';",
      '    }',
      '}',
    ],
    mutants: [
      { mutator: 'GreaterThanOrEqualTo', line: 11, status: 'Killed', mutated: '        if ($score > 90) {' },
      { mutator: 'GreaterThanOrEqualToNegotiation', line: 11, status: 'Killed', mutated: '        if ($score < 90) {' },
      { mutator: 'ReturnRemoval', line: 12, status: 'Killed', mutated: null },
      { mutator: 'GreaterThanOrEqualTo', line: 15, status: 'Killed', mutated: '        if ($score > 50) {' },
      { mutator: 'GreaterThanOrEqualToNegotiation', line: 15, status: 'Killed', mutated: '        if ($score < 50) {' },
      { mutator: 'ReturnRemoval', line: 16, status: 'Killed', mutated: null },
    ],
  },
  {
    path: 'src/Greeter.php',
    code: [
      ...header('Greeter'),
      '    public function greet(string $name): string',
      '    {',
      '        $name = trim($name);',
      '',
      "        if ($name === '') {",
      "            return 'Hello, stranger!';",
      '        }',
      '',
      "        return 'Hello, ' . $name . '!';",
      '    }',
      '}',
    ],
    mutants: [
      { mutator: 'UnwrapTrim', line: 11, status: 'Killed', mutated: '        $name = $name;' },
      { mutator: 'Identical', line: 13, status: 'Killed', mutated: "        if ($name !== '') {" },
      { mutator: 'ReturnRemoval', line: 14, status: 'Killed', mutated: null },
      { mutator: 'Concat', line: 17, status: 'Killed', mutated: "        return $name . 'Hello, ' . '!';" },
      { mutator: 'ConcatOperandRemoval', line: 17, status: 'Killed', mutated: "        return $name . '!';" },
      { mutator: 'ConcatOperandRemoval', line: 17, status: 'Killed', mutated: "        return 'Hello, ' . $name;" },
    ],
  },
  {
    path: 'src/Pricing.php',
    code: [
      ...header('Pricing'),
      '    public function total(int $price, int $count, int $discount): int',
      '    {',
      '        if ($count < 1) {',
      '            return 0;',
      '        }',
      '',
      '        return $price * $count - intdiv($price * $count * $discount, 100);',
      '    }',
      '}',
    ],
    mutants: [
      { mutator: 'LessThan', line: 11, status: 'Killed', mutated: '        if ($count <= 1) {' },
      { mutator: 'ReturnRemoval', line: 12, status: 'Killed', mutated: null },
      { mutator: 'Minus', line: 15, status: 'Killed', mutated: '        return $price * $count + intdiv($price * $count * $discount, 100);' },
      { mutator: 'Multiplication', line: 15, status: 'Killed', mutated: '        return $price / $count - intdiv($price * $count * $discount, 100);' },
    ],
  },
]

export const MUTANT_COUNT = FILES.reduce((n, f) => n + f.mutants.length, 0)
export const ESCAPED = FILES.reduce((n, f) => n + f.mutants.filter(m => m.status === 'Escaped').length, 0)
export const MSI = Math.floor((MUTANT_COUNT - ESCAPED) / MUTANT_COUNT * 100)

/** A mutant's key: unique, since one line can carry two mutants of the same mutator. */
export const keyOf = (m: Mutant, path: string) => `${path}:${m.line}:${m.mutator}:${m.mutated}`

export const ESCAPED_KEY = (() => {
  const file = FILES.find(f => f.mutants.some(m => m.status === 'Escaped'))!
  return keyOf(file.mutants.find(m => m.status === 'Escaped')!, file.path)
})()

export function findMutant(key: string | null): { file: SourceFile, mutant: Mutant } | undefined {
  for (const file of FILES) {
    const mutant = file.mutants.find(m => keyOf(m, file.path) === key)
    if (mutant) return { file, mutant }
  }
  return undefined
}

/** A kept mutation run of the Mutation Runs view, with the files its Testo run covered. */
export interface MutationRun {
  id: string
  /** The label of the Testo run it came from. */
  label: string
  at: string
  seconds: number
  files: SourceFile[]
  report: boolean
}

export const RUNS: MutationRun[] = [
  { id: 'all', label: 'All tests', at: '12/28/2026, 11:42:10 AM', seconds: 7, files: FILES, report: true },
  { id: 'discount', label: 'tests/DiscountTest.php', at: '12/28/2026, 11:31:55 AM', seconds: 2, files: FILES.slice(0, 1), report: false },
  { id: 'greeter', label: 'tests/GreeterTest.php', at: '12/27/2026, 5:02:37 PM', seconds: 2, files: FILES.slice(2, 3), report: true },
]

/** The figures of a run, as the Mutations view and the Mutation Runs view write them. */
export function scoreOf(files: SourceFile[]) {
  const all = files.flatMap(f => f.mutants)
  const escaped = all.filter(m => m.status === 'Escaped').length
  return { total: all.length, escaped, msi: Math.floor((all.length - escaped) / all.length * 100) }
}

/** The worst status first, as a line's mark and its list of mutants put them. */
export const byWorst = (a: Mutant, b: Mutant) => (a.status === 'Escaped' ? 0 : 1) - (b.status === 'Escaped' ? 0 : 1)

/** The lines Infection's diff of a mutant shows: three lines of context around the change, numbered as in the file. */
export function snippetOf(file: SourceFile, mutant: Mutant) {
  const first = Math.max(1, mutant.line - 3)
  const last = Math.min(file.code.length, mutant.line + 3)
  return { first, lines: file.code.slice(first - 1, last) }
}

/** The part of a changed line that differs from the original: what the Mutant Diff marks. */
export function changedPart(original: string, mutated: string): [string, string, string] {
  let head = 0
  while (head < original.length && original[head] === mutated[head]) head++
  let tail = 0
  while (tail < mutated.length - head && original[original.length - 1 - tail] === mutated[mutated.length - 1 - tail]) tail++
  return [mutated.slice(0, head), mutated.slice(head, mutated.length - tail), mutated.slice(mutated.length - tail)]
}
