<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useData } from 'vitepress'
import IdeChannels from './IdeChannels.vue'
import IdeCounters from './IdeCounters.vue'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu, { type IdeMenuEntry } from './IdeMenu.vue'
import IdeSpinner from './IdeSpinner.vue'
import { assertions, assertionsIn, banner, broken, CAP_FAILURE, held, nameOf, totalOf, type Card, type Line, type Message, type Status, type Timings } from './run'
import { playWhenVisible, useMenu } from './scene'

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

type Kind = 'run' | 'debug' | 'coverage' | 'mutation'

const props = defineProps<{
  /** Starts a run of this kind as soon as the panel is there, instead of waiting for the reader to scroll to it. */
  launch?: Kind
  /** The tree scrolls when it does not fit; without a height the panel is as high as its tree. */
  height?: number
}>()

const emit = defineEmits<{ start: [kind: Kind], finish: [kind: Kind, complete: boolean], countersEnd: [x: number] }>()

// [case, test, duration the tree shows, time it takes in the picture]
const TESTS = ([
  ['CartTest', 'addsItem', 12, 350],
  ['CartTest', 'sumsPrices', 4, 300],
  ['CartTest', 'rejectsEmptyCart', 3, 300],
  ['DiscountTest', 'appliesPercent', 2, 350],
  ['DiscountTest', 'capsAtFullPrice', 5, 450],
  ['RetryTest', 'retriesOnError', 310, 1200],
  ['RetryTest', 'stopsAfterLimit', 205, 500],
  ['RetryTest', 'logsEachAttempt', 101, 450],
  ['RatesTest', 'loadsRates', 0, 250],
] as [string, string, number, number][]).map(([testCase, name, ms, shown], index) => ({ index, testCase, name, ms, shown }))
const CASES = [...new Set(TESTS.map(t => t.testCase))]

interface Run {
  kind: Kind
  time: string
  timings: Timings
  cancelled?: boolean
  /** In the order of TESTS; a cancelled run has fewer. */
  statuses: Status[]
}

const summedOf = (statuses: Status[]) => statuses.reduce((ms, _, i) => ms + TESTS[i].ms, 0) / 1000
const timed = (startup: number, tests: number, post: number, statuses: Status[]) => ({ timings: { startup, tests, summed: summedOf(statuses), post }, statuses })

const fill = (changes: Record<number, Status>) => TESTS.map(t => changes[t.index] ?? 'passed')

// Newest first, as the history lists them; the first is the run the panel plays.
const RUNS: Run[] = [
  { kind: 'run', time: '13:44', ...timed(.11, .75, .05, fill({ 5: 'flaky', 8: 'skipped' })) },
  { kind: 'mutation', time: '13:38', ...timed(.24, .76, .36, fill({ 8: 'skipped' })) },
  { kind: 'run', time: '13:31', ...timed(.11, .72, .05, fill({ 4: 'failed', 8: 'skipped' })) },
  { kind: 'coverage', time: '13:29', cancelled: true, ...timed(.13, .03, .02, ['passed', 'passed', 'passed']) },
  { kind: 'run', time: '13:26', cancelled: true, ...timed(.11, .04, .16, ['passed', 'passed', 'passed', 'passed', 'failed']) },
]

const STARTUP = 600
let end = STARTUP
const SCHEDULE = TESTS.map(({ shown }) => {
  const startedAt = end
  end += shown
  return { startedAt, finishedAt: end }
})
const DURATION = end + 300

// The finished run is what the prerendered page holds, and all a reader without motion sees.
const now = ref(DURATION)
const running = ref(false)
const stopped = ref(false)
const liveKind = ref<Kind>('run')
let timer: ReturnType<typeof setInterval> | undefined

const tab = ref<'live' | 'replay'>('live')
const replayed = ref<Run | null>(null)

