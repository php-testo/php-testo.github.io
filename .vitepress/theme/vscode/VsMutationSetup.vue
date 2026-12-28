<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import VsMutantEditor from './VsMutantEditor.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr } from './demo'
import { ESCAPED, ESCAPED_KEY, FILES, MSI, MUTANT_COUNT, findMutant } from './mutants'

/**
 * «Mutation testing setup» of the Mutations view: the five checks, a fix on each failed one, and what the fix does.
 * The texts of the view are the extension's own, so they stay in English in every locale.
 */
const tr = useTr()
const { events, say, sleep, play, reset: resetDemo } = useDemo()
const menu = provideMenu()

const CWD = '/app'
const INSTALL_COMMANDS = [
  'composer config --no-plugins allow-plugins.infection/extension-installer true',
  'composer require --dev infection/infection testo/bridge-infection',
]
const COMPOSER_OUTPUT = [
  './composer.json has been updated',
  'Running composer update infection/infection testo/bridge-infection',
  'Loading composer repositories with package information',
  'Updating dependencies',
  'Writing lock file',
  'Installing dependencies from lock file (including require-dev)',
  '  - Installing infection/extension-installer',
  '  - Installing infection/infection',
  '  - Installing testo/bridge-infection',
  'Generating autoload files',
]
const CONFIG = [
  '{',
  '    "$schema": "vendor/infection/infection/resources/schema.json",',
  '    "source": {',
  '        "directories": [',
  '            "src"',
  '        ]',
  '    },',
  '    "testFramework": "testo"',
  '}',
]

type Fix = 'installInfection' | 'createConfig' | 'runAllWithMutation'
type Busy = Fix | 'mutating' | null

const installed = ref(false)
const config = ref(false)
const ready = ref(false)
const done = ref(false)
const busy = ref<Busy>(null)
const dialog = ref(false)
const terminal = ref<string[] | null>(null)
const progress = ref('')
const selected = ref<string | null>(null)
const terminalEl = ref<HTMLElement | null>(null)
watch(() => terminal.value?.length, () => nextTick(() => terminalEl.value?.scrollTo({ top: terminalEl.value.scrollHeight })))

interface Check {
  id: string
  passed: boolean
  text: string
  fix?: { id: Fix, icon: string, label: string }
  /** The fix that is running changes this check. */
  busyOn?: Busy[]
}

const INSTALL = { id: 'installInfection', icon: 'cloud-download', label: 'Install Infection' } as const

const checks = computed<Check[]>(() => [
  { id: 'driver', passed: true, text: 'Coverage driver: Xdebug is loaded in php' },
  installed.value
    ? { id: 'infection', passed: true, text: `Infection: ${CWD}/vendor/bin/infection` }
    : { id: 'infection', passed: false, text: 'Infection: not found', fix: INSTALL, busyOn: ['installInfection'] },
  installed.value
    ? { id: 'adapter', passed: true, text: `Testo adapter: ${CWD}/vendor/testo/bridge-infection` }
    : { id: 'adapter', passed: false, text: 'Testo adapter testo/bridge-infection: not installed', fix: INSTALL, busyOn: ['installInfection'] },
  config.value
    ? { id: 'config', passed: true, text: 'Infection config: infection.json5' }
    : { id: 'config', passed: false, text: `Infection config: none in ${CWD}`, fix: { id: 'createConfig', icon: 'new-file', label: 'Create infection.json5' }, busyOn: ['createConfig'] },
  ready.value
    ? { id: 'run', passed: true, text: 'Ready run: All tests' }
    : { id: 'run', passed: false, text: 'Ready run: none. Run the tests with Coverage or with Mutation', fix: { id: 'runAllWithMutation', icon: 'play', label: 'Run All Tests with Mutation' }, busyOn: ['runAllWithMutation'] },
])

const startable = computed(() => installed.value && config.value)
/** The next thing to click, so the reader is never lost: the first fix still open, then the start. */
const suggested = computed<string | null>(() => {
  if (busy.value || done.value) return null
  if (!installed.value) return 'infection'
  if (!config.value) return 'config'
  return 'start'
})

