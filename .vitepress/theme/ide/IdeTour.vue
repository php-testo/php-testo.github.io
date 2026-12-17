<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useData, useRouter, withBase } from 'vitepress'
import IdeCoverage from './IdeCoverage.vue'
import IdeHtmlReport from './IdeHtmlReport.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMutationReport from './IdeMutationReport.vue'
import IdeMutations from './IdeMutations.vue'
import IdeReports from './IdeReports.vue'
import IdeRun from './IdeRun.vue'
import TourGuide from './TourGuide.vue'
import { highlightPhp } from './code'
import { stepsOf, type TourScene } from './tour'
import './ide.css'
import './tour.css'

/** The whole window of the IDE, with a guide that leads the reader from the first run to the last report. */
const { lang } = useData()
const router = useRouter()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en
const pluginPage = computed(() => withBase(`${lang.value === 'ru' ? '/ru' : ''}/docs/guide/ide-plugin`))

type Kind = 'run' | 'debug' | 'coverage' | 'mutation'
type Report = 'html' | 'infection'

// --- the project

const FILES = [
  { depth: 0, icon: 'folder', name: 'shop', open: true },
  { depth: 1, icon: 'folder', name: 'app', open: true },
  { depth: 2, icon: 'folder', name: 'src', open: false },
  { depth: 1, icon: 'folder', name: 'tests', open: true },
  { depth: 2, icon: 'folder', name: 'Unit', open: true },
  { depth: 3, icon: 'class', name: 'CartTest' },
  { depth: 3, icon: 'class', name: 'DiscountTest' },
  { depth: 3, icon: 'class', name: 'RatesTest' },
  { depth: 3, icon: 'class', name: 'RetryTest' },
  { depth: 1, icon: 'folder', name: 'vendor', open: false },
  { depth: 1, name: 'composer.json' },
  { depth: 1, name: 'infection.json5' },
  { depth: 1, icon: 'testo-file', name: 'testo.php' },
]
const CONFIG = FILES.length - 1

const CODE = highlightPhp(String.raw`<?php

declare(strict_types=1);

use Testo\Application\Config\ApplicationConfig;
use Testo\Application\Config\SuiteConfig;

return new ApplicationConfig(
    src: ['app/src'],
    suites: [
        new SuiteConfig(
            name: 'Unit',
            location: ['tests/Unit'],
        ),
    ],
);`)
/** The lines the IDE puts a run icon next to. */
const RUNNABLE = [1, 8, 11]

/** The items of the context menu around the one that matters: blurred, they only make it look like a menu of the IDE. */
const MENU = {
  before: ['New', 'Cut', 'Copy', 'Find Usages'],
  after: ['Debug \'testo.php\'', 'More Run/Debug'],
  end: ['Open In', 'Local History', 'Compare With…'],
}
const contextMenu = ref(true)

function openContextMenu(event: MouseEvent, file: number) {
  if (file !== CONFIG) return
  event.preventDefault()
  contextMenu.value = true
}

// --- the panels

const run = ref<InstanceType<typeof IdeRun>>()
const reports = ref<InstanceType<typeof IdeReports>>()

/** Null until the first run: the IDE has no results to show before it. */
const launched = ref<Kind | null>(null)
const testing = ref(false)
/** Whether the last run collects coverage, and whether the IDE has loaded it. */
const covered = ref(false)
const coverageLoaded = ref(false)
const mutating = ref(false)
const mutated = ref(false)
const testRuns = ref(0)
const mutationRuns = ref(0)

const showRun = ref(false)
const right = ref<TourScene['right'] | null>(null)
const tab = ref<'config' | Report>('config')
const opened = ref<Report[]>([])
const TAB_TITLES: Record<Report, string> = { html: 'HTML report', infection: 'Mutation report' }

const rightShown = computed(() => {
  if (right.value === 'coverage' && coverageLoaded.value) return 'coverage'
  return right.value === 'mutations' && mutationRuns.value ? 'mutations' : null
})

