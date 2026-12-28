<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRouter, withBase } from 'vitepress'
import IdeHtmlReport from '../ide/IdeHtmlReport.vue'
import TourGuide from '../ide/TourGuide.vue'
import type { DocLink } from '../ide/tour'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import VsMutantDiff from './VsMutantDiff.vue'
import VsMutantEditor from './VsMutantEditor.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsMutationRuns from './VsMutationRuns.vue'
import VsSetupInstall from './VsSetupInstall.vue'
import VsSetupList from './VsSetupList.vue'
import VsTestsView from './VsTestsView.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr, type MenuItem } from './demo'
import { FILES, RUNS as MUTATION_RUNS, findMutant, keyOf } from './mutants'
import { CASES, leaves, type Case, type Leaf, type RunMode, type Status } from './tests'
import { CONFIG, setupChecks, setupEvents, startable, typeInstall, type Fix, type SetupState } from './setup'
import { stepsOf, type TourView } from './tour'
import '../ide/tour.css'
import './tour.css'

/** The whole window of VS Code, with a guide that leads the reader from the first run to the mutants. */
const tr = useTr()
const { lang } = useData()
const router = useRouter()
const { events, say, sleep, play, reset } = useDemo()
const menu = provideMenu()
const pluginPage = computed(() => withBase(`${lang.value === 'ru' ? '/ru' : ''}/docs/guide/vscode-plugin`))

// --- the project

const TEST_FILE = 'tests/CalculatorTest.php'
const TEST_CODE = String.raw`<?php

declare(strict_types=1);

namespace App\Tests;

use App\Calculator;
use Testo\Assert;
use Testo\Test;

final class CalculatorTest
{
    #[Test]
    public function adds(): void
    {
        Assert::same((new Calculator())->add(2, 2), 4);
    }

    #[Test]
    public function failsOnPurpose(): void
    {
        Assert::same((new Calculator())->add(2, 2), 5);
    }

    #[Test]
    #[\Testo\Skip('not ready yet')]
    public function skipped(): void
    {
        Assert::same((new Calculator())->add(1, 1), 2);
    }
}`.split('\n')
/** The lines of the test file with a run icon in the gutter: the class, and each test by its id. */
const TEST_RUNS: Record<number, string | null> = { 11: null, 14: 'adds', 20: 'failsOnPurpose', 27: 'skipped' }

const CASE_FILE: Record<string, string> = Object.fromEntries(CASES.map(c => [c.name, `tests/${c.name.endsWith('.php') ? c.name : `${c.name}.php`}`]))
const idsOf = (cases: Case[]) => leaves(cases).map(t => t.id)
const caseIds = (name: string) => idsOf(CASES.filter(c => c.name === name))

const TREE = [
  { depth: 0, name: 'shop', folder: true },
  { depth: 1, name: 'src', folder: true },
  ...FILES.map(f => ({ depth: 2, name: f.path.replace('src/', ''), path: f.path })),
  { depth: 1, name: 'tests', folder: true },
  ...CASES.map(c => ({ depth: 2, name: CASE_FILE[c.name].replace('tests/', ''), path: CASE_FILE[c.name] })),
  { depth: 1, name: 'composer.json' },
  { depth: 1, name: 'infection.json5', path: 'infection.json5' },
  { depth: 1, name: 'testo.php' },
]
const CONFIG_FILE = 'infection.json5'
const openable = (path?: string) => !!path && (path === TEST_FILE || path === CONFIG_FILE || FILES.some(f => f.path === path))

function folderMenu(event: MouseEvent, name: string) {
  if (name !== 'tests') return
  menu.open(event, [
    [{ label: 'New File…' }, { label: 'New Folder…' }],
    [{ label: 'Run Testo Tests', run: () => run() }],
    [{ label: 'Copy Path' }, { label: 'Copy Relative Path' }],
  ])
}

// --- the runs

const views = ref<TourView[]>(['explorer', 'testo'])
const view = ref<TourView>('explorer')
const panel = ref(false)
const launched = ref(false)
const pending = ref<string[]>([])
/** The tests of the latest run, as the Tests view shows them. */
const latest = ref<Case[]>(CASES)
const selected = ref<string | null>(null)
const only = ref<Status | null>(null)
const infection = ref(false)
const covered = ref(false)
const mutated = ref(false)

