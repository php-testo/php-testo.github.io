<script setup lang="ts">
import { computed } from 'vue'
import VsIcon from './VsIcon.vue'
import { leaves, STATUS_ICON, STATUS_ORDER, worst, type Case, type Leaf, type Status } from './tests'

/** The Tests view of the Testo sidebar: its toolbar, the counters that filter, and the tree of the run. */
const props = defineProps<{
  cases: Case[]
  /** After the view's name, as a replayed run names its file. */
  note?: string
  /** Tests still running; empty when the run is over. */
  pending: string[]
}>()
const selected = defineModel<string | null>('selected', { default: null })
const only = defineModel<Status | null>('only', { default: null })
const emit = defineEmits<{ run: [] }>()

const all = computed(() => leaves(props.cases))
const finished = computed(() => all.value.filter(t => !props.pending.includes(t.id)))
const running = computed(() => props.pending.length > 0)
const counts = computed(() => STATUS_ORDER
  .map(status => ({ status, n: finished.value.filter(t => t.status === status).length }))
  .filter(c => c.n > 0))
const seconds = computed(() => (all.value.reduce((ms, t) => ms + t.ms, 0) / 1000 + 1.21).toFixed(2))

interface Row {
  key: string
  depth: number
  label: string
  note?: string
  status: Status | 'running'
  ms: number
}

const shown = (t: Leaf) => !only.value || (t.status === only.value && !props.pending.includes(t.id))
const statusOf = (tests: Leaf[]): Status | 'running' => tests.some(t => props.pending.includes(t.id)) ? 'running' : worst(tests.map(t => t.status))
const sum = (tests: Leaf[]) => tests.reduce((ms, t) => ms + t.ms, 0)

const rows = computed<Row[]>(() => {
  const out: Row[] = [
    { key: 'root', depth: 0, label: 'Test Results', status: statusOf(all.value), ms: sum(all.value) },
    { key: 'suite', depth: 1, label: 'Unit', status: statusOf(all.value), ms: sum(all.value) },
  ]
  for (const c of props.cases) {
    const inCase = c.tests.flatMap(t => t.sets ?? [t])
    if (!inCase.some(shown)) continue
    out.push({ key: `case:${c.name}`, depth: 2, label: c.name, note: '[test]', status: statusOf(inCase), ms: sum(inCase) })
    for (const t of c.tests) {
      const mine = t.sets ?? [t]
      if (!mine.some(shown)) continue
      out.push({ key: t.id, depth: 3, label: t.name, status: statusOf(mine), ms: sum(mine) })
      for (const s of t.sets ?? []) {
        if (shown(s)) out.push({ key: s.id, depth: 4, label: s.name, status: statusOf([s]), ms: s.ms })
      }
    }
  }
  return out
})

function press(status: Status | null) {
  only.value = only.value === status ? null : status
  selected.value = null
}

const iconOf = (status: Row['status']) => status === 'running' ? { icon: 'loading', cls: 'vsc-spin' } : STATUS_ICON[status]
</script>

<template>
  <div class="vsc-section">
    <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Tests</span>
    <span v-if="note" class="vsc-section-note">{{ note }}</span>
    <span class="vsc-tools">
      <span class="vsc-tool"><VsIcon name="expand-all" /></span>
      <span class="vsc-tool"><VsIcon name="collapse-all" /></span>
      <span class="vsc-tool"><VsIcon name="more" /></span>
    </span>
  </div>
  <div class="vsc-toolbar">
    <button class="vsc-tool" :class="{ 'vsc-pulse': !running && !only && selected === null }" :disabled="running" data-tip="Run All Tests" aria-label="Run All Tests" @click="emit('run')"><VsIcon name="run-all" /></button>
    <span class="vsc-tool vsc-tool-arrow"><VsIcon name="chevron-down" :size="12" /></span>
    <button class="vsc-tool" :disabled="running" data-tip="Rerun" aria-label="Rerun" @click="emit('run')"><VsIcon name="rerun" /></button>
    <span class="vsc-tool vsc-tool-arrow"><VsIcon name="chevron-down" :size="12" /></span>
    <span class="vsc-tool"><VsIcon name="debug" /></span>
    <button class="vsc-tool" :disabled="!running" aria-label="Stop"><VsIcon name="stop" /></button>
    <span class="vsc-tool"><VsIcon name="refresh" /></span>
    <span class="vsc-tool"><VsIcon name="beaker" /></span>
  </div>
  <div class="vsc-counters">
    <button class="vsc-counter" :title="`${finished.length} of ${all.length} tests finished. Click to show the whole tree`" @click="press(null)">
      <VsIcon :name="running ? 'loading' : STATUS_ICON[worst(all.map(t => t.status))].icon" :class="running ? 'vsc-spin' : STATUS_ICON[worst(all.map(t => t.status))].cls" />
      {{ finished.length }}/{{ all.length }} total
    </button>
    <button v-for="c in counts" :key="c.status" class="vsc-counter" :class="{ 'is-on': only === c.status }" :aria-pressed="only === c.status" @click="press(c.status)">
      <VsIcon :name="STATUS_ICON[c.status].icon" :class="STATUS_ICON[c.status].cls" />{{ c.n }} {{ c.status }}
    </button>
    <span v-if="!running" class="vsc-counter is-plain">{{ seconds }} sec</span>
    <span class="vsc-counter is-plain vsc-report"><VsIcon name="report" class="vsc-link" />HTML report<VsIcon name="chevron-down" :size="12" /></span>
  </div>
  <div class="vsc-scroll" role="tree">
    <div
      v-for="row in rows"
      :key="row.key"
      class="vsc-row"
      :class="{ 'is-selected': selected === row.key }"
      :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
      role="treeitem"
      @click="selected = row.key === 'root' ? null : row.key"
    >
      <span class="vsc-twisty"><VsIcon v-if="row.depth < 3 || cases.some(c => c.tests.some(t => t.id === row.key && t.sets))" name="chevron-down" /></span>
      <VsIcon :name="iconOf(row.status).icon" :class="iconOf(row.status).cls" />
      <span class="vsc-row-label">{{ row.label }}</span>
      <span v-if="row.note" class="vsc-row-note">{{ row.note }}</span>
      <span v-if="row.status !== 'running'" class="vsc-row-end">{{ row.ms }} ms</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-toolbar {
  display: flex;
  align-items: center;
  gap: 1px;
  flex: none;
  padding: 2px 10px;
}

.vsc-tool-arrow {
  width: 12px;
  margin-left: -2px;
}

.vsc-counters {
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
  flex: none;
  padding: 0 10px 4px;
  border-bottom: 1px solid var(--vsc-border);
}

.vsc-counter {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 12.5px;
  white-space: nowrap;
}

button.vsc-counter:hover,
.vsc-counter.is-on {
  background: var(--vsc-hover);
}

.vsc-counter.is-on {
  box-shadow: inset 0 0 0 1px var(--vsc-focus);
}

.vsc-counter.is-plain {
  color: var(--vsc-text-dim);
}

.vsc-report {
  margin-left: auto;
}

.vsc-link {
  color: var(--vsc-link);
}

</style>
