<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import VsIcon from './VsIcon.vue'
import VsTestsView from './VsTestsView.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr } from './demo'
import { CASES, leaves, type Leaf, type Status } from './tests'

/** The Testo sidebar after a run, and the Testo Channels panel with the output of whatever is selected. */
const tr = useTr()
const { events, say, sleep, play, reset } = useDemo()
const menu = provideMenu()

const selected = ref<string | null>('failsOnPurpose')
const only = ref<Status | null>(null)
const pending = ref<string[]>([])
const tab = ref('Output')

/** The tests under the selection, as the counter left them. */
const scope = computed<Leaf[]>(() => {
  const key = selected.value
  const pick = (tests: Leaf[]) => tests.filter(t => !only.value || t.status === only.value)
  if (!key || key === 'suite') return pick(leaves(CASES))
  if (key.startsWith('case:')) return pick(leaves(CASES.filter(c => `case:${c.name}` === key)))
  const all = CASES.flatMap(c => c.tests.flatMap(t => [t, ...(t.sets ?? [])]))
  const hit = all.find(t => t.id === key)
  return hit ? [hit, ...(hit.sets ?? [])] : []
})
const single = computed(() => scope.value.length === 1 || !!scope.value[0]?.sets)

const channels = computed(() => [...new Set(scope.value.flatMap(t => Object.keys(t.channels ?? {})))])
const tabs = computed(() => ['Output', 'All', ...channels.value])
watch(tabs, list => { if (!list.includes(tab.value)) tab.value = 'Output' })

interface Card { title?: string, lines: string[], error: boolean }
const cards = computed<Card[]>(() => scope.value.flatMap(t => {
  const channelLines = Object.entries(t.channels ?? {})
    .filter(([name]) => tab.value === 'All' || tab.value === name)
    .flatMap(([, lines]) => lines)
  const lines = tab.value === 'Output' ? [...(t.output ?? []), ...(t.channels?.stdout ?? [])]
    : tab.value === 'All' ? [...(t.output ?? []), ...channelLines]
      : channelLines
  return lines.length ? [{ title: single.value ? undefined : t.name, lines, error: t.status === 'failed' || t.status === 'flaky' }] : []
}))

function run(ids?: string[]) {
  const total = leaves(CASES).length
  play(async () => {
    selected.value = null
    only.value = null
    pending.value = ids ?? leaves(CASES).map(t => t.id)
    await sleep(500)
    while (pending.value.length) {
      pending.value = pending.value.slice(1)
      await sleep(160)
    }
    say(!ids || ids.length === total
      ? tr('The run is over: 6 passed, 1 failed, 1 flaky, 1 skipped', 'Прогон завершён: прошли 6, упал 1, нестабилен 1, пропущен 1')
      : tr(`The run is over: ${ids.length} of ${total} tests ran`, `Прогон завершён, запущено тестов: ${ids.length} из ${total}`))
  })
}

function restart() {
  reset()
  menu.close()
  pending.value = []
  only.value = null
  selected.value = 'failsOnPurpose'
}
</script>

<template>
  <div>
    <VsWindow active="testo" :label="tr('The Testo sidebar after a run, with the Testo Channels panel below it', 'Боковая панель Testo после прогона и панель Testo Channels под ней')" :events="events" :height="440" :side-width="320" :narrow-side="340">
      <template #side>
        <div class="vsc-view-title">Testo<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Settings</span></div>
        <VsTestsView v-model:selected="selected" v-model:only="only" :cases="CASES" :pending="pending" @run="run" />
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>History</span></div>
      </template>

      <div class="vsc-panel" style="flex: 1; border-top: 0">
        <div class="vsc-panel-tabs">
          <span class="vsc-panel-tab">Problems</span>
          <span class="vsc-panel-tab">Output</span>
          <span class="vsc-panel-tab">Terminal</span>
          <span class="vsc-panel-tab">Test Results</span>
          <span class="vsc-panel-tab is-active">Testo Channels</span>
        </div>
        <div class="vsc-out-tabs" role="tablist">
          <button v-for="name in tabs" :key="name" class="vsc-out-tab" :class="{ 'is-active': tab === name }" role="tab" :aria-selected="tab === name" @click="tab = name">{{ name }}</button>
          <span class="vsc-level">Info <VsIcon name="chevron-down" :size="12" /></span>
        </div>
        <div class="vsc-terminal vsc-out">
          <div v-for="(card, i) in cards" :key="i" class="vsc-card">
            <div v-if="card.title" class="vsc-card-title">{{ card.title }}</div>
            <div v-for="(line, j) in card.lines" :key="j" :class="{ 'vsc-fail': card.error }">{{ line || ' ' }}</div>
          </div>
        </div>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Click a counter to filter the tree, a test to see its output, ▷ to run everything again. A right click opens the menu of a test.', 'Счётчик фильтрует дерево, клик по тесту показывает его вывод, ▷ запускает всё заново. Правый клик открывает меню теста.') }}</span>
      <button @click="restart">{{ tr('Start over', 'Начать заново') }}</button>
    </div>
  </div>
</template>

<style scoped>
.vsc-out-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
  padding: 0 10px 4px;
  border-bottom: 1px solid var(--vsc-border);
}

.vsc-out-tab {
  padding: 0 8px;
  border-radius: 4px;
  line-height: 22px;
  color: var(--vsc-text-dim) !important;
}

.vsc-out-tab.is-active {
  background: var(--vsc-hover) !important;
  color: var(--vsc-text) !important;
}

.vsc-level {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  border: 1px solid var(--vsc-input-border);
  border-radius: 3px;
  font-size: 12px;
  line-height: 20px;
}

.vsc-out {
  background: var(--vsc-bg);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.vsc-card + .vsc-card {
  margin-top: 8px;
}

.vsc-card-title {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe WPC", "Segoe UI", system-ui, sans-serif;
  font-weight: 600;
  color: var(--vsc-text);
}
</style>
