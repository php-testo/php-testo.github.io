<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeChannels from './IdeChannels.vue'
import IdeCounters from './IdeCounters.vue'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeReport from './IdeReport.vue'
import { assertions, assertionsIn, broken, CAP_FAILURE, failure, framesOf, held, nameOf, type Card, type Line, type Message, type Status, type Timings } from './run'
import { highlightLog, highlightSql, QUERIES, SERVER_LOG } from './code'

/** The run panel without its tree: every status has a test to show, and every test shows its channels. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const WORKER_FAILURE = failure({
  type: 'RuntimeException',
  message: 'The worker did not reply in time',
  at: 'src/Worker.php:42',
  trace: ['tests/Unit/WorkerTest.php(18)|App\\Worker->wait()', ...framesOf('WorkerTest::repliesInTime')],
})
const PIPELINE_FAILURE = failure({
  type: 'Testo\\Application\\Exception\\PipelineFailure',
  message: 'Error during test execution pipeline.',
  at: 'vendor/testo/testo/core/Application/Internal/Runner/TestRunner.php:130',
  trace: ['vendor/testo/testo/core/Application/Internal/Runner/CaseRunner.php(90)|Testo\\Application\\Internal\\Runner\\TestRunner->runTest()'],
  previous: {
    type: 'RuntimeException',
    message: 'Cannot create a temporary directory',
    at: 'tests/Support/TempDirInterceptor.php:24',
    trace: ['vendor/testo/testo/core/Pipeline/Pipeline.php(123)|Tests\\Support\\TempDirInterceptor->runTest()'],
  },
}, 'Test aborted')
const RISKY: Message = { lines: ['Warning: This test has been marked as risky'] }

interface Test {
  name: string
  ms: number
  status: Status
  /** Why a test that did not run was left out: the IDE shows it in Output alone. */
  reason?: string
  /** With the second of the run each one appeared at. */
  messages: (Message & { at: number })[]
}

const at = (at: number, message: Message) => ({ ...message, at })

interface Run {
  name: string
  /** Where the tab begins, and how wide its name is. */
  x: number
  width: number
  verdict: string
  timings: Omit<Timings, 'summed'>
  tests: Test[]
}

