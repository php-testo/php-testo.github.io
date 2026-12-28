<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeWebView from './IdeWebView.vue'
import ReportHit from './ReportHit.vue'
import { LEVELS, STATUSES, type Status } from './run'
import sandbox from './sandbox.json'

/** The HTML report of Testo over a real run of `tests/Sandbox` from its repository. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

/** Only the page, without the tab of IDEA: the same report on the page of the VS Code extension. */
defineProps<{ bare?: boolean }>()

interface Failure {
  type: string
  message: string
  at: string
  /** The line of the code at `at`. */
  source?: string
  diff?: { op: string, text: string }[]
  trace?: [where: string, call: string][]
  causedBy?: Failure[]
}

interface Message { at: number, channel: string, level: string, content: string }

interface Test {
  case: string
  namespace: string
  name: string
  type: string
  status: Status
  /** Second of the run the test began at. */
  start: number
  seconds: number
  assertions: number
  at: string
  filter: string
  reason?: string
  failure?: Failure
  attempts?: { status: Status, seconds: number, kept: boolean, message?: string }[]
  sets?: { index: string, key: string, arguments: string[], status: Status, seconds: number }[]
  messages: Message[]
}

const tests = sandbox.tests as unknown as Test[]

const ICONS: Record<Status, string> = { passed: '✓', failed: '✕', error: '!', risky: '▲', flaky: '↻', skipped: '↷', cancelled: '⊘', aborted: '■' }
const STATUS_ORDER = Object.keys(STATUSES) as Status[]
// The report keeps green away from red for the colour-blind.
const BAR_ORDER: Status[] = ['passed', 'flaky', 'skipped', 'cancelled', 'aborted', 'risky', 'error', 'failed']

const titled = (status: Status) => status[0].toUpperCase() + status.slice(1)

function duration(seconds: number) {
  if (seconds >= 1) return `${seconds.toFixed(2)} s`
  if (seconds >= .001) return `${(seconds * 1000).toFixed(seconds >= .1 ? 0 : 1)} ms`
  return `${(seconds * 1e6).toFixed(0)} µs`
}

const share = (status: Status) => `${Math.round(sandbox.counts[status] / sandbox.total * 1000) / 10}%`
/** A data set is a test in the totals and a part of its test in the list. */
const listedWith = (status: Status) => tests.filter(t => t.status === status).length
const dataSets = sandbox.total - tests.length + tests.filter(t => t.sets).length

const PHASES = [
  { name: 'startup', seconds: sandbox.phases.startup, color: '#6da7ec', en: 'Testo loads its configuration and plugins.', ru: 'Testo загружает конфигурацию и плагины.' },
  { name: 'discovery', seconds: sandbox.phases.discovery, color: '#3987e5', en: 'Testo looks for tests.', ru: 'Testo ищет тесты.' },
  { name: 'tests', seconds: sandbox.phases.tests, color: '#256abf', en: 'The tests run.', ru: 'Выполняются тесты.' },
  { name: 'teardown', seconds: sandbox.phases.teardown, color: '#184f95', en: 'Testo finishes its work.', ru: 'Testo завершает работу.' },
]
const boost = `×${Math.round(sandbox.boost * 10) / 10}`

const HERO = [
  { label: 'Tests', value: sandbox.total, note: `${sandbox.total - dataSets} + ${dataSets} data sets` },
  { label: 'Wall clock', value: duration(sandbox.wall), note: `summed ${duration(sandbox.summed)}` },
  { label: 'Assertions', value: sandbox.assertions, note: `${Math.round(sandbox.assertions / sandbox.total * 10) / 10} per test` },
  { label: 'Suites', value: 1, note: `of ${sandbox.suites} configured` },
]

const slowest = [...tests].sort((a, b) => b.seconds - a.seconds).slice(0, 10)

const messages = tests.flatMap(test => test.messages.map(m => ({ ...m, test }))).sort((a, b) => a.at - b.at)