interface Entry { id: string, label: string, at: string, kind: 'run' | 'coverage', cases: Case[] }
const casesNamed = (...names: string[]) => CASES.filter(c => names.includes(c.name))
const history = ref<Entry[]>([
  { id: 'dp', label: 'tests/DataProviderTest.php', at: '12/27/2026, 4:33:43 PM', kind: 'coverage', cases: casesNamed('DataProviderTest') },
  { id: 'greeter', label: 'tests/GreeterTest.php', at: '12/27/2026, 4:33:07 PM', kind: 'run', cases: casesNamed('GreeterTest') },
  { id: 'calc', label: 'tests/CalculatorTest.php', at: '12/27/2026, 4:32:51 PM', kind: 'run', cases: casesNamed('CalculatorTest') },
])
/** A run of the History shown in the Tests view; null for the latest one. */
const replayed = ref<string | null>(null)
const shown = computed(() => history.value.find(e => e.id === replayed.value))
const cases = computed(() => shown.value?.cases ?? latest.value)

/** The cases a run took, each with only the tests it ran. */
function casesOf(ids: string[]): Case[] {
  return CASES
    .map(c => ({ ...c, tests: c.tests.filter(t => [t, ...(t.sets ?? [])].some(x => ids.includes(x.id))) }))
    .filter(c => c.tests.length)
}

function labelOf(ids: string[]) {
  if (ids.length === idsOf(CASES).length) return 'All tests'
  const hit = casesOf(ids)
  return hit.length === 1 && idsOf(hit).length === ids.length ? CASE_FILE[hit[0].name] : `${ids.length} tests`
}

const failedIn = (ids: string[]) => leaves(casesOf(ids)).some(t => t.status === 'failed')
const now = () => new Date().toLocaleString('en-US')
let made = 0

/** What a finished run leaves: its place in the History, the coverage, the mutants. */
function settle(ids: string[], mode: RunMode) {
  latest.value = casesOf(ids)
  history.value = [{ id: `made${++made}`, label: labelOf(ids), at: now(), kind: mode === 'coverage' || mode === 'mutation' ? 'coverage' : 'run', cases: latest.value }, ...history.value]
  if (mode !== 'coverage' && mode !== 'mutation') return
  covered.value = true
  if (!views.value.includes('testing')) views.value = [...views.value, 'testing']
  if (mode === 'mutation' && !failedIn(ids)) {
    mutated.value = true
    if (!views.value.includes('mutations')) views.value = [...views.value, 'mutations']
    shownRun.value = ids.length === idsOf(CASES).length ? 'all' : 'greeter'
    pickMutant()
  }
}

function run(ids?: string[], mode: RunMode = 'run') {
  const list = ids ?? idsOf(CASES)
  menu.close()
  reset()
  play(async () => {
    launched.value = true
    replayed.value = null
    selected.value = null
    only.value = null
    latest.value = casesOf(list)
    pending.value = list
    view.value = 'testo'
    panel.value = true
    if (['welcome', 'launch'].includes(step.value.id)) goTo(stepIndex('tests'))
    await sleep(500)
    while (pending.value.length) {
      pending.value = pending.value.slice(1)
      await sleep(140)
    }
    if (mode === 'mutation' && !startable(setup.value)) {
      settle(list, 'coverage')
      if (!views.value.includes('mutations')) views.value = [...views.value, 'mutations']
      view.value = 'mutations'
      return say(tr('Infection is not set up yet: the Mutations view lists what is missing', 'Infection ещё не настроен: панель Mutations показывает, чего не хватает'), 'error')
    }
    if (mode === 'mutation' && failedIn(list)) {
      settle(list, 'coverage')
      return say(tr('Infection did not start: a test of the run failed', 'Infection не запустился: в прогоне упал тест'), 'error')
    }
    if (mode === 'mutation') {
      infection.value = true
      // Since 1.4.0 the Mutations view comes up as soon as Infection starts, with the run still going.
      if (!views.value.includes('mutations')) views.value = [...views.value, 'mutations']
      view.value = 'mutations'
      const next = MUTATION_RUNS.find(r => r.id === (list.length === idsOf(CASES).length ? 'all' : 'greeter'))!
      infectionTotal.value = next.files.reduce((n, f) => n + f.mutants.length, 0)
      say(tr('All tests passed: Infection starts on the run', 'Все тесты прошли: Infection запускается на этом прогоне'))
      await sleep(1600)
      infection.value = false
    }
    settle(list, mode)
    if (mode === 'coverage') {
      say(tr('The coverage is in the Test Coverage view', 'Покрытие собрано в панели Test Coverage'))
      if (step.value.id === 'modes') goTo(stepIndex('coverage'))
      else view.value = 'testing'
    } else if (mode === 'mutation') {
      say(tr('Infection is done: the Mutations view shows the run', 'Infection закончил: панель Mutations показывает прогон'))
      if (step.value.id === 'mutation') goTo(stepIndex('mutations'))
      else view.value = 'mutations'
    } else {
      const failed = leaves(latest.value).filter(t => t.status === 'failed').length
      say(failed
        ? tr(`The run is over: ${failed} failed`, `Прогон завершён, упало тестов: ${failed}`)
        : tr('The run is over: all tests passed', 'Прогон завершён: все тесты прошли'))
    }
  })
}

