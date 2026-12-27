<script setup lang="ts">
import { ref } from 'vue'
import VsIcon from './VsIcon.vue'
import VsMutantDiff from './VsMutantDiff.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useTr } from './demo'
import { ESCAPED_KEY } from './mutants'

/** The Mutations view after a run, and the diff of the selected mutant. */
const tr = useTr()
const menu = provideMenu()

const groupBy = ref<'file' | 'mutator' | 'status'>('file')
const selected = ref<string | null>(ESCAPED_KEY)
const mode = ref<'unified' | 'split'>('unified')

function groupMenu(event: MouseEvent) {
  menu.open(event, [[
    { label: 'File', run: () => groupBy.value = 'file' },
    { label: 'Mutator', run: () => groupBy.value = 'mutator' },
    { label: 'Status', run: () => groupBy.value = 'status' },
  ]])
}

function moreMenu(event: MouseEvent) {
  menu.open(event, [
    [{ label: 'Filter by Mutator…' }, { label: 'Mutant Statuses in Editor…' }],
    [{ label: 'Show Output' }],
    [{ label: 'Mutation Options…' }],
    [{ label: 'Check Mutation Testing Setup' }],
  ])
}
</script>

<template>
  <div>
    <VsWindow active="mutations" :label="tr('The Mutations view after a run, with the diff of an escaped mutant', 'Панель Mutations после прогона и дифф выжившего мутанта')" :height="440" :side-width="340">
      <template #side>
        <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
          <span class="vsc-tools">
            <span class="vsc-tool" data-tip="Select Mutation Run…"><VsIcon name="history" /></span>
            <span class="vsc-tool" data-tip="Rerun Mutation Testing"><VsIcon name="debug-rerun" /></span>
            <span class="vsc-tool" data-tip="Rerun Escaped Mutants"><VsIcon name="refresh" /></span>
            <span class="vsc-tool" data-tip="Show Only Escaped"><VsIcon name="filter" /></span>
            <button class="vsc-tool vsc-pulse" data-tip="Group By" aria-label="Group By" @click="groupMenu"><VsIcon name="list-tree" /></button>
            <span class="vsc-tool" data-tip="Pin"><VsIcon name="pin" /></span>
            <span class="vsc-tool" data-tip="Hide Mutants in Editor"><VsIcon name="eye" /></span>
            <button class="vsc-tool" data-tip="More Actions…" aria-label="More Actions…" @click="moreMenu"><VsIcon name="ellipsis" /></button>
          </span>
        </div>
        <VsMutantTree :key="groupBy" v-model="selected" :group-by="groupBy" />
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutation Runs</span></div>
      </template>

      <VsMutantDiff v-model:mode="mode" :mutant="selected" />
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Pick a mutant to see its diff; switch to side by side, or group the mutants another way. A right click opens the menu of a mutant.', 'Выберите мутанта, чтобы увидеть его дифф, покажите две версии рядом или сгруппируйте мутантов иначе. Правый клик открывает меню мутанта.') }}</span>
    </div>
  </div>
</template>
