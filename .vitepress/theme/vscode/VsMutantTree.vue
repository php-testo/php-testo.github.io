<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import { useMenu, type MenuItem } from './demo'
import { keyOf, scoreOf, type Mutant, type SourceFile } from './mutants'

/**
 * The mutants of a run in the Mutations view, grouped by file, mutator or status, with the score above them. A click
 * selects a mutant, a double-click opens its line.
 */
const selected = defineModel<string | null>({ default: null })
const props = defineProps<{
  groupBy: 'file' | 'mutator' | 'status'
  files: SourceFile[]
  seconds: number
  /** The mutants written into their file by Apply Mutation. */
  applied: string[]
}>()
const emit = defineEmits<{ open: [key: string], apply: [key: string], revert: [key: string] }>()
const menu = useMenu()

interface Group {
  name: string
  mutants: (Mutant & { path: string })[]
}

const score = computed(() => scoreOf(props.files))
const summary = computed(() => [`MSI ${score.value.msi}%`, 'covered 100%', `${score.value.escaped} escaped`, `${score.value.total} of ${score.value.total}`, `${props.seconds}s`].join('  ·  '))

const groups = computed<Group[]>(() => {
  const all = props.files.flatMap(f => f.mutants.map(m => ({ ...m, path: f.path })))
  if (props.groupBy === 'file') return props.files.map(f => ({ name: f.path, mutants: all.filter(m => m.path === f.path) }))
  const by = (m: Mutant) => props.groupBy === 'mutator' ? m.mutator : m.status
  const names = [...new Set(all.map(by))].sort((a, b) => props.groupBy === 'status' ? (a === 'Escaped' ? -1 : 1) : a.localeCompare(b))
  return names.map(name => ({ name, mutants: all.filter(m => by(m) === name) }))
})

const closed = ref<Record<string, boolean>>({})
const isOpen = (g: Group) => closed.value[g.name] === undefined ? g.mutants.some(m => m.status === 'Escaped') : !closed.value[g.name]

/** Mutants run again by «Rerun Mutants»: they spin for a moment and keep their status, as the tests did not change. */
const rerunning = ref<string[]>([])
let timer: ReturnType<typeof setTimeout> | undefined
function rerun(keys: string[]) {
  clearTimeout(timer)
  rerunning.value = keys
  timer = setTimeout(() => rerunning.value = [], 1400)
}
onBeforeUnmount(() => clearTimeout(timer))
defineExpose({ rerun })

const keysOf = (g: Group) => g.mutants.map(m => keyOf(m, m.path))

function groupMenu(event: MouseEvent, g: Group) {
  menu.open(event, [[{ label: 'Rerun Mutants', run: () => rerun(keysOf(g)) }]])
}

function mutantMenu(event: MouseEvent, key: string) {
  selected.value = key
  const edit: MenuItem[] = props.applied.includes(key)
    ? [{ label: 'Revert Mutation', run: () => emit('revert', key) }]
    : [{ label: 'Apply Mutation', run: () => emit('apply', key) }, { label: 'Ignore This Statement' }]
  menu.open(event, [
    [{ label: 'Rerun Mutants', run: () => rerun([key]) }, { label: 'Edit Source', run: () => emit('open', key) }, { label: 'Show Output' }],
    [{ label: 'Tests' }],
    edit,
    [{ label: 'Copy Mutation ID' }],
  ])
}

const labelOf = (m: Mutant & { path: string }) => {
  const file = m.path.replace('src/', '')
  return props.groupBy === 'file' ? m.mutator : props.groupBy === 'mutator' ? file : `${m.mutator} · ${file}`
}

const noteOf = (m: Mutant, key: string) => [`line ${m.line}`, m.status, ...(props.applied.includes(key) ? ['applied'] : [])].join('  ·  ')

const groupNote = (g: Group) => {
  const escaped = g.mutants.filter(m => m.status === 'Escaped').length
  if (props.groupBy === 'status') return `${g.mutants.length}`
  const count = props.groupBy === 'file' ? `${g.mutants.length - escaped} of ${g.mutants.length}` : `${g.mutants.length}`
  return [...(escaped ? [`${escaped} escaped`] : []), count].join('  ·  ')
}

const iconOf = (m: Mutant, key: string) => rerunning.value.includes(key) ? 'loading' : m.status === 'Killed' ? 'testo:passed' : 'testo:failed'
</script>

<template>
  <div class="vsc-scroll" role="tree">
    <div class="vsc-row vsc-row-note" style="padding-left: 18px; cursor: default">{{ summary }}</div>
    <template v-for="g in groups" :key="g.name">
      <div class="vsc-row" style="padding-left: 8px" role="treeitem" :aria-expanded="isOpen(g)" @click="closed[g.name] = isOpen(g)" @contextmenu="groupMenu($event, g)">
        <span class="vsc-twisty"><VsIcon :name="isOpen(g) ? 'chevron-down' : 'chevron-right'" /></span>
        <VsIcon v-if="groupBy === 'file'" name="file:php" />
        <VsIcon v-else-if="groupBy === 'mutator'" name="symbol-method" class="vsc-symbol" />
        <span class="vsc-row-label">{{ groupBy === 'file' ? g.name.replace('src/', '') : g.name }}</span>
        <span class="vsc-row-note">{{ groupNote(g) }}</span>
      </div>
      <template v-if="isOpen(g)">
        <div
          v-for="m in g.mutants"
          :key="keyOf(m, m.path)"
          class="vsc-row vsc-mutant"
          :class="{ 'is-selected': selected === keyOf(m, m.path) }"
          style="padding-left: 30px"
          role="treeitem"
          @click="selected = keyOf(m, m.path)"
          @dblclick="emit('open', keyOf(m, m.path))"
          @contextmenu="mutantMenu($event, keyOf(m, m.path))"
        >
          <VsIcon :name="iconOf(m, keyOf(m, m.path))" :class="{ 'vsc-spin': rerunning.includes(keyOf(m, m.path)) }" />
          <span class="vsc-row-label">{{ labelOf(m) }}</span>
          <span class="vsc-row-note">{{ noteOf(m, keyOf(m, m.path)) }}</span>
          <button class="vsc-action vsc-mutant-action" data-tip="Edit Source" aria-label="Edit Source" @click.stop="emit('open', keyOf(m, m.path))"><VsIcon name="go-to-file" /></button>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.vsc-row-note {
  white-space: pre;
}

.vsc-symbol {
  color: var(--vsc-symbol-method);
}

.vsc-mutant-action {
  display: none;
  margin-left: auto;
}

.vsc-mutant:hover .vsc-mutant-action,
.vsc-mutant.is-selected .vsc-mutant-action {
  display: flex;
}
</style>