const live = computed<Run>(() => {
  const statuses = RUNS[0].statuses.filter((_, i) => SCHEDULE[i].finishedAt <= now.value)
  // The picture plays slower than the run it shows.
  const seconds = (shown: number) => totalOf(RUNS[0].timings) * shown / DURATION
  const startup = Math.min(now.value, STARTUP)
  // The tests take all the time there is until the run is over; then they end with the last one that reported.
  const testsEnd = running.value ? now.value : SCHEDULE[statuses.length - 1]?.finishedAt ?? startup
  return {
    ...RUNS[0],
    kind: liveKind.value,
    cancelled: stopped.value,
    timings: {
      startup: seconds(startup),
      tests: seconds(Math.max(0, testsEnd - startup)),
      summed: summedOf(statuses),
      post: seconds(now.value - Math.max(startup, testsEnd)),
    },
    statuses,
  }
})
const run = computed(() => tab.value === 'replay' ? replayed.value! : live.value)
const isRunning = computed(() => tab.value === 'live' && running.value)

const started = computed(() => tab.value === 'live'
  ? TESTS.filter(t => SCHEDULE[t.index].startedAt <= now.value)
  : TESTS.slice(0, run.value.statuses.length))

const failed = computed(() => run.value.statuses.includes('failed'))
const verdict = computed(() => `${failed.value ? 'failure' : 'success'}${run.value.cancelled ? 'Cancelled' : ''}`)

const selectFirstFailed = ref(false)

function finish() {
  clearInterval(timer)
  running.value = false
  emit('finish', liveKind.value, !stopped.value)
  if (selectFirstFailed.value && tab.value === 'live' && failed.value) select(`test:${run.value.statuses.indexOf('failed')}`)
}

function stop() {
  stopped.value = true
  finish()
}

function start(kind: Kind) {
  clearInterval(timer)
  tab.value = 'live'
  liveKind.value = kind
  now.value = 0
  stopped.value = false
  running.value = true
  only.value = null
  select('root')
  emit('start', kind)
  const startedAt = performance.now()
  timer = setInterval(() => {
    now.value = Math.min(DURATION, performance.now() - startedAt)
    if (now.value >= DURATION) finish()
  }, 80)
}

function replay(entry: Run) {
  replayed.value = entry
  tab.value = 'replay'
  only.value = null
  select('root')
}

function closeReplay() {
  tab.value = 'live'
  replayed.value = null
  select('root')
}

const scene = ref<SVGGElement>()
if (props.launch) {
  onMounted(() => {
    start(props.launch!)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return
    now.value = DURATION
    finish()
  })
} else {
  playWhenVisible(scene, () => start('run'))
}
onBeforeUnmount(() => clearInterval(timer))

defineExpose({ start, stop })

// A counter in charge replaces the two toggles instead of narrowing them further, as in the plugin.
const only = ref<Status | null>(null)
const showPassed = ref(true)
const showIgnored = ref(true)

function isShown(index: number) {
  const status = run.value.statuses[index]
  if (only.value) return status === only.value
  if (status === 'passed' || status === 'flaky') return showPassed.value
  return status !== 'skipped' || showIgnored.value
}

interface Row {
  key: string
  depth: number
  text: string
  /** Null while it runs. */
  icon: string | null
  ms: number
  parent: boolean
}

const collapsed = reactive(new Set<string>())
const selected = ref('root')

const iconOf = (tests: typeof TESTS, whole: boolean) => {
  const statuses = tests.map(t => run.value.statuses[t.index])
  if (isRunning.value && (!whole || statuses.includes(undefined as never))) return null
  if (statuses.includes('failed')) return 'failed'
  if (statuses.includes(undefined as never)) return 'cancelled'
  return statuses.every(s => s === 'skipped') ? 'skipped' : 'passed'
}

