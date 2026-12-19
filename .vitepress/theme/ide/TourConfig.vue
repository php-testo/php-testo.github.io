<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import IdeIcon from './IdeIcon.vue'
import { UNIT } from './unit'

type Kind = 'run' | 'debug' | 'coverage' | 'mutation'

/** The Run/Debug Configurations dialog of the IDE, open on the configuration of the tour. */
const props = defineProps<{
  /** The kind of the run being edited: the main button of the dialog starts the same. */
  kind: Kind
  /** The section the form is scrolled to. */
  at?: 'filter' | 'reports' | 'share'
}>()

const stored = defineModel<boolean>('stored', { required: true })
/** The folder of the project the stored configuration goes to. */
const folder = defineModel<string>('folder', { required: true })

// --- the gear next to Store as project file: where the file goes

const PROJECT = 'shop'
const placing = ref(false)
const place = ref('')

function openPlace() {
  place.value = `${PROJECT}/${folder.value}`
  placing.value = !placing.value
}

function applyPlace() {
  folder.value = place.value.trim().replace(/\\/g, '/').replace(new RegExp(`^${PROJECT}/?`), '').replace(/\/+$/, '') || '.run'
  placing.value = false
}
const emit = defineEmits<{ close: [], launch: [kind: Kind] }>()

const LAUNCH: Record<Kind, { icon: string, text: string }> = {
  run: { icon: 'run', text: 'Run' },
  debug: { icon: 'debug', text: 'Debug' },
  coverage: { icon: 'run-coverage', text: 'Cover' },
  mutation: { icon: 'mutation-run', text: 'Mutate' },
}

const SCOPES = ['Directory', 'File', 'Method', 'Suite', 'Defined in the configuration file']
const scope = ref(SCOPES[4])
const reports = ref({ html: true, junit: true })
const coverageReports = ref({ clover: false, cobertura: true, xml: true })
const flags = ref({ covering: false, uncovered: false, timeouts: false })
const types = ref<string[]>([])
const suites = ref<string[]>([])
const typing = ref({ types: '', suites: '' })
const changed = ref(false)

/** A tag field: Enter turns the text into a tag, and Backspace in an empty field takes the last one back. */
function addTag(list: string[], field: 'types' | 'suites') {
  const text = typing.value[field].trim()
  if (text && !list.includes(text)) list.push(text)
  typing.value[field] = ''
}

function dropLast(list: string[], field: 'types' | 'suites') {
  if (!typing.value[field]) list.pop()
}

// --- the groups: the + of each field lists those the #[Group] attributes of the project name

