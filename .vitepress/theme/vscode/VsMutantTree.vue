<script setup lang="ts">
import { computed, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import { ESCAPED, FILES, MSI, MUTANT_COUNT, keyOf, type Mutant } from './mutants'

/** The mutants of a run in the Mutations view, grouped by file, mutator or status, with the MSI above them. */
const selected = defineModel<string | null>({ default: null })
const props = defineProps<{ groupBy: 'file' | 'mutator' | 'status' }>()

interface Group {
  name: string
  php: boolean
  mutants: (Mutant & { path: string })[]
}

const groups = computed<Group[]>(() => {
  const all = FILES.flatMap(f => f.mutants.map(m => ({ ...m, path: f.path })))
  if (props.groupBy === 'file') return FILES.map(f => ({ name: f.path, php: true, mutants: all.filter(m => m.path === f.path) }))
  const by = (m: Mutant) => props.groupBy === 'mutator' ? m.mutator : m.status
  const names = [...new Set(all.map(by))].sort((a, b) => props.groupBy === 'status' ? (a === 'Escaped' ? -1 : 1) : a.localeCompare(b))
  return names.map(name => ({ name, php: false, mutants: all.filter(m => by(m) === name) }))
})

const closed = ref<Record<string, boolean>>({})
const isOpen = (g: Group) => closed.value[g.name] === undefined ? g.mutants.some(m => m.status === 'Escaped') : !closed.value[g.name]
</script>

<template>
  <div class="vsc-scroll" role="tree">
    <div class="vsc-row vsc-row-note" style="padding-left: 18px; cursor: default">MSI {{ MSI }}% · covered 100% · {{ ESCAPED }} escaped · {{ MUTANT_COUNT }} of {{ MUTANT_COUNT }} · 7s</div>
    <template v-for="g in groups" :key="g.name">
      <div class="vsc-row" style="padding-left: 8px" role="treeitem" :aria-expanded="isOpen(g)" @click="closed[g.name] = isOpen(g)">
        <span class="vsc-twisty"><VsIcon :name="isOpen(g) ? 'chevron-down' : 'chevron-right'" /></span>
        <span v-if="g.php" class="vsc-php-dot" />
        <span class="vsc-row-label">{{ g.name }}</span>
        <span class="vsc-row-note">{{ g.mutants.filter(m => m.status === 'Escaped').length ? `${g.mutants.filter(m => m.status === 'Escaped').length} escaped · ` : '' }}{{ g.mutants.filter(m => m.status === 'Killed').length }} of {{ g.mutants.length }}</span>
      </div>
      <template v-if="isOpen(g)">
        <div
          v-for="m in g.mutants"
          :key="keyOf(m, m.path)"
          class="vsc-row"
          :class="{ 'is-selected': selected === keyOf(m, m.path) }"
          style="padding-left: 30px"
          role="treeitem"
          @click="selected = keyOf(m, m.path)"
        >
          <VsIcon :name="m.status === 'Killed' ? 'check' : 'close'" :class="m.status === 'Killed' ? 'vsc-pass' : 'vsc-fail'" />
          <span class="vsc-row-label">{{ groupBy === 'mutator' ? m.path.replace('src/', '') : m.mutator }}</span>
          <span class="vsc-row-note">line {{ m.line }} · {{ m.status }}</span>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.vsc-php-dot {
  flex: none;
  width: 14px;
  height: 9px;
  border-radius: 50%;
  background: var(--vsc-php);
}
</style>