const rows = computed(() => {
  const all = started.value
  const sum = (tests: typeof TESTS) => tests.reduce((ms, t) => ms + (run.value.statuses[t.index] ? t.ms : 0), 0)
  const result: Row[] = [{ key: 'root', depth: 0, text: 'Test Results', icon: isRunning.value ? null : verdict.value, ms: sum(all), parent: true }]
  if (collapsed.has('root') || !all.some(t => isShown(t.index))) return result
  result.push({ key: 'suite', depth: 1, text: 'Unit', icon: iconOf(all, false), ms: sum(all), parent: true })
  if (collapsed.has('suite')) return result
  for (const testCase of CASES) {
    const tests = all.filter(t => t.testCase === testCase)
    const shown = tests.filter(t => isShown(t.index))
    if (!shown.length) continue
    const key = `case:${testCase}`
    result.push({ key, depth: 2, text: `${testCase} [test]`, icon: iconOf(tests, true), ms: sum(tests), parent: true })
    if (collapsed.has(key)) continue
    for (const test of shown) {
      const status = run.value.statuses[test.index]
      result.push({ key: `test:${test.index}`, depth: 3, text: test.name, icon: status ?? (isRunning.value ? null : 'cancelled'), ms: status ? test.ms : 0, parent: false })
    }
  }
  return result
})

function setOpen(row: Row, open: boolean) {
  if (open) collapsed.delete(row.key)
  else if (row.parent) collapsed.add(row.key)
}

const toggle = (row: Row) => setOpen(row, collapsed.has(row.key))

const FAILURE = 4
const MESSAGES: Message[][] = [
  [assertions(held(1))],
  [assertions(held(250), held(3))],
  [assertions(held(0))],
  [assertions(held(90))],
  [assertions(held(50))],
  [assertions(`✗ ${broken(503, 200)}`), { channel: 'Retry', level: 'warning', lines: [`Attempt 1 failed: ${broken(503, 200)}`] }, assertions(held(200))],
  [assertions(held(3))],
  [assertions(held(2))],
  [assertions()],
]

function select(key: string) {
  selected.value = key
}

// A filter or a collapsed parent may take the selected row out of the tree; the nearest parent left there takes over.
watch(rows, value => {
  const test = TESTS.find(t => selected.value === `test:${t.index}`)
  const chain = [selected.value, test ? `case:${test.testCase}` : 'suite', 'suite', 'root']
  select(chain.find(key => value.some(row => row.key === key))!)
})

// The tests under the selected node that have reported and that the filters leave in the tree.
const scope = computed(() => TESTS.filter(t =>
  run.value.statuses[t.index] && isShown(t.index) && ['root', 'suite', `case:${t.testCase}`, `test:${t.index}`].includes(selected.value)))

const messagesOf = (index: number) =>
  index === FAILURE && failed.value ? [assertions(held(50), `✗ ${broken(-50, 0)}`), CAP_FAILURE]
    : index === 5 && run.value.statuses[index] === 'passed' ? [assertions(held(200))]
    : MESSAGES[index]

const messages = computed(() => scope.value.flatMap(({ index, testCase, name }) =>
  messagesOf(index).map(message => ({ ...message, title: nameOf(`${testCase}::${name}`) }))))

const assertionCount = computed(() => assertionsIn(run.value.statuses.map((_, i) => messagesOf(i))))

const output = computed<Card[]>(() => {
  const root = selected.value === 'root'
  const exit: Line = [[`Process finished with exit code ${run.value.cancelled ? -1 : Number(failed.value)}`, 'is-dim']]
  return [
    ...root ? [{ lines: banner(run.value.time) }] : [],
    // A single test needs no name above its output.
    ...messages.value.filter(m => !m.channel).map(m => ({ ...m, title: selected.value.startsWith('test:') ? undefined : m.title })),
    ...root && !isRunning.value ? [{ lines: [exit] }] : [],
  ]
})

function openTest(title: string) {
  const { index, testCase } = TESTS.find(t => nameOf(`${t.testCase}::${t.name}`) === title)!
  for (const key of ['root', 'suite', `case:${testCase}`]) collapsed.delete(key)
  select(`test:${index}`)
}

const toolbar = ref<SVGGElement>()
const levelOpen = ref(false)
const { menu, toggleMenu } = useMenu<'rerun' | 'history' | 'replay' | 'more'>(toolbar)

const MODES: { kind: Kind, icon: string, tint?: string, text: string }[] = [
  { kind: 'run', icon: 'run', text: 'Rerun' },
  { kind: 'debug', icon: 'debug', tint: 'var(--ide-run)', text: 'Rerun with Debugger' },
  { kind: 'coverage', icon: 'run-coverage', text: 'Rerun with Coverage' },
  { kind: 'mutation', icon: 'mutation-run', text: 'Rerun with Mutation' },
]
const KIND_ICON: Record<Kind, string> = { run: 'kind-run', debug: 'debug', coverage: 'kind-coverage', mutation: 'mutation' }

