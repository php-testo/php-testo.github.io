<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useData } from 'vitepress'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu, { type IdeMenuEntry } from './IdeMenu.vue'
import IdeReport from './IdeReport.vue'
import { DURATION, MUTANTS, SCHEDULE } from './mutants'
import { useMenu } from './scene'

/** The right end of the Run toolbar: the reports of a run and the mutation testing that starts from them. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const checked = reactive(new Set(['Cobertura coverage', 'PHPUnit XML coverage']))
const coverageItems = computed<IdeMenuEntry[]>(() => ['Cobertura coverage', 'PHPUnit XML coverage'].map(report => ({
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
const runs = ref([{ at: '14:02', escaped: 3, ms: DURATION }, { at: '13:47', escaped: 5, ms: 8120 }])
let clock = 14 * 60 + 2

let timer: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => clearInterval(timer))

function mutate() {
  if (running.value) return
  running.value = true
  elapsed.value = 0
  const startedAt = performance.now()
  timer = setInterval(() => {
    elapsed.value = Math.min(DURATION, performance.now() - startedAt)
    if (elapsed.value < DURATION) return
    clearInterval(timer)
    running.value = false
    clock++
    runs.value = [{ at: `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`, escaped: escaped.value, ms: DURATION }, ...runs.value].slice(0, 5)
  }, 100)
}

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
const HTML_WIDTH = 122
const progressWidth = computed(() => running.value ? 180 + (escaped.value ? 30 : 0) : 178)

/** Left edges of the cells, from the right edge of the scene. */
const cells = computed(() => {
  const widths = { html: HTML_WIDTH, coverage: 104, label: 74, run: 25, options: 18, history: 36, progress: progressWidth.value, report: 24, more: 18 }
  let x = -4 - Object.values(widths).reduce((a, b) => a + b)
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
watch(menu, () => { sceneWidth.value = scene.value!.ownerSVGElement!.clientWidth })
const popupX = computed(() => popup.value ? Math.max(4, Math.min(sceneWidth.value + popup.value.at, sceneWidth.value - popup.value.width - 5)) : 0)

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
  <IdeFrame strip :height="HEIGHT" :min-width="606" :quiet="menu !== null || reportMenu" :label="tr('The reports of a run in the Run tool window', 'Отчёты запуска на панели Run')">
    <g ref="scene">
      <svg x="100%" overflow="visible">
        <!-- Shows on a page with room for it -->
        <IdeHit :x="cells.html.x - 92" :y="4" :width="82" :height="22" :hint="hints.time" passive>
          <IdeIcon name="history" :x="cells.html.x - 79" :y="15" />
          <text :x="cells.html.x - 67" y="19.5">0.91 sec</text>
        </IdeHit>
        <line class="ide-separator" :x1="cells.html.x - 4.5" y1="6" :x2="cells.html.x - 4.5" y2="24" />

        <IdeHit :x="cells.coverage.x" :y="4" :width="84" :height="22" :hint="hints.coverage">
          <IdeIcon name="coverage" :x="cells.coverage.x + 13" :y="15" />
          <text :x="cells.coverage.x + 25" y="19.5">Coverage</text>
        </IdeHit>
        <IdeHit :x="cells.coverage.x + 84" :y="4" :width="18" :height="22" :hint="hints.coverageMore" :on="menu === 'coverage'" data-menu @press="toggleMenu('coverage')">
          <IdeIcon name="chevron-down" :x="cells.coverage.x + 93" :y="15" />
        </IdeHit>

        <line class="ide-separator" :x1="cells.label.x + 4.5" y1="6" :x2="cells.label.x + 4.5" y2="24" />
        <text class="ide-text-bold" :x="cells.label.x + 13" y="19.5">Mutation</text>
        <IdeHit :x="cells.run.x" :y="4" :width="cells.run.width" :height="22" :hint="hints.run" @press="mutate">
          <IdeIcon name="mutation-run" :x="cells.run.x + 13" :y="15" />
        </IdeHit>
        <IdeHit :x="cells.options.x" :y="4" :width="18" :height="22" :hint="hints.options" :on="menu === 'options'" data-menu @press="toggleMenu('options')">
          <IdeIcon name="chevron-down" :x="cells.options.x + 9" :y="15" />
        </IdeHit>
        <IdeHit :x="cells.history.x" :y="4" :width="36" :height="22" :hint="hints.history" :on="menu === 'history'" data-menu @press="toggleMenu('history')">
          <IdeIcon name="history" :x="cells.history.x + 12" :y="15" />
          <IdeIcon name="chevron-down" :x="cells.history.x + 27" :y="15" />
        </IdeHit>

        <IdeHit :x="cells.progress.x" :y="4" :width="cells.progress.width" :height="22" :hint="hints.progress" passive>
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
          <text class="ide-text-dim" :x="cells.progress.x + cells.progress.width - 5" y="19.5" text-anchor="end">{{ seconds(elapsed) }}</text>
        </IdeHit>

        <IdeHit :x="cells.report.x" :y="4" :width="24" :height="22" :hint="hints.report" :disabled="running">
          <IdeIcon name="report" tint="var(--ide-icon-accent)" :x="cells.report.x + 12" :y="15" />
        </IdeHit>
        <IdeHit :x="cells.more.x" :y="4" :width="18" :height="22" :hint="running ? hints.report : hints.reportMore" :disabled="running" :on="menu === 'report'" data-menu @press="toggleMenu('report')">
          <IdeIcon name="chevron-down" :x="cells.more.x + 9" :y="15" />
        </IdeHit>
      </svg>
      <IdeReport v-model:menu-open="reportMenu" :y="4" :right="-cells.coverage.x - 4" />
      <IdeMenu v-if="popup" :key="menu!" :x="popupX" :y="28" :width="popup.width" :items="popup.items" :row="22" @close="menu = null" />
    </g>
  </IdeFrame>
</template>
