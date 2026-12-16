<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeChannels from './IdeChannels.vue'
import IdeCounters from './IdeCounters.vue'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeReport from './IdeReport.vue'
import { assertions, assertionsIn, banner, broken, held, type Card, type Line, type Message, type Status, type Timings } from './run'
import { highlightSql, QUERIES } from './sql'

/** The run panel without its tree: every status has a test to show, and every test shows its channels. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const error = (text: string): Line => [[text, 'is-error']]
const link = (text: string): Line => [[text, 'is-link']]
const stderr = (...lines: Line[]): Message => ({ channel: 'Stderr', level: 'stderr', lines })
const stdout = (...lines: Line[]): Message => ({ channel: 'Stdout', level: 'stdout', lines })

const CAP = [error(broken(-50, 0)), link('tests/Unit/DiscountTest.php:31')]
const STORAGE = [error('RuntimeException: Storage is unavailable'), link('tests/Unit/StorageTest.php:18')]
const PIPELINE = [error('Testo\\Application\\Exception\\PipelineFailure: Error during test execution pipeline.')]
const LOADING = ['Loading cart 42']

interface Test {
  name: string
  ms: number
  status: Status
  output: Line[]
  /** With the second of the run each one appeared at. */
  messages: (Message & { at: number })[]
}

const at = (at: number, message: Message) => ({ ...message, at })

interface Run {
  name: string
  /** Where the tab begins, and how wide its name is. */
  x: number
  width: number
  time: string
  verdict: string
  timings: Omit<Timings, 'summed'>
  tests: Test[]
}

const RUNS: Run[] = [
  {
    name: 'Success',
    x: 52,
    width: 52,
    time: '13:52',
    verdict: 'success',
    // These tests ran concurrently: their durations add up to more than the time they took.
    timings: { startup: .31, tests: .48, post: .22 },
    tests: [
      { name: 'CartTest::addsItem', ms: 90, status: 'passed', output: [], messages: [at(.4, assertions(held(1)))] },
      { name: 'CartTest::sumsPrices', ms: 110, status: 'passed', output: [], messages: [at(.42, assertions(held(250), held(3)))] },
      {
        name: 'OrderTest::sendsReceipt',
        ms: 220,
        status: 'passed',
        output: [],
        messages: [
          at(.35, { channel: 'Log', level: 'debug', lines: ['Connecting to the mail server'] }),
          at(.61, { channel: 'Log', level: 'info', lines: ['Receipt sent'] }),
          at(.63, assertions(held(1))),
        ],
      },
      {
        name: 'UserTest::savesComments',
        ms: 60,
        status: 'passed',
        output: [],
        messages: [
          at(.7, { channel: 'Query.sql', level: 'info', code: true, lines: highlightSql(QUERIES) }),
          at(.71, assertions(held(2))),
        ],
      },
      { name: 'RetryTest::logsEachAttempt', ms: 170, status: 'risky', output: ['Warning: This test has been marked as risky'], messages: [at(.58, assertions())] },
      {
        name: 'RetryTest::retriesOnError',
        ms: 340,
        status: 'flaky',
        output: [],
        messages: [
          at(.5, assertions(`✗ ${broken(503, 200)}`)),
          at(.5, { channel: 'Retry', level: 'warning', lines: [`Attempt 1 failed: ${broken(503, 200)}`] }),
          at(.78, assertions(held(200))),
        ],
      },
      { name: 'RatesTest::loadsRates', ms: 0, status: 'skipped', output: ['The rates service is off in this environment'], messages: [at(.79, assertions())] },
    ],
  },
  {
    name: 'Failed',
    x: 159,
    width: 38,
    time: '13:57',
    verdict: 'failure',
    timings: { startup: .3, tests: .46, post: .2 },
    tests: [
      { name: 'DiscountTest::capsAtFullPrice', ms: 80, status: 'failed', output: CAP, messages: [at(.38, assertions(held(50), `✗ ${broken(-50, 0)}`)), at(.38, stderr(...CAP))] },
      { name: 'StorageTest::loadsCart', ms: 210, status: 'error', output: [...LOADING, ...STORAGE], messages: [at(.5, stdout(...LOADING)), at(.6, assertions()), at(.6, stderr(...STORAGE))] },
      { name: 'RatesTest::convertsCurrency', ms: 0, status: 'cancelled', output: ['There are no rates to convert with'], messages: [at(.62, assertions())] },
      { name: 'ReportTest::buildsReport', ms: 120, status: 'aborted', output: PIPELINE, messages: [at(.76, stderr(...PIPELINE))] },
    ],
  },
]

const run = shallowRef(RUNS[0])
const statuses = computed(() => run.value.tests.map(t => t.status))
const sum = (tests: Test[]) => tests.reduce((ms, t) => ms + t.ms, 0)
const timings = computed<Timings>(() => ({ ...run.value.timings, summed: sum(run.value.tests) / 1000 }))
const assertionCount = computed(() => assertionsIn(run.value.tests.map(t => t.messages)))

