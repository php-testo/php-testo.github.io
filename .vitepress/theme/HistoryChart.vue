<script setup lang="ts">
/**
 * One value across the published runs: oldest run on the left, one line per series. The open run is marked; a click
 * on a point or a date opens that run.
 */
export interface HistoryChartData {
  W: number
  H: number
  L: number
  R: number
  T: number
  B: number
  ticks: { y: number, label: string }[]
  columns: { x: number, index: number, label: string, active: boolean }[]
  lines: {
    id: string
    label: string
    color: string
    dashed: boolean
    points: { x: number, y: number, index: number, text: string }[]
  }[]
}

defineProps<{ chart: HistoryChartData, title: string, hint: string, active: number }>()
defineEmits<{ select: [index: number] }>()
</script>

<template>
  <div class="history">
    <p class="hint">{{ hint }}</p>
    <svg class="chart" :viewBox="`0 0 ${chart.W} ${chart.H}`" role="img" :aria-label="title">
      <g v-for="tick in chart.ticks" :key="tick.y">
        <line :x1="chart.L" :x2="chart.W - chart.R" :y1="tick.y" :y2="tick.y" class="grid" />
        <text :x="chart.L - 6" :y="tick.y + 4" text-anchor="end" class="axis">{{ tick.label }}</text>
      </g>
      <g v-for="col in chart.columns" :key="col.index" class="column" @click="$emit('select', col.index)">
        <line :x1="col.x" :x2="col.x" :y1="chart.T" :y2="chart.H - chart.B" :class="col.active ? 'cursor' : 'grid'" />
        <text :x="col.x" :y="chart.H - chart.B + 18" text-anchor="middle" class="axis" :class="{ strong: col.active }">{{ col.label }}</text>
      </g>
      <g v-for="line in chart.lines" :key="line.id">
        <polyline
          :points="line.points.map(p => `${p.x},${p.y}`).join(' ')"
          fill="none"
          stroke-width="2"
          :stroke-dasharray="line.dashed ? '6 4' : undefined"
          :style="{ stroke: line.color }"
        />
        <circle
          v-for="p in line.points"
          :key="p.index"
          :cx="p.x"
          :cy="p.y"
          :r="p.index === active ? 5 : 3.5"
          :style="{ fill: line.color }"
          class="point"
          @click="$emit('select', p.index)"
        ><title>{{ p.text }}</title></circle>
      </g>
    </svg>
    <div class="legend">
      <span v-for="line in chart.lines" :key="line.id">
        <span class="dot" :class="{ dashed: line.dashed }" :style="{ background: line.color }" /> {{ line.label }}
      </span>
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

.chart {
  width: 100%;
  height: auto;
}

.chart .grid {
  stroke: var(--vp-c-divider);
}

.chart .cursor {
  stroke: var(--vp-c-brand-1);
  stroke-dasharray: 4 3;
}

.chart .axis {
  fill: var(--vp-c-text-2);
  font-size: 11px;
}

.chart .axis.strong {
  fill: var(--vp-c-text-1);
  font-weight: 600;
}

.chart .column,
.chart .point {
  cursor: pointer;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  font-size: 14px;
}

.dot {
  display: inline-block;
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