const retention = ref(10)
const keep = ref('Keep')
const settings = reactive<Record<string, boolean>>({
  'Track Running Test': true,
  'Show Inline Statistics': true,
  'Open Source at Exception': true,
  'Navigate with Single Click': false,
  'Show Auto-Test Status in the Editor': true,
})
const setting = (text: string): IdeMenuEntry => ({ text, checked: settings[text], press: () => { settings[text] = !settings[text] } })
const scrollTo = ref('Top')
const historyColor = (entry: Run) =>
  entry.cancelled ? 'var(--ide-text-dim)' : entry.statuses.includes('failed') ? 'var(--ide-failed)' : 'var(--ide-passed)'

const menus = computed<Record<string, { x: number, y: number, width: number, items: IdeMenuEntry[] }>>(() => ({
  rerun: {
    x: 6,
    y: 62,
    width: 192,
    items: MODES.map(({ kind, icon, tint, text }) => ({ icon, tint, text, press: () => start(kind) })),
  },
  history: {
    x: 240,
    y: 62,
    width: 352,
    items: [
      ...RUNS.map(entry => {
        const total = entry.statuses.length
        const broken = entry.statuses.filter(s => s === 'failed').length
        return {
          icon: KIND_ICON[entry.kind],
          tint: historyColor(entry),
          bold: entry === (tab.value === 'replay' ? replayed.value : RUNS[0]),
          text: `testo.php — 16.12.2026 ${entry.time}   ${total} total, ${broken ? `${broken} failed` : 'all passed'}`,
          press: () => replay(entry),
        }
      }),
      'separator',
      {
        text: 'Run History Retention',
        submenu: {
          width: 170,
          items: [5, 10, 20, 50].map(n => ({ text: `Keep Last ${n} Runs`, checked: retention.value === n, press: () => { retention.value = n } })),
        },
      },
      { icon: 'delete', text: 'Clear Testo Run History' },
    ],
  },
  replay: {
    x: 264,
    y: 62,
    width: 190,
    items: [
      { text: 'In history', title: true },
      ...['Keep', 'Do Not Keep', 'Lock (Never Delete)'].map(text => ({ text, checked: keep.value === text, press: () => { keep.value = text } })),
      'separator',
      { icon: 'export', text: 'Export Replay…', disabled: isRunning.value },
      { icon: 'import', text: 'Import Replay…' },
      { icon: 'folder', text: 'Show in Explorer' },
    ],
  },
  more: {
    x: 295,
    y: 62,
    width: 296,
    items: [
      { text: 'Expand All', shortcut: 'Ctrl+NumPad +', press: () => collapsed.clear() },
      { text: 'Collapse All', shortcut: 'Ctrl+NumPad -', press: collapseAll },
      'separator',
      { icon: 'up', text: 'Previous Failed Test', shortcut: 'Ctrl+Alt+Up', disabled: true },
      { icon: 'down', text: 'Next Failed Test', shortcut: 'Ctrl+Alt+Down', disabled: !failed.value, press: () => select(`test:${run.value.statuses.indexOf('failed')}`) },
      { icon: 'export', text: 'Export Test Results…' },
      'separator',
      {
        icon: 'settings',
        text: 'Test Runner Settings',
        submenu: {
          width: 286,
          items: [
            setting('Track Running Test'),
            setting('Show Inline Statistics'),
            'separator',
            { text: 'Scroll To', submenu: { width: 130, items: [{ text: 'Stack Trace' }, 'separator', ...['Top', 'Bottom'].map(text => ({ text, checked: scrollTo.value === text, press: () => { scrollTo.value = text } }))] } },
            setting('Open Source at Exception'),
            setting('Navigate with Single Click'),
            setting('Show Auto-Test Status in the Editor'),
            'separator',
            { text: 'Select First Failed Test When Finished', checked: selectFirstFailed.value, press: () => { selectFirstFailed.value = !selectFirstFailed.value } },
          ],
        },
      },
      { text: 'Modify Run Configuration…' },
    ],
  },
}))