function launch(kind: Kind) {
  contextMenu.value = false
  showRun.value = true
  if (launched.value) run.value!.start(kind)
  else launched.value = kind
}

function openTab(name: Report) {
  if (!opened.value.includes(name)) opened.value.push(name)
  tab.value = name
}

function closeTab(name: Report) {
  opened.value = opened.value.filter(other => other !== name)
  if (tab.value === name) tab.value = 'config'
}

const toggleRight = (name: 'coverage' | 'mutations') => { right.value = rightShown.value === name ? null : name }

// --- the tour

const steps = computed(() => stepsOf(tr))
const index = ref(0)
const step = computed(() => steps.value[index.value])

/** The tour is over, and the IDE is left to the reader. */
const exploring = ref(false)

function goTo(to: number) {
  exploring.value = false
  index.value = to
  const { scene, id } = step.value
  contextMenu.value = id === 'launch'
  showRun.value = !!scene.run
  // A run the reader has stopped leaves no coverage to wait for.
  if (scene.right === 'coverage' && !testing.value) coverageLoaded.value = true
  right.value = scene.right ?? null
  if (scene.tab) openTab(scene.tab)
  else tab.value = 'config'
}

/** Goes on from a step that asked for what has just been done. */
const complete = (id: string) => { if (step.value.id === id) goTo(index.value + 1) }

function next() {
  switch (step.value.id) {
    case 'launch': return launch('run')
    case 'modes': return launch('coverage')
    case 'mutation': return reports.value!.mutate()
    default: goTo(index.value + 1)
  }
}

const waiting = computed(() => {
  if (testing.value && ['html-button', 'mutation'].includes(step.value.id)) return tr('The tests are running…', 'Тесты выполняются…')
  if (mutating.value && step.value.id === 'mutants-tools') return tr('Infection is running…', 'Infection работает…')
})

function onStart(kind: Kind) {
  testing.value = true
  covered.value = kind === 'coverage' || kind === 'mutation'
  coverageLoaded.value = false
  mutating.value = false
  mutated.value = false
  mutationRuns.value = 0
  testRuns.value++
  complete('launch')
  if (covered.value) complete('modes')
}

async function onFinish(kind: Kind, whole: boolean) {
  testing.value = false
  if (!whole || !covered.value) return
  coverageLoaded.value = true
  right.value = 'coverage'
  if (kind !== 'mutation') return
  await nextTick()
  reports.value!.mutate()
}

function onMutate() {
  mutating.value = true
  mutated.value = false
  mutationRuns.value++
  right.value = 'mutations'
  complete('mutation')
}

function onMutated() {
  mutating.value = false
  mutated.value = true
}

function openReport(name: Report) {
  openTab(name)
  complete(name === 'html' ? 'html-button' : 'mutants-tools')
}

const close = () => router.go(pluginPage.value)

// --- the sizes: the pictures are as high as they are told

const REPORT_TAB = 35
const editor = ref<HTMLElement>()
const editorHeight = ref(500)
let observer: ResizeObserver | undefined

// At most the height of the whole tree, at least that of the menus.
const runHeight = ref(429)
const runWidth = ref(0)
const countersEnd = ref(0)
// The reports follow the counters. Below this width the counters go under the toolbar, see `tour.css`.
const ONE_ROW = 1177
const BUTTONS = 322
const reportsLeft = computed(() => BUTTONS + (runWidth.value < ONE_ROW ? 0 : countersEnd.value))

function fitRun() {
  runHeight.value = Math.round(Math.max(310, Math.min(429, innerHeight * .46)))
  runWidth.value = innerWidth - 80
}

onMounted(() => {
  fitRun()
  addEventListener('resize', fitRun)
  observer = new ResizeObserver(([{ contentRect }]) => { editorHeight.value = Math.max(200, contentRect.height) })
  observer.observe(editor.value!)
})
onBeforeUnmount(() => {
  removeEventListener('resize', fitRun)
  observer?.disconnect()
})
</script>