const only = ref<Status | null>(null)
const tab = ref<'Output' | 'All'>('All')
const channelsMenu = ref(false)
const reportMenu = ref(false)

const selected = computed(() => run.value.tests.filter(t => !only.value || t.status === only.value))
const output = computed<Card[]>(() => [
  ...only.value ? [] : [{ lines: banner(run.value.time) }],
  ...selected.value.filter(t => t.output.length).map(t => ({ title: t.name, lines: t.output })),
])
const messages = computed(() => selected.value
  .flatMap(t => t.messages.map(m => ({ ...m, title: t.name })))
  .sort((a, b) => a.at - b.at))

// The right edge of the tree, down to the durations: the root, its suite, then every case with its tests.
const durations = computed(() => {
  const all = run.value.tests
  const caseOf = (t: Test) => t.name.split('::')[0]
  return [all, all, ...[...new Set(selected.value.map(caseOf))].flatMap(name => [
    all.filter(t => caseOf(t) === name),
    ...selected.value.filter(t => caseOf(t) === name).map(t => [t]),
  ])].map(sum).map(ms => ms < 1000 ? `${ms} ms` : `${Math.floor(ms / 1000)} sec ${ms % 1000} ms`)
})

function show(status: Status | null) {
  only.value = status
  // Why these two did not run is in no channel, only in the output.
  tab.value = status === 'skipped' || status === 'cancelled' ? 'Output' : 'All'
}

function open(next: Run) {
  run.value = next
  show(null)
}

const TOP = 63
const HEIGHT = TOP + 260
const TREE_WIDTH = 62
const ROW = 22
</script>

<template>
  <IdeFrame :height="HEIGHT" :min-width="612" :quiet="channelsMenu || reportMenu" :label="tr('Statuses and channels in the Run tool window', 'Статусы и каналы в панели запуска тестов')">
    <g>
      <text class="ide-text-bold" x="15" y="22">Run</text>
      <IdeHit v-for="item in RUNS" :key="item.name" :x="item.x" :y="4" :width="item.width + 53" :height="26" @press="open(item)">
        <IdeIcon name="testo" :x="item.x + 18" :y="17" />
        <text :x="item.x + 29" y="22">{{ item.name }}</text>
        <IdeIcon name="close-small" :x="item.x + item.width + 41" :y="18" />
      </IdeHit>
      <rect class="ide-underline" :x="run.x" y="31" :width="run.width + 53" height="3" rx="1.5" />
      <svg x="100%" overflow="visible">
        <IdeIcon name="more" :x="-20" :y="18" />
      </svg>
      <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />

      <g class="ide-toolbar-edge">
        <IdeHit :x="6" :y="38" :width="22" :height="22" :hint="{ title: 'More', text: tr('The rest of the toolbar is to the left, as in the picture above.', 'Остальные кнопки находятся левее, как на картинке выше.') }">
          <IdeIcon name="more" :x="17" :y="49" />
        </IdeHit>
        <line class="ide-separator" x1="33.5" y1="40" x2="33.5" y2="58" />
      </g>
      <IdeCounters class="ide-statuses-counters" :only="only" :y="38" :statuses="statuses" :total="run.tests.length" :timings="timings" :assertions="assertionCount" :verdict="run.verdict" @update:only="show" />
      <line class="ide-line" :y1="TOP - .5" x2="100%" :y2="TOP - .5" />

      <IdeHit :x="0" :y="TOP" :width="TREE_WIDTH" :height="HEIGHT - TOP" :radius="0" :hint="{ title: 'Test Results', text: tr('The tree of tests is here. The picture shows only its edge.', 'Здесь находится дерево тестов. На картинке виден только его край.') }" passive>
        <!-- Cut by the edge of the picture, so only its right corners are round -->
        <path class="ide-tree-selected" :d="`M0 ${TOP + 4}h${TREE_WIDTH - 8}a4 4 0 0 1 4 4v${ROW - 8}a4 4 0 0 1 -4 4H0z`" />
        <text v-for="(duration, i) in durations" :key="i" class="ide-text-dim ide-text-small" :x="TREE_WIDTH - 10" :y="TOP + 19.5 + i * ROW" text-anchor="end">{{ duration }}</text>
      </IdeHit>
      <line class="ide-line" :x1="TREE_WIDTH + .5" :y1="TOP" :x2="TREE_WIDTH + .5" :y2="HEIGHT" />

      <IdeChannels v-model:tab="tab" v-model:menu-open="channelsMenu" :x="TREE_WIDTH + 1" :y="TOP" :height="HEIGHT - TOP" :output="output" :messages="messages" :scope="`${run.name} ${only}`" />

      <IdeReport v-model:menu-open="reportMenu" :y="38" />
    </g>
  </IdeFrame>
</template>