const running = computed(() => pending.value.length > 0)

// --- the Testo panel: the output of what is selected

const panelTab = ref('Output')
const scope = computed<Leaf[]>(() => {
  const key = selected.value
  const pick = (tests: Leaf[]) => tests.filter(t => !only.value || t.status === only.value)
  if (!key || key === 'suite') return pick(leaves(cases.value))
  if (key.startsWith('case:')) return pick(leaves(cases.value.filter(c => `case:${c.name}` === key)))
  const hit = cases.value.flatMap(c => c.tests.flatMap(t => [t, ...(t.sets ?? [])])).find(t => t.id === key)
  return hit ? [hit, ...(hit.sets ?? [])] : []
})
const single = computed(() => scope.value.length === 1 || !!scope.value[0]?.sets)
const panelTabs = computed(() => ['Output', 'All', ...new Set(scope.value.flatMap(t => Object.keys(t.channels ?? {})))])
watch(panelTabs, list => { if (!list.includes(panelTab.value)) panelTab.value = 'Output' })

const cards = computed(() => running.value ? [] : scope.value.flatMap(t => {
  const channel = Object.entries(t.channels ?? {}).filter(([name]) => panelTab.value === 'All' || panelTab.value === name).flatMap(([, lines]) => lines)
  const lines = panelTab.value === 'Output' ? t.output ?? [] : panelTab.value === 'All' ? [...(t.output ?? []), ...channel] : channel
  return lines.length ? [{ title: single.value ? undefined : t.name, lines, error: t.status === 'failed' || t.status === 'flaky' }] : []
}))

// --- the editor

const opened = ref<string[]>([])
const tab = ref<string | null>(null)
const titleOf = (name: string) => name === 'html' ? 'HTML report' : name.split('/').pop()!

function openTab(name: string) {
  if (!opened.value.includes(name)) opened.value = [...opened.value, name]
  tab.value = name
}

function closeTab(name: string) {
  opened.value = opened.value.filter(other => other !== name)
  if (tab.value === name) tab.value = opened.value.at(-1) ?? null
}

function openReport() {
  openTab('html')
  if (step.value.id === 'html-button') goTo(stepIndex('html'))
}

/** Lines a test can run, and those the tests ran, per file. */
const COVERAGE: Record<string, { run: number[], covered: number[], tests: number }> = {
  'src/Discount.php': { run: [11, 12, 15], covered: [11, 12, 15], tests: 2 },
  'src/Grader.php': { run: [11, 12, 15, 16, 19], covered: [11, 12, 15, 16], tests: 1 },
  'src/Greeter.php': { run: [11, 13, 14, 17], covered: [11, 13, 14, 17], tests: 2 },
  'src/Pricing.php': { run: [11, 12, 15], covered: [11, 15], tests: 1 },
}
/** The method starts two lines below the class's brace, where its lens sits. */
const METHOD_LINE = 9
const inline = ref(true)
const percent = (covered: number, all: number) => all ? covered / all * 100 : 0
const coverOf = (path: string) => percent(COVERAGE[path].covered.length, COVERAGE[path].run.length)
const total = percent(
  Object.values(COVERAGE).reduce((n, f) => n + f.covered.length, 0),
  Object.values(COVERAGE).reduce((n, f) => n + f.run.length, 0),
)
const lineCoverage = (path: string, no: number) => {
  const lines = COVERAGE[path]
  if (!covered.value || !inline.value || !lines.run.includes(no)) return undefined
  return lines.covered.includes(no) ? 'is-covered' : 'is-missed'
}

const sourceOf = (path: string) => FILES.find(f => f.path === path)!

const editor = ref<HTMLElement>()
const editorHeight = ref(500)
let observer: ResizeObserver | undefined

// --- the Mutations view

const shownRun = ref('greeter')
/** The mutants of the run Infection is working on, for the Running row of the Mutations view. */
const infectionTotal = ref(0)
const mutationRun = computed(() => MUTATION_RUNS.find(r => r.id === shownRun.value)!)
const groupBy = ref<'file' | 'mutator' | 'status'>('file')
const mutant = ref<string | null>(null)
const diffMode = ref<'unified' | 'split'>('unified')
const applied = ref<string[]>([])
const cursor = ref<number | null>(null)
const tree = ref<InstanceType<typeof VsMutantTree>>()
const mutantFile = (path: string) => mutated.value ? mutationRun.value.files.find(f => f.path === path) : undefined

/** Selects the first escaped mutant of the run shown, or its first mutant, and opens its file. */
function pickMutant() {
  const all = mutationRun.value.files.flatMap(f => f.mutants.map(m => ({ key: keyOf(m, f.path), escaped: m.status === 'Escaped' })))
  mutant.value = (all.find(m => m.escaped) ?? all[0])?.key ?? null
  cursor.value = null
  openTab(findMutant(mutant.value)?.file.path ?? mutationRun.value.files[0].path)
}

