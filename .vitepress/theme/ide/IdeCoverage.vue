<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import { playWhenVisible, useMenu } from './scene'

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

type Tally = [covered: number, total: number]

interface Node {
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

const sum = (tallies: (Tally | undefined)[]): Tally | undefined => {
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
const ROOT = build({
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

const leaves = (node: Node): Node[] => node.children?.flatMap(leaves) ?? [node]
const flatten = (node: Node): Node[] => [node, ...node.children?.flatMap(flatten) ?? []]
const NODES = flatten(ROOT)

const ROW = 22
const TABLE_TOP = 87
const HEIGHT = TABLE_TOP + NODES.length * ROW + 10

type Column = 'Element' | 'Files' | 'Lines' | 'Branches' | 'Tests' | 'MSI'
// Offsets from the right edge, where the columns are anchored; MSI pushes the others left by its width.
const COLUMNS: { name: Column, x: number, width: number, arrow: number }[] = [
  { name: 'Files', x: -326, width: 80, arrow: 47 },
  { name: 'Lines', x: -246, width: 94, arrow: 49 },
  { name: 'Branches', x: -152, width: 94, arrow: 74 },
  { name: 'Tests', x: -58, width: 58, arrow: 50 },
]
const MSI_WIDTH = 84

// Files whose mutants have been checked. The prerendered page has them all.
const scored = reactive(new Set(NODES.filter(n => n.msi).map(n => n.path)))
const showsMsi = computed(() => scored.size > 0)
const msiOf = (node: Node) => sum(leaves(node).filter(n => scored.has(n.path)).map(n => n.msi))

// Floored, as in the plugin: only a complete tally reads 100%.
const text = (tally?: Tally) => tally && `${Math.floor(tally[0] * 100 / tally[1])}% (${tally[0]}/${tally[1]})`

const cells = (node: Node): Partial<Record<Column, string | number>> => ({
  Files: text(node.files),
  Lines: text(node.lines),
  Branches: text(node.branches),
  Tests: node.tests || undefined,
})

const sortedBy = ref<Column>('Element')
const ascending = ref(true)

function sortBy(column: Column) {
  ascending.value = sortedBy.value === column ? !ascending.value : true
  sortedBy.value = column
}

const ratio = (tally?: Tally) => tally ? tally[0] / tally[1] : -1
const valueOf = (node: Node) => ({
  Element: 0,
  Files: ratio(node.files),
  Lines: ratio(node.lines),
  Branches: ratio(node.branches),
  Tests: node.tests,
  MSI: ratio(msiOf(node)),
})[sortedBy.value]

function compare(a: Node, b: Node) {
  const order = sortedBy.value === 'Element'
    ? Number(!a.children) - Number(!b.children) || a.name.localeCompare(b.name)
    : valueOf(a) - valueOf(b)
  return ascending.value ? order : -order
}

const collapsed = reactive(new Set<string>())
const visible = (node: Node): Node[] =>
  [node, ...collapsed.has(node.path) ? [] : [...node.children ?? []].sort(compare).flatMap(visible)]
const rows = computed(() => visible(ROOT))

const selected = shallowRef<Node | null>(null)

function setOpen(node: Node, open: boolean) {
  if (open) collapsed.delete(node.path)
  else if (node.children) collapsed.add(node.path)
}

const toggle = (node: Node) => setOpen(node, collapsed.has(node.path))

const mutating = ref(false)
const canMutate = computed(() => !mutating.value && !!selected.value && selected.value.lines[0] > 0)
let mutation: ReturnType<typeof setTimeout> | undefined

function mutate() {
  const files = leaves(selected.value!).filter(n => n.msi)
  // The score leaves the table for the length of the run, so that a second run has something to show.
  files.forEach(n => scored.delete(n.path))
  mutating.value = true
  mutation = setTimeout(() => {
    files.forEach(n => scored.add(n.path))
    mutating.value = false
  }, 1500)
}

const pressed = ref(false)
let steps: ReturnType<typeof setTimeout>[] = []

// Whoever touches the picture takes it over.
const endDemo = () => {
  steps.forEach(clearTimeout)
  pressed.value = false
}

const scene = ref<SVGGElement>()
playWhenVisible(scene, () => {
  scored.clear()
  steps = [
    setTimeout(() => { selected.value = ROOT }, 1000),
    setTimeout(() => { pressed.value = true }, 1900),
    setTimeout(() => { pressed.value = false; mutate() }, 2150),
  ]
})

onBeforeUnmount(() => {
  endDemo()
  clearTimeout(mutation)
})

const { menu, toggleMenu } = useMenu<'filter'>(scene)
const uncommittedOnly = ref(false)

const navigate = ref(false)
const selectOpenedStock = ref(false)
const selectOpened = ref(true)
const highlight = ref(true)
const gutters = ref(true)

const hints = computed(() => {
  const name = selected.value?.name
  const tests = selected.value?.tests
  return {
    navigate: { title: 'Navigate with Single Click', text: tr('Opens a file as soon as you select it.', 'Открывает файл, как только вы его выделили.') },
    stock: { title: 'Always Select Opened Element', text: tr('A button of the IDE itself. It does not work in this panel, and the IDEA Plugin API lets a plugin neither fix nor hide it. Use Select Opened File instead.', 'Кнопка самой IDE. В этой панели она не работает, а IDEA Plugin API не позволяет плагину ни исправить её, ни скрыть. Вместо неё используйте Select Opened File.') },
    import: { title: 'Import External Coverage Report…', text: tr('Opens a report from disk, for example one collected in CI.', 'Открывает отчёт с диска, например собранный в CI.') },
    expand: { title: 'Expand All' },
    collapse: { title: 'Collapse All' },
    selectOpened: { title: 'Select Opened File', text: tr('Keeps the file opened in the editor selected in the table.', 'Выделяет в таблице файл, открытый в редакторе.') },
    highlight: { title: 'Highlight Coverage in Editor', text: tr('Marks the covered and uncovered lines in the editor.', 'Отмечает в редакторе покрытые и непокрытые строки.') },
    gutters: { title: 'Show "Run Covering Tests" in the Gutter', text: tr('Adds an icon to methods, functions and classes that runs the tests covering them.', 'Добавляет к методам, функциям и классам значок, который запускает покрывающие их тесты.') },
    run: { title: tests ? `Run Covering Tests (${tests})` : 'Run Covering Tests', text: tr('Runs only the tests that cover the selected file or folder.', 'Запускает только те тесты, которые покрывают выделенный файл или папку.') },
    mutate: { title: name ? `Mutate ${name}` : 'Mutate Selected', text: tr('Runs mutation testing on the selected file or folder alone.', 'Запускает мутационное тестирование только для выделенного файла или папки.') },
    filter: { title: 'Filters' },
    cobertura: { title: 'cobertura', text: tr('This report is loaded. It brings the covered lines and branches.', 'Этот отчёт загружен. Из него берутся покрытые строки и ветки.') },
    coverageXml: { title: 'coverage-xml', text: tr('This report is loaded. It knows which test covers which line: the Tests column comes from it.', 'Этот отчёт загружен. В нём записано, какой тест покрывает какую строку: из него берётся столбец Tests.') },
    Files: { title: 'Files', text: tr('How many files of the folder the tests reach at all.', 'До скольких файлов папки тесты вообще доходят.') },
    Lines: { title: 'Lines', text: tr('Lines the tests execute.', 'Строки, которые выполняются в тестах.') },
    Branches: { title: 'Branches', text: tr('Branches of the code the tests go through.', 'Ветки кода, по которым проходят тесты.') },
    Tests: { title: 'Tests', text: tr('How many tests cover the file or folder.', 'Сколько тестов покрывает файл или папку.') },
    MSI: { title: 'MSI', text: tr('The share of mutants the tests caught. Appears after mutation testing.', 'Доля мутантов, которых поймали тесты. Появляется после мутационного тестирования.') },
  }
})
</script>

<template>
  <IdeFrame :height="HEIGHT" :min-width="600" :quiet="menu !== null" :label="tr('The Coverage tool window', 'Панель Coverage')">
    <g ref="scene" @pointerdown="endDemo" @keydown="endDemo">
      <rect width="100%" :height="HEIGHT" fill="transparent" />

      <!-- Header -->
      <text class="ide-text-bold" x="15" y="22">Coverage</text>
      <text x="97" y="22">testo.php</text>
      <IdeIcon name="close-small" :x="170" :y="18" />
      <rect class="ide-underline" x="85" y="31" width="97" height="3" rx="1.5" />
      <svg x="100%" overflow="visible">
        <IdeIcon name="more" :x="-20" :y="18" />
      </svg>
      <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />

      <!-- Toolbar -->
      <IdeHit :x="9" :y="38" :width="22" :height="22" :hint="hints.navigate" :on="navigate" @press="navigate = !navigate">
        <IdeIcon name="autoscroll-to" :x="20" :y="49" />
      </IdeHit>
      <IdeHit :x="35" :y="38" :width="22" :height="22" :hint="hints.stock" :on="selectOpenedStock" @press="selectOpenedStock = !selectOpenedStock">
        <IdeIcon name="autoscroll-from" :x="46" :y="49" />
      </IdeHit>
      <IdeHit :x="61" :y="38" :width="22" :height="22" :hint="hints.import">
        <IdeIcon name="import" :x="72" :y="49" />
      </IdeHit>
      <IdeHit :x="87" :y="38" :width="22" :height="22" :hint="hints.expand" @press="collapsed.clear()">
        <IdeIcon name="expand-all" :x="98" :y="49" />
      </IdeHit>
      <IdeHit :x="113" :y="38" :width="22" :height="22" :hint="hints.collapse" @press="NODES.forEach(n => setOpen(n, false))">
        <IdeIcon name="collapse-all" :x="124" :y="49" />
      </IdeHit>
      <IdeHit :x="139" :y="38" :width="22" :height="22" :hint="hints.selectOpened" :on="selectOpened" @press="selectOpened = !selectOpened">
        <IdeIcon name="autoscroll-from" :x="150" :y="49" />
      </IdeHit>
      <IdeHit :x="165" :y="38" :width="22" :height="22" :hint="hints.highlight" :on="highlight" @press="highlight = !highlight">
        <IdeIcon name="show" :x="176" :y="49" />
      </IdeHit>
      <IdeHit :x="191" :y="38" :width="22" :height="22" :hint="hints.gutters" :on="gutters" @press="gutters = !gutters">
        <IdeIcon name="gutter-coverage" :x="202" :y="49" />
      </IdeHit>
      <line class="ide-separator" x1="219.5" y1="40" x2="219.5" y2="58" />
      <IdeHit :x="225" :y="38" :width="22" :height="22" :hint="hints.run" :disabled="!selected?.tests">
        <IdeIcon name="run-coverage" :x="236" :y="49" />
      </IdeHit>
      <IdeHit :x="251" :y="38" :width="22" :height="22" :hint="hints.mutate" :disabled="!canMutate" :on="pressed" @press="mutate">
        <IdeIcon name="mutation-run" :x="262" :y="49" />
      </IdeHit>
      <IdeHit :x="277" :y="38" :width="22" :height="22" :hint="hints.filter" :on="menu === 'filter'" data-menu @press="toggleMenu('filter')">
        <IdeIcon name="filter" :x="288" :y="49" />
        <path class="ide-dropdown" d="M297 53v4h-4z" />
      </IdeHit>
      <svg x="100%" overflow="visible">
        <IdeHit :x="-163" :y="40" :width="64" :height="18" :hint="hints.cobertura" passive>
          <rect class="ide-badge" x="-162.5" y="40.5" width="63" height="17" rx="5" />
          <text class="ide-text-small ide-text-dim" x="-131" y="53" text-anchor="middle">cobertura</text>
        </IdeHit>
        <IdeHit :x="-93" :y="40" :width="84" :height="18" :hint="hints.coverageXml" passive>
          <rect class="ide-badge" x="-92.5" y="40.5" width="83" height="17" rx="5" />
          <text class="ide-text-small ide-text-dim" x="-51" y="53" text-anchor="middle">coverage-xml</text>
        </IdeHit>
      </svg>

      <!-- Rows -->
      <IdeHit
        v-for="(node, i) in rows"
        :key="node.path"
        class="ide-row"
        :x="0"
        :y="TABLE_TOP + i * ROW"
        width="100%"
        :height="ROW"
        :radius="0"
        :on="selected === node"
        @press="selected = node"
        @dblclick="node.children && toggle(node)"
        @keydown.right.prevent="setOpen(node, true)"
        @keydown.left.prevent="setOpen(node, false)"
      >
        <line
          v-for="level in node.depth"
          :key="level"
          class="ide-separator"
          :x1="level * 19 - 7.5"
          :y1="TABLE_TOP + i * ROW"
          :x2="level * 19 - 7.5"
          :y2="TABLE_TOP + (i + 1) * ROW"
        />
        <g v-if="node.children" @click="toggle(node)" @dblclick.stop>
          <rect :x="node.depth * 19 + 3" :y="TABLE_TOP + i * ROW" width="17" :height="ROW" fill="transparent" />
          <IdeIcon :name="collapsed.has(node.path) ? 'chevron-right' : 'chevron-down'" :x="node.depth * 19 + 11.5" :y="TABLE_TOP + i * ROW + 11" />
        </g>
        <IdeIcon :name="node.icon" :x="node.depth * 19 + 31" :y="TABLE_TOP + i * ROW + 11" />
        <text :x="node.depth * 19 + 42" :y="TABLE_TOP + i * ROW + 15.5">{{ node.name }}</text>
        <svg x="100%" overflow="visible" class="ide-cells">
          <g class="ide-columns" :style="{ transform: `translateX(${showsMsi ? -MSI_WIDTH : 0}px)` }">
            <text v-for="column in COLUMNS" :key="column.name" :x="column.x + 4" :y="TABLE_TOP + i * ROW + 15.5">{{ cells(node)[column.name] }}</text>
          </g>
          <text v-if="msiOf(node)" class="ide-fade" :x="4 - MSI_WIDTH" :y="TABLE_TOP + i * ROW + 15.5">{{ text(msiOf(node)) }}</text>
        </svg>
      </IdeHit>

      <!-- Column titles -->
      <IdeHit :x="0" :y="64" :width="110" :height="22" :radius="0" @press="sortBy('Element')">
        <text x="10" y="79.5">Element</text>
        <IdeIcon v-if="sortedBy === 'Element'" :name="ascending ? 'chevron-up' : 'chevron-down'" :x="70" :y="75" />
      </IdeHit>
      <svg x="100%" overflow="visible">
        <g class="ide-columns" :style="{ transform: `translateX(${showsMsi ? -MSI_WIDTH : 0}px)` }">
          <IdeHit
            v-for="column in COLUMNS"
            :key="column.name"
            :x="column.x"
            :y="64"
            :width="column.width"
            :height="22"
            :radius="0"
            :hint="hints[column.name as 'Files']"
            @press="sortBy(column.name)"
          >
            <line class="ide-line" :x1="column.x - .5" y1="64" :x2="column.x - .5" y2="86" />
            <text :x="column.x + 9" y="79.5">{{ column.name }}</text>
            <IdeIcon v-if="sortedBy === column.name" :name="ascending ? 'chevron-up' : 'chevron-down'" :x="column.x + column.arrow" :y="75" />
          </IdeHit>
        </g>
        <IdeHit v-if="showsMsi" class="ide-fade" :x="-MSI_WIDTH" :y="64" :width="MSI_WIDTH" :height="22" :radius="0" :hint="hints.MSI" @press="sortBy('MSI')">
          <line class="ide-line" :x1="-MSI_WIDTH - .5" y1="64" :x2="-MSI_WIDTH - .5" y2="86" />
          <text :x="9 - MSI_WIDTH" y="79.5">MSI</text>
          <IdeIcon v-if="sortedBy === 'MSI'" :name="ascending ? 'chevron-up' : 'chevron-down'" :x="43 - MSI_WIDTH" :y="75" />
        </IdeHit>
      </svg>
      <line class="ide-line" y1="86.5" x2="100%" y2="86.5" />

      <!-- Filters popup -->
      <g v-if="menu === 'filter'" data-menu>
        <rect class="ide-popup" x="277.5" y="62.5" width="330" height="33" rx="8" />
        <IdeHit class="ide-row" :x="283" :y="68" :width="319" :height="ROW" :aria-pressed="uncommittedOnly" @press="uncommittedOnly = !uncommittedOnly; menu = null">
          <path v-if="uncommittedOnly" class="ide-popup-check" d="M292 79l3 3l5.500 -6" />
          <text x="310" y="83.5">Show Only Files with Uncommitted Changes</text>
        </IdeHit>
      </g>
    </g>
  </IdeFrame>
</template>