<template>
  <div class="tour" :class="{ 'has-right': rightShown }">
    <header class="tour-bar">
      <i class="tour-box" />
      <i class="tour-box" />
      <b>shop</b>
      <i class="tour-box is-wide" />
      <span class="tour-space" />
      <div v-if="exploring" class="tour-exit">
        <button type="button" @click="goTo(0)">{{ tr('Start over', 'Пройти ещё раз') }}</button>
        <button type="button" class="is-main" @click="close">{{ tr('To the plugin page', 'К странице о плагине') }}</button>
      </div>
      <span class="tour-space" />
      <div class="tour-widget" data-tour="launch">
        <button type="button" @click="launch('run')">
          <IdeIcon name="testo" :x="8" :y="8" />testo.php<IdeIcon name="chevron-down" :x="8" :y="8" />
        </button>
        <button type="button" :title="`${testing ? 'Rerun' : 'Run'} 'testo.php'`" @click="launch('run')">
          <IdeIcon :name="testing ? 'rerun-run' : 'run'" :x="8" :y="8" />
        </button>
        <button v-if="testing" type="button" title="Stop 'testo.php'" @click="run!.stop()">
          <IdeIcon name="stop" :x="8" :y="8" />
        </button>
        <button v-else type="button" title="Debug 'testo.php'" @click="launch('debug')">
          <IdeIcon name="debug" tint="var(--ide-run)" :x="8" :y="8" />
        </button>
      </div>
      <IdeIcon name="more" :x="8" :y="8" />
      <i class="tour-box" />
      <i class="tour-box" />
      <i class="tour-box" />
    </header>

    <nav class="tour-stripe is-left">
      <span class="tour-tool is-on"><IdeIcon name="folder" :x="8" :y="8" /></span>
      <i class="tour-box" />
      <i class="tour-box" />
      <i class="tour-box" />
      <span class="tour-space" />
      <button v-if="launched" type="button" class="tour-tool" :class="{ 'is-on': showRun }" title="Run" :aria-pressed="showRun" @click="showRun = !showRun">
        <IdeIcon name="run" tint="var(--ide-text-dim)" :x="8" :y="8" />
      </button>
      <i class="tour-box" />
      <i class="tour-box" />
    </nav>

    <aside class="tour-project">
      <div class="tour-title">Project</div>
      <ul>
        <li
          v-for="(file, i) in FILES"
          :key="file.name"
          :class="{ 'is-on': i === CONFIG }"
          :style="{ paddingLeft: `${4 + file.depth * 18}px` }"
          @contextmenu="openContextMenu($event, i)"
        >
          <IdeIcon v-if="file.open !== undefined" :name="file.open ? 'chevron-down' : 'chevron-right'" :x="8" :y="8" />
          <span v-else class="tour-indent" />
          <IdeIcon v-if="file.icon" :name="file.icon" :x="8" :y="8" />
          <i v-else class="tour-box" />
          {{ file.name }}
        </li>
      </ul>
      <div v-if="contextMenu" class="tour-menu" :style="{ '--row': FILES.length }">
        <div aria-hidden="true"><span v-for="item in MENU.before" :key="item">{{ item }}</span></div>
        <div>
          <button type="button" data-tour="launch" @click="launch('run')">
            <IdeIcon name="run" :x="8" :y="8" /><span>R<u>u</u>n 'testo.php'</span><kbd>Alt+Shift+F6</kbd>
          </button>
          <span v-for="item in MENU.after" :key="item" aria-hidden="true">{{ item }}</span>
        </div>
        <div aria-hidden="true"><span v-for="item in MENU.end" :key="item">{{ item }}</span></div>
      </div>
    </aside>

    <main class="tour-editor" data-tour="editor">
      <div class="tour-tabs">
        <span :class="{ 'is-on': tab === 'config' }">
          <button type="button" @click="tab = 'config'"><IdeIcon name="testo-file" :x="8" :y="8" />testo.php</button>
        </span>
        <span v-for="name in opened" :key="name" :class="{ 'is-on': tab === name }">
          <button type="button" @click="tab = name"><IdeIcon name="report" :x="8" :y="8" />{{ TAB_TITLES[name] }}</button>
          <button type="button" title="Close" @click="closeTab(name)"><IdeIcon name="close-small" :x="8" :y="8" /></button>
        </span>
      </div>
      <div ref="editor" class="tour-page" :class="{ 'is-web': tab !== 'config' }">
        <div v-show="tab === 'config'" class="tour-code">
          <div v-for="(line, i) in CODE" :key="i" class="tour-line">
            <i>{{ i + 1 }}</i>
            <button v-if="RUNNABLE.includes(i + 1)" type="button" data-tour="launch" title="Run Test" @click="launch('run')"><IdeIcon name="run" :x="8" :y="8" /></button>
            <span v-else class="tour-indent" />
            <code><span v-for="([text, style], k) in line" :key="k" :class="style">{{ text }}</span></code>
          </div>
        </div>
        <!-- `height` is not a prop of the reports: it falls through to the window they are drawn in. -->
        <IdeHtmlReport v-if="opened.includes('html')" v-show="tab === 'html'" :height="editorHeight + REPORT_TAB" />
        <IdeMutationReport v-if="opened.includes('infection')" v-show="tab === 'infection'" :height="editorHeight + REPORT_TAB" />
      </div>
    </main>

    <aside v-if="coverageLoaded" v-show="rightShown === 'coverage'" class="tour-right" data-tour="coverage-panel">
      <IdeCoverage :key="testRuns" embedded :mutated="mutated" />
    </aside>
    <aside v-if="mutationRuns" v-show="rightShown === 'mutations'" class="tour-right" data-tour="mutations-panel">
      <IdeMutations :key="mutationRuns" base="app/" @report="openReport('infection')" />
    </aside>

    <nav class="tour-stripe is-right">
      <i class="tour-box" />
      <i class="tour-box" />
      <button v-if="coverageLoaded" type="button" class="tour-tool" :class="{ 'is-on': rightShown === 'coverage' }" title="Coverage" :aria-pressed="rightShown === 'coverage'" @click="toggleRight('coverage')">
        <IdeIcon name="coverage" :x="8" :y="8" />
      </button>
      <button v-if="mutationRuns" type="button" class="tour-tool" :class="{ 'is-on': rightShown === 'mutations' }" title="Mutations" :aria-pressed="rightShown === 'mutations'" @click="toggleRight('mutations')">
        <IdeIcon name="mutation" :x="8" :y="8" />
      </button>
    </nav>

    <section v-if="launched" v-show="showRun" class="tour-run" data-tour="run-panel">
      <IdeRun ref="run" :launch="launched" :height="runHeight" @start="onStart" @finish="onFinish" @counters-end="countersEnd = $event" />
      <div class="tour-reports" :style="{ left: `${reportsLeft}px` }">
        <IdeReports
          :key="testRuns"
          ref="reports"
          embedded
          :room="runWidth - reportsLeft"
          :uncovered="!covered"
          :pending="testing"
          @report="openReport('html')"
          @coverage="coverageLoaded = true; right = 'coverage'"
          @mutate="onMutate"
          @mutated="onMutated"
          @mutations="right = 'mutations'"
          @mutation-report="openReport('infection')"
        />
      </div>
    </section>

    <footer class="tour-status">
      <i class="tour-box is-wide" />
      <span class="tour-space" />
      <i class="tour-box is-wide" />
      <i class="tour-box" />
      <i class="tour-box" />
    </footer>

    <TourGuide v-if="!exploring" :step="step" :index="index" :total="steps.length" :waiting="waiting" @next="next" @back="goTo(index - 1)" @restart="goTo(0)" @explore="exploring = true" @close="close" />

    <div class="tour-narrow">
      <p>{{ tr('The tour shows the whole window of an IDE and needs a wider screen. Open it on a computer, or read about the plugin on its page.', 'В туре показано всё окно IDE, и для него нужен экран шире. Откройте тур на компьютере или прочитайте о плагине на его странице.') }}</p>
      <a :href="pluginPage">{{ tr('To the plugin page', 'К странице о плагине') }}</a>
    </div>
  </div>
</template>
