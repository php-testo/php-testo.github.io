<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeChannels from './IdeChannels.vue'
import IdeCounters from './IdeCounters.vue'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeReport from './IdeReport.vue'
import { assertionsIn, nameOf, type Card, type Line, type Status, type Timings } from './run'
import { FAILED, SUCCESS, type Test } from './tests'

/** The run panel without its tree: every status has a test to show, and every test shows its channels. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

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
    tests: SUCCESS,
  },
  {
    name: 'Failed',
    x: 159,
    width: 38,
    verdict: 'failure',
    timings: { startup: .3, tests: .46, post: .2 },
    tests: FAILED,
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

const countersEnd = ref(0)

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
      <IdeCounters class="ide-statuses-counters" :only="only" :y="38" :statuses="statuses" :total="run.tests.length" :timings="timings" :assertions="assertionCount" :verdict="run.verdict" @end="countersEnd = $event" @update:only="show" @click="picked = null" />
      <line class="ide-line" :y1="TOP - .5" x2="100%" :y2="TOP - .5" />

      <IdeHit :x="0" :y="TOP" :width="TREE_WIDTH" :height="HEIGHT - TOP" :radius="0" :hint="{ title: 'Test Results', text: tr('The tree of tests is here. The picture shows only its edge.', 'Здесь находится дерево тестов. На картинке виден только его край.') }" passive>
        <!-- Cut by the edge of the picture, so only its right corners are round -->
        <path class="ide-tree-selected" :d="`M0 ${TOP + 4 + selectedRow * ROW}h${TREE_WIDTH - 8}a4 4 0 0 1 4 4v${ROW - 8}a4 4 0 0 1 -4 4H0z`" />
        <text v-for="(row, i) in rows" :key="i" class="ide-text-small" :class="{ 'ide-text-dim': i !== selectedRow }" :x="TREE_WIDTH - 10" :y="TOP + 19.5 + i * ROW" text-anchor="end">{{ row.ms }} ms</text>
      </IdeHit>
      <line class="ide-line" :x1="TREE_WIDTH + .5" :y1="TOP" :x2="TREE_WIDTH + .5" :y2="HEIGHT" />

      <IdeChannels v-model:tab="tab" v-model:menu-open="channelsMenu" :x="TREE_WIDTH + 1" :y="TOP" :height="HEIGHT - TOP" :output="output" :messages="messages" :scope="`${run.name} ${only} ${picked}`" @open="picked = $event" />

      <g class="ide-statuses-counters">
        <IdeReport v-model:menu-open="reportMenu" :y="38" :left="countersEnd" />
      </g>
    </g>
  </IdeFrame>
</template>
