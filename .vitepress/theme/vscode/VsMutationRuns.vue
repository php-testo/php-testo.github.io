<script setup lang="ts">
import { computed, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import { useMenu } from './demo'
import { RUNS, scoreOf, type MutationRun } from './mutants'

/** The Mutation Runs view: the kept mutation runs, pinned first, then the newest. A click shows a run in Mutations. */
const shown = defineModel<string>({ required: true })
const emit = defineEmits<{ say: [en: string, ru: string], rerun: [id: string] }>()
const menu = useMenu()

const pinned = ref<string[]>(['greeter'])
const rows = computed(() => [...RUNS].sort((a, b) => Number(pinned.value.includes(b.id)) - Number(pinned.value.includes(a.id))))

function labelOf(run: MutationRun) {
  const { msi, escaped } = scoreOf(run.files)
  return [run.label, 'Passed', `MSI ${msi}%`, `${escaped} escaped`, `${run.seconds}s`].join('  ·  ')
}

function pin(run: MutationRun, on: boolean) {
  pinned.value = on ? [...pinned.value, run.id] : pinned.value.filter(id => id !== run.id)
  emit('say', on ? 'Pinned: the history keeps this mutation run' : 'Unpinned: newer runs may push this one out',
    on ? 'Закреплён: история сохранит этот мутационный прогон' : 'Откреплён: более новые прогоны могут его вытеснить')
}

function runMenu(event: MouseEvent, run: MutationRun) {
  const on = pinned.value.includes(run.id)
  menu.open(event, [
    [{ label: on ? 'Unpin' : 'Pin', run: () => pin(run, !on) }],
    [
      ...(run.report ? [{ label: 'Open Mutation Report' }] : []),
      { label: 'Rerun Mutation Testing', run: () => emit('rerun', run.id) },
    ],
    [{ label: 'Reveal Test Run', run: () => emit('say', `History selects the Testo run «${run.label}»`, `History выделяет прогон Testo «${run.label}»`) }],
  ])
}
</script>

<template>
  <div class="vsc-runs" role="tree">
    <div
      v-for="run in rows"
      :key="run.id"
      class="vsc-row"
      :class="{ 'is-selected': shown === run.id }"
      style="padding-left: 20px"
      role="treeitem"
      @click="shown = run.id"
      @contextmenu="runMenu($event, run)"
    >
      <VsIcon :name="pinned.includes(run.id) ? 'pinned' : 'pass'" :class="{ 'vsc-run-pass': !pinned.includes(run.id) }" />
      <span class="vsc-row-label">{{ labelOf(run) }}</span>
      <span class="vsc-row-note">{{ run.at }}{{ shown === run.id ? ' · shown' : '' }}</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-runs {
  flex: none;
}

.vsc-row-label {
  white-space: pre;
}

.vsc-run-pass {
  color: var(--vsc-pass);
}
</style>
