<script setup lang="ts">
/**
 * One value across the published runs: oldest run on the left, one line per series. Hovering the plot shows the
 * values of the nearest run, hovering a line or its legend item highlights it, a click on the legend hides a line
 * and rescales the rest. A click on the plot opens the hovered run.
 */
import { computed, ref } from 'vue'

export interface HistoryChartData {
  /** Runs, oldest first; `index` is the run's position in the list of all runs. */
  columns: { index: number, label: string, date: string }[]
  /** One value per column, null where the series has none. */
  lines: { id: string, label: string, color: string, dashed: boolean, values: (number | null)[] }[]
  format: (v: number) => string
}

const props = defineProps<{ chart: HistoryChartData, title: string, hint: string, active: number }>()
const emit = defineEmits<{ select: [index: number] }>()

const W = 720, H = 240, L = 64, R = 12, T = 12, B = 36

const hidden = ref<string[]>([])
const hoverLine = ref<string | null>(null)
const hoverColumn = ref<number | null>(null)

const visible = computed(() => props.chart.lines.filter(l => !hidden.value.includes(l.id)))

const scale = computed(() => {
  const values = visible.value.flatMap(l => l.values.filter((v): v is number => v !== null))
  if (values.length === 0) return { lo: 0, hi: 1 }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = max === min ? Math.abs(max) * 0.1 || 1 : (max - min) * 0.08
  return { lo: min - pad, hi: max + pad }
})

const step = computed(() => (W - L - R) / Math.max(props.chart.columns.length - 1, 1))
const x = (n: number) => L + n * step.value
const y = (v: number) => T + (1 - (v - scale.value.lo) / (scale.value.hi - scale.value.lo)) * (H - T - B)

const ticks = computed(() => Array.from({ length: 5 }, (_, k) => {
  const v = scale.value.lo + ((scale.value.hi - scale.value.lo) * k) / 4
  return { y: y(v), label: props.chart.format(v) }
}))

// The highlighted line is drawn last, on top of the others.
const lines = computed(() => visible.value
  .map(l => ({
    ...l,
    points: l.values
      .map((v, n) => (v === null ? null : { n, x: x(n), y: y(v), index: props.chart.columns[n].index }))
      .filter((p): p is { n: number, x: number, y: number, index: number } => p !== null),
  }))
  .sort((a, b) => Number(a.id === hoverLine.value) - Number(b.id === hoverLine.value)))

const tooltip = computed(() => {
  const n = hoverColumn.value
  if (n === null) return null
  const rows = visible.value
    .filter(l => l.values[n] !== null)
    .map(l => ({ id: l.id, label: l.label, color: l.color, dashed: l.dashed, value: l.values[n]! }))
    .sort((a, b) => b.value - a.value)
  const at = x(n) / W
  return { date: props.chart.columns[n].date, rows, left: `${at * 100}%`, flip: at > 0.6 }
})

function onMove(event: MouseEvent) {
  const box = (event.currentTarget as SVGSVGElement).getBoundingClientRect()
  const vx = ((event.clientX - box.left) / box.width) * W
  const n = Math.round((vx - L) / step.value)
  hoverColumn.value = Math.min(Math.max(n, 0), props.chart.columns.length - 1)
}

function onLeave() {
  hoverColumn.value = null
  hoverLine.value = null
}

function onClick() {
  hoverColumn.value === null || emit('select', props.chart.columns[hoverColumn.value].index)
}

function toggle(id: string) {
  hidden.value = hidden.value.includes(id) ? hidden.value.filter(h => h !== id) : [...hidden.value, id]
  // Hiding every line would leave an empty plot.
  if (hidden.value.length === props.chart.lines.length) hidden.value = []
}

const dim = (id: string) => hoverLine.value !== null && hoverLine.value !== id
</script>

