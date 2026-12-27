<script setup lang="ts">
import { computed, ref } from 'vue'
import VsIcon from './VsIcon.vue'
import VsMutantDiff from './VsMutantDiff.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsWindow from './VsWindow.vue'
import { useTr } from './demo'
import { ESCAPED_KEY, FILES, keyOf } from './mutants'

/** The Mutations view after a run, and the diff of the selected mutant. */
const tr = useTr()

const GROUPS = ['file', 'mutator', 'status'] as const
const groupBy = ref<typeof GROUPS[number]>('file')
const groupName = computed(() => ({ file: 'File', mutator: 'Mutator', status: 'Status' })[groupBy.value])
const selected = ref<string | null>(ESCAPED_KEY)
const mode = ref<'unified' | 'split'>('unified')

const ALL = FILES.flatMap(f => f.mutants.map(m => keyOf(m, f.path)))
function step(delta: number) {
  const at = ALL.indexOf(selected.value ?? '')
  selected.value = ALL[(at + delta + ALL.length) % ALL.length]
}

function regroup() {
  groupBy.value = GROUPS[(GROUPS.indexOf(groupBy.value) + 1) % GROUPS.length]
}
</script>

<template>
  <div>
    <VsWindow active="mutations" :label="tr('The Mutations view after a run, with the diff of an escaped mutant', 'Панель Mutations после прогона и дифф выжившего мутанта')" :height="440" :side-width="340">
      <template #side>
        <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="more" /></span></span></div>
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
          <span class="vsc-tools">
            <span class="vsc-tool"><VsIcon name="history" /></span>
            <span class="vsc-tool"><VsIcon name="rerun" /></span>
            <span class="vsc-tool"><VsIcon name="filter" /></span>
            <button class="vsc-tool vsc-pulse" :data-tip="`Group by: ${groupName}`" :aria-label="`Group by: ${groupName}`" @click="regroup"><VsIcon name="list-tree" /></button>
            <span class="vsc-tool"><VsIcon name="eye" /></span>
            <span class="vsc-tool"><VsIcon name="collapse-all" /></span>
          </span>
        </div>
        <VsMutantTree :key="groupBy" v-model="selected" :group-by="groupBy" />
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Mutation Runs</span></div>
      </template>

      <VsMutantDiff v-model:mode="mode" :mutant="selected" @step="step" />
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Pick a mutant to see its diff; switch to side by side, or group the mutants another way.', 'Выберите мутанта, чтобы увидеть его дифф; переключите вид на side by side или сгруппируйте мутантов иначе.') }}</span>
    </div>
  </div>
</template>