const TABS = [
  { name: 'Overview', count: undefined, en: 'The result of the run at a glance.', ru: 'Общий итог запуска.' },
  { name: 'Tests', count: tests.length, en: 'Every test with its error and output.', ru: 'Все тесты с ошибками и выводом.' },
  { name: 'Channels', count: messages.length, en: 'The output of the whole run in the order it appeared.', ru: 'Вывод всего запуска в том порядке, в котором он появлялся.' },
  { name: 'Timeline', count: undefined, en: 'When each test ran and which tests ran at the same time.', ru: 'Когда выполнялся каждый тест и какие тесты шли одновременно.' },
  { name: 'Benches', count: 0, disabled: true, en: 'The results of benchmarks. This run has none.', ru: 'Результаты бенчмарков. В этом запуске их нет.' },
  { name: 'Environment', count: undefined, disabled: true, en: 'The versions of PHP and Testo and the options of the run. Not shown in this picture.', ru: 'Версии PHP и Testo и параметры запуска. На этой картинке не показано.' },
] as const
type Tab = typeof TABS[number]['name']

const page = ref<HTMLElement>()
const tree = ref<HTMLElement>()
const lanes = ref<HTMLElement>()
const tab = ref<Tab>('Overview')

async function open(next: Tab) {
  tab.value = next
  await nextTick()
  page.value?.scrollTo(0, 0)
  if (next === 'Tests') revealPicked()
  // The tests that ran at the same time are the last ones, and they are what the timeline is for.
  if (next === 'Timeline') lanes.value!.scrollTop = lanes.value!.scrollHeight
}

// By hand: `scrollIntoView` would scroll the page of the site as well.
function revealPicked() {
  const row = tree.value?.querySelector<HTMLElement>('.is-on')
  if (row) tree.value!.scrollTop = row.offsetTop - tree.value!.clientHeight / 2
}

const only = reactive(new Set<Status>())
const listed = computed(() => tests.filter(t => !only.size || only.has(t.status)))
const cases = computed(() => [...new Set(listed.value.map(t => t.case))].map(name => ({ name, tests: listed.value.filter(t => t.case === name) })))
/** A group is as bad as the worst of its tests. */
const statusOf = (group: Test[]): Status => group.some(t => ['failed', 'error', 'aborted'].includes(t.status)) ? 'failed' : 'passed'

const picked = shallowRef(tests.find(t => t.name === 'failed')!)
const causes = computed(() => picked.value.failure ? [picked.value.failure, ...picked.value.failure.causedBy ?? []] : [])

function openTest(test: Test) {
  picked.value = test
  if (only.size && !only.has(test.status)) only.clear()
  open('Tests')
}

function openStatus(status: Status) {
  only.clear()
  only.add(status)
  picked.value = listed.value[0]
  open('Tests')
}

function toggleStatus(status: Status) {
  only.delete(status) || only.add(status)
  if (!listed.value.includes(picked.value)) picked.value = listed.value[0]
}

const channelOf = (name: string) => sandbox.channels.find(c => c.name === name)!
const channel = ref<string | null>(null)
const level = ref<string | null>(null)
const audible = computed(() => messages.filter(m => !level.value || LEVELS.indexOf(m.level) <= LEVELS.indexOf(level.value)))
const shown = computed(() => audible.value.filter(m => !channel.value || m.channel === channel.value))

/** Width of the names beside the timeline. */
const LABEL = 160
/** Seconds the timeline covers: the last tests end after the wall clock of the report, and need room for their bars. */
const SPAN = Math.max(sandbox.wall, ...tests.map(t => t.start + t.seconds)) * 1.01
const ZOOMS = [1, 2, 4, 8, 16]
const zoom = ref(1)
const timeline = [...tests].sort((a, b) => a.start - b.start)

const ticks = computed(() => {
  const step = [1, .5, .25, .1, .05][ZOOMS.indexOf(zoom.value)]
  return Array.from({ length: Math.floor(SPAN / step) + 1 }, (_, i) => ({ left: `${i * step / SPAN * 100}%`, text: `${(i * step).toFixed(step >= 1 ? 0 : step >= .1 ? 2 : 3)}s` }))
})

