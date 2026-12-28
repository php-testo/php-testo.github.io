<script setup lang="ts">
import { computed, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import VsTestsView from './VsTestsView.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr, type MenuItem } from './demo'
import { CASES, leaves, type Case, type Status } from './tests'

/** The History view: past runs to replay in the Tests view, repeat or lock. */
const tr = useTr()
const { events, say, sleep, play } = useDemo()
const menu = provideMenu()

type Kind = 'run' | 'debug' | 'coverage' | 'mutation'

const KINDS: Record<Kind, { icon: string, rerun: string, en: string, ru: string }> = {
  run: { icon: 'play', rerun: 'Rerun', en: 'as a plain run', ru: 'обычным прогоном' },
  debug: { icon: 'debug-alt', rerun: 'Rerun with Debugger', en: 'with the debugger', ru: 'с отладчиком' },
  coverage: { icon: 'coverage', rerun: 'Rerun with Coverage', en: 'with coverage', ru: 'с покрытием' },
  mutation: { icon: 'beaker', rerun: 'Rerun with Mutation', en: 'with mutation', ru: 'с мутациями' },
}

interface Run {
  id: string
  label: string
  at: string
  /** The kind it last ran in: its icon, and what Repeat Run repeats. */
  kind: Kind
  cases: Case[]
}

const only = (...names: string[]) => CASES.filter(c => names.includes(c.name))
/** The suite run comes from a CodeLens of testo.php: since 1.4.0 it reruns in any kind, as a run of tests does. */
const RUNS = ref<Run[]>([
  { id: 'suite', label: 'Suite Unit', at: '12/27/2026, 4:34:20 PM', kind: 'run', cases: CASES },
  { id: 'dp', label: 'tests/DataProviderTest.php', at: '12/27/2026, 4:33:43 PM', kind: 'coverage', cases: only('DataProviderTest') },
  { id: 'greeter', label: 'tests/GreeterTest.php', at: '12/27/2026, 4:33:07 PM', kind: 'run', cases: only('GreeterTest') },
  { id: 'calc', label: 'tests/CalculatorTest.php', at: '12/27/2026, 4:32:51 PM', kind: 'run', cases: only('CalculatorTest') },
  { id: 'all', label: 'All tests', at: '12/27/2026, 4:32:05 PM', kind: 'run', cases: CASES },
])

const picked = ref('calc')
/** How long the history keeps a run, as the extension stores it; a run not listed is `auto`. */
const retention = ref<Record<string, 'auto' | 'discard' | 'locked'>>({ calc: 'locked' })
const pending = ref<string[]>([])
const selected = ref<string | null>(null)
const filter = ref<Status | null>(null)

const run = computed(() => RUNS.value.find(r => r.id === picked.value)!)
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

function repeat(r: Run, ids?: string[]) {
  replay(r)
  play(async () => {
    pending.value = ids ?? leaves(r.cases).map(t => t.id)
    await sleep(400)
    while (pending.value.length) {
      pending.value = pending.value.slice(1)
      await sleep(180)
    }
    const how = KINDS[r.kind]
    say(tr(`${r.label} ran again ${how.en}`, `${r.label} снова запущен ${how.ru}`))
  })
}

const RETAIN = {
  locked: ['Locked: the History view keeps this run', 'Закреплён: вкладка History не удалит этот прогон'],
  auto: ['Keep: the run leaves the history once newer runs push it out', 'Keep: прогон удалится из истории, когда его вытеснят более новые'],
  discard: ['Do Not Keep: the run is deleted at the next cleanup', 'Do Not Keep: прогон удалится при следующей очистке'],
} as const

function retain(r: Run, how: keyof typeof RETAIN) {
  retention.value[r.id] = how
  say(tr(...RETAIN[how]))
}

function rowMenu(event: MouseEvent, r: Run) {
  const again = (kind: Kind): MenuItem => ({ label: KINDS[kind].rerun, run: () => { r.kind = kind; repeat(r) } })
  menu.open(event, [
    [
      { label: 'Replay', run: () => replay(r) },
      { label: 'Rerun', items: [(['run', 'debug', 'coverage', 'mutation'] as Kind[]).map(again)] },
    ],
    [{ label: 'Mutate' }, { label: 'Mutation Runs…' }],
    [
      { label: 'Keep', run: () => retain(r, 'auto') },
      { label: 'Do Not Keep', run: () => retain(r, 'discard') },
      { label: 'Lock', run: () => retain(r, 'locked') },
    ],
    [{ label: 'Export Run…' }, { label: 'Reveal in File Explorer' }],
  ])
}
</script>

<template>
  <div>
    <VsWindow active="testo" :label="tr('The History view of the Testo sidebar, with a past run replayed in the Tests view', 'Вкладка History боковой панели Testo и прошлый прогон во вкладке Tests')" :events="events" :height="430" :side-width="440" :narrow-side="430">
      <template #side>
        <div class="vsc-view-title">Testo<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <VsTestsView v-model:selected="selected" v-model:only="filter" :cases="run.cases" :pending="pending" :note="picked === 'all' ? undefined : `${run.label} (replay)`" recorded @run="ids => repeat(run, ids)" />
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>History</span>
          <span class="vsc-tools">
            <span class="vsc-tool"><VsIcon name="desktop-download" /></span>
            <span class="vsc-tool"><VsIcon name="clear-all" /></span>
          </span>
        </div>
        <div class="vsc-history" role="list">
          <div v-for="r in RUNS" :key="r.id" class="vsc-row" :class="{ 'is-selected': picked === r.id }" style="padding-left: 12px" role="listitem" @click="replay(r)" @contextmenu="rowMenu($event, r)">
            <VsIcon :name="KINDS[r.kind].icon" :class="passed(r) ? 'vsc-pass' : 'vsc-fail'" />
            <span class="vsc-row-label">{{ r.label }}</span>
            <span class="vsc-row-note">{{ r.at }} · {{ summary(r) }}{{ retention[r.id] === 'locked' ? ' · locked' : '' }}</span>
            <span class="vsc-history-actions">
              <button class="vsc-action" data-tip="Replay" aria-label="Replay" @click.stop="replay(r)"><VsIcon name="history" /></button>
              <button class="vsc-action" data-tip="Repeat Run" aria-label="Repeat Run" @click.stop="repeat(r)"><VsIcon name="debug-rerun" /></button>
            </span>
          </div>
        </div>
      </template>

      <div class="vsc-watermark">
        <div>
          <strong>{{ run.label }}</strong>
          {{ tr('A click on a run replays it in the Tests view, with the statuses and output it had. Replay and Repeat Run wait on the right of each row; Lock is in the row\'s right-click menu.', 'Клик по прогону открывает его во вкладке Tests с теми же статусами и выводом, что были тогда. Справа в каждой строке есть кнопки Replay и Repeat Run, а Lock находится в меню по правому клику.') }}
        </div>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Pick a past run and repeat it. A right click on a run locks it or reruns it in another mode, the Suite Unit run from a CodeLens too.', 'Выберите прошлый прогон и повторите его. Правый клик по прогону закрепит его или перезапустит в другом режиме, в том числе прогон Suite Unit, запущенный из CodeLens.') }}</span>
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