function fix(id: Fix) {
  if (busy.value) return
  if (id === 'installInfection') dialog.value = true
  if (id === 'createConfig') play(createConfig)
  if (id === 'runAllWithMutation') play(runWithMutation)
}

/** A click on a failed check starts its fix, as in the extension; a test run starts only from its own button. */
function pick(check: Check) {
  selected.value = check.id
  if (check.fix && check.fix.id !== 'runAllWithMutation') fix(check.fix.id)
}

function confirmInstall(yes: boolean) {
  dialog.value = false
  if (yes) play(install)
}

async function install() {
  busy.value = 'installInfection'
  terminal.value = []
  for (const command of INSTALL_COMMANDS) {
    terminal.value.push(`${CWD}$ ${command}`)
    await sleep(500)
  }
  for (const line of COMPOSER_OUTPUT) {
    await sleep(line.startsWith('  -') ? 450 : 300)
    terminal.value.push(line)
  }
  terminal.value.push(`${CWD}$ `)
  await sleep(400)
  installed.value = true
  busy.value = null
  say(tr('infection/infection and testo/bridge-infection are installed', 'infection/infection и testo/bridge-infection установлены'))
  await sleep(900)
  say(tr('The checks ran again: Infection and its Testo adapter are found', 'Повторная проверка: Infection и адаптер Testo найдены'))
}

async function createConfig() {
  busy.value = 'createConfig'
  await sleep(500)
  config.value = true
  busy.value = null
  say(tr('infection.json5 is created and opened: its sources come from composer.json', 'infection.json5 создан и открыт: папки исходников взяты из composer.json'))
}

async function runWithMutation() {
  busy.value = 'runAllWithMutation'
  await sleep(1600)
  ready.value = true
  say(tr('The tests passed with Coverage: the run is ready for Infection', 'Тесты прошли с покрытием: прогон готов для Infection'))
  if (!startable.value) {
    busy.value = null
    progress.value = ''
    await sleep(700)
    say(tr('Infection is not set up yet, so no mutants were made', 'Infection ещё не настроен, поэтому мутантов нет'), 'error')
    return
  }
  busy.value = 'mutating'
  for (let n = 0; n <= MUTANT_COUNT; n += 2) {
    progress.value = `${n} of ${MUTANT_COUNT} mutants`
    await sleep(110)
  }
  progress.value = ''
  busy.value = null
  done.value = true
  terminal.value = null
  selected.value = ESCAPED_KEY
  say(tr(`Mutation testing finished: MSI ${MSI}%, ${ESCAPED} escaped`, `Мутационное тестирование завершено: MSI ${MSI}%, выживших мутантов: ${ESCAPED}`))
}

function reset() {
  resetDemo()
  menu.close()
  installed.value = config.value = ready.value = done.value = dialog.value = false
  busy.value = null
  terminal.value = null
  progress.value = ''
  selected.value = null
}

/** A failed check's menu holds its fixes, the same commands as the button on its row. */
function fixMenu(event: MouseEvent, check: Check) {
  if (!check.fix || busy.value) return
  const { id, label } = check.fix
  menu.open(event, [[{ label, run: () => fix(id) }]])
}

function recheck() {
  const failed = checks.value.filter(c => !c.passed).length
  say(failed
    ? tr(`The setup is checked again: ${failed} of 5 checks fail`, `Настройка проверена заново, проверок не пройдено: ${failed} из 5`)
    : tr('The setup is checked again: all five checks pass', 'Настройка проверена заново: все пять проверок пройдены'), failed ? 'error' : 'ok')
}