<template>
  <div class="history">
    <p class="hint">{{ hint }}</p>
    <div class="plot">
      <svg
        class="chart"
        :viewBox="`0 0 ${W} ${H}`"
        role="img"
        :aria-label="title"
        @mousemove="onMove"
        @mouseleave="onLeave"
        @click="onClick"
      >
        <g v-for="tick in ticks" :key="tick.label + tick.y">
          <line :x1="L" :x2="W - R" :y1="tick.y" :y2="tick.y" class="grid" />
          <text :x="L - 6" :y="tick.y + 4" text-anchor="end" class="axis">{{ tick.label }}</text>
        </g>
        <g v-for="(col, n) in chart.columns" :key="col.index">
          <line :x1="x(n)" :x2="x(n)" :y1="T" :y2="H - B" :class="col.index === active ? 'cursor' : 'grid'" />
          <text :x="x(n)" :y="H - B + 18" text-anchor="middle" class="axis" :class="{ strong: col.index === active || n === hoverColumn }">{{ col.label }}</text>
        </g>
        <line v-if="hoverColumn !== null" :x1="x(hoverColumn)" :x2="x(hoverColumn)" :y1="T" :y2="H - B" class="hover" />
        <g
          v-for="line in lines"
          :key="line.id"
          class="series"
          :class="{ dim: dim(line.id), lit: hoverLine === line.id }"
          @mouseenter="hoverLine = line.id"
          @mouseleave="hoverLine = null"
        >
          <polyline :points="line.points.map(p => `${p.x},${p.y}`).join(' ')" class="hit" />
          <polyline
            :points="line.points.map(p => `${p.x},${p.y}`).join(' ')"
            class="stroke"
            :stroke-dasharray="line.dashed ? '6 4' : undefined"
            :style="{ stroke: line.color }"
          />
          <circle
            v-for="p in line.points"
            :key="p.index"
            :cx="p.x"
            :cy="p.y"
            :r="p.n === hoverColumn ? 5.5 : p.index === active ? 5 : 3.5"
            :style="{ fill: line.color }"
          />
        </g>
      </svg>
      <div v-if="tooltip" class="tip" :class="{ flip: tooltip.flip }" :style="{ left: tooltip.left }">
        <div class="tip-date">{{ tooltip.date }}</div>
        <div
          v-for="row in tooltip.rows"
          :key="row.id"
          class="tip-row"
          :class="{ lit: hoverLine === row.id, dim: dim(row.id) }"
        >
          <span class="dot" :class="{ dashed: row.dashed }" :style="{ background: row.color }" />
          <span class="tip-label">{{ row.label }}</span>
          <span class="tip-value">{{ chart.format(row.value) }}</span>
        </div>
      </div>
    </div>
    <div class="legend">
      <button
        v-for="line in chart.lines"
        :key="line.id"
        type="button"
        class="legend-item"
        :class="{ off: hidden.includes(line.id), dim: dim(line.id) }"
        :aria-pressed="!hidden.includes(line.id)"
        @mouseenter="hidden.includes(line.id) || (hoverLine = line.id)"
        @mouseleave="hoverLine = null"
        @click="toggle(line.id)"
      >
        <span class="dot" :class="{ dashed: line.dashed }" :style="{ background: line.color }" /> {{ line.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.history {
  max-width: 960px;
  margin-top: 16px;
  padding: 4px 16px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.hint {
  color: var(--vp-c-text-2);
  font-size: 14px;
}

.plot {
  position: relative;
}

.chart {
  display: block;
  width: 100%;
  height: auto;
  cursor: pointer;
}

.chart .grid {
  stroke: var(--vp-c-divider);
}

.chart .cursor {
  stroke: var(--vp-c-brand-1);
  stroke-dasharray: 4 3;
}

.chart .hover {
  stroke: var(--vp-c-text-3);
  pointer-events: none;
}

.chart .axis {
  fill: var(--vp-c-text-2);
  font-size: 11px;
}

.chart .axis.strong {
  fill: var(--vp-c-text-1);
  font-weight: 600;
}

.series {
  transition: opacity 0.15s;
}

.series.dim {
  opacity: 0.15;
}

.series .hit {
  fill: none;
  stroke: transparent;
  stroke-width: 12;
}

.series .stroke {
  fill: none;
  stroke-width: 2;
  transition: stroke-width 0.15s;
}

.series.lit .stroke {
  stroke-width: 3.5;
}

.series circle {
  transition: r 0.1s;
}

.tip {
  position: absolute;
  top: 8px;
  transform: translateX(12px);
  min-width: 180px;
  padding: 8px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-elv);
  box-shadow: var(--vp-shadow-2);
  font-size: 13px;
  line-height: 1.6;
  pointer-events: none;
  z-index: 1;
}

.tip.flip {
  transform: translateX(calc(-100% - 12px));
}

.tip-date {
  margin-bottom: 2px;
  color: var(--vp-c-text-2);
}

.tip-row {
  display: flex;
  align-items: center;
  gap: 6px;
  transition: opacity 0.15s;
}

.tip-row.dim {
  opacity: 0.4;
}

.tip-row.lit {
  font-weight: 600;
}

.tip-label {
  flex: 1;
}

.tip-value {
  font-variant-numeric: tabular-nums;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 4px;
}

.legend-item {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 14px;
  color: var(--vp-c-text-1);
  transition: opacity 0.15s, background-color 0.15s;
}

.legend-item:hover {
  background: var(--vp-c-default-soft);
}

.legend-item.dim {
  opacity: 0.5;
}

.legend-item.off {
  opacity: 0.4;
  text-decoration: line-through;
}

.dot {
  display: inline-block;
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
}

.dot.dashed {
  width: 14px;
  height: 0;
  border-radius: 0;
  border-top: 2px dashed var(--vp-c-text-3);
  background: none !important;
  vertical-align: middle;
}
</style>
