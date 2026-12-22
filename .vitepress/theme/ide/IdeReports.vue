<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useData } from 'vitepress'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu, { heightOf, type IdeMenuEntry } from './IdeMenu.vue'
import IdeReport from './IdeReport.vue'
import { DURATION, MUTANTS, SCHEDULE } from './mutants'
import { useMenu } from './scene'

/** The right end of the Run toolbar: the reports of a run and the mutation testing that starts from them. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const props = defineProps<{
  /** In the toolbar of a run shown next to it, not alone: says nothing of the time and has no mutation runs yet. */
  embedded?: boolean
  /**
   * The width the toolbar has for the reports, which is the width of the scene. They start at its left edge then, not
   * end at the right one, and give up their labels when it is too little.
   */
  room?: number
  /** The tests ran without coverage: there is nothing to show or to mutate. */
  uncovered?: boolean
  /** The tests are still running. */
  pending?: boolean
  /** One half of the toolbar: the reports of the run, or the mutation testing started from them. Both by default. */
  part?: 'reports' | 'mutation'
}>()

const emit = defineEmits<{
  report: []
  coverage: []
  /** The checked coverage reports, each time they change. */
  reports: [cobertura: boolean, xml: boolean]
  mutate: []
  mutated: []
  mutations: []
  mutationReport: []
}>()

const checked = reactive(new Set(['Cobertura coverage', 'XML coverage']))
watch(() => [checked.has('Cobertura coverage'), checked.has('XML coverage')] as const, ([cobertura, xml]) => emit('reports', cobertura, xml))
const coverageItems = computed<IdeMenuEntry[]>(() => ['Cobertura coverage', 'XML coverage'].map(report => ({
  text: report,
  checked: checked.has(report),
  keep: true,
  press: () => { checked.delete(report) || checked.add(report) },
})))

// --- mutation testing

