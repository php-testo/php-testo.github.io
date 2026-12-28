<script setup lang="ts">
import { computed, ref } from 'vue'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import VsMutantEditor from './VsMutantEditor.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsSetupInstall from './VsSetupInstall.vue'
import VsSetupList from './VsSetupList.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr } from './demo'
import { ESCAPED, ESCAPED_KEY, FILES, MSI, MUTANT_COUNT, findMutant } from './mutants'
import { CONFIG, setupChecks, startable, typeInstall, finishedNotice, setupEvents, type Fix, type SetupState } from './setup'

/**
 * «Mutation testing setup» of the Mutations view: the five checks, a fix on each failed one, and what the fix does.
 * The texts of the view are the extension's own, so they stay in English in every locale.
 */
const tr = useTr()
const { events, say, sleep, play, reset: resetDemo } = useDemo()
const menu = provideMenu()
const EVENTS = setupEvents(tr)

const state = ref<SetupState>({ installed: false, config: false })
const done = ref(false)
const busy = ref(false)
const dialog = ref(false)
const terminal = ref<string[] | null>(null)
const progress = ref('')
const selected = ref<string | null>(null)

/** The next thing to click, so the reader is never lost: the first fix still open, then the start. */
const suggested = computed(() => {
  if (busy.value || done.value) return null
  if (!state.value.installed) return 'infection'
  if (!state.value.config) return 'config'
  return 'start'
})

function fix(id: Fix) {
  if (busy.value) return
  if (id === 'installInfection') dialog.value = true
  if (id === 'createConfig') play(createConfig)
  if (id === 'runAllWithMutation') play(runWithMutation)
}

function confirmInstall(yes: boolean) {
  dialog.value = false
  if (yes) play(install)
}

async function install() {
  busy.value = true
  terminal.value = []
  await typeInstall(line => terminal.value!.push(line), sleep)
  state.value = { ...state.value, installed: true }
  busy.value = false
  say(EVENTS.installed)
  await sleep(900)
  say(EVENTS.rechecked)
}

async function createConfig() {
  busy.value = true
  await sleep(500)
  state.value = { ...state.value, config: true }
  busy.value = false
  say(EVENTS.config)
}

async function runWithMutation() {
  busy.value = true
  await sleep(1600)
  state.value = { ...state.value, run: { label: 'All tests', passed: true } }
  say(tr('The tests passed with Coverage: the run is ready for Infection', 'Тесты прошли с покрытием: прогон готов для Infection'))
  if (!startable(state.value)) {
    busy.value = false
    await sleep(700)
    say(tr('Infection is not set up yet, so no mutants were made', 'Infection ещё не настроен, поэтому мутантов нет'), 'error')
    return
  }
  for (let n = 0; n <= MUTANT_COUNT; n += 2) {
    progress.value = `${n} of ${MUTANT_COUNT} mutants`
    await sleep(110)
  }
  progress.value = ''
  busy.value = false
  done.value = true
  terminal.value = null
  selected.value = ESCAPED_KEY
  say(finishedNotice('All tests', MSI, ESCAPED, MUTANT_COUNT))
}

function reset() {
  resetDemo()
  menu.close()
  state.value = { installed: false, config: false }
  done.value = dialog.value = busy.value = false
  terminal.value = null
  progress.value = ''
  selected.value = null
}

function recheck() {
  const failed = setupChecks(state.value).filter(c => !c.passed).length
  say(failed
    ? tr(`The setup is checked again: ${failed} of 5 checks fail`, `Настройка проверена заново, проверок не пройдено: ${failed} из 5`)
    : tr('The setup is checked again: all five checks pass', 'Настройка проверена заново: все пять проверок пройдены'), failed ? 'error' : 'ok')
}
</script>

