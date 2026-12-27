<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import VsIcon from './VsIcon.vue'
import VsWindow from './VsWindow.vue'
import { useDemo, useTr } from './demo'

/** The Settings section of the Testo sidebar: the options of a folder or of a run preset, edited in place. */
const tr = useTr()
const { events, say } = useDemo()

interface Preset {
  php: string
  config: string
  engine: string
  level: string
  suites: string[]
}

const PRESETS: Record<string, Preset> = {
  'Unit suite': { php: '/usr/bin/php8.4', config: 'testo.php', engine: 'Xdebug', level: 'Line', suites: ['Unit'] },
  'Feature suite': { php: '/usr/bin/php8.4', config: 'testo.php', engine: 'PCOV', level: 'Line', suites: ['Feature'] },
}

const preset = ref('Unit suite')
const form = reactive<Preset>({ ...PRESETS[preset.value], suites: [...PRESETS[preset.value].suites] })
const editor = reactive({ run: true, history: true, covering: true, badge: true })
const dirty = computed(() => JSON.stringify(form) !== JSON.stringify(PRESETS[preset.value]))

watch(preset, name => Object.assign(form, { ...PRESETS[name], suites: [...PRESETS[name].suites] }))

function save() {
  PRESETS[preset.value] = { ...form, suites: [...form.suites] }
  say(tr(`«${preset.value}» is saved to its .run.xml file`, `«${preset.value}» сохранён в свой .run.xml`))
}

function removeSuite(name: string) {
  form.suites = form.suites.filter(s => s !== name)
}
</script>

<template>
  <div>
    <VsWindow active="testo" :label="tr('The Settings section of the Testo sidebar', 'Раздел Settings боковой панели Testo')" :events="events" :height="420" :side-width="460" :narrow-side="420" :narrow-main="0">
      <template #side>
        <div class="vsc-view-title">Testo<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Settings</span></div>
        <div class="vsc-scroll vsc-form">
          <label class="vsc-field"><VsIcon name="settings" /><span>Preset</span>
            <select v-model="preset" class="vsc-input vsc-pulse"><option v-for="(_, name) in PRESETS" :key="name">{{ name }}</option></select>
          </label>
          <div class="vsc-field-buttons">
            <button class="vsc-button" :class="{ 'is-secondary': !dirty }" :disabled="!dirty" @click="save">Save</button>
            <button class="vsc-button is-secondary" disabled>Save As…</button>
            <button class="vsc-button is-secondary" disabled>Delete</button>
          </div>
          <label class="vsc-field"><VsIcon name="terminal" /><span>PHP interpreter</span>
            <select v-model="form.php" class="vsc-input"><option>/usr/bin/php8.4</option><option>/usr/bin/php8.3</option></select>
          </label>
          <label class="vsc-field"><VsIcon name="gear" /><span>Configuration file</span>
            <span class="vsc-with-button">
              <input v-model="form.config" class="vsc-input">
              <span class="vsc-tool" aria-hidden="true"><VsIcon name="folder-opened" /></span>
            </span>
          </label>
          <label class="vsc-field"><VsIcon name="dashboard" /><span>Coverage engine</span>
            <select v-model="form.engine" class="vsc-input"><option>Xdebug</option><option>PCOV</option><option>Turbocov</option></select>
          </label>
          <label class="vsc-field"><VsIcon name="layers" /><span>Coverage level</span>
            <select v-model="form.level" class="vsc-input"><option>Auto</option><option>Line</option><option>Branch</option><option>Path</option></select>
          </label>
          <div class="vsc-group">Filter</div>
          <div class="vsc-field"><VsIcon name="folder-library" /><span>Suites</span>
            <span class="vsc-input vsc-chips">
              <span v-for="s in form.suites" :key="s" class="vsc-chip">{{ s }}<button :aria-label="`Remove ${s}`" @click="removeSuite(s)"><VsIcon name="close" :size="12" /></button></span>
              <span class="vsc-dim">Add…</span>
            </span>
          </div>
          <div class="vsc-group">Editor</div>
          <label class="vsc-field"><VsIcon name="play" /><span>Run lenses</span><input v-model="editor.run" type="checkbox"></label>
          <label class="vsc-field"><VsIcon name="history" /><span>Show history lens</span><input v-model="editor.history" type="checkbox"></label>
          <label class="vsc-field"><VsIcon name="checklist" /><span>Covering tests lens</span><input v-model="editor.covering" type="checkbox"></label>
          <label class="vsc-field"><VsIcon name="tag" /><span>Test file badge</span><input v-model="editor.badge" type="checkbox"></label>
        </div>
      </template>

      <div class="vsc-watermark">
        <div>
          <strong>{{ preset }}</strong>
          {{ dirty
            ? tr('The preset has changes: Save writes them.', 'В пресете есть изменения: Save их запишет.')
            : tr('Pick another preset or change an option: no JSON to edit.', 'Выберите другой пресет или измените параметр: JSON править не нужно.') }}
        </div>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Switch the preset, change the coverage engine, then save.', 'Переключите пресет, смените движок покрытия и сохраните.') }}</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-form {
  padding: 4px 12px 12px 20px;
}

.vsc-field {
  display: grid;
  grid-template-columns: 16px minmax(120px, 1fr) minmax(0, 1.3fr);
  align-items: center;
  gap: 8px;
  min-height: 30px;
}

.vsc-field input[type="checkbox"] {
  justify-self: start;
  accent-color: var(--vsc-button);
}

.vsc-field-buttons {
  display: flex;
  gap: 6px;
  margin: 0 0 4px 24px;
}

.vsc-field-buttons .vsc-button:disabled {
  opacity: .5;
  cursor: default;
}

.vsc-input {
  height: 26px;
  min-width: 0;
  padding: 0 6px;
  border: 1px solid var(--vsc-input-border);
  border-radius: 2px;
  background: var(--vsc-input);
  color: var(--vsc-text);
  font: inherit;
}

select.vsc-input {
  appearance: none;
  padding-right: 24px;
  background: var(--vsc-input) no-repeat right 6px center / 12px url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27 fill=%27none%27 stroke=%27%23888%27 stroke-width=%271.4%27%3E%3Cpath d=%27M4 6l4 4 4-4%27/%3E%3C/svg%3E");
}

.vsc-input:focus {
  outline: 1px solid var(--vsc-focus);
  outline-offset: -1px;
}

.vsc-input:disabled {
  opacity: .6;
}

.vsc-with-button {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.vsc-with-button .vsc-input {
  flex: 1;
  width: 0;
}

.vsc-chips {
  display: flex;
  align-items: center;
  gap: 6px;
}

.vsc-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 4px 0 6px;
  border-radius: 3px;
  background: var(--vsc-secondary);
  line-height: 20px;
}

.vsc-group {
  margin: 8px 0 2px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--vsc-text-dim);
}
</style>
