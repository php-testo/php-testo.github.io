<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useData } from 'vitepress'
import IdeFrame, { type IdeHint } from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeSpinner from './IdeSpinner.vue'
import { hitsOf } from './coverage'
import { DURATION, MUTANTS, MUTATORS, SCHEDULE, type MutantStatus as Status } from './mutants'
import { playWhenVisible, useMenu } from './scene'

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

/**
 * `base`: the directory of the project the sources are in, with a slash at its end.
 * `live`: the run starts as soon as the panel is there, for Infection has just been started.
 */
const props = withDefaults(defineProps<{ base?: string, live?: boolean }>(), { base: '' })

const emit = defineEmits<{
  report: []
  /** Opens the source of a mutant in the editor, by its path under `src`. */
  jump: [file: string, line: number]
  /** Whether the editor marks the mutants, and the statuses it leaves unmarked. */
  marks: [on: boolean, hidden: string[]]
  /** Opens a test, named as `CartTest::addsItem`. */
  test: [name: string]
  runCovering: []
  /** The mutants Infection has taken, by their index, with null for those still being checked. */
  progress: [states: Map<number, Status | null>]
}>()

type Grouping = 'File' | 'Mutator' | 'Status'

const STATUS_ICON: Record<Status, string> = { 'Killed': 'passed', 'Escaped': 'failed', 'Timed out': 'risky' }

const ROW = 22
const TREE_TOP = 86
// Widths are in percent, and what keeps to the right edge sits in an <svg x="100%"> at negative coordinates.
// The tallest tree: twelve mutants under four groups.
const HEIGHT = TREE_TOP + ROW * 16 + 8

// The finished run is what the prerendered page holds, and all a reader without motion sees.
const elapsed = ref(DURATION)
const running = ref(false)

// A mutant is announced when a thread takes it: those still in the queue are not in the tree.
const announced = computed(() => MUTANTS.filter(m => SCHEDULE[m.index].startedAt <= elapsed.value))

/** Mutants checked again on their own: they are running until their time is up, and the rest keep their status. */
const rechecking = reactive(new Set<number>())
let rechecks: ReturnType<typeof setTimeout>[] = []

function recheck(indexes: number[]) {
  for (const index of indexes) {
    rechecking.add(index)
    rechecks.push(setTimeout(() => rechecking.delete(index), MUTANTS[index].ms))
  }
}

const statusOf = (index: number): Status | null =>
  !rechecking.has(index) && SCHEDULE[index].finishedAt <= elapsed.value ? MUTANTS[index].status : null

const summary = computed(() => {
  const done = announced.value.filter(m => statusOf(m.index))
  const escaped = done.filter(m => m.status === 'Escaped').length
  const seconds = `${Math.floor(elapsed.value / 1000)}s`
  if (!done.length) return `0 of ${MUTANTS.length} mutants  ·  ${seconds}`
  const msi = Math.floor((done.length - escaped) * 100 / done.length)
  return `MSI ${msi}%  ·  covered ${msi}%  ·  ${escaped} escaped  ·  ${done.length} of ${MUTANTS.length}  ·  ${seconds}`
})

let timer: ReturnType<typeof setInterval> | undefined

function stop() {
  clearInterval(timer)
  running.value = false
}

function start() {
  stop()
  elapsed.value = 0
  running.value = true
  const startedAt = performance.now()
  timer = setInterval(() => {
    elapsed.value = Math.min(DURATION, performance.now() - startedAt)
    if (elapsed.value >= DURATION) stop()
  }, 100)
}

const scene = ref<SVGGElement>()
// A panel that shares its place with another one may never be visible enough to start by itself.
if (props.live) onMounted(start)
else playWhenVisible(scene, start)
onBeforeUnmount(() => {
  stop()
  rechecks.forEach(clearTimeout)
})