<template>
  <div>
    <VsWindow active="mutations" :label="tr('The Mutations view of the Testo extension, before mutation testing is set up', 'Панель Mutations расширения Testo, пока мутационное тестирование не настроено')" :events="events" :height="400" :side-width="330">
      <template #side>
        <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
          <span class="vsc-tools">
            <span class="vsc-tool" data-tip="Select Mutation Run…"><VsIcon name="history" /></span>
            <span class="vsc-tool" data-tip="Show Only Escaped"><VsIcon name="filter" /></span>
            <span class="vsc-tool" data-tip="Group By"><VsIcon name="list-tree" /></span>
            <span class="vsc-tool" data-tip="Show Mutants in Editor"><VsIcon name="eye-closed" /></span>
            <span class="vsc-tool"><VsIcon name="collapse-all" /></span>
            <button class="vsc-tool" data-tip="More Actions…" aria-label="More Actions…" @click="menu.open($event, [[{ label: 'Mutant Statuses in Editor…' }], [{ label: 'Mutation Options…' }]])"><VsIcon name="ellipsis" /></button>
          </span>
        </div>

        <VsSetupList v-if="!done" v-model="selected" :state="state" :busy="busy" :suggested="suggested" @fix="fix" @start="fix('runAllWithMutation')" @recheck="recheck" />
        <VsMutantTree v-else v-model="selected" group-by="file" :files="FILES" :seconds="7" :applied="[]" />
      </template>

      <VsMutantEditor v-if="done" :file="findMutant(selected)?.file ?? FILES[0]" :cursor="null" :applied="[]" :rerunnable="false" />
      <template v-else-if="state.config">
        <div class="vsc-tabs">
          <span class="vsc-tab is-active"><VsIcon name="file:json" />infection.json5</span>
        </div>
        <div class="vsc-code">
          <VsCodeLine v-for="(line, i) in CONFIG" :key="i" :no="i + 1" :text="line" json />
        </div>
      </template>
      <div v-else class="vsc-watermark">
        <div>
          <strong>{{ tr('Mutation testing is not set up yet', 'Мутационное тестирование ещё не настроено') }}</strong>
          {{ tr('Click the red checks in the Mutations view, or the buttons next to them: the extension fixes what is missing.', 'Нажимайте на красные проверки или кнопки рядом с ними в панели Mutations: расширение само исправит то, чего не хватает.') }}
        </div>
      </div>

      <VsSetupInstall v-if="terminal" part="terminal" :lines="terminal" />

      <template #overlay>
        <div v-if="progress" class="vsc-notification" role="status">
          <div class="vsc-notification-text"><VsIcon name="info" class="vsc-info" /><span>Mutation testing: All tests</span></div>
          <div class="vsc-notification-text vsc-dim">{{ progress }}</div>
          <div class="vsc-notification-bar" />
        </div>
        <VsSetupInstall v-if="dialog" part="question" @answer="confirmInstall" />
      </template>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ done
        ? tr('Done: the Mutations view now lists the mutants of the run.', 'Готово: панель Mutations показывает мутантов этого прогона.')
        : tr('The picture is live: fix the setup the way you would in VS Code.', 'Картинка живая: настройте всё так же, как в VS Code.') }}</span>
      <button @click="reset">{{ tr('Start over', 'Начать заново') }}</button>
    </div>
  </div>
</template>

<style scoped>
.vsc-notification {
  position: absolute;
  z-index: 15;
  right: 10px;
  bottom: 32px;
  width: min(330px, calc(100% - 20px));
  padding: 8px 12px 10px;
  border: 1px solid var(--vsc-border);
  border-radius: 6px;
  background: var(--vsc-widget);
  box-shadow: 0 4px 16px var(--vsc-shadow);
  overflow: hidden;
}

.vsc-notification-text {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 24px;
}

.vsc-notification-text:first-child {
  padding-left: 0;
}

.vsc-info {
  color: var(--vsc-link);
}

.vsc-notification-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--vsc-focus), transparent) 0 0 / 40% 100% no-repeat;
  animation: vsc-bar 1.2s linear infinite;
}

@keyframes vsc-bar {
  from { background-position: -40% 0; }
  to { background-position: 140% 0; }
}
</style>
