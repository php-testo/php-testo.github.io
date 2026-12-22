<script setup lang="ts">
import { computed, watch } from 'vue'
import { useData } from 'vitepress'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import { STATUSES, totalOf, type Status, type Timings } from './run'

/** How many tests have ended with each status; a click narrows the panel to one of them. */
const props = defineProps<{
  y: number
  statuses: Status[]
  total: number
  timings: Timings
  /** Null before the first test reports. */
  assertions: number | null
  running?: boolean
  /** Icon of the whole run, once it is over. */
  verdict: string
}>()

const only = defineModel<Status | null>('only', { required: true })

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const LEFT = 6
const DIGIT = 8
const RING = 2 * Math.PI * 7
const ELAPSED_WIDTH = 82

const totalWidth = computed(() => 81 + (String(props.total).length + String(props.statuses.length).length - 2) * DIGIT)

const cells = computed(() => {
  let x = LEFT + totalWidth.value
  const counters = (Object.keys(STATUSES) as Status[])
    .map(status => ({ status, count: props.statuses.filter(s => s === status).length }))
    .filter(({ count }) => count)
    .map(({ status, count }) => {
      const cell = { status, count, x, width: STATUSES[status].width + (String(count).length - 1) * DIGIT }
      x += cell.width
      return cell
    })
  return { counters, elapsedX: x }
})

/** Where the counters end: the rest of the toolbar follows them. */
const emit = defineEmits<{ end: [x: number] }>()
watch(() => cells.value.elapsedX + ELAPSED_WIDTH, x => emit('end', x), { immediate: true })

const seconds = (value: number) => `${value.toFixed(2)} sec`
const elapsed = computed(() => seconds(totalOf(props.timings)))

const totalHint = computed(() => ({
  title: `${props.statuses.length} of ${props.total} tests finished${props.assertions === null ? '' : `, ${props.assertions} assertions`}. Click to show the whole tree`,
  text: props.running ? undefined : {
    success: tr('The green check: no test failed.', 'Зелёная галка: ни один тест не упал.'),
    failure: tr('The red cross: some tests failed.', 'Красный крест: есть упавшие тесты.'),
    successCancelled: tr('The grey check: the run was stopped, and no test had failed by then.', 'Серая галка: запуск прервали, но до этого ни один тест не упал.'),
    failureCancelled: tr('The grey cross: the run was stopped, and some tests had already failed.', 'Серый крест: запуск прервали, и к этому моменту уже были упавшие тесты.'),
  }[props.verdict],
}))

// The share by which the summed time has to differ from the wall clock before the plugin mentions it.
const BAND = 1.05

const elapsedHint = computed(() => {
  const { startup, tests, summed, post } = props.timings
  const boost = tests && summed ? summed / tests : null
  const rows = [{ label: 'Total', value: elapsed.value, bold: true }]
  const add = (label: string, value: string, bold = false) => rows.push({ label, value, bold })
  if (startup) add('Startup', seconds(startup))
  if (tests) add('Tests', seconds(tests))
  if (summed && (boost === null || boost >= BAND || boost <= 1 / BAND)) add('Tests, summed', seconds(summed))
  if (boost !== null && boost >= BAND) add('Concurrency boost', `≥${boost.toFixed(1)}x`, true)
  if (post) add('Post-processing', seconds(post))
  return {
    title: `Total ${elapsed.value}`,
    rows,
    text: boost !== null && boost >= BAND
      ? tr('The tests ran concurrently: their durations add up to more than the time they took.', 'Тесты шли параллельно: сумма их длительностей больше времени, за которое они выполнились.')
      : undefined,
  }
})
</script>

<template>
  <g>
    <IdeHit
      :x="LEFT"
      :y="y"
      :width="totalWidth"
      :height="21"
      :hint="totalHint"
      @press="only = null"
    >
      <g v-if="running" :transform="`rotate(-90 19 ${y + 10.5})`">
        <circle class="ide-ring" cx="19" :cy="y + 10.5" r="7" />
        <circle class="ide-ring is-progress" cx="19" :cy="y + 10.5" r="7" :stroke-dasharray="`${RING * statuses.length / total} ${RING}`" />
      </g>
      <IdeIcon v-else :name="verdict" :x="19" :y="y + 10.5" />
      <text x="31" :y="y + 15">{{ statuses.length }}/{{ total }} total</text>
    </IdeHit>
    <IdeHit
      v-for="cell in cells.counters"
      :key="cell.status"
      :x="cell.x"
      :y="y"
      :width="cell.width"
      :height="21"
      :hint="{ title: `Click to show only ${cell.status} tests`, text: tr(STATUSES[cell.status].en, STATUSES[cell.status].ru) }"
      :on="only === cell.status"
      @press="only = only === cell.status ? null : cell.status"
    >
      <IdeIcon :name="cell.status" :x="cell.x + 13" :y="y + 10.5" />
      <text :x="cell.x + 25" :y="y + 15">{{ cell.count }} {{ cell.status }}</text>
    </IdeHit>
    <IdeHit
      :x="cells.elapsedX"
      :y="y"
      :width="ELAPSED_WIDTH"
      :height="21"
      :hint="elapsedHint"
      passive
    >
      <IdeIcon name="history" :x="cells.elapsedX + 13" :y="y + 10.5" />
      <text :x="cells.elapsedX + 25" :y="y + 15">{{ elapsed }}</text>
    </IdeHit>
  </g>
</template>