const grouping = ref<Grouping>('File')
const escapedOnly = ref(false)
const editorMarks = ref(true)
const pinned = ref(false)
const { menu, toggleMenu } = useMenu<'groupBy' | 'filter' | 'marks' | 'report' | 'options' | 'row'>(scene)
const hiddenMutators = reactive(new Set<string>())
const selected = ref<string | null>(null)
const collapsed = reactive(new Set<string>())

interface Row {
  key: string
  mutant?: typeof MUTANTS[number]
  group?: { icon: string | null, title: string, escaped: number, total: string, open: boolean }
}

const groupKeyOf = (mutant: typeof MUTANTS[number]) => {
  if (grouping.value === 'File') return mutant.file
  return grouping.value === 'Mutator' ? mutant.mutator : statusOf(mutant.index) ?? 'Running'
}

const groups = computed(() => {
  const result = new Map<string, typeof MUTANTS>()
  for (const mutant of announced.value) {
    if (escapedOnly.value && statusOf(mutant.index) !== 'Escaped' || hiddenMutators.has(mutant.mutator)) continue
    const key = groupKeyOf(mutant)
    result.set(key, [...result.get(key) ?? [], mutant])
  }
  return result
})

const rows = computed(() => {
  const result: Row[] = []
  for (const [title, mutants] of groups.value) {
    const open = !collapsed.has(title)
    // A file counts all its mutants, even those the filter hides.
    const counted = grouping.value === 'File' ? announced.value.filter(m => m.file === title) : mutants
    const done = counted.filter(m => statusOf(m.index))
    result.push({
      key: title,
      group: {
        icon: grouping.value === 'File' ? 'testo-file' : grouping.value === 'Mutator' ? 'function' : STATUS_ICON[title as Status] ?? null,
        title: grouping.value === 'File' ? props.base + title : title,
        escaped: grouping.value === 'Status' ? 0 : done.filter(m => m.status === 'Escaped').length,
        total: grouping.value === 'File' ? `${done.length} of ${counted.length}` : `${counted.length}`,
        open,
      },
    })
    if (open) result.push(...mutants.map(mutant => ({ key: `#${mutant.index}`, mutant })))
  }
  return result
})

const titleOf = (mutant: typeof MUTANTS[number]) => {
  const file = props.base + mutant.file
  if (grouping.value === 'File') return mutant.mutator
  return grouping.value === 'Mutator' ? file : `${mutant.mutator} · ${file}`
}

const mutators = computed(() => [...new Set(announced.value.map(m => m.mutator))].sort())

// The IDE takes an underscore in the text of a menu item for a mnemonic mark and does not draw it.
const menuText = (mutator: string) => mutator.replace('_', '')

function toggleMutator(mutator: string) {
  if (!hiddenMutators.delete(mutator)) hiddenMutators.add(mutator)
}

// The statuses the editor leaves unmarked. A picture on its own has no editor, and only the checks toggle there.
const MARKED_STATUSES = ['Escaped', 'Timed out', 'Error', 'Syntax error', 'Not covered', 'Killed', 'Killed by static analysis', 'Skipped', 'Ignored']
const unmarkedStatuses = reactive(new Set<string>())

function toggleMarked(status: string) {
  if (!unmarkedStatuses.delete(status)) unmarkedStatuses.add(status)
}

watch([editorMarks, () => [...unmarkedStatuses]], ([on, hidden]) => emit('marks', on, hidden), { immediate: true })

defineExpose({ showMarks: () => { editorMarks.value = true }, recheck })

// Once per change, not per tick of the clock.
watch(() => announced.value.map(m => `${m.index}:${statusOf(m.index)}`).join(), () =>
  emit('progress', new Map(announced.value.map(m => [m.index, statusOf(m.index)]))), { immediate: true })