const iconOf = (check: Check) => check.busyOn?.includes(busy.value) ? 'loading' : check.passed ? 'pass' : 'error'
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

        <div v-if="!done" class="vsc-scroll" role="tree">
          <div class="vsc-row vsc-setup-root" style="padding-left: 8px" role="treeitem" aria-expanded="true">
            <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
            <VsIcon name="tools" />
            <span class="vsc-row-label">Mutation testing setup</span>
            <button class="vsc-action vsc-setup-check" data-tip="Check Mutation Testing Setup" aria-label="Check Mutation Testing Setup" :disabled="!!busy" @click.stop="recheck"><VsIcon name="checklist" /></button>
          </div>
          <div
            v-for="check in checks"
            :key="check.id"
            class="vsc-row"
            :class="{ 'is-selected': selected === check.id }"
            style="padding-left: 30px"
            role="treeitem"
            :title="check.fix ? `${check.text}\n\n${check.fix.label}` : check.text"
            @click="pick(check)"
            @contextmenu="fixMenu($event, check)"
          >
            <VsIcon :name="iconOf(check)" :class="[check.passed ? 'vsc-pass' : 'vsc-fail', { 'vsc-spin': iconOf(check) === 'loading' }]" />
            <span class="vsc-row-label">{{ check.text }}</span>
            <button
              v-if="check.fix"
              class="vsc-action"
              :class="{ 'vsc-pulse': suggested === check.id }"
              :data-tip="check.fix.label"
              :aria-label="check.fix.label"
              :disabled="!!busy"
              style="margin-left: auto"
              @click.stop="fix(check.fix.id)"
            >
              <VsIcon :name="check.fix.icon" />
            </button>
          </div>
          <div
            v-if="startable"
            class="vsc-row"
            :class="{ 'is-selected': selected === 'start' }"
            style="padding-left: 30px"
            role="treeitem"
            @click="selected = 'start'; fix('runAllWithMutation')"
          >
            <VsIcon :name="busy ? 'loading' : 'play'" :class="busy ? 'vsc-spin' : 'vsc-pass'" />
            <span class="vsc-row-label" :class="{ 'vsc-start': suggested === 'start' }">Start: Run All Tests with Mutation</span>
          </div>
        </div>

        <VsMutantTree v-else v-model="selected" group-by="file" :files="FILES" :seconds="7" :applied="[]" />
      </template>

      <VsMutantEditor v-if="done" :file="findMutant(selected)?.file ?? FILES[0]" :cursor="null" :applied="[]" :rerunnable="false" />
      <template v-else-if="config">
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

      <div v-if="terminal" class="vsc-panel" style="height: 150px">
        <div class="vsc-panel-tabs">
          <span class="vsc-panel-tab">Problems</span>
          <span class="vsc-panel-tab">Output</span>
          <span class="vsc-panel-tab is-active">Terminal</span>
          <span class="vsc-terminal-name"><VsIcon name="terminal" />Testo: install Infection</span>
        </div>
        <div ref="terminalEl" class="vsc-terminal">
          <div v-for="(line, i) in terminal" :key="i" :class="{ 'vsc-pass': line.startsWith('  -') }">{{ line }}</div>
        </div>
      </div>

      <template #status>
      </template>

      <template #overlay>
        <div v-if="progress" class="vsc-notification" role="status">
          <div class="vsc-notification-text"><VsIcon name="info" class="vsc-info" /><span>Mutation testing: All tests</span></div>
          <div class="vsc-notification-text vsc-dim">{{ progress }}</div>
          <div class="vsc-notification-bar" />
        </div>
        <div v-if="dialog" class="vsc-modal-back" @click.self="confirmInstall(false)">
          <div class="vsc-modal" role="alertdialog" aria-modal="true">
            <div class="vsc-modal-body">
              <VsIcon name="warning" :size="32" class="vsc-warn" />
              <span>Run `{{ INSTALL_COMMANDS[0] }}` and then `{{ INSTALL_COMMANDS[1] }}` in {{ CWD }}?</span>
            </div>
            <div class="vsc-modal-buttons">
              <button class="vsc-button vsc-pulse" @click="confirmInstall(true)">Yes</button>
              <button class="vsc-button is-secondary" @click="confirmInstall(false)">Cancel</button>
            </div>
          </div>
        </div>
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
.vsc-start {
  color: var(--vsc-link);
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.vsc-terminal-name {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  text-transform: none;
  font-size: 12px;
}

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

.vsc-setup-check {
  display: none;
  margin-left: auto;
}

.vsc-setup-root:hover .vsc-setup-check {
  display: flex;
}

</style>