async function zoomTo(value: number) {
  const { scrollLeft, scrollWidth, clientWidth } = lanes.value!
  const middle = (scrollLeft + (clientWidth - LABEL) / 2) / (scrollWidth - LABEL)
  zoom.value = value
  await nextTick()
  // What was in the middle stays there.
  lanes.value!.scrollLeft = middle * (lanes.value!.scrollWidth - LABEL) - (clientWidth - LABEL) / 2
}

const statusHint = (status: Status) => ({ title: titled(status), text: tr(STATUSES[status].en, STATUSES[status].ru) })
</script>

<template>
  <IdeWebView :bare="bare" :height="500" :min-width="600" tab="HTML report" :tab-width="75" :label="tr('The HTML report of Testo', 'HTML-отчёт Testo')">
    <header class="rep-top">
      <div class="rep-run">
        <b>Testo</b> <span class="rep-version">v{{ sandbox.version }}</span>
        <span class="rep-verdict"><i class="is-failed">✕</i> Failed</span>
        <span class="rep-meta">
          <span>wall <b>{{ duration(sandbox.wall) }}</b></span>
          <span>tests <b>{{ sandbox.total }}</b></span>
          <span>assertions <b>{{ sandbox.assertions }}</b></span>
          <ReportHit passive class="rep-theme" :hint="{ title: 'theme', text: tr('Switches the report between light and dark. This picture follows the theme of the site.', 'Переключает тему отчёта. На этой картинке тема такая же, как на сайте.') }">theme</ReportHit>
        </span>
      </div>
      <nav class="rep-tabs">
        <ReportHit v-for="item in TABS" :key="item.name" :class="{ 'is-on': tab === item.name, 'is-disabled': 'disabled' in item }" :disabled="'disabled' in item" :hint="{ title: item.name, text: tr(item.en, item.ru) }" @press="open(item.name)">
          {{ item.name }} <span v-if="item.count !== undefined" class="is-muted">{{ item.count }}</span>
        </ReportHit>
      </nav>
    </header>

    <div ref="page" class="rep-page">
      <template v-if="tab === 'Overview'">
        <section class="rep-card rep-hero">
          <div>
            <small>Result</small>
            <span class="rep-verdict"><i class="is-failed">✕</i> Failed</span>
            <span>see the failures below</span>
          </div>
          <div v-for="cell in HERO" :key="cell.label">
            <small>{{ cell.label }}</small>
            <strong>{{ cell.value }}</strong>
            <span>{{ cell.note }}</span>
          </div>
        </section>

        <section class="rep-card">
          <div class="rep-title">Status breakdown <span>every case of the status enum, never reduced to pass/fail</span></div>
          <div class="rep-body">
            <div class="rep-bar">
              <ReportHit v-for="status in BAR_ORDER" :key="status" :class="`bg-${status}`" :style="{ flex: sandbox.counts[status] }" :aria-label="titled(status)" :hint="{ title: `${titled(status)}: ${sandbox.counts[status]}`, text: statusHint(status).text }" @press="openStatus(status)" />
            </div>
            <div class="rep-tiles">
              <ReportHit v-for="status in STATUS_ORDER" :key="status" class="rep-tile" :hint="{ title: titled(status), text: `${statusHint(status).text} ${tr('Click to see these tests.', 'Нажмите, чтобы увидеть эти тесты.')}` }" @press="openStatus(status)">
                <span><i :class="`is-${status}`">{{ ICONS[status] }}</i> {{ titled(status) }}</span>
                <strong>{{ sandbox.counts[status] }}</strong> <span class="is-muted">{{ share(status) }}</span>
              </ReportHit>
            </div>
          </div>
        </section>

        <section class="rep-card">
          <div class="rep-title">Run phases <span>wall-clock, not summed test time</span></div>
          <div class="rep-body">
            <div class="rep-bar">
              <ReportHit v-for="phase in PHASES" :key="phase.name" passive :style="{ flex: phase.seconds, background: phase.color }" :hint="{ title: `${phase.name} ${duration(phase.seconds)}`, text: tr(phase.en, phase.ru) }" />
            </div>
            <div class="rep-legend">
              <span v-for="phase in PHASES" :key="phase.name"><i class="rep-dot" :style="{ background: phase.color }" />{{ phase.name }} <b>{{ duration(phase.seconds) }}</b></span>
            </div>
            <div class="rep-legend is-split"><span>executing <b>{{ duration(sandbox.execution) }}</b></span> <span>pipeline overhead <b>{{ duration(sandbox.overhead) }}</b></span></div>
            <div class="rep-notice">The tests declared <b>{{ duration(sandbox.summed) }}</b> of work but ran in <b>{{ duration(sandbox.execution) }}</b> on the wall — a <b>{{ boost }}</b> speed-up from running them concurrently. Not an error.</div>
          </div>
        </section>

        <section class="rep-card">
          <div class="rep-title">Slowest tests <span>top 10 by duration</span></div>
          <div class="rep-body">
            <ReportHit v-for="test in slowest" :key="test.filter" class="rep-slow" @press="openTest(test)">
              <span><i :class="`is-${test.status}`">{{ ICONS[test.status] }}</i> {{ test.case }}::{{ test.name }}</span>
              <code>{{ duration(test.seconds) }}</code>
              <span class="rep-track"><span :class="`bg-${test.status}`" :style="{ width: `${test.seconds / slowest[0].seconds * 100}%` }" /></span>
            </ReportHit>
          </div>
        </section>
      </template>

      <template v-else-if="tab === 'Tests'">
        <section class="rep-card rep-filters">
          <span class="rep-search">Search tests, files, failure messages…</span>
          <ReportHit v-for="status in STATUS_ORDER" :key="status" class="rep-chip" :class="{ 'is-on': only.has(status) }" :on="only.has(status)" :hint="statusHint(status)" @press="toggleStatus(status)">
            <i :class="`is-${status}`">{{ ICONS[status] }}</i> {{ titled(status) }} <span class="is-muted">{{ listedWith(status) }}</span>
          </ReportHit>
          <span class="rep-count">{{ listed.length }} of {{ tests.length }}</span>
        </section>

        <div class="rep-panes">
          <section ref="tree" class="rep-card rep-tree">
            <div class="rep-node"><i :class="`is-${statusOf(listed)}`">{{ ICONS[statusOf(listed)] }}</i> <b>sandbox</b> <code>{{ listed.length }}</code></div>
            <template v-for="group in cases" :key="group.name">
              <div class="rep-node is-case"><i :class="`is-${statusOf(group.tests)}`">{{ ICONS[statusOf(group.tests)] }}</i> <span>{{ group.name }}</span> <code>{{ group.tests.length }}</code></div>
              <ReportHit v-for="test in group.tests" :key="test.filter" class="rep-node is-test" :class="{ 'is-on': picked === test }" :on="picked === test" @press="picked = test">
                <i :class="`is-${test.status}`">{{ ICONS[test.status] }}</i> <span>{{ test.name }}</span>
                <b v-if="test.type !== 'test'" class="rep-pill">{{ test.type }}</b>
                <b v-if="test.sets" class="rep-pill">{{ test.sets.length }} sets</b>
                <b v-if="test.attempts" class="rep-pill">{{ test.attempts.length }} attempts</b>
                <code>{{ duration(test.seconds) }}</code>
              </ReportHit>
            </template>
          </section>

          <section :key="picked.filter" class="rep-card rep-detail">
            <div class="rep-section">
              <code class="is-muted">sandbox › {{ picked.namespace }}</code>
              <div class="rep-name"><i :class="`is-${picked.status}`">{{ ICONS[picked.status] }}</i> {{ picked.name }}</div>
              <div class="rep-facts">
                <b>{{ titled(picked.status) }}</b>
                <span>duration <b>{{ duration(picked.seconds) }}</b></span>
                <span>started at <b>+{{ duration(picked.start) }}</b></span>
                <span>assertions <b>{{ picked.assertions }}</b></span>
              </div>
              <div class="rep-facts">{{ picked.at }}</div>
              <ReportHit passive class="rep-filter" :hint="{ title: '--filter', text: tr('Pass this option to Testo to run only this test.', 'С этим параметром Testo запустит только этот тест.') }">--filter={{ picked.filter }}</ReportHit>
            </div>

            <div v-if="picked.reason" class="rep-section">
              <small>Reason</small>
              <div class="rep-notice is-warning">{{ picked.reason }}</div>
            </div>

            <div v-if="causes.length" class="rep-section">
              <small>Failure</small>
              <template v-for="(failure, i) in causes" :key="i">
                <div v-if="i === 1" class="rep-fold">▾ Caused by ({{ causes.length - 1 }})</div>
                <div class="rep-failure">
                  <code class="is-failed">{{ failure.type }}</code>
                  <div>{{ failure.message }}</div>
                  <code>{{ failure.at }}</code>
                  <code v-if="failure.source" class="rep-source">{{ failure.at.split(':').at(-1) }} │ {{ failure.source }}</code>
                </div>
                <div v-if="failure.diff" class="rep-diff">
                  <ReportHit v-for="(line, j) in failure.diff" :key="j" passive :class="`is-${line.op}`" :hint="{ title: line.text, text: line.op === 'del' ? tr('The expected value.', 'Ожидаемое значение.') : line.op === 'add' ? tr('The value the test got.', 'Значение, которое получил тест.') : undefined }">{{ line.text }}</ReportHit>
                </div>
              </template>
              <template v-if="causes[0].trace">
                <div class="rep-fold">▾ Stack trace ({{ causes[0].trace.length }} frames)</div>
                <code v-for="([where, call], i) in causes[0].trace" :key="i" class="rep-frame"><span class="is-muted">#{{ i }}</span> {{ where }} <b>{{ call }}</b></code>
              </template>
            </div>

            <div v-if="picked.attempts" class="rep-section">
              <small>Attempts</small>
              <div v-for="(attempt, i) in picked.attempts" :key="i" class="rep-attempt" :class="{ 'is-kept': attempt.kept }">
                <div><i :class="`is-${attempt.status}`">{{ ICONS[attempt.status] }}</i> Attempt {{ i + 1 }} <b class="rep-pill">{{ attempt.kept ? 'kept' : 'discarded' }}</b> <code>{{ duration(attempt.seconds) }}</code></div>
                <div v-if="attempt.message" class="is-muted">{{ attempt.message }}</div>
              </div>
            </div>

            <div v-if="picked.sets" class="rep-section">
              <small>Data sets {{ picked.sets.length }}</small>
              <div v-for="set in picked.sets" :key="set.index" class="rep-set">
                <ReportHit passive class="is-muted" :hint="{ title: set.index, text: tr('The number of the data provider and of the data set in it.', 'Номер провайдера данных и номер набора в нём.') }">{{ set.index }}</ReportHit>
                <i :class="`is-${set.status}`" :title="titled(set.status)">{{ ICONS[set.status] }}</i>
                <span>{{ set.arguments.join(', ') || set.key }}</span>
                <code>{{ duration(set.seconds) }}</code>
              </div>
            </div>

            <div class="rep-section">
              <small>Channel output</small>
              <div v-if="!picked.messages.length" class="is-muted">No output recorded.</div>
              <div v-for="(message, i) in picked.messages" :key="i" class="rep-message">
                <div><span class="is-muted">+{{ message.at.toFixed(3) }}</span> <i class="rep-swatch" :style="{ background: channelOf(message.channel).color }" /> {{ message.channel }} <span class="rep-level" :class="`is-${message.level}`">{{ message.level }}</span></div>
                <pre>{{ message.content }}</pre>
              </div>
            </div>
          </section>
        </div>
      </template>

      <template v-else-if="tab === 'Channels'">
        <section class="rep-card rep-filters">
          <ReportHit v-for="name in LEVELS" :key="name" class="rep-chip" :class="{ 'is-on': level === name }" :on="level === name" :hint="{ title: `${name} +`, text: tr('Leaves the messages of this level and the more severe ones.', 'Оставляет сообщения этого уровня и более важные.') }" @press="level = level === name ? null : name">{{ name }} +</ReportHit>
          <span class="rep-count">{{ shown.length }} of {{ messages.length }}</span>
        </section>
        <div class="rep-panes is-channels">
          <section class="rep-card rep-tree">
            <ReportHit class="rep-node" :class="{ 'is-on': !channel }" :on="!channel" :hint="{ title: 'merged view', text: tr('The messages of every channel together.', 'Сообщения всех каналов вместе.') }" @press="channel = null"><i>≡</i> <span>merged view</span> <code>{{ messages.length }}</code></ReportHit>
            <ReportHit v-for="item in sandbox.channels" :key="item.name" class="rep-node" :class="{ 'is-on': channel === item.name }" :on="channel === item.name" @press="channel = item.name">
              <i class="rep-swatch" :style="{ background: item.color }" /> <i :style="{ color: item.color }">{{ item.icon }}</i> <span>{{ item.name }}</span> <code>{{ messages.filter(m => m.channel === item.name).length }}</code>
            </ReportHit>
          </section>
          <section class="rep-card">
            <div class="rep-title">{{ channel ?? 'Merged output' }} <span>time is relative to the run start</span></div>
            <div :key="channel ?? ''" class="rep-body">
              <div v-if="!shown.length" class="is-muted">No messages match the filter.</div>
              <div v-for="(message, i) in shown" :key="i" class="rep-message">
                <div>
                  <span class="is-muted">+{{ message.at.toFixed(3) }}</span> <i class="rep-swatch" :style="{ background: channelOf(message.channel).color }" /> {{ message.channel }} <span class="rep-level" :class="`is-${message.level}`">{{ message.level }}</span>
                  <ReportHit class="rep-from" :hint="{ title: `${message.test.case}::${message.test.name}`, text: tr('Click to open the test that wrote this message.', 'Нажмите, чтобы открыть тест, который записал это сообщение.') }" @press="openTest(message.test)">← {{ message.test.name }}</ReportHit>
                </div>
                <pre>{{ message.content }}</pre>
              </div>
            </div>
          </section>
        </div>
      </template>

      <section v-else class="rep-card">
        <div class="rep-title">Timeline <span>bars are positioned by start time; overlaps are concurrency</span></div>
        <div class="rep-body">
          <div class="rep-zoom">
            <span class="is-muted">Zoom</span>
            <ReportHit v-for="value in ZOOMS" :key="value" class="rep-chip" :class="{ 'is-on': zoom === value }" :on="zoom === value" @press="zoomTo(value)">{{ value }}×</ReportHit>
          </div>
          <div ref="lanes" class="rep-timeline">
            <div :style="{ width: `calc(${LABEL}px + (100% - ${LABEL}px) * ${zoom})` }">
              <div class="rep-axis"><div><span v-for="tick in ticks" :key="tick.text" :style="{ left: tick.left }">{{ tick.text }}</span></div></div>
              <div v-for="test in timeline" :key="test.filter" class="rep-lane">
                <ReportHit class="rep-lane-name" @press="openTest(test)"><i :class="`is-${test.status}`">{{ ICONS[test.status] }}</i> {{ test.name }}</ReportHit>
                <div>
                  <ReportHit :class="`bg-${test.status}`" :aria-label="test.name" :style="{ left: `${test.start / SPAN * 100}%`, width: `${Math.max(test.seconds / SPAN * 100, .4)}%` }" :hint="{ title: `${test.name} — ${titled(test.status)}, ${duration(test.seconds)} at +${duration(test.start)}`, text: tr('Click to open the test.', 'Нажмите, чтобы открыть тест.') }" @press="openTest(test)" />
                </div>
              </div>
            </div>
          </div>
          <div class="rep-notice">Wall clock <b>{{ duration(sandbox.wall) }}</b>, summed test time <b>{{ duration(sandbox.summed) }}</b>. The excess is overlap, not double counting.</div>
        </div>
      </section>
    </div>
  </IdeWebView>
</template>
