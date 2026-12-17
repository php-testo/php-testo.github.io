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

type Leaf = Pick<Node, 'name' | 'icon' | 'lines' | 'branches' | 'tests' | 'msi'>
// The tests of a directory are a union, not a sum: one test may cover several files.
type Dir = { name: string, tests: number, children: (Dir | Leaf)[] }

export const sum = (tallies: (Tally | undefined)[]): Tally | undefined => {
  const known = tallies.filter(t => t !== undefined)
  return known.length ? known.reduce(([a, b], [c, d]) => [a + c, b + d]) : undefined
}

function build(source: Dir | Leaf, parent = '', depth = 0): Node {
  const path = `${parent}/${source.name}`
  if (!('children' in source)) return { ...source, path, depth }
  const children = source.children.map(child => build(child, path, depth + 1))
  return {
    path,
    name: source.name,
    icon: 'folder',
    depth,
    files: sum(children.map(child => child.files ?? [child.lines[0] ? 1 : 0, 1])),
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
        { name: 'Cart.php', icon: 'class', lines: [41, 41], branches: [10, 12], tests: 4, msi: [4, 4] },
        { name: 'Discount.php', icon: 'class', lines: [18, 18], branches: [6, 6], tests: 2, msi: [2, 4] },
      ],
    },
    {
      name: 'Order',
      tests: 3,
      children: [
        { name: 'OrderStatus.php', icon: 'enum', lines: [0, 1], tests: 0 },
        { name: 'RetryPolicy.php', icon: 'class', lines: [22, 26], branches: [7, 10], tests: 3, msi: [3, 4] },
      ],
    },
    { name: 'Clock.php', icon: 'interface', lines: [0, 1], tests: 0 },
  ],
})

export const leaves = (node: Node): Node[] => node.children?.flatMap(leaves) ?? [node]
export const flatten = (node: Node): Node[] => [node, ...node.children?.flatMap(flatten) ?? []]
// Floored, as in the plugin: only a complete tally reads 100%.
export const text = (tally?: Tally) => tally && `${Math.floor(tally[0] * 100 / tally[1])}% (${tally[0]}/${tally[1]})`