watch(shownRun, () => {
  pickMutant()
  if (mutated.value) say(tr(`Mutations shows the mutation run of «${mutationRun.value.label}»`, `Mutations показывает мутационный прогон «${mutationRun.value.label}»`))
  if (step.value.id === 'mutation-runs' && shownRun.value === 'all') goTo(stepIndex('mutant-code'))
})

function openMutant(key: string) {
  const hit = findMutant(key)
  if (!hit) return
  mutant.value = key
  openTab(hit.file.path)
  cursor.value = hit.mutant.line
}

function apply(key: string) {
  const hit = findMutant(key)!
  applied.value = [...applied.value.filter(k => findMutant(k)!.mutant.line !== hit.mutant.line || findMutant(k)!.file !== hit.file), key]
  openMutant(key)
  say(tr(`Apply Mutation: ${hit.mutant.mutator} is written into ${hit.file.path.replace('src/', '')}`, `Apply Mutation: ${hit.mutant.mutator} записан в ${hit.file.path.replace('src/', '')}`))
}

function revert(key: string) {
  applied.value = applied.value.filter(k => k !== key)
  say(tr('Revert Mutation: the original code is back', 'Revert Mutation: исходный код вернулся'))
}

function groupMenu(event: MouseEvent) {
  menu.open(event, [[
    { label: 'File', run: () => groupBy.value = 'file' },
    { label: 'Mutator', run: () => groupBy.value = 'mutator' },
    { label: 'Status', run: () => groupBy.value = 'status' },
  ]])
}

const isApplied = computed(() => !!mutant.value && applied.value.includes(mutant.value))

// --- the setup of mutation testing

const setup = ref<{ installed: boolean, config: boolean }>({ installed: false, config: false })
const EVENTS = computed(() => setupEvents(tr))
/** The newest run with Coverage or Mutation, which the Ready run check looks at. */
const setupState = computed<SetupState>(() => {
  const newest = history.value.find(e => e.kind === 'coverage')
  return { ...setup.value, run: newest && { label: newest.label, passed: passedAll(newest) } }
})
const setupBusy = ref(false)
const installing = ref(false)
const question = ref(false)
const terminal = ref<string[] | null>(null)
const setupSelected = ref<string | null>(null)
const setupSuggested = computed(() => {
  if (setupBusy.value || step.value.id !== 'mutation-setup') return null
  if (!setup.value.installed) return 'infection'
  if (!setup.value.config) return 'config'
  return null
})

function fixSetup(id: Fix) {
  if (setupBusy.value) return
  if (id === 'installInfection') question.value = true
  if (id === 'createConfig') play(createConfig)
  if (id === 'runAllWithMutation') run(undefined, 'mutation')
}

function answerInstall(yes: boolean) {
  question.value = false
  if (yes) play(install)
}

async function install() {
  setupBusy.value = installing.value = true
  terminal.value = []
  await typeInstall(line => terminal.value!.push(line), sleep)
  setup.value = { ...setup.value, installed: true }
  setupBusy.value = installing.value = false
  say(EVENTS.value.installed)
  await sleep(900)
  say(EVENTS.value.rechecked)
  await setupDone()
}

async function createConfig() {
  setupBusy.value = true
  await sleep(500)
  setup.value = { ...setup.value, config: true }
  setupBusy.value = false
  openTab(CONFIG_FILE)
  say(EVENTS.value.config)
  await setupDone()
}

/** Once both fixes are made on their step, the tour moves on, leaving a moment to see the checks turn green. */
async function setupDone() {
  if (step.value.id !== 'mutation-setup' || !startable(setup.value)) return
  await sleep(1800)
  if (step.value.id === 'mutation-setup') goTo(stepIndex('mutation'))
}

/** «Set it up» of the step: the same fixes, without the question. */
function autoSetup() {
  play(async () => {
    if (!setup.value.installed) await install()
    if (!setup.value.config) await createConfig()
  })
}

function recheck() {
  const failed = setupChecks(setupState.value).filter(c => !c.passed).length
  say(failed
    ? tr(`The setup is checked again: ${failed} of 5 checks fail`, `Настройка проверена заново, проверок не пройдено: ${failed} из 5`)
    : tr('The setup is checked again: all five checks pass', 'Настройка проверена заново: все пять проверок пройдены'), failed ? 'error' : 'ok')
}

// --- the History view

function replay(entry: Entry) {
  replayed.value = entry.id === history.value[0].id && !running.value ? null : entry.id
  selected.value = null
  only.value = null
  if (step.value.id === 'history' && entry.label === 'tests/GreeterTest.php') goTo(stepIndex('end'))
}