/** The path of a file under `src`, as the editor knows it. */
const sourceOf = (file: string) => file.replace(/^src\//, '')
const jump = (mutant: typeof MUTANTS[number]) => emit('jump', sourceOf(mutant.file), mutant.line)

// Only the checks toggle here too: the picture has neither the diff nor the output.
const viewOptions = reactive({ 'Show Diff': false, 'Show Raw Output': false })

const REPORT_ACTIONS = [
  { icon: 'preview', text: 'Open in WebView' },
  { icon: 'web', text: 'Open in Browser' },
  { icon: 'copy', text: 'Copy Report Path' },
]

function press(row: Row) {
  selected.value = row.key
  if (!row.group) return
  if (row.group.open) collapsed.add(row.key)
  else collapsed.delete(row.key)
}

interface RowAction {
  icon?: string
  text: string
  /** Underlines the first letter, as the IDE does for a mnemonic. */
  mnemonic?: boolean
  shortcut?: string
  submenu?: boolean
  disabled?: boolean
  /** Distance from the top of the menu. */
  y: number
  press?: () => void
}

const ROW_MENU_WIDTH = 196
const MENU_ROW = 24
const rowMenu = ref<{ x: number, y: number, height: number, separator: number, actions: RowAction[] }>()

function openRowMenu(row: Row, event: MouseEvent) {
  selected.value = row.key
  const { mutant } = row
  const finished = mutant ? statusOf(mutant.index) !== null : true
  const items: Omit<RowAction, 'y'>[] = [
    { icon: 'edit', text: 'Jump to Source', mnemonic: true, shortcut: 'F4', disabled: !mutant && grouping.value !== 'File', press: () => mutant ? jump(mutant) : emit('jump', sourceOf(row.key), 1) },
    {
      icon: 'rerun-run',
      text: 'Rerun Mutants',
      mnemonic: true,
      disabled: running.value || !finished,
      press: () => recheck(mutant ? [mutant.index] : groups.value.get(row.key)!.map(m => m.index)),
    },
    ...mutant ? [{ text: 'Tests', submenu: true, press: () => openTests(mutant) }] : [],
    { icon: 'edit', text: 'Apply Mutation', disabled: !mutant },
    { text: 'Ignore This Statement', disabled: !mutant },
    { text: 'Copy Mutation ID', disabled: !mutant },
  ]
  // The last item stands apart, under a separator.
  const separator = 6 + (items.length - 1) * MENU_ROW + 4.5
  const actions = items.map((item, i) => ({ ...item, y: 6 + i * MENU_ROW + (i === items.length - 1 ? 9 : 0) }))
  const height = actions.at(-1)!.y + MENU_ROW + 6

  const svg = scene.value!.ownerSVGElement!.getBoundingClientRect()
  const x = Math.min(event.clientX - svg.left, svg.width - ROW_MENU_WIDTH - 4)
  const y = event.clientY - svg.top
  rowMenu.value = { x, y: y + height > HEIGHT - 4 ? y - height : y, height, separator, actions }
  testsMenu.value = null
  menu.value = 'row'
}

// --- the Tests submenu: the tests that killed the mutant, and those that cover its line

const TESTS_MENU_WIDTH = 330
const LABEL_ROW = 22
const testsMenu = ref<{ x: number, y: number, width: number, height: number, entries: TestsEntry[] } | null>(null)
type TestsEntry = { y: number } & ({ label: string } | { test: string } | { run: number } | { separator: true } | { none: true })

function openTests(mutant: typeof MUTANTS[number]) {
  const covered = statusOf(mutant.index) ? hitsOf(sourceOf(mutant.file), mutant.line).tests : []
  // The first test to reach the line is the one that killed the mutant.
  const killed = statusOf(mutant.index) === 'Killed' ? covered.slice(0, 1) : []
  const entries: TestsEntry[] = []
  let y = 6
  const add = (entry: Omit<TestsEntry, 'y'>, height: number) => { entries.push({ ...entry, y } as TestsEntry); y += height }
  if (!covered.length) add({ none: true }, MENU_ROW)
  if (killed.length) add({ label: 'Killed By' }, LABEL_ROW)
  killed.forEach(test => add({ test }, MENU_ROW))
  if (covered.length) add({ label: 'Covered By' }, LABEL_ROW)
  covered.forEach(test => add({ test }, MENU_ROW))
  if (covered.length) add({ separator: true }, 9)
  if (covered.length) add({ run: covered.length }, MENU_ROW)
  const height = y + 6
  const width = covered.length ? TESTS_MENU_WIDTH : 230
  const menuOf = rowMenu.value!
  const row = menuOf.actions.find(action => action.text === 'Tests')!
  const svgWidth = scene.value!.ownerSVGElement!.getBoundingClientRect().width
  // To the right of the menu, or to its left when the panel ends first. In a narrow panel neither side has the room,
  // and the menu moves left to make it, as a menu by the edge of the screen does.
  let x = menuOf.x + ROW_MENU_WIDTH - 2
  if (x + width > svgWidth - 4) {
    if (menuOf.x - width + 2 >= 4) x = menuOf.x - width + 2
    else {
      menuOf.x = Math.max(4, svgWidth - 4 - width - ROW_MENU_WIDTH + 2)
      x = menuOf.x + ROW_MENU_WIDTH - 2
    }
  }
  testsMenu.value = { x, y: Math.max(4, Math.min(menuOf.y + row.y - 6, HEIGHT - height - 4)), width, height, entries }
}

watch(menu, value => { if (value !== 'row') testsMenu.value = null })

function groupBy(value: Grouping) {
  grouping.value = value
  menu.value = null
  selected.value = null
  collapsed.clear()
}

function collapseAll() {
  for (const key of groups.value.keys()) collapsed.add(key)
}

const mutantHint = (mutant: typeof MUTANTS[number]): IdeHint => {
  const { className, en, ru } = MUTATORS[mutant.mutator]
  return { title: `Infection\\Mutator\\${className}`, text: tr(en, ru) }
}

const hints = computed(() => ({
  rerun: { title: 'Rerun Mutation Testing', text: tr('Runs Infection again over the same reports, without rerunning the tests.', 'Ещё раз запускает Infection по тем же отчётам, не перезапуская тесты.') },
  rerunEscaped: { title: 'Rerun Escaped Mutants', text: tr('Checks only the mutants that escaped: handy right after you have made a test stricter.', 'Проверяет только выживших мутантов: удобно сразу после того, как вы добавили в тест проверку.') },
  stop: { title: 'Stop', text: tr('Stops Infection. The results already in stay in the tree.', 'Останавливает Infection. Уже полученные результаты остаются в дереве.') },
  escapedOnly: { title: 'Show Only Escaped', text: tr('Hides the mutants the tests caught.', 'Прячет мутантов, которых поймали тесты.') },
  groupBy: { title: 'Group By', text: tr('Groups the mutants by file, mutator or status.', 'Группирует мутантов по файлу, мутатору или статусу.') },
  filter: { title: 'Filter by Mutator', text: tr('Leaves only the mutants of the chosen mutators.', 'Оставляет мутантов только выбранных мутаторов.') },
  marks: { title: 'Show Mutants in Editor', text: tr('Marks the lines with mutants in the gutter and underlines the code of the escaped ones.', 'Отмечает строки с мутантами на полях редактора и подчёркивает код выживших.') },
  marksOptions: { title: 'Show Mutants in Editor', text: tr('Chooses which mutants to mark.', 'Выбор мутантов, которых нужно отмечать.') },
  report: { title: 'Open the Mutation Report', text: tr('Opens the HTML report of Infection. It is written when the run ends.', 'Открывает HTML-отчёт Infection. Он появляется, когда прогон завершён.') },
  reportMore: { title: 'Open the Mutation Report', text: tr('Chooses where to open the report, or copies its path.', 'Выбор, где открыть отчёт. Ещё отсюда можно скопировать путь к нему.') },
  pin: { title: 'Pin Tab', text: tr('Keeps this tab: the next run opens in a new one.', 'Закрепляет вкладку: следующий прогон откроется в новой.') },
  expand: { title: 'Expand All' },
  collapse: { title: 'Collapse All' },
  options: { title: 'View Options', text: tr('Shows or hides the diff of the mutant and the raw output of Infection.', 'Показывает или скрывает diff мутанта и вывод Infection.') },
  summary: { title: 'Mutation Score Indicator', text: tr('The share of mutants the tests caught. “Covered” leaves out the code no test reaches.', 'Доля мутантов, которых поймали тесты. «Covered» не учитывает код, до которого тесты не доходят.') },
}))
</script>

<template>
  <IdeFrame :height="HEIGHT" :quiet="menu !== null" :label="tr('The Mutations tool window', 'Панель Mutations')">
    <g ref="scene">
      <rect width="100%" :height="HEIGHT" fill="transparent" />

      <!-- Header -->
      <text class="ide-text-bold" x="15" y="22">Mutations</text>
      <text x="109" y="22">testo.php</text>
      <IdeIcon v-if="!pinned" name="close-small" :x="182" :y="18" />
      <rect class="ide-underline" x="97" y="31" :width="pinned ? 81 : 97" height="3" rx="1.5" />
      <svg x="100%" overflow="visible">
        <IdeIcon name="more" :x="-20" :y="18" />
      </svg>
      <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />

      <!-- Toolbar -->
      <g data-tour="mutations-toolbar">
        <IdeHit :x="9" :y="38" :width="22" :height="22" :hint="hints.rerun" :disabled="running" @press="start">
          <IdeIcon name="rerun" :x="20" :y="49" />
        </IdeHit>
        <IdeHit :x="35" :y="38" :width="22" :height="22" :hint="hints.rerunEscaped" :disabled="running">
          <IdeIcon name="rerun-failed" :x="46" :y="49" />
        </IdeHit>
        <IdeHit :x="61" :y="38" :width="22" :height="22" :hint="hints.stop" :disabled="!running" @press="stop">
          <IdeIcon name="stop" :x="72" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="89.5" y1="40" x2="89.5" y2="58" />
        <IdeHit :x="95" :y="38" :width="22" :height="22" :hint="hints.escapedOnly" :on="escapedOnly" @press="escapedOnly = !escapedOnly">
          <IdeIcon name="failed" :x="106" :y="49" />
        </IdeHit>
        <IdeHit :x="121" :y="38" :width="22" :height="22" :hint="hints.groupBy" :on="menu === 'groupBy'" data-menu @press="toggleMenu('groupBy')">
          <IdeIcon name="show" :x="132" :y="49" />
          <path class="ide-dropdown" d="M141 53v4h-4z" />
        </IdeHit>
        <IdeHit :x="147" :y="38" :width="22" :height="22" :hint="hints.filter" :on="menu === 'filter'" data-menu @press="toggleMenu('filter')">
          <IdeIcon name="filter" :x="158" :y="49" />
          <path class="ide-dropdown" d="M167 53v4h-4z" />
        </IdeHit>
        <IdeHit :x="173" :y="38" :width="22" :height="22" :hint="hints.marks" :on="editorMarks" @press="editorMarks = !editorMarks">
          <IdeIcon name="mutation" :x="184" :y="49" />
        </IdeHit>
        <IdeHit :x="195" :y="38" :width="14" :height="22" :hint="hints.marksOptions" :on="menu === 'marks'" data-menu @press="toggleMenu('marks')">
          <path class="ide-dropdown" d="M198.500 47.500h7l-3.500 4z" />
        </IdeHit>
        <IdeHit :x="213" :y="38" :width="22" :height="22" :hint="hints.report" :disabled="running" @press="emit('report')">
          <IdeIcon name="report" :x="224" :y="49" tint="var(--ide-icon-accent)" />
        </IdeHit>
        <IdeHit :x="235" :y="38" :width="14" :height="22" :hint="hints.reportMore" :disabled="running" :on="menu === 'report'" data-menu @press="toggleMenu('report')">
          <path class="ide-dropdown" d="M238.500 47.500h7l-3.500 4z" />
        </IdeHit>
        <line class="ide-separator" x1="255.5" y1="40" x2="255.5" y2="58" />
        <IdeHit :x="261" :y="38" :width="22" :height="22" :hint="hints.pin" :on="pinned" @press="pinned = !pinned">
          <IdeIcon name="pin" :x="272" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="289.5" y1="40" x2="289.5" y2="58" />
        <IdeHit :x="295" :y="38" :width="22" :height="22" :hint="hints.expand" @press="collapsed.clear()">
          <IdeIcon name="expand-all" :x="306" :y="49" />
        </IdeHit>
        <IdeHit :x="321" :y="38" :width="22" :height="22" :hint="hints.collapse" @press="collapseAll">
          <IdeIcon name="collapse-all" :x="332" :y="49" />
        </IdeHit>
      </g>
      <svg x="100%" overflow="visible">
        <IdeHit :x="-31" :y="38" :width="22" :height="22" :hint="hints.options" :on="menu === 'options'" data-menu @press="toggleMenu('options')">
          <IdeIcon name="options" :x="-20" :y="49" />
          <path class="ide-dropdown" d="M-11 53v4h-4z" />
        </IdeHit>
      </svg>

      <!-- Summary -->
      <IdeHit :x="6" :y="63" :width="400" :height="21" :hint="hints.summary" passive>
        <IdeSpinner v-if="running" :x="17" :y="74" />
        <IdeIcon v-else name="failure" :x="17" :y="74" />
        <text x="28" y="78.5">{{ summary }}</text>
      </IdeHit>

      <!-- Tree -->
      <IdeHit
        v-for="(row, i) in rows"
        :key="row.key"
        class="ide-row"
        :x="6"
        :y="TREE_TOP + i * ROW"
        width="calc(100% - 12px)"
        :height="ROW"
        :hint="row.mutant && mutantHint(row.mutant)"
        :on="selected === row.key"
        @press="press(row)"
        @dblclick="row.mutant && jump(row.mutant)"
        @contextmenu.prevent="openRowMenu(row, $event)"
      >
        <template v-if="row.group">
          <IdeIcon :name="row.group.open ? 'chevron-down' : 'chevron-right'" :x="19" :y="TREE_TOP + i * ROW + 11" />
          <IdeIcon v-if="row.group.icon" :name="row.group.icon" :x="39" :y="TREE_TOP + i * ROW + 11" />
          <IdeSpinner v-else :x="39" :y="TREE_TOP + i * ROW + 11" />
          <text x="51" :y="TREE_TOP + i * ROW + 15.5">
            <tspan>{{ row.group.title }}</tspan>
            <tspan v-if="row.group.escaped" dx="7" class="ide-text-error">{{ row.group.escaped }} escaped</tspan>
            <tspan dx="7" class="ide-text-dim">{{ row.group.total }}</tspan>
          </text>
        </template>
        <template v-else-if="row.mutant">
          <line class="ide-separator" x1="19.5" :y1="TREE_TOP + i * ROW" x2="19.5" :y2="TREE_TOP + (i + 1) * ROW" />
          <IdeSpinner v-if="!statusOf(row.mutant.index) && (running || rechecking.has(row.mutant.index))" :x="59" :y="TREE_TOP + i * ROW + 11" />
          <g v-else class="ide-pop">
            <IdeIcon :name="STATUS_ICON[statusOf(row.mutant.index)!] ?? 'aborted'" :x="59" :y="TREE_TOP + i * ROW + 11" />
          </g>
          <text x="71" :y="TREE_TOP + i * ROW + 15.5">
            <tspan>{{ titleOf(row.mutant) }}</tspan>
            <tspan dx="7" class="ide-text-dim">line {{ row.mutant.line }}</tspan>
            <tspan v-if="statusOf(row.mutant.index)" dx="7" class="ide-text-dim ide-text-italic">{{ statusOf(row.mutant.index) }}</tspan>
          </text>
        </template>
      </IdeHit>

      <!-- Group By popup -->
      <g v-if="menu === 'groupBy'" data-menu>
        <rect class="ide-popup" x="121.5" y="62.5" width="130" height="77" rx="8" />
        <IdeHit
          v-for="(value, i) in (['File', 'Mutator', 'Status'] as const)"
          :key="value"
          class="ide-row"
          :x="127"
          :y="68 + i * ROW"
          :width="119"
          :height="ROW"
          :aria-pressed="grouping === value"
          @press="groupBy(value)"
        >
          <path v-if="grouping === value" class="ide-popup-check" :d="`M136 ${79 + i * ROW}l3 3l5.500 -6`" />
          <text x="154" :y="83.5 + i * ROW">{{ value }}</text>
        </IdeHit>
      </g>

      <!-- Filter by Mutator popup: it stays open between the toggles -->
      <g v-if="menu === 'filter'" data-menu>
        <rect class="ide-popup" x="147.5" y="62.5" width="180" :height="42 + mutators.length * ROW" rx="8" />
        <IdeHit class="ide-row" :x="153" :y="68" :width="169" :height="ROW" :disabled="!hiddenMutators.size" @press="hiddenMutators.clear()">
          <text x="180" y="83.5">Show All Mutators</text>
        </IdeHit>
        <line class="ide-separator" x1="160" y1="94.5" x2="315" y2="94.5" />
        <IdeHit
          v-for="(mutator, i) in mutators"
          :key="mutator"
          class="ide-row"
          :x="153"
          :y="99 + i * ROW"
          :width="169"
          :height="ROW"
          :aria-pressed="!hiddenMutators.has(mutator)"
          @press="toggleMutator(mutator)"
        >
          <path v-if="!hiddenMutators.has(mutator)" class="ide-popup-check" :d="`M162 ${110 + i * ROW}l3 3l5.500 -6`" />
          <text x="180" :y="114.5 + i * ROW">{{ menuText(mutator) }}</text>
        </IdeHit>
      </g>

      <!-- Statuses to mark in the editor -->
      <g v-if="menu === 'marks'" data-menu>
        <rect class="ide-popup" x="173.5" y="62.5" width="216" :height="11 + MARKED_STATUSES.length * ROW" rx="8" />
        <IdeHit
          v-for="(status, i) in MARKED_STATUSES"
          :key="status"
          class="ide-row"
          :x="179"
          :y="68 + i * ROW"
          :width="205"
          :height="ROW"
          :aria-pressed="!unmarkedStatuses.has(status)"
          @press="toggleMarked(status)"
        >
          <path v-if="!unmarkedStatuses.has(status)" class="ide-popup-check" :d="`M188 ${79 + i * ROW}l3 3l5.500 -6`" />
          <text x="206" :y="83.5 + i * ROW">{{ status }}</text>
        </IdeHit>
      </g>

      <!-- Report popup: there is no report to open, an item only closes it -->
      <g v-if="menu === 'report'" data-menu>
        <rect class="ide-popup" x="213.5" y="62.5" width="170" height="77" rx="8" />
        <IdeHit
          v-for="(action, i) in REPORT_ACTIONS"
          :key="action.text"
          class="ide-row"
          :x="219"
          :y="68 + i * ROW"
          :width="159"
          :height="ROW"
          @press="menu = null"
        >
          <IdeIcon :name="action.icon" :x="233" :y="79 + i * ROW" />
          <text x="247" :y="83.5 + i * ROW">{{ action.text }}</text>
        </IdeHit>
      </g>

      <!-- View Options popup -->
      <svg v-if="menu === 'options'" x="100%" overflow="visible" data-menu>
        <rect class="ide-popup" x="-177.5" y="62.5" width="168" height="55" rx="8" />
        <IdeHit
          v-for="(shown, text, i) in viewOptions"
          :key="text"
          class="ide-row"
          :x="-172"
          :y="68 + i * ROW"
          :width="157"
          :height="ROW"
          :aria-pressed="shown"
          @press="viewOptions[text] = !shown; menu = null"
        >
          <path v-if="shown" class="ide-popup-check" :d="`M-163 ${79 + i * ROW}l3 3l5.500 -6`" />
          <text x="-145" :y="83.5 + i * ROW">{{ text }}</text>
        </IdeHit>
      </svg>

      <!-- Context menu of a tree row -->
      <g v-if="menu === 'row' && rowMenu" data-menu :transform="`translate(${rowMenu.x} ${rowMenu.y})`" @contextmenu.prevent>
        <rect class="ide-popup" :width="ROW_MENU_WIDTH" :height="rowMenu.height" rx="8" />
        <line class="ide-separator" x1="12" :y1="rowMenu.separator" :x2="ROW_MENU_WIDTH - 12" :y2="rowMenu.separator" />
        <IdeHit
          v-for="action in rowMenu.actions"
          :key="action.text"
          class="ide-row"
          :x="6"
          :y="action.y"
          :width="ROW_MENU_WIDTH - 12"
          :height="MENU_ROW"
          :disabled="action.disabled"
          @press="action.submenu ? action.press?.() : (menu = null, action.press?.())"
          @mouseenter="action.submenu && action.press?.()"
        >
          <IdeIcon v-if="action.icon" :name="action.icon" :x="21" :y="action.y + 12" />
          <text x="35" :y="action.y + 16.5"><tspan :class="{ 'ide-mnemonic': action.mnemonic }">{{ action.text[0] }}</tspan>{{ action.text.slice(1) }}</text>
          <text v-if="action.shortcut" class="ide-text-dim" :x="ROW_MENU_WIDTH - 16" :y="action.y + 16.5" text-anchor="end">{{ action.shortcut }}</text>
          <IdeIcon v-if="action.submenu" name="chevron-right" :x="ROW_MENU_WIDTH - 20" :y="action.y + 12" />
        </IdeHit>
      </g>
      <g v-if="menu === 'row' && testsMenu" data-menu :transform="`translate(${testsMenu.x} ${testsMenu.y})`" @contextmenu.prevent>
        <rect class="ide-popup" :width="testsMenu.width" :height="testsMenu.height" rx="8" />
        <template v-for="entry in testsMenu.entries" :key="entry.y">
          <text v-if="'none' in entry" class="ide-text-dim" x="16" :y="entry.y + 16.5">No Tests Known for This Mutant</text>
          <text v-else-if="'label' in entry" class="ide-text-dim ide-text-small" x="12" :y="entry.y + 15">{{ entry.label }}</text>
          <line v-else-if="'separator' in entry" class="ide-separator" x1="12" :y1="entry.y + 4.5" :x2="testsMenu.width - 12" :y2="entry.y + 4.5" />
          <IdeHit
            v-else
            class="ide-row"
            :x="6"
            :y="entry.y"
            :width="testsMenu.width - 12"
            :height="MENU_ROW"
            @press="menu = null; 'test' in entry ? emit('test', entry.test) : emit('runCovering')"
          >
            <IdeIcon :name="'test' in entry ? 'function' : 'run'" :x="21" :y="entry.y + 12" />
            <text x="35" :y="entry.y + 16.5">{{ 'test' in entry ? `Tests\\Unit\\${entry.test}` : `Run Covering Tests (${entry.run})` }}</text>
          </IdeHit>
        </template>
      </g>
    </g>
  </IdeFrame>
</template>