const elapsed = ref(DURATION)
const running = ref(false)
const finished = computed(() => MUTANTS.filter(m => SCHEDULE[m.index].finishedAt <= elapsed.value))
const escaped = computed(() => finished.value.filter(m => m.status === 'Escaped').length)
const msiOf = (escaped: number, total: number) => Math.floor((total - escaped) * 100 / total)
const msi = computed(() => finished.value.length ? msiOf(escaped.value, finished.value.length) : 0)
const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} sec`
const label = computed(() => running.value ? `Mutants ${finished.value.length}/${MUTANTS.length}` : `MSI ${msi.value}%`)

// The run before the last one: the tests had let two more mutants through.
const runs = ref(props.embedded ? [] : [{ at: '14:02', escaped: 3, ms: DURATION }, { at: '13:47', escaped: 5, ms: 8120 }])
let clock = props.embedded ? 13 * 60 + 45 : 14 * 60 + 2
const canMutate = computed(() => !props.uncovered && !props.pending)
const started = computed(() => running.value || runs.value.length > 0)

let timer: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => clearInterval(timer))

function mutate() {
  if (running.value) return emit('mutations')
  running.value = true
  emit('mutate')
  elapsed.value = 0
  const startedAt = performance.now()
  timer = setInterval(() => {
    elapsed.value = Math.min(DURATION, performance.now() - startedAt)
    if (elapsed.value < DURATION) return
    clearInterval(timer)
    running.value = false
    clock++
    runs.value = [{ at: `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`, escaped: escaped.value, ms: DURATION }, ...runs.value].slice(0, 5)
    emit('mutated')
  }, 100)
}

defineExpose({ mutate, openMenu: () => { menu.value = 'coverage' } })

const historyItems = computed<IdeMenuEntry[]>(() => [
  { text: 'Mutation Runs', title: true },
  ...runs.value.map(run => ({ icon: 'failure', text: `Today ${run.at}  ·  MSI ${msiOf(run.escaped, MUTANTS.length)}%  ·  ${run.escaped} escaped  ·  ${seconds(run.ms)}` })),
])

const options = reactive({ scope: 'Files this run covers', threads: 'From infection.json5', flags: new Set<string>() })
const choice = (group: 'scope' | 'threads') => (text: string): IdeMenuEntry => ({ text, checked: options[group] === text, keep: true, press: () => { options[group] = text } })
const optionItems = computed<IdeMenuEntry[]>(() => [
  { text: 'Mutate', title: true },
  ...['Files this run covers', 'Lines changed in git', 'Everything infection.json5 names'].map(choice('scope')),
  'separator',
  { text: 'Threads', title: true },
  ...['From infection.json5', 'All cores (max)', '1', '2', '4', '8'].map(choice('threads')),
  'separator',
  { text: 'Flags', title: true },
  ...['--only-covering-test-cases', '--with-uncovered', '--with-timeouts'].map(flag => ({ text: flag, checked: options.flags.has(flag), keep: true, press: () => { options.flags.delete(flag) || options.flags.add(flag) } })),
  'separator',
  { icon: 'settings', text: 'Edit Infection Options…' },
])

const REPORT_ITEMS: IdeMenuEntry[] = [
  { icon: 'preview', text: 'Open in WebView' },
  { icon: 'web', text: 'Open in Browser' },
  { icon: 'copy', text: 'Copy Report Path' },
]

// --- layout

const HEIGHT = 30

const hasReports = computed(() => props.part !== 'mutation')
const hasMutation = computed(() => props.part !== 'reports')
/** The time of the run, which stands before the reports on a page. */
const lead = computed(() => !props.embedded && hasReports.value ? 96 : 0)

// On a page the buttons start at the left edge of the strip, as in the IDE, so they need its width.
const stripWidth = ref(0)
const room = computed(() => props.room ?? (stripWidth.value || undefined))
let resizing: ResizeObserver | undefined
onMounted(() => {
  if (props.room) return
  const svg = scene.value!.ownerSVGElement!
  resizing = new ResizeObserver(() => { stripWidth.value = svg.clientWidth })
  resizing.observe(svg)
})
onBeforeUnmount(() => resizing?.disconnect())

/** 0 shows everything, 1 leaves the report buttons without labels, 2 leaves the progress without its time. */
const compact = computed(() => {
  if (!room.value) return 0
  // The widest progress: else the labels would come and go in the course of a run.
  const total = (level: number) => 9 + lead.value + Object.values(widthsAt(level, 210)).reduce((a, b) => a + b)
  return [0, 1].find(level => total(level) <= room.value!) ?? 2
})

const widthsAt = (level: number, progress: number) => ({
  html: !hasReports.value ? 0 : level ? 50 : 122,
  coverage: !hasReports.value || props.uncovered ? 0 : level ? 46 : 104,
  label: hasMutation.value ? 74 : 0,
  run: hasMutation.value ? 25 : 0,
  options: hasMutation.value ? 18 : 0,
  ...hasMutation.value && started.value
    ? { history: 36, progress: level > 1 ? progress - 60 : progress, report: 24, more: 18 }
    : { history: 0, progress: 0, report: 0, more: 0 },
})

const coverageWidth = computed(() => compact.value ? 26 : 84)

/** Left edges of the cells, from the right edge of the scene. */
const cells = computed(() => {
  const widths = widthsAt(compact.value, running.value ? 180 + (escaped.value ? 30 : 0) : 178)
  let x = room.value ? 9 + lead.value - room.value : -4 - Object.values(widths).reduce((a, b) => a + b)
  return Object.fromEntries(Object.entries(widths).map(([name, width]) => {
    const cell = [name, { x, width }]
    x += width
    return cell
  })) as Record<keyof typeof widths, { x: number, width: number }>
})

const scene = ref<SVGGElement>()
const { menu, toggleMenu } = useMenu<'coverage' | 'options' | 'history' | 'report'>(scene)
const reportMenu = ref(false)

const popup = computed(() => {
  switch (menu.value) {
    case 'coverage': return { at: cells.value.coverage.x, width: 184, items: coverageItems.value }
    case 'options': return { at: cells.value.run.x, width: 254, items: optionItems.value }
    case 'history': return { at: cells.value.history.x, width: 342, items: historyItems.value }
    case 'report': return { at: cells.value.report.x, width: 180, items: REPORT_ITEMS }
  }
})
// Menus find room for themselves in the coordinates of the scene, the buttons hang on its right edge.
const sceneWidth = ref(0)
const POPUP_ROW = 22
const popupY = ref(28)
watch(menu, () => {
  const svg = scene.value!.ownerSVGElement!
  sceneWidth.value = svg.clientWidth
  // In a window that fills the page there is nowhere to scroll: a menu too long for the place under its button moves
  // up and to the left of it.
  if (props.embedded && popup.value) popupY.value = Math.min(28, innerHeight - svg.getBoundingClientRect().top - heightOf(popup.value.items, POPUP_ROW) - 8)
})
const popupBeside = computed(() => popupY.value < 28)
const popupX = computed(() => {
  if (!popup.value) return 0
  const { at, width } = popup.value
  return Math.max(popupBeside.value ? -width : 4, Math.min(sceneWidth.value + at - (popupBeside.value ? width + 10 : 0), sceneWidth.value - width - 5))
})

const RING = 2 * Math.PI * 7

const hints = computed(() => ({
  time: { title: '0.91 sec', text: tr('The rest of the toolbar is to the left, as in the first picture.', 'Остальные кнопки находятся левее, как на первой картинке.') },
  coverage: { title: 'Apply the checked coverage reports to the editor', text: tr('Opens the coverage of this run again, for example after you have looked at another one.', 'Снова открывает покрытие этого запуска, например после того, как вы смотрели другое.') },
  coverageMore: { title: 'Coverage', text: tr('Chooses which reports the Coverage panel is built from.', 'Выбор отчётов, по которым строится панель Coverage.') },
  run: running.value
    ? { title: 'Mutation testing is running for this run: see the Mutations tool window' }
    : { title: 'Run Infection on this run\'s coverage and JUnit reports, without re-running the tests', text: tr('Click to see how the progress is shown.', 'Нажмите, чтобы увидеть, как показывается ход работы.') },
  options: { title: 'Infection options', text: tr('What to mutate, in how many threads, and with which flags.', 'Что мутировать, во сколько потоков и с какими флагами.') },
  history: { title: 'Mutation runs of this test run', text: tr('Opens the results of an earlier mutation run.', 'Открывает результаты одного из прошлых прогонов.') },
  progress: { title: `Mutation testing: ${finished.value.length} of ${MUTANTS.length} mutants, ${escaped.value} escaped, MSI ${msi.value}%. Click to show them`, text: tr('Opens the Mutations panel.', 'Открывает панель Mutations.') },
  report: running.value
    ? { title: 'No mutation report: the run is still going or wrote none' }
    : { title: 'Open the mutation report', text: tr('Opens the HTML report of Infection.', 'Открывает HTML-отчёт Infection.') },
  reportMore: { title: 'Open the mutation report in the browser or copy its path' },
}))
</script>

<template>
  <IdeFrame strip :height="HEIGHT" :min-width="embedded ? 0 : part === 'mutation' ? 420 : part === 'reports' ? 350 : 606" :quiet="menu !== null || reportMenu" :label="tr('The reports of a run in the Run tool window', 'Отчёты запуска на панели Run')">
    <g ref="scene">
      <svg x="100%" overflow="visible">
        <template v-if="hasReports">
          <!-- Shows on a page with room for it -->
          <IdeHit v-if="!embedded" :x="cells.html.x - 92" :y="4" :width="82" :height="22" :hint="hints.time" passive>
            <IdeIcon name="history" :x="cells.html.x - 79" :y="15" />
            <text :x="cells.html.x - 67" y="19.5">0.91 sec</text>
          </IdeHit>
          <line class="ide-separator" :x1="cells.html.x - 4.5" y1="6" :x2="cells.html.x - 4.5" y2="24" />
        </template>

        <template v-if="hasReports && !uncovered">
          <IdeHit :x="cells.coverage.x" :y="4" :width="coverageWidth" :height="22" :hint="hints.coverage" :disabled="pending" data-tour="coverage-report" @press="emit('coverage')">
            <IdeIcon name="coverage" :x="cells.coverage.x + 13" :y="15" />
            <text v-if="!compact" :x="cells.coverage.x + 25" y="19.5">Coverage</text>
          </IdeHit>
          <IdeHit :x="cells.coverage.x + coverageWidth" :y="4" :width="18" :height="22" :hint="hints.coverageMore" :on="menu === 'coverage'" :disabled="pending" data-menu data-tour="coverage-report" @press="toggleMenu('coverage')">
            <IdeIcon name="chevron-down" :x="cells.coverage.x + coverageWidth + 9" :y="15" />
          </IdeHit>
        </template>

        <template v-if="hasMutation">
          <line v-if="hasReports" class="ide-separator" :x1="cells.label.x + 4.5" y1="6" :x2="cells.label.x + 4.5" y2="24" />
          <text class="ide-text-bold" :x="cells.label.x + 13" y="19.5">Mutation</text>
          <IdeHit :x="cells.run.x" :y="4" :width="cells.run.width" :height="22" :hint="hints.run" :disabled="!canMutate" data-tour="mutation" @press="mutate">
            <IdeIcon name="mutation-run" :x="cells.run.x + 13" :y="15" />
          </IdeHit>
          <IdeHit :x="cells.options.x" :y="4" :width="18" :height="22" :hint="hints.options" :on="menu === 'options'" data-menu data-tour="mutation" @press="toggleMenu('options')">
            <IdeIcon name="chevron-down" :x="cells.options.x + 9" :y="15" />
          </IdeHit>
          <template v-if="started">
            <IdeHit :x="cells.history.x" :y="4" :width="36" :height="22" :hint="hints.history" :on="menu === 'history'" data-menu @press="toggleMenu('history')">
              <IdeIcon name="history" :x="cells.history.x + 12" :y="15" />
              <IdeIcon name="chevron-down" :x="cells.history.x + 27" :y="15" />
            </IdeHit>

            <IdeHit :x="cells.progress.x" :y="4" :width="cells.progress.width" :height="22" :hint="hints.progress" :passive="!embedded" data-tour="mutation" @press="emit('mutations')">
              <g v-if="running" :transform="`rotate(-90 ${cells.progress.x + 13} 15)`">
                <circle class="ide-ring" :cx="cells.progress.x + 13" cy="15" r="7" />
                <circle class="ide-ring is-progress" :cx="cells.progress.x + 13" cy="15" r="7" :stroke-dasharray="`${RING * finished.length / MUTANTS.length} ${RING}`" />
              </g>
              <IdeIcon v-else name="failure" :x="cells.progress.x + 13" :y="15" />
              <text :x="cells.progress.x + 25" y="19.5">{{ label }}</text>
              <template v-if="escaped">
                <IdeIcon name="failed" :x="cells.progress.x + (running ? 127 : 91)" :y="15" />
                <text :x="cells.progress.x + (running ? 138 : 102)" y="19.5">{{ escaped }}</text>
              </template>
              <text v-if="compact < 2" class="ide-text-dim" :x="cells.progress.x + cells.progress.width - 5" y="19.5" text-anchor="end">{{ seconds(elapsed) }}</text>
            </IdeHit>

            <IdeHit :x="cells.report.x" :y="4" :width="24" :height="22" :hint="hints.report" :disabled="running" data-tour="mutation-report" @press="emit('mutationReport')">
              <IdeIcon name="report" tint="var(--ide-icon-accent)" :x="cells.report.x + 12" :y="15" />
            </IdeHit>
            <IdeHit :x="cells.more.x" :y="4" :width="18" :height="22" :hint="running ? hints.report : hints.reportMore" :disabled="running" :on="menu === 'report'" data-menu @press="toggleMenu('report')">
              <IdeIcon name="chevron-down" :x="cells.more.x + 9" :y="15" />
            </IdeHit>
          </template>
        </template>
      </svg>
      <IdeReport v-if="hasReports" v-model:menu-open="reportMenu" :y="4" :right="-cells.coverage.x - 4" :compact="compact > 0" :pending="embedded ? pending : undefined" @open="emit('report')" />
      <IdeMenu v-if="popup" :key="menu!" :x="popupX" :y="popupY" :width="popup.width" :items="popup.items" :row="POPUP_ROW" @close="menu = null" />
    </g>
  </IdeFrame>
</template>
