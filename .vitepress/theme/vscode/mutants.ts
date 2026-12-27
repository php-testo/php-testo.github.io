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