function collapseAll() {
  collapsed.add('suite')
  CASES.forEach(c => collapsed.add(`case:${c}`))
}

const ROW = 22
const BODY_TOP = 89
const TREE_WIDTH = 250
const HEIGHT = computed(() => props.height ?? BODY_TOP + 4 + ROW * (2 + CASES.length + TESTS.length) + 6)

const bodyHeight = computed(() => HEIGHT.value - BODY_TOP)
const treeHeight = computed(() => rows.value.length * ROW + 10)
const scrolled = ref(0)
const scrollLimit = computed(() => Math.max(0, treeHeight.value - bodyHeight.value))
const treeTop = computed(() => Math.min(scrolled.value, scrollLimit.value))
const scrollTree = (top: number) => { scrolled.value = Math.max(0, Math.min(top, scrollLimit.value)) }

function wheel(event: WheelEvent) {
  if (!scrollLimit.value) return
  event.preventDefault()
  scrollTree(treeTop.value + event.deltaY)
}

function reveal(index: number) {
  const top = 4 + index * ROW
  if (top < treeTop.value) scrollTree(top - 4)
  else if (top + ROW > treeTop.value + bodyHeight.value) scrollTree(top + ROW + 6 - bodyHeight.value)
}

watch(selected, key => reveal(rows.value.findIndex(row => row.key === key)), { flush: 'post' })

const hints = computed(() => ({
  rerun: { title: 'Rerun', text: tr('Runs the same tests again. The arrow picks another mode: debugger, coverage, or mutation testing.', 'Запускает те же тесты ещё раз. По стрелке можно выбрать другой режим: отладчик, покрытие или мутационное тестирование.') },
  rerunFailed: { title: 'Rerun Failed Tests', text: tr('Runs only the tests that failed.', 'Запускает только упавшие тесты.') },
  stop: { title: 'Stop' },
  passed: { title: 'Show Passed', text: tr('Hides or shows the passed and flaky tests.', 'Прячет или показывает пройденные и нестабильные тесты.') },
  ignored: { title: 'Show Ignored', text: tr('Hides or shows the skipped tests.', 'Прячет или показывает пропущенные тесты.') },
  sort: { title: 'Sorting Options', text: tr('Sorts the tree by name, duration, or declaration order.', 'Сортирует дерево по имени, длительности или порядку объявления.') },
  expand: { title: 'Expand Selected or All' },
  collapse: { title: 'Collapse Selected or All' },
  history: { title: 'Test History', text: tr('The latest runs, each stored in full. Choose one, and the panel shows it as if it had just finished.', 'Последние запуски, каждый сохранён полностью. Выберите любой, и панель покажет его так, будто он только что завершился.') },
  replay: { title: 'Replay', text: tr('This run: keep it in the history, export it as a file, or open a run someone sent you. The icon shows the mode of the run.', 'Текущий запуск: сохраните его в истории, выгрузите в файл или откройте запуск, который вам прислали. Иконка показывает режим запуска.') },
  more: { title: 'More' },
}))
</script>

