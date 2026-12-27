<script setup lang="ts">
import { computed } from 'vue'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import { findMutant } from './mutants'

/** The Mutant Diff editor: the original code against the mutant, unified or side by side. */
const props = defineProps<{ mutant: string | null }>()
const mode = defineModel<'unified' | 'split'>('mode', { default: 'unified' })
const emit = defineEmits<{ step: [delta: number] }>()

const hit = computed(() => findMutant(props.mutant))
const name = computed(() => hit.value ? `${hit.value.mutant.mutator} · ${hit.value.file.path.replace('src/', '')}: Original ↔ Mutant` : '')

interface Row {
  left?: number
  right?: number
  text: string
  kind?: 'del' | 'ins'
}

const unified = computed<Row[]>(() => {
  if (!hit.value) return []
  const { file, mutant } = hit.value
  const rows: Row[] = []
  let right = 0
  file.code.forEach((text, i) => {
    const no = i + 1
    if (no !== mutant.line) {
      rows.push({ left: no, right: ++right, text })
      return
    }
    rows.push({ left: no, text, kind: 'del' })
    if (mutant.mutated !== null) rows.push({ right: ++right, text: mutant.mutated, kind: 'ins' })
  })
  return rows
})

/** Side by side: the original at the left, the mutant at the right, a blank where the mutant removed the line. */
const split = computed(() => {
  if (!hit.value) return { left: [] as Row[], right: [] as Row[] }
  const { file, mutant } = hit.value
  let right = 0
  return {
    left: file.code.map((text, i) => ({ left: i + 1, text, kind: i + 1 === mutant.line ? 'del' : undefined }) as Row),
    right: file.code.map((text, i) => i + 1 !== mutant.line
      ? { right: ++right, text }
      : mutant.mutated === null ? { text: '' } : { right: ++right, text: mutant.mutated, kind: 'ins' }) as Row[],
  }
})
</script>

<template>
  <div class="vsc-tabs">
    <span class="vsc-tab is-active"><span class="vsc-php-dot" />{{ name }}</span>
    <span class="vsc-tools vsc-diff-tools">
      <button class="vsc-tool" data-tip="Previous Mutant" aria-label="Previous Mutant" @click="emit('step', -1)"><VsIcon name="arrow-up" /></button>
      <button class="vsc-tool" data-tip="Next Mutant" aria-label="Next Mutant" @click="emit('step', 1)"><VsIcon name="arrow-down" /></button>
      <button class="vsc-tool" :class="{ 'is-on': mode === 'unified' }" data-tip="Unified" aria-label="Unified" @click="mode = 'unified'"><VsIcon name="unified" /></button>
      <button class="vsc-tool" :class="{ 'is-on': mode === 'split' }" data-tip="Side by Side" aria-label="Side by Side" @click="mode = 'split'"><VsIcon name="split" /></button>
    </span>
  </div>
  <div v-if="mode === 'unified'" class="vsc-code">
    <VsCodeLine v-for="(row, i) in unified" :key="i" :text="row.text" :no="row.left ?? ''" :class="row.kind && `vsc-diff-${row.kind}`">
      <template #gutter>
        <span class="vsc-line-no vsc-line-no-2">{{ row.right ?? '' }}</span>
        <span class="vsc-diff-sign">{{ row.kind === 'del' ? '−' : row.kind === 'ins' ? '+' : '' }}</span>
      </template>
    </VsCodeLine>
  </div>
  <div v-else class="vsc-split">
    <div class="vsc-code">
      <VsCodeLine v-for="(row, i) in split.left" :key="i" :text="row.text" :no="row.left" :class="row.kind && `vsc-diff-${row.kind}`" />
    </div>
    <div class="vsc-code">
      <VsCodeLine v-for="(row, i) in split.right" :key="i" :text="row.text" :no="row.right ?? ''" :class="[row.kind && `vsc-diff-${row.kind}`, { 'vsc-diff-gap': row.right === undefined }]" />
    </div>
  </div>
</template>

<style scoped>
.vsc-diff-tools {
  align-self: center;
  padding-right: 8px;
}

.vsc-tab {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-style: italic;
}

.vsc-php-dot {
  flex: none;
  width: 14px;
  height: 9px;
  border-radius: 50%;
  background: var(--vsc-php);
}

.vsc-line-no-2 {
  width: 32px;
  padding-right: 4px;
}

.vsc-diff-sign {
  flex: none;
  width: 16px;
  color: var(--vsc-text-dim);
}

.vsc-diff-del {
  background: var(--vsc-diff-del);
}

.vsc-diff-ins {
  background: var(--vsc-diff-ins);
}

.vsc-diff-gap {
  background: repeating-linear-gradient(-45deg, transparent 0 4px, var(--vsc-border) 4px 5px);
}

.vsc-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.vsc-split .vsc-code + .vsc-code {
  border-left: 1px solid var(--vsc-border);
}

.vsc-split :deep(.vsc-line-no) {
  width: 34px;
  padding-right: 10px;
}
</style>