const FOUND = [...new Set(Object.values(UNIT).flatMap(code => [...code.matchAll(/#\[Group\('([^']+)'\)\]/g)].map(m => m[1])))].sort()
const groups = ref({ include: [] as string[], exclude: [] as string[] })
const picker = ref<'include' | 'exclude' | null>(null)
const naming = ref<string | null>(null)
const offered = computed(() => picker.value ? FOUND.filter(name => !groups.value[picker.value!].includes(name)) : [])

function pick(name: string) {
  const list = groups.value[picker.value!]
  if (name.trim() && !list.includes(name.trim())) list.push(name.trim())
  changed.value = true
  closePicker()
}

const nameInput = ref<HTMLInputElement[]>([])

async function typeName() {
  naming.value = ''
  await nextTick()
  nameInput.value[0]?.focus()
}

function closePicker() {
  picker.value = null
  naming.value = null
}

// A click anywhere else closes the list, as with every popup of the IDE.
const outside = (event: Event) => {
  const target = event.target as Element
  if (!target.closest('.tour-config-picker, .tour-config-add')) closePicker()
  if (!target.closest('.tour-config-place, .tour-config-gear')) placing.value = false
}
addEventListener('pointerdown', outside)
onBeforeUnmount(() => removeEventListener('pointerdown', outside))

const form = ref<HTMLElement>()

watch(() => props.at, async at => {
  await nextTick()
  const page = form.value
  if (!page) return
  const section = at && page.querySelector<HTMLElement>(`[data-tour~="config-${at}"]`)
  const top = section ? page.scrollTop + section.getBoundingClientRect().top - page.getBoundingClientRect().top - 8 : 0
  page.scrollTo({ top, behavior: 'smooth' })
}, { immediate: true })
</script>

<template>
  <div class="tour-config ide-popup" role="dialog" aria-label="Run/Debug Configurations" data-tour="config" @input="changed = true" @keydown.esc="emit('close')">
    <header class="tour-config-title">
      <IdeIcon name="testo" :x="8" :y="8" />
      Run/Debug Configurations
      <span class="tour-space" />
      <button type="button" title="Close" @click="emit('close')"><IdeIcon name="close-small" :x="8" :y="8" /></button>
    </header>

    <aside class="tour-config-tree">
      <div class="tour-config-tools" aria-hidden="true">
        <i class="tour-box" /><i class="tour-box" /><IdeIcon name="copy" :x="8" :y="8" /><i class="tour-box" /><IdeIcon name="folder" :x="8" :y="8" /><IdeIcon name="sort" :x="8" :y="8" />
      </div>
      <div class="tour-config-node"><IdeIcon name="chevron-down" :x="8" :y="8" /><IdeIcon name="testo" :x="8" :y="8" /><b>Testo</b></div>
      <div class="tour-config-node is-on"><span class="tour-indent" /><IdeIcon name="testo-file" :x="8" :y="8" />testo.php</div>
      <span class="tour-space" />
      <span class="tour-config-link">Edit configuration templates…</span>
    </aside>

    <div ref="form" class="tour-config-form">
      <div class="tour-config-head">
        <label class="tour-config-field">
          <span><u>N</u>ame:</span>
          <input value="testo.php" spellcheck="false">
        </label>
        <label><input type="checkbox"> Allow multiple instances</label>
        <span class="tour-config-share" data-tour="config-share">
          <label><input v-model="stored" type="checkbox"> Store as project file</label>
          <button type="button" class="tour-config-gear" title="Store configuration file in…" @click="openPlace"><IdeIcon name="settings" :x="8" :y="8" /></button>
          <span v-if="placing" class="tour-config-place" @keydown.esc.stop="placing = false">
            <span>Store configuration file in:</span>
            <span class="tour-config-input is-path"><input v-model="place" spellcheck="false" @keydown.enter.prevent="applyPlace"><IdeIcon name="folder" :x="8" :y="8" /></span>
            <button type="button" @click="applyPlace">Done</button>
          </span>
        </span>
      </div>

      <fieldset data-tour="config-runner">
        <legend>Test Runner</legend>
        <div class="tour-config-row">
          <span>Test scope:</span>
          <label v-for="name in SCOPES" :key="name"><input v-model="scope" type="radio" :value="name"> {{ name }}</label>
        </div>
        <div class="tour-config-row">
          <label><input type="checkbox" checked> Use alternative configuration file:</label>
          <span class="tour-config-input is-path">shop/testo.php<IdeIcon name="folder" :x="8" :y="8" /></span>
        </div>
        <label class="tour-config-field">
          <span>Test runner options:</span>
          <input value="" spellcheck="false">
        </label>
      </fieldset>

      <fieldset>
        <legend>Command Line</legend>
        <label class="tour-config-field">
          <span>Interpreter:</span>
          <select><option>Project default (PHP 8.4)</option></select>
        </label>
        <p class="tour-config-help">Profiles of Settings | PHP | CLI Interpreters; the project default follows the active one</p>
        <label class="tour-config-field"><span>Interpreter options:</span><input spellcheck="false"></label>
        <label class="tour-config-field"><span>Testo executable:</span><input spellcheck="false"></label>
        <p class="tour-config-help">Empty takes the one of Settings | PHP | Test Frameworks, then of composer</p>
        <label class="tour-config-field"><span>Custom working directory:</span><input spellcheck="false"></label>
        <p class="tour-config-help">Empty runs where testo.php is, or else in the project the executable belongs to</p>
        <label class="tour-config-field"><span>Environment variables:</span><input placeholder="Environment variables" spellcheck="false"></label>
      </fieldset>

      <fieldset data-tour="config-filter">
        <legend>Filter</legend>
        <div class="tour-config-field">
          <span>Types:</span>
          <span class="tour-config-tags">
            <span v-for="tag in types" :key="tag" class="tour-config-tag">{{ tag }}<button type="button" title="Remove" @click="types.splice(types.indexOf(tag), 1)"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg></button></span>
            <input v-model="typing.types" placeholder="Type name, Enter to add" spellcheck="false" @keydown.enter.prevent="addTag(types, 'types')" @keydown.backspace="dropLast(types, 'types')">
          </span>
        </div>
        <p class="tour-config-help">One --type= per tag, e.g. test, inline, bench; ! excludes the type</p>
        <div class="tour-config-field">
          <span>Suites:</span>
          <span class="tour-config-tags">
            <span v-for="tag in suites" :key="tag" class="tour-config-tag">{{ tag }}<button type="button" title="Remove" @click="suites.splice(suites.indexOf(tag), 1)"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg></button></span>
            <input v-model="typing.suites" placeholder="Suite name, Enter to add" spellcheck="false" @keydown.enter.prevent="addTag(suites, 'suites')" @keydown.backspace="dropLast(suites, 'suites')">
          </span>
        </div>
        <p class="tour-config-help">One --suite= per tag, on top of the scope; type a name and press Enter</p>
        <template v-for="(label, list) in { include: 'Groups:', exclude: 'Exclude groups:' }" :key="list">
          <div class="tour-config-field">
            <span>{{ label }}</span>
            <span class="tour-config-tags">
              <span v-for="tag in groups[list]" :key="tag" class="tour-config-tag">{{ tag }}<button type="button" title="Remove" @click="groups[list].splice(groups[list].indexOf(tag), 1)"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg></button></span>
              <span v-if="!groups[list].length" class="tour-config-dim">No groups</span>
              <button type="button" class="tour-config-add" title="Add a group" @click="picker = picker === list ? null : list"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg></button>
              <span v-if="picker === list" class="tour-config-picker" role="menu" @keydown.esc.stop="closePicker">
                <span class="tour-config-picker-title">Add a group</span>
                <button v-for="name in offered" :key="name" type="button" role="menuitem" @click="pick(name)"><i class="tour-popup-gap" />{{ name }}</button>
                <input v-if="naming !== null" v-model="naming" placeholder="Type a name…" spellcheck="false" ref="nameInput" @keydown.enter.prevent="pick(naming)">
                <button v-else type="button" role="menuitem" @click="typeName"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></svg>Type a name…</button>
              </span>
            </span>
          </div>
          <p v-if="list === 'include'" class="tour-config-help">One --group= per tag; names come from the #[Group] attributes of the project</p>
        </template>
        <p class="tour-config-help">One --group=! per tag: the CLI reads the ! prefix as an exclusion</p>
      </fieldset>

      <fieldset data-tour="config-reports">
        <legend>Reports</legend>
        <div class="tour-config-row">
          <span>Write:</span>
          <label><input v-model="reports.html" type="checkbox"> HTML</label>
          <label><input v-model="reports.junit" type="checkbox"> JUnit</label>
        </div>
        <p class="tour-config-help">--log-html / --log-junit into an IDE-managed folder, kept in the run history</p>
      </fieldset>

      <fieldset data-tour="config-coverage">
        <legend>Coverage</legend>
        <label class="tour-config-field"><span>Preferred engine:</span><select class="is-short"><option>Xdebug</option><option>PCOV</option></select></label>
        <label class="tour-config-field"><span>Level:</span><select class="is-short"><option>auto</option><option>line</option><option>branch</option><option>path</option></select></label>
        <p class="tour-config-help">--coverage-level=; auto leaves it to testo.php, or collects branches when Xdebug and Cobertura or Clover are on</p>
        <div class="tour-config-row">
          <span>Reports:</span>
          <label><input v-model="coverageReports.clover" type="checkbox"> Clover</label>
          <label><input v-model="coverageReports.cobertura" type="checkbox"> Cobertura</label>
          <label><input v-model="coverageReports.xml" type="checkbox"> coverage-xml</label>
        </div>
        <label class="tour-config-field"><span>Additional options:</span><input value="--type=!bench" spellcheck="false"></label>
        <p class="tour-config-help">Arguments added to Coverage runs only. The default keeps benchmarks out of coverage</p>
      </fieldset>

      <fieldset data-tour="config-mutation">
        <legend>Mutation Testing (Infection)</legend>
        <label class="tour-config-field"><span>Mutate:</span><select class="is-medium"><option>Files this run covers</option><option>Lines changed in git</option><option>Everything infection.json5 names</option></select></label>
        <label class="tour-config-field"><span>Git base:</span><input spellcheck="false"></label>
        <label class="tour-config-field"><span>Threads:</span><select class="is-short"><option /><option>max</option><option>1</option><option>2</option><option>4</option><option>8</option></select></label>
        <p class="tour-config-help">Empty leaves threads to infection.json5</p>
        <div class="tour-config-row">
          <span>Flags:</span>
          <label><input v-model="flags.covering" type="checkbox"> --only-covering-test-cases</label>
          <label><input v-model="flags.uncovered" type="checkbox"> --with-uncovered</label>
          <label><input v-model="flags.timeouts" type="checkbox"> --with-timeouts</label>
        </div>
        <label class="tour-config-field"><span>Mutators:</span><input spellcheck="false"></label>
        <label class="tour-config-field"><span>Static analysis:</span><select class="is-short"><option /><option>phpstan</option></select></label>
        <label class="tour-config-field"><span>Additional options:</span><input spellcheck="false"></label>
        <p class="tour-config-help">Appended last; these arguments take precedence over the fields above</p>
      </fieldset>

    </div>

    <footer class="tour-config-buttons">
      <span class="tour-config-help-button" aria-hidden="true">?</span>
      <span class="tour-space" />
      <button type="button" class="tour-config-launch" @click="emit('launch', kind)">
        <IdeIcon :name="LAUNCH[kind].icon" :x="8" :y="8" />{{ LAUNCH[kind].text }}
      </button>
      <button type="button" class="is-main" @click="emit('close')">OK</button>
      <button type="button" @click="emit('close')">Cancel</button>
      <button type="button" :disabled="!changed" @click="changed = false">Apply</button>
    </footer>
  </div>
</template>