<template>
  <IdeFrame class="ide-run" :style="{ '--ide-run-height': `${HEIGHT}px` }" :height="HEIGHT" :min-width="592" :quiet="menu !== null || levelOpen" :label="tr('The Run tool window', 'Панель запуска тестов')">
    <g ref="scene">
      <rect width="100%" :height="HEIGHT" fill="transparent" />

      <!-- Header -->
      <text class="ide-text-bold" x="15" y="22">Run</text>
      <IdeHit :x="52" :y="4" :width="114" :height="26" @press="tab = 'live'">
        <IdeIcon name="testo" :x="70" :y="17" />
        <text x="81" y="22">testo.php</text>
        <IdeIcon name="close-small" :x="154" :y="18" />
      </IdeHit>
      <template v-if="replayed">
        <IdeHit :x="168" :y="4" :width="144" :height="26" @press="tab = 'replay'">
          <IdeIcon name="testo" :x="186" :y="17" />
          <text x="197" y="22">testo.php (replay)</text>
        </IdeHit>
        <IdeHit :x="312" :y="9" :width="18" :height="18" :hint="{ title: 'Close Tab' }" @press="closeReplay">
          <IdeIcon name="close-small" :x="321" :y="18" />
        </IdeHit>
      </template>
      <rect class="ide-underline" :x="tab === 'live' ? 52 : 168" y="31" :width="tab === 'live' ? 114 : 164" height="3" rx="1.5" />
      <svg x="100%" overflow="visible">
        <IdeIcon name="more" :x="-20" :y="18" />
      </svg>
      <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />

      <IdeCounters v-model:only="only" class="ide-run-counters" data-tour="counters" :y="63" :statuses="run.statuses" :total="tab === 'live' ? TESTS.length : run.statuses.length" :timings="run.timings" :assertions="assertionCount" :running="isRunning" :verdict="verdict" @end="emit('countersEnd', $event)" />

      <g class="ide-run-body">
        <line class="ide-line" y1="88.5" x2="100%" y2="88.5" />

        <!-- Tree -->
        <!-- The view box does the scrolling, so the rows keep the coordinates of the scene. -->
        <svg data-tour="tree" :y="BODY_TOP" :width="TREE_WIDTH" :height="bodyHeight" :viewBox="`0 ${BODY_TOP + treeTop} ${TREE_WIDTH} ${bodyHeight}`" @wheel="wheel">
          <rect :y="BODY_TOP + treeTop" :width="TREE_WIDTH" :height="bodyHeight" fill="transparent" />
          <IdeHit
            v-for="(row, i) in rows"
            :key="row.key"
            class="ide-row"
            :x="4"
            :y="BODY_TOP + 4 + i * ROW"
            :width="TREE_WIDTH - 8"
            :height="ROW"
            :on="selected === row.key"
            @press="select(row.key)"
            @focus="reveal(i)"
            @dblclick="row.parent && toggle(row)"
            @keydown.right.prevent="setOpen(row, true)"
            @keydown.left.prevent="setOpen(row, false)"
          >
            <line
              v-for="depth in row.depth"
              :key="depth"
              class="ide-separator"
              :x1="depth * 19 - 4.5"
              :y1="BODY_TOP + 4 + i * ROW"
              :x2="depth * 19 - 4.5"
              :y2="BODY_TOP + 4 + (i + 1) * ROW"
            />
            <g v-if="row.parent" @click="toggle(row)" @dblclick.stop>
              <rect :x="row.depth * 19 + 6" :y="BODY_TOP + 4 + i * ROW" width="17" :height="ROW" fill="transparent" />
              <IdeIcon :name="collapsed.has(row.key) ? 'chevron-right' : 'chevron-down'" :x="row.depth * 19 + 14.5" :y="BODY_TOP + 15 + i * ROW" />
            </g>
            <IdeSpinner v-if="!row.icon" :x="row.depth * 19 + 32" :y="BODY_TOP + 15 + i * ROW" />
            <IdeIcon v-else :name="row.icon" :x="row.depth * 19 + 32" :y="BODY_TOP + 15 + i * ROW" />
            <text :x="row.depth * 19 + 43" :y="BODY_TOP + 19.5 + i * ROW">{{ row.text }}</text>
            <text v-if="row.icon" class="ide-text-dim ide-text-small" :x="TREE_WIDTH - 10" :y="BODY_TOP + 19.5 + i * ROW" text-anchor="end">{{ row.ms }} ms</text>
          </IdeHit>
          <rect v-if="scrollLimit" class="ide-scrollbar" :x="TREE_WIDTH - 7" :y="BODY_TOP + treeTop + treeTop / treeHeight * bodyHeight" width="5" :height="bodyHeight * bodyHeight / treeHeight" rx="2.5" />
        </svg>
        <line class="ide-line" :x1="TREE_WIDTH + .5" :y1="BODY_TOP" :x2="TREE_WIDTH + .5" :y2="HEIGHT" />

        <IdeChannels v-model:menu-open="levelOpen" :x="TREE_WIDTH + 1" :y="BODY_TOP" :height="HEIGHT - BODY_TOP" :output="output" :messages="messages" :scope="`${tab} ${selected} ${only}`" @open="openTest" />
      </g>

      <g ref="toolbar">
        <IdeHit :x="6" :y="38" :width="22" :height="22" :hint="hints.rerun" data-tour="rerun" @press="start(liveKind)">
          <IdeIcon :name="running && tab === 'live' ? 'rerun-run' : MODES.find(m => m.kind === run.kind)!.icon" :tint="run.kind === 'debug' && !isRunning ? 'var(--ide-run)' : undefined" :x="17" :y="49" />
        </IdeHit>
        <IdeHit :x="28" :y="38" :width="14" :height="22" :hint="hints.rerun" :on="menu === 'rerun'" data-menu data-tour="rerun modes" @press="toggleMenu('rerun')">
          <path class="ide-dropdown" d="M31.500 47.500h7l-3.500 4z" />
        </IdeHit>
        <IdeHit :x="44" :y="38" :width="22" :height="22" :hint="hints.rerunFailed" data-tour="rerun" :disabled="isRunning || !failed">
          <IdeIcon name="rerun-failed" :x="55" :y="49" />
        </IdeHit>
        <IdeHit :x="68" :y="38" :width="22" :height="22" :hint="hints.stop" data-tour="rerun" :disabled="!isRunning" @press="stop">
          <IdeIcon name="stop" :x="79" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="94.5" y1="40" x2="94.5" y2="58" />
        <IdeHit :x="99" :y="38" :width="22" :height="22" :hint="hints.passed" data-tour="filters" :on="showPassed" @press="showPassed = !showPassed">
          <IdeIcon name="show-passed" :x="110" :y="49" />
        </IdeHit>
        <IdeHit :x="123" :y="38" :width="22" :height="22" :hint="hints.ignored" data-tour="filters" :on="showIgnored" @press="showIgnored = !showIgnored">
          <IdeIcon name="show-ignored" :x="134" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="149.5" y1="40" x2="149.5" y2="58" />
        <IdeHit :x="154" :y="38" :width="22" :height="22" :hint="hints.sort" data-tour="filters">
          <IdeIcon name="sort" :x="165" :y="49" />
          <path class="ide-dropdown" d="M174 53v4h-4z" />
        </IdeHit>
        <line class="ide-separator" x1="180.5" y1="40" x2="180.5" y2="58" />
        <IdeHit :x="185" :y="38" :width="22" :height="22" :hint="hints.expand" data-tour="filters" @press="collapsed.clear()">
          <IdeIcon name="expand-all" :x="196" :y="49" />
        </IdeHit>
        <IdeHit :x="209" :y="38" :width="22" :height="22" :hint="hints.collapse" data-tour="filters" @press="collapseAll">
          <IdeIcon name="collapse-all" :x="220" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="235.5" y1="40" x2="235.5" y2="58" />
        <IdeHit :x="240" :y="38" :width="22" :height="22" :hint="hints.history" :on="menu === 'history'" data-menu data-tour="history" @press="toggleMenu('history')">
          <IdeIcon name="history" :x="251" :y="49" />
          <path class="ide-dropdown" d="M260 53v4h-4z" />
        </IdeHit>
        <IdeHit :x="264" :y="38" :width="22" :height="22" :hint="hints.replay" :on="menu === 'replay'" data-menu data-tour="history" @press="toggleMenu('replay')">
          <IdeIcon :name="KIND_ICON[run.kind]" :x="275" :y="49" />
          <path class="ide-dropdown" d="M284 53v4h-4z" />
        </IdeHit>
        <line class="ide-separator" x1="290.5" y1="40" x2="290.5" y2="58" />
        <IdeHit :x="295" :y="38" :width="22" :height="22" :hint="hints.more" :on="menu === 'more'" data-menu data-tour="more" @press="toggleMenu('more')">
          <IdeIcon name="more" :x="306" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="321.5" y1="40" x2="321.5" y2="58" />

        <IdeMenu v-if="menu" :key="menu" v-bind="menus[menu]" @close="menu = null" />
      </g>
    </g>
  </IdeFrame>
</template>
