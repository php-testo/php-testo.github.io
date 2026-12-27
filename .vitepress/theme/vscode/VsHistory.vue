<script setup lang="ts">
import { computed, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import VsTestsView from './VsTestsView.vue'
import VsWindow from './VsWindow.vue'
import { useDemo, useTr } from './demo'
import { CASES, leaves, type Case, type Status } from './tests'

/** The History view: past runs to replay in the Tests view, repeat or lock. */
const tr = useTr()
const { events, say, sleep, play } = useDemo()

interface Run {
  id: string
  label: string
  at: string
  kind: 'run' | 'coverage'
  cases: Case[]
}

const only = (...names: string[]) => CASES.filter(c => names.includes(c.name))
const RUNS: Run[] = [
  { id: 'dp', label: 'tests/DataProviderTest.php', at: '12/27/2026, 4:33:43 PM', kind: 'coverage', cases: only('DataProviderTest') },
  { id: 'greeter', label: 'tests/GreeterTest.php', at: '12/27/2026, 4:33:07 PM', kind: 'run', cases: only('GreeterTest') },
  { id: 'calc', label: 'tests/CalculatorTest.php', at: '12/27/2026, 4:32:51 PM', kind: 'run', cases: only('CalculatorTest') },
  { id: 'all', label: 'All tests', at: '12/27/2026, 4:32:05 PM', kind: 'run', cases: CASES },
]

const picked = ref('calc')
const locked = ref<Record<string, boolean>>({ calc: true })
const pending = ref<string[]>([])
const selected = ref<string | null>(null)
const filter = ref<Status | null>(null)

const run = computed(() => RUNS.find(r => r.id === picked.value)!)
const summary = (r: Run) => {
  const tests = leaves(r.cases)
  const failed = tests.filter(t => t.status === 'failed').length
  return `${tests.length} total, ${failed ? `${failed} failed` : 'all passed'}`
}
const passed = (r: Run) => !leaves(r.cases).some(t => t.status === 'failed')

function replay(r: Run) {
  picked.value = r.id
  selected.value = null
  filter.value = null
}

function repeat(r: Run) {
  replay(r)
  play(async () => {
    pending.value = leaves(r.cases).map(t => t.id)
    await sleep(400)
    while (pending.value.length) {
      pending.value = pending.value.slice(1)
      await sleep(180)
    }
    say(tr(`Repeat Run: ${r.label} ran again`, `Repeat Run: ${r.label} снова запущен`))
  })
}

function lock(r: Run) {
  locked.value[r.id] = !locked.value[r.id]
  say(locked.value[r.id]
    ? tr('Locked: the History view keeps this run', 'Закреплён: History не удалит этот прогон')
    : tr('Unlocked: the run can leave the history with older ones', 'Откреплён: прогон удалится из истории вместе с более старыми'))
}
</script>

<template>
  <div>
    <VsWindow active="testo" :label="tr('The History view of the Testo sidebar, with a past run replayed in the Tests view', 'Вкладка History боковой панели Testo и прошлый прогон во вкладке Tests')" :events="events" :height="430" :side-width="440" :narrow-side="430">
      <template #side>
        <div class="vsc-view-title">Testo<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="more" /></span></span></div>
        <VsTestsView v-model:selected="selected" v-model:only="filter" :cases="run.cases" :pending="pending" :note="picked === 'all' ? undefined : `${run.label} (replay)`" @run="repeat(run)" />
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>History</span></div>
        <div class="vsc-history" role="list">
          <div v-for="r in RUNS" :key="r.id" class="vsc-row" :class="{ 'is-selected': picked === r.id }" style="padding-left: 12px" role="listitem" @click="replay(r)">
            <VsIcon :name="r.kind === 'coverage' ? 'coverage' : 'play'" :class="passed(r) ? 'vsc-pass' : 'vsc-fail'" />
            <span class="vsc-row-label">{{ r.label }}</span>
            <span class="vsc-row-note">{{ r.at }} · {{ summary(r) }}{{ locked[r.id] ? ' · locked' : '' }}</span>
            <span class="vsc-history-actions">
              <button class="vsc-action" data-tip="Repeat Run" aria-label="Repeat Run" @click.stop="repeat(r)"><VsIcon name="rerun" /></button>
              <button class="vsc-action" :data-tip="locked[r.id] ? 'Unlock' : 'Lock'" :aria-label="locked[r.id] ? 'Unlock' : 'Lock'" @click.stop="lock(r)"><VsIcon :name="locked[r.id] ? 'unlock' : 'lock'" /></button>
            </span>
          </div>
        </div>
      </template>

      <div class="vsc-watermark">
        <div>
          <strong>{{ run.label }}</strong>
          {{ tr('A click on a run replays it in the Tests view, with the statuses and output it had. Repeat Run and Lock wait on the right of each row.', 'Клик по прогону открывает его во вкладке Tests с теми же статусами и выводом, что были тогда. Кнопки Repeat Run и Lock находятся справа в каждой строке.') }}
        </div>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Pick a past run, repeat it or lock it, as in the History view.', 'Выберите прошлый прогон, повторите или закрепите его, как во вкладке History.') }}</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-history {
  flex: none;
  max-height: 120px;
  overflow: auto;
}

.vsc-history-actions {
  display: none;
  margin-left: auto;
  flex: none;
}

.vsc-row:hover .vsc-history-actions,
.vsc-row.is-selected .vsc-history-actions {
  display: flex;
}

.vsc-row:hover .vsc-row-note,
.vsc-row.is-selected .vsc-row-note {
  min-width: 0;
}
</style>