const passedAll = (entry: Entry) => !leaves(entry.cases).some(t => t.status === 'failed')
const summary = (entry: Entry) => {
  const tests = leaves(entry.cases)
  const failed = tests.filter(t => t.status === 'failed').length
  return `${tests.length} total, ${failed ? `${failed} failed` : 'all passed'}`
}

function historyMenu(event: MouseEvent, entry: Entry) {
  const again = (label: string): MenuItem => ({ label, run: () => run(idsOf(entry.cases), /Coverage/.test(label) ? 'coverage' : /Mutation/.test(label) ? 'mutation' : /Debug/.test(label) ? 'debug' : 'run') })
  menu.open(event, [
    [{ label: 'Replay', run: () => replay(entry) }, { label: 'Rerun', items: [['Rerun', 'Rerun with Debugger', 'Rerun with Coverage', 'Rerun with Mutation'].map(again)] }],
    [{ label: 'Keep' }, { label: 'Do Not Keep' }, { label: 'Lock', run: () => say(tr('Locked: the History view keeps this run', 'Закреплён: вкладка History не удалит этот прогон')) }],
    [{ label: 'Export Run…' }, { label: 'Reveal in File Explorer' }],
  ])
}

// --- the tour

// In a new tab: the tour keeps where the reader is.
const link: DocLink = (text, page, anchor) =>
  `<a href="${withBase(`${lang.value === 'ru' ? '/ru' : ''}/docs/${page}`)}${anchor ? `#${anchor}` : ''}" target="_blank" rel="noopener">${text}</a>`
const steps = computed(() => stepsOf(tr, link))
const index = ref(0)
const step = computed(() => steps.value[index.value])
const stepIndex = (id: string) => steps.value.findIndex(s => s.id === id)
const exploring = ref(false)

function goTo(to: number) {
  exploring.value = false
  index.value = to
  menu.close()
  const { scene, id } = step.value
  if (scene.view === 'mutations' && !views.value.includes('mutations')) views.value = [...views.value, 'mutations']
  if (scene.view && views.value.includes(scene.view)) view.value = scene.view
  if (id !== 'mutation-setup' && !installing.value) terminal.value = null
  panel.value = launched.value && !!scene.panel
  if (scene.mutationRun && mutated.value) shownRun.value = scene.mutationRun
  if (scene.tab) openTab(scene.tab)
  else if (tab.value === 'html') tab.value = opened.value.find(name => name !== 'html') ?? null
  // The address names the step, so that a reload comes back to it.
  history_.replaceState(history_.state, '', to ? `#${id}` : location.pathname)
}

const history_ = typeof window === 'undefined' ? undefined! : window.history

/** Opens the step the address names, with what the runs before it have left. */
function restore() {
  const to = stepIndex(location.hash.slice(1))
  if (to < 1) return
  const after = (id: string) => to > stepIndex(id)
  if (after('launch')) {
    launched.value = true
    settle(idsOf(CASES), 'run')
  }
  if (after('modes')) settle(idsOf(CASES), 'coverage')
  if (after('mutation-setup')) setup.value = { installed: true, config: true }
  if (after('mutation')) {
    settle(caseIds('GreeterTest'), 'mutation')
    latest.value = casesOf(caseIds('GreeterTest'))
  }
  goTo(to)
}

function next() {
  switch (step.value.id) {
    case 'launch': return run()
    case 'html-button': return openReport()
    case 'modes': return run(undefined, 'coverage')
    case 'mutation-setup': return autoSetup()
    case 'mutation': return run(caseIds('GreeterTest'), 'mutation')
    default: goTo(index.value + 1)
  }
}

const waiting = computed(() => {
  if (infection.value) return tr('Infection is running…', 'Infection работает…')
  if (installing.value && step.value.id === 'mutation-setup') return tr('Composer is installing Infection…', 'Composer устанавливает Infection…')
  if (running.value && ['tests', 'statuses', 'html-button', 'modes', 'mutation'].includes(step.value.id)) return tr('The tests are running…', 'Тесты выполняются…')
  return undefined
})

function restart() {
  reset()
  menu.close()
  launched.value = covered.value = mutated.value = infection.value = false
  pending.value = []
  latest.value = CASES
  views.value = ['explorer', 'testo']
  history.value = history.value.filter(e => !e.id.startsWith('made'))
  replayed.value = null
  opened.value = []
  tab.value = null
  applied.value = []
  setup.value = { installed: false, config: false }
  setupBusy.value = installing.value = question.value = false
  terminal.value = null
  setupSelected.value = null
  goTo(0)
}

const toPluginPage = () => router.go(pluginPage.value)

