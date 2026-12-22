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
import IdeSpinner from './IdeSpinner.vue'
import IdeConfig from './IdeConfig.vue'
import TourGuide from './TourGuide.vue'
import { highlightLog, highlightPhp, highlightSql } from './code'
import type { Message, Status } from './run'
import { CODE as PROJECT_CODE, coverageOf, coveringOf, fileOf, hitsOf, leaves, ROOT, type LineCoverage, type Tally } from './coverage'
import { KIND_ICON, RUNS, TESTS, titleOf, type Run } from './history'
import { MUTANTS, type MutantStatus } from './mutants'
import { mutate } from './sources'
import { UNIT } from './unit'
import { stepsOf, type DocLink } from './tour'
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

const BASE_FILES = [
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

/** The run configuration, once stored as a project file: the IDE writes it to a folder of the project, `.run` unless told otherwise, where git picks it up. */
const storedConfig = ref(false)
const configFolder = ref('.run')
const FILES = computed(() => storedConfig.value
  ? [BASE_FILES[0], { depth: 1, icon: 'folder', name: configFolder.value, open: true }, { depth: 2, icon: 'testo', name: 'testo.php.run.xml' }, ...BASE_FILES.slice(1)]
  : BASE_FILES)

const CODE = highlightPhp(String.raw`<?php

declare(strict_types=1);

use Testo\Application\Config\ApplicationConfig;
use Testo\Application\Config\SuiteConfig;

// The Testo configuration: where the sources are and which suites hold the tests.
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
const RUNNABLE = [1, 9, 12]

/** The items of the context menu around the one that matters: blurred, they only make it look like a menu of the IDE. */
const MENU = {
  before: ['New', 'Cut', 'Copy', 'Find Usages'],
  after: ['Debug \'testo.php\'', 'More Run/Debug'],
  end: ['Open In', 'Local History', 'Compare With…'],
}
const contextMenu = ref(false)

function openContextMenu(event: MouseEvent, file: string) {
  if (file !== 'testo.php') return
  event.preventDefault()
  contextMenu.value = true
}

// --- the panels

/** Channels written by the code of the project: the extension in the name of each picks its highlighting. */
const query = (level: 'info' | 'debug', sql: string): Message => ({ channel: 'Query.sql', level, lines: highlightSql(sql) })

/** What the database setup around a test sends: its own work, so it is logged one level below the queries of the test. */
const SCHEMA_SYNC = (table: string) => [
  query('debug', `SELECT COUNT('sql') FROM 'sqlite_master' WHERE type = 'table' and name = '${table}'`),
  query('debug', `PRAGMA TABLE_INFO('${table}')`),
  query('debug', `PRAGMA index_list('${table}')`),
]
const CLEANUP = query('debug', 'DELETE FROM "cart_item"')

const PROJECT_CHANNELS: Record<number, Message[]> = {
  // CartTest::addsItem: the first test of the cart creates its table.
  0: [
    query('debug', `SELECT COUNT('sql') FROM 'sqlite_master' WHERE type = 'table' and name = 'cart_item'`),
    query('debug', `
CREATE TABLE "cart_item" (
    "cart_id" text (36) NOT NULL,
    "product" text (64) NOT NULL,
    "quantity" integer NOT NULL DEFAULT 1,
    PRIMARY KEY ("cart_id", "product")
)`),
    query('debug', `PRAGMA index_list('cart_item')`),
    query('info', `INSERT INTO "cart_item" ("cart_id", "product", "quantity") VALUES ('5f0c9a1e-6b0d-4f43-9d55-1c2a7b0e3d41', 'green-tea', 2)`),
    query('info', `SELECT "product", "quantity" FROM "cart_item" WHERE "cart_id" = '5f0c9a1e-6b0d-4f43-9d55-1c2a7b0e3d41'`),
    CLEANUP,
  ],
  // CartTest::sumsPrices
  1: [
    ...SCHEMA_SYNC('price'),
    query('info', `SELECT "product", "price" FROM "price" WHERE "product" IN ('green-tea', 'teapot')`),
    query('info', `SELECT SUM("quantity") FROM "cart_item" WHERE "cart_id" = '5f0c9a1e-6b0d-4f43-9d55-1c2a7b0e3d41'`),
    CLEANUP,
  ],
  // RetryTest::retriesOnError: the first answer is 503, as the Retry channel of the same test says.
  // A message per call of the logger, so that the filter of levels hides the last one at first.
  5: ([
    ['info', 'INFO    http    GET https://rates.example/api/v1/latest    {"attempt": 1}'],
    ['warning', 'WARN    http    503 Service Unavailable    {"attempt": 1, "retry_in_ms": 100}'],
    ['info', 'INFO    http    GET https://rates.example/api/v1/latest    {"attempt": 2}'],
    ['debug', 'DEBUG   http    200 OK    {"bytes": 1834, "ms": 87}'],
  ] as const).map(([level, line]) => ({ channel: 'Http.log', level, lines: highlightLog(`2026-12-16T13:44:01+0000    ${line}`) })),
}

const run = ref<InstanceType<typeof IdeRun>>()
const reports = ref<InstanceType<typeof IdeReports>>()
const mutations = ref<InstanceType<typeof IdeMutations>>()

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
const coverageOpen = ref(false)
const mutationsOpen = ref(false)
/** A report, or a file of the project: by its path under `src`, or under the root for a test. */
type Tab = Report | string
const tab = ref<'config' | Tab>('config')
const opened = ref<Tab[]>([])
const REPORTS: Record<Report, string> = { html: 'HTML report', infection: 'Mutation report' }
const isReport = (name: string): name is Report => name in REPORTS
const testFile = (testCase: string) => `tests/Unit/${testCase}.php`

/** A file as the editor shows it. Whether to show the coverage marks is up to the Coverage panel. */
interface Source {
  icon: string
  lines: ReturnType<typeof highlightPhp>
  coverage: Map<number, LineCoverage>
  /** The same without the branches, for when Cobertura is not among the reports. */
  plain: Map<number, LineCoverage>
  gutter: number[]
  /** The tests that cover the function a line declares: the IDE counts them above the line. */
  covering: Map<number, string[]>
  /** The test a line declares: the IDE links its history next to it. */
  tests: Map<number, string>
  /** The lines with an icon that runs the tests: the case and each of its tests. */
  runs: number[]
}

const SOURCE: Record<string, Source> = {
  ...Object.fromEntries(leaves(ROOT).map(node => {
    const file = fileOf(node.path)
    const { tests, gutter } = coveringOf(file)
    return [file, { icon: node.icon, lines: highlightPhp(PROJECT_CODE[file]), coverage: coverageOf(file), plain: coverageOf(file, false), gutter, covering: tests, tests: new Map(), runs: [] }]
  })),
  ...Object.fromEntries(Object.entries(UNIT).map(([testCase, code]) => {
    const lines = code.split('\n')
    const lineOf = (text: string) => lines.findIndex(line => line.includes(text)) + 1
    const tests = new Map(TESTS.filter(t => t.testCase === testCase).map(t => [lineOf(`function ${t.name}(`), t.name]))
    const runs = [lineOf(`class ${testCase}`), ...tests.keys()]
    return [testFile(testCase), { icon: 'class', lines: highlightPhp(code), coverage: new Map(), plain: new Map(), gutter: [], covering: new Map(), tests, runs }]
  })),
}
const marks = ref({ highlight: true, gutters: true })

// --- the lists the inlays of the editor open: the runs of a test, the tests that cover a function

/** `key` names the inlay the list belongs to: a second click on it closes the list. */
type Popup = { key: string, x: number, y: number, width: number } & (
  | { kind: 'history', runs: { entry: Run, status: Status }[] }
  | { kind: 'covering', tests: string[] }
  | { kind: 'gutter', name: string, tests: string[] }
  | { kind: 'hits', hits: number, tests: string[], branches?: Tally }
  | { kind: 'mutants', index: number, line: number, icon: string | null, status: MutantStatus | null, mutator: string })
const popup = ref<Popup | null>(null)

/** Under the inlay, or above it when there is no room below: the title and a row per item. */
function place(event: MouseEvent, rows: number, width: number) {
  const { left, top, bottom } = (event.currentTarget as Element).getBoundingClientRect()
  const height = 40 + rows * 26
  return { x: Math.min(left, innerWidth - width - 12), y: bottom + 4 + height > innerHeight - 12 ? top - 4 - height : bottom + 4, width }
}

function showHistory(event: MouseEvent, file: string, name: string) {
  const key = `${file}:${name}`
  if (popup.value?.key === key) return popup.value = null
  const testCase = file.split('/').pop()!.replace('.php', '')
  const { index } = TESTS.find(t => t.testCase === testCase && t.name === name)!
  const runs = RUNS.flatMap(entry => entry.statuses[index] ? [{ entry, status: entry.statuses[index] }] : [])
  popup.value = { key, kind: 'history', runs, ...place(event, runs.length, 470) }
}

function showCovering(event: MouseEvent, file: string, line: number) {
  const key = `${file}:${line}`
  if (popup.value?.key === key) return popup.value = null
  const tests = SOURCE[file].covering.get(line)!
  popup.value = { key, kind: 'covering', tests, ...place(event, tests.length + 1, 320) }
}

/** The tests a gutter icon runs: those of its function, or of every function for the line of the type. */
function showGutter(event: MouseEvent, file: string, line: number) {
  const key = `gutter:${file}:${line}`
  if (popup.value?.key === key) return popup.value = null
  const { covering } = SOURCE[file]
  const tests = covering.get(line) ?? [...new Set([...covering.values()].flat())]
  const name = PROJECT_CODE[file].split('\n')[line - 1].match(/(?:function|class|enum|interface|trait) (\w+)/)![1]
  popup.value = { key, kind: 'gutter', name, tests, ...place(event, tests.length + 1, 320) }
}

function showMutants(event: MouseEvent, file: string, line: number) {
  const key = `mutants:${file}:${line}`
  if (popup.value?.key === key) return popup.value = null
  const { index, icon, status, mutator } = mutantAt(file, line)!
  // A row of the mutant and three of actions, under a separator.
  popup.value = { key, kind: 'mutants', index, line, icon, status, mutator, ...place(event, 4, 260) }
}

function rerunMutants(index: number) {
  popup.value = null
  mutations.value?.recheck([index])
}

function showHits(event: MouseEvent, file: string, line: number) {
  const key = `hits:${file}:${line}`
  if (popup.value?.key === key) return popup.value = null
  const { hits, tests, branches } = hitsOf(file, line)
  // The numbers above the list and the button below it take about as much as three more rows.
  popup.value = { key, kind: 'hits', hits, tests, branches: coverageReports.value.cobertura ? branches : undefined, ...place(event, tests.length + 3, 320) }
}

// A click anywhere else closes the list, as with every popup of the IDE.
function closePopup(event: Event) {
  const target = event.target as Element
  if (!target.closest?.('.tour-popup, .tour-inlay, .tour-mark, .tour-covered')) popup.value = null
  if (!target.closest?.('.tour-more, .tour-more-button')) moreMenu.value = false
}

// --- the run configuration: the ⋮ menu of the run widget and the dialog it opens

const moreMenu = ref(false)
const moreLeft = ref(0)

// Under the button, its right edge on the right edge of the button, as the IDE puts it.
function openMore(open = !moreMenu.value) {
  moreLeft.value = document.querySelector('.tour-more-button')!.getBoundingClientRect().right - 250
  moreMenu.value = open
}
const configOpen = ref(false)
/** The kind of the last run, which the dialog edits. */
const lastKind = ref<Kind>('run')

function openConfig() {
  moreMenu.value = false
  configOpen.value = true
  complete('config-open')
}

function launchFromConfig(kind: Kind) {
  configOpen.value = false
  launch(kind)
}

const indentOf = (line: Source['lines'][number]) => line.map(([text]) => text).join('').match(/^ */)![0]
const countOf = (tests: number) => `${tests} covering test${tests > 1 ? 's' : ''}`

const STATUS_COLOR: Partial<Record<Status, string>> = { failed: 'var(--ide-failed)', error: 'var(--ide-failed)', skipped: 'var(--ide-text-dim)', cancelled: 'var(--ide-text-dim)' }

/** Opens the run in the Run panel, as the history of the panel does. */
function openRun(entry: Run) {
  popup.value = null
  if (!run.value) return
  showRun.value = true
  run.value.replay(entry)
}

function rerun(kind: Kind = 'run') {
  popup.value = null
  launch(kind)
}

/** The line the caret is on, which the editor highlights. */
const caret = ref<{ file: string, line: number } | null>(null)

/** Opens a file in the editor with the caret on the line, in the middle of the view. */
async function jumpTo(file: string, line: number) {
  popup.value = null
  openTab(file)
  caret.value = { file, line }
  await nextTick()
  // The editor alone scrolls: `scrollIntoView` would move the page under the fixed card and popups as well.
  const row = document.querySelector(`.tour-code[data-file="${file}"] [data-line="${line}"]`)!.getBoundingClientRect()
  const page = editor.value!
  page.scrollTop += row.top - page.getBoundingClientRect().top - page.clientHeight / 2
}

/** Opens the test in the editor, on the line that declares it. */
function openTest(test: string) {
  const [testCase, name] = test.split('::')
  const file = testFile(testCase)
  jumpTo(file, [...SOURCE[file].tests].find(([, other]) => other === name)![0])
}

// --- the mutants in the editor: each from the moment Infection takes it, with its status once it is checked

const MUTANT_ICON: Record<MutantStatus, string> = { 'Killed': 'passed', 'Escaped': 'failed', 'Timed out': 'risky' }
const mutantMarks = ref({ on: true, hidden: [] as string[] })
/** The mutants of the panel by their index, with null for those still being checked. */
const mutantStates = ref(new Map<number, MutantStatus | null>())

/** The mutant of a line the editor marks: its status in the gutter, and the code of an escaped one underlined. */
function mutantAt(file: string, line: number) {
  if (!mutantMarks.value.on) return null
  const mutant = MUTANTS.find(m => m.file === `src/${file}` && m.line === line)
  if (!mutant || !mutantStates.value.has(mutant.index)) return null
  const status = mutantStates.value.get(mutant.index)!
  if (status && mutantMarks.value.hidden.includes(status)) return null
  return { index: mutant.index, icon: status && MUTANT_ICON[status], status, mutator: mutant.mutator, ...mutate(file, line, mutant.mutator) }
}

/** The tokens of a line with the code from `start` on for `length` characters cut out into tokens of its own. */
function underlined(line: Source['lines'][number], start: number, length: number) {
  const parts: [text: string, style: string | undefined, marked: boolean][] = []
  let at = 0
  for (const [text, style] of line) {
    const cuts = [0, start - at, start + length - at, text.length].map(cut => Math.max(0, Math.min(text.length, cut)))
    for (let i = 0; i < 3; i++) {
      if (cuts[i + 1] > cuts[i]) parts.push([text.slice(cuts[i], cuts[i + 1]), style, i === 1])
    }
    at += text.length
  }
  return parts
}

// The two panels share the right side, as in the IDE: Mutations above, Coverage below.
const coverageShown = computed(() => coverageOpen.value && coverageLoaded.value)
const mutationsShown = computed(() => mutationsOpen.value && !!mutationRuns.value)
const hasRight = computed(() => coverageShown.value || mutationsShown.value)

/** The coverage reports checked under the Coverage button of the run. */
const coverageReports = ref({ cobertura: true, xml: true })

// Without a report the panel has nothing to show and goes away. Checking one again does not bring it back: the
// Coverage button applies the checked reports.
function setReports(cobertura: boolean, xml: boolean) {
  coverageReports.value = { cobertura, xml }
  if (!cobertura && !xml) coverageLoaded.value = false
}

function applyReports() {
  if (!coverageReports.value.cobertura && !coverageReports.value.xml) return
  coverageLoaded.value = coverageOpen.value = true
}

function launch(kind: Kind) {
  contextMenu.value = false
  moreMenu.value = false
  showRun.value = true
  if (launched.value) run.value!.start(kind)
  else launched.value = kind
}

function openTab(name: Tab) {
  if (!opened.value.includes(name)) opened.value.push(name)
  tab.value = name
}

function closeTab(name: Tab) {
  opened.value = opened.value.filter(other => other !== name)
  if (tab.value === name) tab.value = 'config'
}


// --- the tour

// In a new tab: the tour keeps where the reader is.
const link: DocLink = (text, page, anchor) =>
  `<a href="${withBase(`${lang.value === 'ru' ? '/ru' : ''}/docs/${page}`)}${anchor ? `#${anchor}` : ''}" target="_blank" rel="noopener">${text}</a>`
const steps = computed(() => stepsOf(tr, link))
const index = ref(0)
const step = computed(() => steps.value[index.value])

/** The tour is over, and the IDE is left to the reader. */
const exploring = ref(false)

function goTo(to: number) {
  exploring.value = false
  index.value = to
  const { scene, id } = step.value
  contextMenu.value = id === 'launch'
  configOpen.value = !!scene.config
  showRun.value = !!scene.run
  // A run the reader has stopped leaves no coverage to wait for.
  if (scene.right && !testing.value) coverageLoaded.value = true
  // A step about mutations keeps the coverage below them.
  coverageOpen.value = !!scene.right
  mutationsOpen.value = scene.right === 'mutations'
  // A file the reader has opened stays in front, a report the step opened does not.
  if (scene.tab) openTab(scene.tab)
  else if (isReport(tab.value)) tab.value = 'config'
  if (scene.file && scene.line) jumpTo(scene.file, scene.line)
  else if (scene.file && tab.value === 'config') openTab(scene.file)
  if (scene.mutantMarks) mutations.value?.showMarks()
  // The address names the step, so that a reload comes back to it.
  history.replaceState(history.state, '', to ? `#${id}` : location.pathname)
  openMore(id === 'config-open')
  openStepMenu()
}

// Not at once: the click that brought the step is still on its way to the document, where it would close the menu.
// And the Run panel of a reloaded tour is still to come.
function openStepMenu() {
  const { opens, id } = step.value
  if (!opens) return
  const open = () => {
    if (step.value.id !== id || exploring.value) return
    if (!run.value || !reports.value) return setTimeout(open, 100)
    if (opens === 'coverage') reports.value.openMenu()
    else run.value.openMenu(opens)
  }
  setTimeout(open)
}

/** Opens the step the address names, with the runs the steps before it have made. */
function restore() {
  const to = steps.value.findIndex(s => s.id === location.hash.slice(1))
  if (to < 1) return
  goTo(to)
  const after = (id: string) => to > steps.value.findIndex(s => s.id === id)
  // A run with mutations starts Infection by itself, but the step that asks for that has to wait for the reader.
  if (after('mutation')) launch('mutation')
  else if (after('modes')) launch('coverage')
  else if (after('launch')) launch('run')
  // A launch opens the Run panel, which a step about a report keeps closed.
  showRun.value = !!step.value.scene.run
  openMore(step.value.id === 'config-open')
}

/** Goes on from a step that asked for what has just been done. */
const complete = (id: string) => { if (step.value.id === id) goTo(index.value + 1) }

function next() {
  switch (step.value.id) {
    case 'launch': return launch('run')
    case 'modes': return launch('coverage')
    case 'mutation': return reports.value!.mutate()
    case 'config-open': return openConfig()
    default: goTo(index.value + 1)
  }
}

const waiting = computed(() => {
  if (testing.value && ['html-button', 'mutation'].includes(step.value.id)) return tr('The tests are running…', 'Тесты выполняются…')
  if (mutating.value && ['mutants-tools', 'mutant-code'].includes(step.value.id)) return tr('Infection is running…', 'Infection работает…')
})

/** A run of a few tests from the panels: the coverage and the mutants of the last full run stay. */
let keeping = false

function launchKeeping(kind: Kind) {
  keeping = true
  launch(kind)
}

function onStart(kind: Kind) {
  testing.value = true
  lastKind.value = kind
  if (keeping) return keeping = false
  covered.value = kind === 'coverage' || kind === 'mutation'
  coverageLoaded.value = false
  coverageReports.value = { cobertura: true, xml: true }
  mutating.value = false
  mutated.value = false
  mutationRuns.value = 0
  mutantStates.value = new Map()
  testRuns.value++
  // The reader may run the tests before the tour asks for it.
  if (['welcome', 'launch'].includes(step.value.id)) goTo(steps.value.findIndex(s => s.id === 'launch') + 1)
  if (covered.value) complete('modes')
}

async function onFinish(kind: Kind, whole: boolean) {
  testing.value = false
  if (!whole || !covered.value) return
  coverageLoaded.value = true
  coverageOpen.value = true
  if (kind !== 'mutation') return
  await nextTick()
  reports.value!.mutate()
}

function onMutate() {
  mutating.value = true
  mutated.value = false
  mutationRuns.value++
  mutationsOpen.value = true
  complete('mutation')
}

function onMutated() {
  mutating.value = false
  mutated.value = true
}

function openReport(name: Report) {
  openTab(name)
  if (name === 'html') return complete('html-button')
  // From either step about the mutants, the report is where the tour goes on.
  if (['mutants-tools', 'mutant-code'].includes(step.value.id)) goTo(steps.value.findIndex(s => s.id === 'infection'))
}

const toPluginPage = () => router.go(pluginPage.value)

/** From the very beginning: the project as it was before the first run. */
function restart() {
  launched.value = null
  testing.value = covered.value = coverageLoaded.value = mutating.value = mutated.value = false
  mutationRuns.value = 0
  mutantStates.value = new Map()
  opened.value = []
  goTo(0)
}

// --- the sizes: the pictures are as high as they are told

const REPORT_TAB = 35
const editor = ref<HTMLElement>()
const editorHeight = ref(500)
let observer: ResizeObserver | undefined

// By default at most the height of the whole tree, at least that of the menus.
const runHeight = ref(429)
/** The height the reader has dragged the panel to; null until then. */
const draggedHeight = ref<number | null>(null)
const RUN_MIN = 200
// What the title bar, the tabs of the editor, a few lines of code and the status bar take.
const runMax = () => innerHeight - 222
const runWidth = ref(0)
const countersEnd = ref(0)
// The reports follow the counters. Below this width the counters go under the toolbar, see `tour.css`.
const ONE_ROW = 1177
const BUTTONS = 322
const reportsLeft = computed(() => BUTTONS + (runWidth.value < ONE_ROW ? 0 : countersEnd.value))

function fitRun() {
  const height = draggedHeight.value ?? Math.max(310, Math.min(429, innerHeight * .46))
  runHeight.value = Math.round(Math.max(RUN_MIN, Math.min(runMax(), height)))
  runWidth.value = innerWidth - 80
}

function resizeRun(height: number) {
  draggedHeight.value = height
  fitRun()
}

function dragRun(start: PointerEvent) {
  const edge = start.currentTarget as HTMLElement
  const from = runHeight.value
  edge.setPointerCapture(start.pointerId)
  const move = (event: PointerEvent) => resizeRun(from + start.clientY - event.clientY)
  edge.addEventListener('pointermove', move)
  edge.addEventListener('lostpointercapture', () => edge.removeEventListener('pointermove', move), { once: true })
}

onMounted(() => {
  fitRun()
  addEventListener('resize', fitRun)
  observer = new ResizeObserver(([{ contentRect }]) => { editorHeight.value = Math.max(200, contentRect.height) })
  observer.observe(editor.value!)
  addEventListener('pointerdown', closePopup)
  restore()
})
onBeforeUnmount(() => {
  removeEventListener('pointerdown', closePopup)
  removeEventListener('resize', fitRun)
  observer?.disconnect()
})
</script>

<template>
  <!-- The browser's own menu has no place in the IDE: a right click does only what the IDE gives it to do. -->
  <div class="tour" :class="{ 'has-right': hasRight }" @contextmenu.prevent @keydown.esc="popup = null">
    <header class="tour-bar">
      <i class="tour-box" />
      <i class="tour-box" />
      <b>shop</b>
      <i class="tour-box is-wide" />
      <span class="tour-space" />
      <div v-if="exploring" class="tour-exit">
        <button v-if="index < steps.length - 1" type="button" @click="exploring = false">{{ tr('Resume the tour', 'Продолжить тур') }}</button>
        <button type="button" @click="restart">{{ tr('Start the tour over', 'Начать тур заново') }}</button>
        <button type="button" class="is-main" @click="toPluginPage">{{ tr('To the plugin page', 'К странице о плагине') }}</button>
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
      <button type="button" class="tour-more-button" :class="{ 'is-on': moreMenu }" title="More Actions" data-tour="config-more" @click="openMore()">
        <IdeIcon name="more" :x="8" :y="8" />
      </button>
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
          v-for="file in FILES"
          :key="file.name"
          :class="{ 'is-on': file.name === 'testo.php' }"
          :style="{ paddingLeft: `${4 + file.depth * 18}px` }"
          @contextmenu="openContextMenu($event, file.name)"
          @dblclick="file.name in UNIT && openTab(testFile(file.name))"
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
          <button type="button" @click="tab = name">
            <IdeIcon :name="isReport(name) ? 'report' : SOURCE[name].icon" :x="8" :y="8" />{{ isReport(name) ? REPORTS[name] : name.split('/').pop() }}
          </button>
          <button type="button" title="Close" @click="closeTab(name)"><IdeIcon name="close-small" :x="8" :y="8" /></button>
        </span>
      </div>
      <div ref="editor" class="tour-page" :class="{ 'is-web': isReport(tab) }">
        <div v-show="tab === 'config'" class="tour-code">
          <div v-for="(line, i) in CODE" :key="i" class="tour-line">
            <i>{{ i + 1 }}</i>
            <button v-if="RUNNABLE.includes(i + 1)" type="button" data-tour="launch" title="Run Test" @click="launch('run')"><IdeIcon name="run" :x="8" :y="8" /></button>
            <span v-else class="tour-indent" />
            <code><span v-for="([text, style], k) in line" :key="k" :class="style">{{ text }}</span></code>
          </div>
        </div>
        <template v-for="file in opened" :key="file">
          <div v-if="!isReport(file)" v-show="tab === file" class="tour-code" :data-file="file">
            <template v-for="(line, i) in SOURCE[file].lines" :key="i">
              <!-- An inlay of the IDE: a line of its own, without a number, at the indent of the function it is about. -->
              <div v-if="SOURCE[file].covering.has(i + 1)" class="tour-line is-inlay">
                <i /><b class="tour-covered" /><span class="tour-indent" />
                <code>{{ indentOf(line) }}<button
                  type="button"
                  class="tour-inlay is-link"
                  :aria-expanded="popup?.key === `${file}:${i + 1}`"
                  @click="showCovering($event, file, i + 1)"
                ><IdeIcon name="kind-coverage" :x="8" :y="8" />{{ countOf(SOURCE[file].covering.get(i + 1)!.length) }}</button></code>
              </div>
              <div class="tour-line" :class="{ 'is-caret': caret?.file === file && caret.line === i + 1 }" :data-line="i + 1">
                <i>{{ i + 1 }}</i>
                <button
                  v-if="marks.highlight && SOURCE[file].coverage.has(i + 1)"
                  type="button"
                  class="tour-covered"
                  :class="`is-${(coverageReports.cobertura ? SOURCE[file].coverage : SOURCE[file].plain).get(i + 1)}`"
                  :aria-label="`Coverage of line ${i + 1}`"
                  @click="showHits($event, file, i + 1)"
                />
                <b v-else class="tour-covered" />
                <button v-if="SOURCE[file].runs.includes(i + 1)" type="button" title="Run Test" @click="launch('run')"><IdeIcon name="run" :x="8" :y="8" /></button>
                <button v-else-if="marks.gutters && SOURCE[file].gutter.includes(i + 1)" type="button" class="tour-mark" title="Run Covering Tests" @click="showGutter($event, file, i + 1)">
                  <IdeIcon name="run-coverage" :x="8" :y="8" />
                </button>
                <button
                  v-else-if="mutantAt(file, i + 1)"
                  type="button"
                  class="tour-mark"
                  :title="mutantAt(file, i + 1)!.status ?? 'Running'"
                  :data-tour="caret?.file === file && caret.line === i + 1 ? 'mutant-mark' : undefined"
                  @click="showMutants($event, file, i + 1)"
                >
                  <IdeIcon v-if="mutantAt(file, i + 1)!.icon" :name="mutantAt(file, i + 1)!.icon!" :x="8" :y="8" />
                  <svg v-else class="tour-spinner" width="16" height="16" aria-hidden="true"><IdeSpinner :x="8" :y="8" /></svg>
                </button>
                <span v-else class="tour-indent" />
                <code v-if="mutantAt(file, i + 1)?.status === 'Escaped'"><span
                  v-for="([text, style, marked], k) in underlined(line, mutantAt(file, i + 1)!.start, mutantAt(file, i + 1)!.length)"
                  :key="k"
                  :class="[style, { 'is-escaped': marked }]"
                >{{ text }}</span></code>
                <code v-else><span v-for="([text, style], k) in line" :key="k" :class="style">{{ text }}</span></code>
                <button
                  v-if="SOURCE[file].tests.has(i + 1)"
                  type="button"
                  class="tour-inlay is-link"
                  :aria-expanded="popup?.key === `${file}:${SOURCE[file].tests.get(i + 1)}`"
                  @click="showHistory($event, file, SOURCE[file].tests.get(i + 1)!)"
                >
                  <IdeIcon name="history" :x="8" :y="8" />Show history
                </button>
              </div>
            </template>
          </div>
        </template>
        <!-- `height` is not a prop of the reports: it falls through to the window they are drawn in. -->
        <IdeHtmlReport v-if="opened.includes('html')" v-show="tab === 'html'" :height="editorHeight + REPORT_TAB" />
        <IdeMutationReport v-if="opened.includes('infection')" v-show="tab === 'infection'" :height="editorHeight + REPORT_TAB" />
      </div>
    </main>

    <div v-show="hasRight" class="tour-side">
      <aside v-if="mutationRuns" v-show="mutationsShown" class="tour-right" data-tour="mutations-panel">
        <IdeMutations ref="mutations" :key="mutationRuns" base="app/" live @report="openReport('infection')" @jump="jumpTo" @marks="(on, hidden) => mutantMarks = { on, hidden }" @test="openTest" @progress="mutantStates = $event" @run-covering="launchKeeping('run')" />
      </aside>
      <aside v-if="coverageLoaded" v-show="coverageShown" class="tour-right" :class="{ 'is-below': mutationsShown }" data-tour="coverage-panel">
        <IdeCoverage :key="testRuns" embedded :mutated="mutated" :reports="coverageReports" :opened="tab" @open="openTab" @view="(highlight, gutters) => marks = { highlight, gutters }" />
      </aside>
    </div>

    <!-- The line parts the windows on top of the side from those that open below them. -->
    <nav class="tour-stripe is-right">
      <i class="tour-box" />
      <i class="tour-box" />
      <button v-if="mutationRuns" type="button" class="tour-tool" :class="{ 'is-on': mutationsShown }" title="Mutations" :aria-pressed="mutationsShown" @click="mutationsOpen = !mutationsShown">
        <IdeIcon name="mutation" :x="8" :y="8" />
      </button>
      <template v-if="coverageLoaded">
        <hr class="tour-rule">
        <button type="button" class="tour-tool" :class="{ 'is-on': coverageShown }" title="Coverage" :aria-pressed="coverageShown" @click="coverageOpen = !coverageShown">
          <IdeIcon name="coverage" :x="8" :y="8" />
        </button>
      </template>
    </nav>

    <section v-if="launched" v-show="showRun" class="tour-run" data-tour="run-panel">
      <!-- The border of the panel, which the reader drags to change its height. -->
      <div
        class="tour-run-edge"
        role="separator"
        aria-orientation="horizontal"
        :aria-valuenow="runHeight"
        :aria-valuemin="RUN_MIN"
        tabindex="0"
        @pointerdown.prevent="dragRun"
        @keydown.up.prevent="resizeRun(runHeight + 20)"
        @keydown.down.prevent="resizeRun(runHeight - 20)"
      />
      <IdeRun ref="run" :launch="launched" :extra="PROJECT_CHANNELS" :height="runHeight" @start="onStart" @finish="onFinish" @counters-end="countersEnd = $event" />
      <div class="tour-reports" :style="{ left: `${reportsLeft}px` }">
        <IdeReports
          :key="testRuns"
          ref="reports"
          embedded
          :room="runWidth - reportsLeft"
          :uncovered="!covered"
          :pending="testing"
          @report="openReport('html')"
          @coverage="applyReports"
          @reports="setReports"
          @mutate="onMutate"
          @mutated="onMutated"
          @mutations="mutationsOpen = true"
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

    <div v-if="popup" class="tour-popup ide-popup" :style="{ left: `${popup.x}px`, top: `${popup.y}px`, width: `${popup.width}px` }">
      <template v-if="popup.kind === 'history'">
        <div class="tour-popup-title">Runs with this test</div>
        <div v-for="{ entry, status } in popup.runs" :key="entry.time" class="tour-popup-row">
          <button type="button" :disabled="!run" @click="openRun(entry)">
            <IdeIcon :name="KIND_ICON[entry.kind]" :tint="STATUS_COLOR[status] ?? 'var(--ide-passed)'" :x="8" :y="8" />
            <span>{{ titleOf(entry) }}</span>
          </button>
          <button type="button" title="Load replay" :disabled="!run" @click="openRun(entry)"><IdeIcon name="history" :x="8" :y="8" /></button>
          <button type="button" title="Repeat run" @click="rerun(entry.kind)"><IdeIcon name="rerun" :x="8" :y="8" /></button>
        </div>
      </template>
      <template v-else-if="popup.kind === 'gutter'">
        <div class="tour-popup-title">Tests covering {{ popup.name }}</div>
        <div class="tour-popup-row">
          <button type="button" @click="rerun()"><IdeIcon name="run" :x="8" :y="8" /><span>{{ popup.tests.length > 1 ? `Run all ${popup.tests.length} tests` : 'Run the test' }}</span></button>
        </div>
        <div v-for="test in popup.tests" :key="test" class="tour-popup-row">
          <button type="button" @click="rerun('coverage')"><IdeIcon name="run-coverage" :x="8" :y="8" /><span>{{ test }}</span></button>
        </div>
      </template>
      <template v-else-if="popup.kind === 'mutants'">
        <div class="tour-popup-title">Mutants on Line {{ popup.line }}</div>
        <div class="tour-popup-row">
          <span class="tour-popup-item">
            <IdeIcon v-if="popup.icon" :name="popup.icon" :x="8" :y="8" />
            <svg v-else class="tour-spinner" width="16" height="16" aria-hidden="true"><IdeSpinner :x="8" :y="8" /></svg>
            {{ popup.status ?? 'Running' }} · {{ popup.mutator }}
          </span>
        </div>
        <hr class="tour-popup-rule">
        <div class="tour-popup-row"><button type="button" @click="rerunMutants(popup.index)"><i class="tour-popup-gap" /><span>Rerun These Mutants (1)</span></button></div>
        <div class="tour-popup-row"><button type="button" @click="popup = null"><IdeIcon name="edit" :x="8" :y="8" /><span>Apply Mutation</span></button></div>
        <div class="tour-popup-row"><button type="button" @click="popup = null"><i class="tour-popup-gap" /><span>Ignore This Statement</span></button></div>
      </template>
      <template v-else-if="popup.kind === 'hits'">
        <div class="tour-popup-numbers">
          Hits: {{ popup.hits }}<br>
          <template v-if="popup.branches">Branches: {{ popup.branches[0] }}/{{ popup.branches[1] }}<br></template>
          Tests: {{ popup.tests.length }}
        </div>
        <template v-if="popup.tests.length">
          <div class="tour-popup-list">
            <div v-for="test in popup.tests" :key="test" class="tour-popup-row">
              <button type="button" @click="openTest(test)"><span>{{ test }}</span></button>
            </div>
          </div>
          <button type="button" class="tour-popup-button" @click="rerun('coverage')">
            <IdeIcon name="run-coverage" :x="8" :y="8" />{{ popup.tests.length > 1 ? `Run all ${popup.tests.length} tests` : 'Run the test' }}
          </button>
        </template>
      </template>
      <template v-else>
        <div class="tour-popup-title">{{ popup.tests.length }} Covering Test{{ popup.tests.length > 1 ? 's' : '' }}</div>
        <div class="tour-popup-row">
          <button type="button" @click="rerun()"><IdeIcon name="run" :x="8" :y="8" /><span>{{ popup.tests.length > 1 ? `Run all ${popup.tests.length} tests` : 'Run the test' }}</span></button>
        </div>
        <div v-for="test in popup.tests" :key="test" class="tour-popup-row">
          <button type="button" @click="openTest(test)"><IdeIcon name="function" :x="8" :y="8" /><span>{{ test }}</span></button>
        </div>
      </template>
    </div>

    <div v-if="moreMenu" class="tour-more" :style="{ left: `${moreLeft}px` }" data-tour="config-menu">
      <button type="button" @click="launch('coverage')"><IdeIcon name="run-coverage" :x="8" :y="8" />Run 'testo.php' with Coverage</button>
      <button type="button" @click="launch('mutation')"><IdeIcon name="mutation-run" :x="8" :y="8" />Run 'testo.php' with Mutation</button>
      <div class="tour-more-title">Configuration</div>
      <button type="button" data-tour="config-edit" @click="openConfig"><i class="tour-popup-gap" />Edit…</button>
      <button type="button" disabled><i class="tour-popup-gap" />Save Configuration</button>
      <button type="button" disabled><i class="tour-popup-gap" />Delete</button>
    </div>

    <IdeConfig v-if="configOpen" floating v-model:stored="storedConfig" v-model:folder="configFolder" :kind="lastKind" :at="step.scene.config" @close="configOpen = false" @launch="launchFromConfig" />

    <TourGuide v-if="!exploring" :step="step" :index="index" :total="steps.length" :waiting="waiting" @next="next" @back="goTo(index - 1)" @restart="restart" @explore="exploring = true" @close="exploring = true" />

    <div class="tour-narrow">
      <p>{{ tr('The tour shows the whole window of an IDE and needs a wider screen. Open it on a computer, or read about the plugin on its page.', 'В туре показано всё окно IDE, и для него нужен экран шире. Откройте тур на компьютере или прочитайте о плагине на его странице.') }}</p>
      <a :href="pluginPage">{{ tr('To the plugin page', 'К странице о плагине') }}</a>
    </div>
  </div>
</template>
