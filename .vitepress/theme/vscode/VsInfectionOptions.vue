<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import VsWindow from './VsWindow.vue'
import { useDemo, useTr } from './demo'

/** The Infection Options section of the Mutations sidebar: what the next mutation run of a folder passes to Infection. */
const tr = useTr()
const { events, say } = useDemo()

interface Options {
  scope: 'covered' | 'git' | 'all'
  base: string
  threads: string
  covering: boolean
  uncovered: boolean
  timeouts: boolean
}

const SCOPES = [
  { value: 'covered', label: 'Files this run covers' },
  { value: 'git', label: 'Lines changed in git' },
  { value: 'all', label: 'Everything infection.json5 names' },
] as const

const THREADS = [
  { value: '', label: 'From infection.json5' },
  { value: 'max', label: 'All cores (max)' },
  ...['1', '2', '4', '8'].map(value => ({ value, label: value })),
]

const FLAGS = [
  { key: 'covering', flag: '--only-covering-test-cases', hint: 'Run only the tests covering the mutated line' },
  { key: 'uncovered', flag: '--with-uncovered', hint: 'Mutate uncovered code too' },
  { key: 'timeouts', flag: '--with-timeouts', hint: 'Count timeouts as escaped' },
] as const

const HINTS = {
  scope: '--filter with the files the run covers, --git-diff-lines, or no filter at all; Infection takes only one of them',
  base: '--git-diff-base for "Lines changed in git", e.g. origin/main; empty is Infection\'s default',
  threads: '--threads=<n|max>; empty leaves it to infection.json5',
}

const folder = reactive<Options>({ scope: 'covered', base: '', threads: '4', covering: false, uncovered: false, timeouts: false })
const PRESET = { name: 'Nightly', options: { scope: 'git', base: 'origin/main', threads: 'max', covering: true, uncovered: true, timeouts: false } as Options }

/** A run preset of the folder that is active: its own Infection options apply, the folder's wait. */
const preset = ref(false)
const shown = computed(() => preset.value ? PRESET.options : folder)

const args = computed(() => {
  const o = shown.value
  const out: string[] = []
  if (o.scope === 'covered') out.push('--filter=src/Discount.php,src/Grader.php')
  if (o.scope === 'git') out.push('--git-diff-lines', ...(o.base ? [`--git-diff-base=${o.base}`] : []))
  if (o.threads) out.push(`--threads=${o.threads}`)
  for (const f of FLAGS) if (o[f.key]) out.push(f.flag)
  return out
})

function togglePreset() {
  preset.value = !preset.value
  say(preset.value
    ? tr(`Preset «${PRESET.name}» is active: Infection Options shows its values and does not edit them`, `Пресет «${PRESET.name}» активен: Infection Options показывает его значения и не даёт их менять`)
    : tr('No preset is active: Infection Options edits the folder again', 'Активного пресета нет: Infection Options снова меняет настройки папки'))
}
</script>

<template>
  <div>
    <VsWindow active="mutations" :label="tr('The Infection Options section of the Mutations sidebar', 'Раздел Infection Options боковой панели Mutations')" :events="events" :height="400" :side-width="420" :narrow-side="400" :narrow-main="0">
      <template #side>
        <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Infection Options</span></div>
        <div class="vsc-scroll vsc-form">
          <p v-if="preset" class="vsc-preset-note">Preset «{{ PRESET.name }}» is active: its Infection options apply. Edit them in Settings.</p>
          <label class="vsc-field" :title="HINTS.scope"><VsIcon name="target" /><span>Mutate</span>
            <select v-model="shown.scope" class="vsc-input vsc-pulse" :disabled="preset">
              <option v-for="s in SCOPES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </label>
          <label class="vsc-field" :title="HINTS.base"><VsIcon name="git-branch" /><span>Git base</span>
            <input v-model="shown.base" class="vsc-input" :disabled="preset">
          </label>
          <label class="vsc-field" :title="HINTS.threads"><VsIcon name="server-process" /><span>Threads</span>
            <select v-model="shown.threads" class="vsc-input" :disabled="preset">
              <option v-for="t in THREADS" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
          </label>
          <div class="vsc-group">Flags</div>
          <label v-for="f in FLAGS" :key="f.key" class="vsc-field vsc-flag-row" :title="f.hint">
            <VsIcon name="symbol-boolean" /><span class="vsc-flag">{{ f.flag }}</span>
            <input v-model="shown[f.key]" type="checkbox" :disabled="preset">
          </label>
          <button class="vsc-link">Edit Infection Options…</button>
        </div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutations</span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutant Diff</span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutation Runs</span></div>
      </template>

      <div class="vsc-watermark">
        <div>
          {{ tr('The next mutation run passes Infection:', 'Следующий мутационный прогон передаст в Infection:') }}
          <code class="vsc-args"><template v-if="args.length"><span v-for="a in args" :key="a">{{ a }}</span></template><template v-else>{{ tr('no options: everything comes from infection.json5', 'никаких параметров: всё берётся из infection.json5') }}</template></code>
        </div>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Change what to mutate or the threads, and see what Infection gets.', 'Поменяйте, что мутировать, или число потоков и посмотрите, что получит Infection.') }}</span>
      <button class="vsc-caption-button" @click="togglePreset">
        {{ preset
          ? tr(`Turn preset «${PRESET.name}» off`, `Выключить пресет «${PRESET.name}»`)
          : tr(`Make preset «${PRESET.name}» active`, `Включить пресет «${PRESET.name}»`) }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.vsc-preset-note {
  margin: 4px 0 6px;
  color: var(--vsc-text-dim);
  line-height: 1.4;
}

/* A flag is longer than the labels above it: its checkbox follows it rather than the column of the controls. */
.vsc-flag-row {
  grid-template-columns: 16px max-content auto;
}

.vsc-flag {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
}

.vsc-link {
  margin: 10px 0 0 24px;
  padding: 0;
  color: var(--vsc-link);
  cursor: pointer;
}

.vsc-link:hover {
  text-decoration: underline;
}

.vsc-args {
  display: block;
  margin-top: 8px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  white-space: normal;
}

.vsc-args span {
  display: inline-block;
  max-width: 100%;
  overflow-wrap: anywhere;
  margin-right: .6em;
}

.vsc-caption-button {
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  color: var(--vp-c-brand-1);
  font-size: 13px;
  cursor: pointer;
}

.vsc-caption-button:hover {
  border-color: var(--vp-c-brand-1);
}
</style>