onMounted(() => {
  observer = new ResizeObserver(([{ contentRect }]) => { editorHeight.value = Math.max(200, contentRect.height) })
  observer.observe(editor.value!)
  openTab(TEST_FILE)
  restore()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <!-- The browser's own menu has no place in the window: a right click does only what VS Code gives it to do. -->
  <div class="tour vs-tour" :class="{ 'is-exploring': exploring }" @contextmenu.prevent>
    <VsWindow
      :active="view"
      :views="views"
      :label="tr('The window of VS Code with the Testo extension', 'Окно VS Code с расширением Testo')"
      :events="events"
      :side-width="view === 'mutations' ? 420 : 380"
      @view="id => view = id as TourView"
    >
      <template #side>
        <!-- Explorer -->
        <template v-if="view === 'explorer'">
          <div class="vsc-view-title">Explorer<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
          <div class="vsc-scroll" role="tree">
            <div
              v-for="item in TREE.filter(item => item.name !== CONFIG_FILE || setup.config)"
              :key="item.name"
              class="vsc-row"
              :class="{ 'is-selected': item.path && item.path === tab }"
              :style="{ paddingLeft: `${8 + item.depth * 14}px` }"
              role="treeitem"
              :data-tour="item.name === 'tests' ? 'launch' : undefined"
              @click="openable(item.path) && openTab(item.path!)"
              @contextmenu="folderMenu($event, item.name)"
            >
              <span class="vsc-twisty"><VsIcon v-if="item.folder" name="chevron-down" /></span>
              <VsIcon v-if="!item.folder" :name="item.name.endsWith('.php') ? 'file:php' : 'file:json'" />
              <span class="vsc-row-label">{{ item.name }}</span>
            </div>
          </div>
        </template>

        <!-- Testo -->
        <template v-else-if="view === 'testo'">
          <div class="vsc-view-title">Testo<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
          <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Settings</span></div>
          <div class="vs-tour-tests" data-tour="tests-view">
            <VsTestsView
              v-model:selected="selected"
              v-model:only="only"
              :cases="cases"
              :pending="pending"
              :note="shown ? `${shown.label} (replay)` : undefined"
              :recorded="!!shown"
              report
              @run="(ids, mode) => run(ids, mode)"
              @report="openReport"
            />
          </div>
          <div class="vsc-section">
            <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>History</span>
            <span class="vsc-tools">
              <span class="vsc-tool"><VsIcon name="desktop-download" /></span>
              <span class="vsc-tool"><VsIcon name="clear-all" /></span>
            </span>
          </div>
          <div class="vs-tour-history" role="list" data-tour="history">
            <div
              v-for="entry in history"
              :key="entry.id"
              class="vsc-row"
              :class="{ 'is-selected': (shown?.id ?? history[0].id) === entry.id }"
              style="padding-left: 12px"
              role="listitem"
              @click="replay(entry)"
              @contextmenu="historyMenu($event, entry)"
            >
              <VsIcon :name="entry.kind === 'coverage' ? 'coverage' : 'play'" :class="passedAll(entry) ? 'vsc-pass' : 'vsc-fail'" />
              <span class="vsc-row-label">{{ entry.label }}</span>
              <span class="vsc-row-note">{{ entry.at }} · {{ summary(entry) }}</span>
            </div>
          </div>
        </template>

        <!-- Testing, with the coverage of the last run -->
        <template v-else-if="view === 'testing'">
          <div class="vsc-view-title">Testing<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
          <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Test Explorer</span></div>
          <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Test Coverage</span></div>
          <div class="vsc-scroll" role="tree" data-tour="coverage-view">
            <div class="vsc-row" style="padding-left: 8px; cursor: default" role="treeitem" aria-expanded="true">
              <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
              <span class="vsc-row-label">shop</span>
              <span class="vsc-row-end">{{ total.toFixed(2) }}%</span><span class="vs-tour-bar"><span :style="{ width: `${total}%` }" /></span>
            </div>
            <div class="vsc-row" style="padding-left: 22px; cursor: default" role="treeitem" aria-expanded="true">
              <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
              <span class="vsc-row-label">src</span>
              <span class="vsc-row-end">{{ total.toFixed(2) }}%</span><span class="vs-tour-bar"><span :style="{ width: `${total}%` }" /></span>
            </div>
            <div v-for="f in FILES" :key="f.path" class="vsc-row" :class="{ 'is-selected': tab === f.path }" style="padding-left: 40px" role="treeitem" @click="openTab(f.path)">
              <VsIcon name="file:php" />
              <span class="vsc-row-label">{{ f.path.replace('src/', '') }}</span>
              <span class="vsc-row-end">{{ coverOf(f.path).toFixed(2) }}%</span><span class="vs-tour-bar" :class="{ 'is-full': coverOf(f.path) === 100 }"><span :style="{ width: `${coverOf(f.path)}%` }" /></span>
            </div>
          </div>
        </template>

        <!-- Mutations -->
        <template v-else>
          <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
          <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Infection Options</span></div>
          <template v-if="!mutated && !infection">
            <div class="vsc-section">
              <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
            </div>
            <div class="vs-tour-setup" data-tour="setup">
              <VsSetupList v-model="setupSelected" :state="setupState" :busy="setupBusy" :suggested="setupSuggested" @fix="fixSetup" @start="fixSetup('runAllWithMutation')" @recheck="recheck" />
            </div>
            <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutant Diff</span></div>
            <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutation Runs</span></div>
          </template>
          <template v-else>
          <div class="vs-tour-mutations" data-tour="mutations-view">
            <div class="vsc-section">
              <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
              <span class="vsc-tools">
                <span class="vsc-tool" data-tip="Rerun Mutation Testing"><VsIcon name="debug-rerun" /></span>
                <span class="vsc-tool" data-tip="Show Only Escaped"><VsIcon name="filter" /></span>
                <button class="vsc-tool" data-tip="Group By" aria-label="Group By" @click="groupMenu"><VsIcon name="list-tree" /></button>
                <span class="vsc-tool" data-tip="Hide Mutants in Editor"><VsIcon name="eye" /></span>
              </span>
            </div>
            <div v-if="infection" class="vsc-row" style="padding-left: 12px"><VsIcon name="loading" class="vsc-spin" /><span class="vsc-row-label">Running</span><span class="vsc-row-note">0 of {{ infectionTotal }} mutants</span></div>
            <VsMutantTree
              v-else
              ref="tree"
              :key="`${shownRun}:${groupBy}`"
              v-model="mutant"
              :group-by="groupBy"
              :files="mutationRun.files"
              :seconds="mutationRun.seconds"
              :applied="applied"
              @open="openMutant"
              @apply="apply"
              @revert="revert"
            />
            <div class="vsc-section">
              <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutant Diff</span>
              <span v-if="mutant" class="vsc-tools">
                <button v-if="isApplied" class="vsc-tool" data-tip="Revert Mutation" aria-label="Revert Mutation" @click="revert(mutant)"><VsIcon name="discard" /></button>
                <button v-else class="vsc-tool" data-tip="Apply Mutation" aria-label="Apply Mutation" @click="apply(mutant)"><VsIcon name="check" /></button>
                <button v-if="diffMode === 'split'" class="vsc-tool" data-tip="Unified" aria-label="Unified" @click="diffMode = 'unified'"><VsIcon name="list-flat" /></button>
                <button v-else class="vsc-tool" data-tip="Side by Side" aria-label="Side by Side" @click="diffMode = 'split'"><VsIcon name="split-horizontal" /></button>
              </span>
            </div>
            <VsMutantDiff :mutant="mutant" :mode="diffMode" />
          </div>
          <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutation Runs</span></div>
          <div data-tour="mutation-runs">
            <VsMutationRuns
              v-model="shownRun"
              @say="(en, ru) => say(tr(en, ru))"
              @rerun="id => say(tr(`Rerun Mutation Testing: Infection runs again on the run of «${MUTATION_RUNS.find(r => r.id === id)!.label}»`, `Rerun Mutation Testing: Infection снова запущен на прогоне «${MUTATION_RUNS.find(r => r.id === id)!.label}»`))"
            />
          </div>
          </template>
        </template>
      </template>

      <div class="vs-tour-editor" data-tour="editor">
        <div class="vsc-tabs">
          <span v-for="name in opened" :key="name" class="vsc-tab" :class="{ 'is-active': tab === name }">
            <button type="button" class="vs-tour-tab" @click="tab = name">
              <VsIcon :name="name === 'html' ? 'indent' : name === CONFIG_FILE ? 'file:json' : 'file:php'" />{{ titleOf(name) }}<span v-if="name.includes('/')" class="vsc-tab-path">{{ name.split('/')[0] }}/</span>
            </button>
            <button type="button" class="vs-tour-close" :aria-label="tr('Close', 'Закрыть')" @click="closeTab(name)"><VsIcon name="close" :size="14" /></button>
          </span>
          <span v-if="tab && COVERAGE[tab] && covered && !mutantFile(tab)" class="vsc-tools vs-tour-editor-tools">
            <button class="vsc-tool" :class="{ 'is-on': inline }" data-tip="Toggle Inline Coverage" aria-label="Toggle Inline Coverage" @click="inline = !inline"><VsIcon name="coverage" /></button>
          </span>
        </div>
        <div ref="editor" class="vs-tour-page">
          <div v-if="tab === TEST_FILE" class="vsc-code">
            <VsCodeLine v-for="(text, i) in TEST_CODE" :key="i" :text="text" :no="i + 1">
              <template #gutter>
                <span class="vs-tour-gutter">
                  <button
                    v-if="(i + 1) in TEST_RUNS"
                    type="button"
                    :data-tip="TEST_RUNS[i + 1] ? 'Run Test' : 'Run Tests'"
                    :aria-label="TEST_RUNS[i + 1] ? 'Run Test' : 'Run Tests'"
                    :data-tour="TEST_RUNS[i + 1] ? undefined : 'launch'"
                    @click="run(TEST_RUNS[i + 1] ? [TEST_RUNS[i + 1]!] : caseIds('CalculatorTest'))"
                  ><VsIcon name="play" :size="14" /></button>
                </span>
              </template>
            </VsCodeLine>
          </div>
          <div v-else-if="tab === CONFIG_FILE" class="vsc-code">
            <VsCodeLine v-for="(line, i) in CONFIG" :key="i" :no="i + 1" :text="line" json />
          </div>
          <IdeHtmlReport v-else-if="tab === 'html'" bare :height="editorHeight" />
          <VsMutantEditor
            v-else-if="tab && mutantFile(tab)"
            tabless
            :file="mutantFile(tab)!"
            :cursor="cursor"
            :applied="applied"
            rerunnable
            @reveal="key => mutant = key"
            @rerun="keys => tree?.rerun(keys)"
            @apply="apply"
            @ignore="say(tr('Ignore This Statement: a // @infection-ignore-all comment goes above the statement', 'Ignore This Statement: над инструкцией появляется комментарий // @infection-ignore-all'))"
          />
          <div v-else-if="tab" class="vsc-code">
            <template v-for="(text, i) in sourceOf(tab).code" :key="`${tab}${i}`">
              <div v-if="covered && i + 1 === METHOD_LINE" class="vs-tour-lens">{{ COVERAGE[tab].tests }} covering test{{ COVERAGE[tab].tests > 1 ? 's' : '' }}</div>
              <VsCodeLine :text="text" :no="i + 1" :class="lineCoverage(tab, i + 1)" />
            </template>
          </div>
        </div>
      </div>

      <VsSetupInstall v-if="terminal" part="terminal" :lines="terminal" />
      <div v-else-if="panel" class="vsc-panel vs-tour-panel" data-tour="panel">
        <div class="vsc-panel-tabs">
          <span class="vsc-panel-tab">Problems</span>
          <span class="vsc-panel-tab">Output</span>
          <span class="vsc-panel-tab">Terminal</span>
          <span class="vsc-panel-tab">Test Results</span>
          <span class="vsc-panel-tab is-active">Testo Channels</span>
        </div>
        <div class="vs-tour-out-tabs" role="tablist">
          <button v-for="name in panelTabs" :key="name" class="vs-tour-out-tab" :class="{ 'is-active': panelTab === name }" role="tab" :aria-selected="panelTab === name" @click="panelTab = name">{{ name }}</button>
          <span class="vs-tour-level">info + <VsIcon name="chevron-down" :size="12" /></span>
        </div>
        <div class="vsc-terminal vs-tour-out">
          <div v-for="(card, i) in cards" :key="i" class="vs-tour-card">
            <div v-if="card.title" class="vs-tour-card-title">{{ card.title }}</div>
            <div v-for="(line, j) in card.lines" :key="j" :class="{ 'vsc-fail': card.error }">{{ line || ' ' }}</div>
          </div>
        </div>
      </div>

      <template #overlay>
        <VsSetupInstall v-if="question" part="question" @answer="answerInstall" />
      </template>
    </VsWindow>

    <div v-if="exploring" class="tour-exit vs-tour-exit">
      <button v-if="index < steps.length - 1" type="button" @click="exploring = false">{{ tr('Resume the tour', 'Продолжить тур') }}</button>
      <button type="button" @click="restart">{{ tr('Start the tour over', 'Начать тур заново') }}</button>
      <button type="button" class="is-main" @click="toPluginPage">{{ tr('To the extension page', 'К странице о расширении') }}</button>
    </div>

    <!-- A modal question of VS Code covers the whole window, the guide too. -->
    <TourGuide v-if="!exploring && !question" vscode :step="step" :index="index" :total="steps.length" :waiting="waiting" @next="next" @back="goTo(index - 1)" @restart="restart" @explore="exploring = true" @close="exploring = true" />

    <div class="tour-narrow">
      <p>{{ tr('The tour shows the whole window of VS Code and needs a wider screen. Open it on a computer, or read about the extension on its page.', 'В туре показано всё окно VS Code, и для него нужен экран шире. Откройте тур на компьютере или прочитайте о расширении на его странице.') }}</p>
      <a :href="pluginPage">{{ tr('To the extension page', 'К странице о расширении') }}</a>
    </div>
  </div>
</template>