const RUNS: Run[] = [
  {
    name: 'Success',
    x: 52,
    width: 52,
    verdict: 'success',
    // These tests ran concurrently: their durations add up to more than the time they took.
    timings: { startup: .31, tests: .48, post: .22 },
    tests: [
      { name: 'CartTest::addsItem', ms: 90, status: 'passed', messages: [at(.4, assertions(held(1)))] },
      { name: 'CartTest::sumsPrices', ms: 110, status: 'passed', messages: [at(.42, assertions(held(250), held(3)))] },
      {
        name: 'OrderTest::sendsReceipt',
        ms: 220,
        status: 'passed',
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
        messages: [
          at(.7, { channel: 'Query.sql', level: 'info', code: true, lines: highlightSql(QUERIES) }),
          at(.71, assertions(held(2))),
        ],
      },
      { name: 'RetryTest::logsEachAttempt', ms: 170, status: 'risky', messages: [at(.58, assertions()), at(.58, RISKY)] },
      {
        name: 'RetryTest::retriesOnError',
        ms: 340,
        status: 'flaky',
        messages: [
          at(.5, assertions(`✗ ${broken(503, 200)}`)),
          at(.5, { channel: 'Retry', level: 'warning', lines: [`Attempt 1 failed: ${broken(503, 200)}`] }),
          at(.78, assertions(held(200))),
        ],
      },
      { name: 'RatesTest::loadsRates', ms: 0, status: 'skipped', reason: 'The rates service is off in this environment', messages: [at(.79, assertions())] },
    ],
  },
  {
    name: 'Failed',
    x: 159,
    width: 38,
    verdict: 'failure',
    timings: { startup: .3, tests: .46, post: .2 },
    tests: [
      { name: 'DiscountTest::capsAtFullPrice', ms: 80, status: 'failed', messages: [at(.38, assertions(held(50), `✗ ${broken(-50, 0)}`)), at(.38, CAP_FAILURE)] },
      { name: 'WorkerTest::repliesInTime', ms: 210, status: 'error', messages: [at(.5, { channel: 'Stdout', level: 'stdout', lines: ['Waiting for the worker'] }), at(.59, { channel: 'Server.log', level: 'info', code: true, lines: highlightLog(SERVER_LOG) }), at(.6, assertions()), at(.6, WORKER_FAILURE)] },
      { name: 'RatesTest::convertsCurrency', ms: 0, status: 'cancelled', reason: 'There are no rates to convert with', messages: [at(.62, assertions())] },
      { name: 'ReportTest::buildsReport', ms: 120, status: 'aborted', messages: [at(.76, PIPELINE_FAILURE)] },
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

/** The test selected in the tree; without one it is the whole run. */
const picked = ref<string | null>(null)

const filtered = computed(() => run.value.tests.filter(t => !only.value || t.status === only.value))
const selected = computed(() => filtered.value.filter(t => !picked.value || nameOf(t.name) === picked.value))
const output = computed<Card[]>(() => selected.value.flatMap(t => {
  const lines: Line[] = t.reason ? [t.reason] : t.messages.filter(m => !m.channel).flatMap(m => m.lines)
  return lines.length ? [{ title: picked.value ? undefined : nameOf(t.name), lines }] : []
}))
const messages = computed(() => selected.value
  .flatMap(t => t.messages.map(m => ({ ...m, title: nameOf(t.name) })))
  .sort((a, b) => a.at - b.at))

// The right edge of the tree, down to the durations: the root, its suite, then every case with its tests.
const rows = computed(() => {
  const all = run.value.tests
  const caseOf = (t: Test) => t.name.split('::')[0]
  return [
    { name: null, ms: sum(all) },
    { ms: sum(all) },
    ...[...new Set(filtered.value.map(caseOf))].flatMap(name => [
      { ms: sum(all.filter(t => caseOf(t) === name)) },
      ...filtered.value.filter(t => caseOf(t) === name).map(t => ({ name: nameOf(t.name), ms: t.ms })),
    ]),
  ] as { name?: string | null, ms: number }[]
})
const selectedRow = computed(() => rows.value.findIndex(row => row.name === picked.value))

function show(status: Status | null) {
  only.value = status
  // Why these two did not run is in no channel, only in the output.
  tab.value = status === 'skipped' || status === 'cancelled' ? 'Output' : 'All'
}

function open(next: Run) {
  run.value = next
  picked.value = null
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
      <IdeCounters class="ide-statuses-counters" :only="only" :y="38" :statuses="statuses" :total="run.tests.length" :timings="timings" :assertions="assertionCount" :verdict="run.verdict" @update:only="show" @click="picked = null" />
      <line class="ide-line" :y1="TOP - .5" x2="100%" :y2="TOP - .5" />

      <IdeHit :x="0" :y="TOP" :width="TREE_WIDTH" :height="HEIGHT - TOP" :radius="0" :hint="{ title: 'Test Results', text: tr('The tree of tests is here. The picture shows only its edge.', 'Здесь находится дерево тестов. На картинке виден только его край.') }" passive>
        <!-- Cut by the edge of the picture, so only its right corners are round -->
        <path class="ide-tree-selected" :d="`M0 ${TOP + 4 + selectedRow * ROW}h${TREE_WIDTH - 8}a4 4 0 0 1 4 4v${ROW - 8}a4 4 0 0 1 -4 4H0z`" />
        <text v-for="(row, i) in rows" :key="i" class="ide-text-small" :class="{ 'ide-text-dim': i !== selectedRow }" :x="TREE_WIDTH - 10" :y="TOP + 19.5 + i * ROW" text-anchor="end">{{ row.ms }} ms</text>
      </IdeHit>
      <line class="ide-line" :x1="TREE_WIDTH + .5" :y1="TOP" :x2="TREE_WIDTH + .5" :y2="HEIGHT" />

      <IdeChannels v-model:tab="tab" v-model:menu-open="channelsMenu" :x="TREE_WIDTH + 1" :y="TOP" :height="HEIGHT - TOP" :output="output" :messages="messages" :scope="`${run.name} ${only} ${picked}`" @open="picked = $event" />

      <IdeReport v-model:menu-open="reportMenu" :y="38" />
    </g>
  </IdeFrame>
</template>
