<script setup lang="ts">
import { computed, ref } from 'vue'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import { useMenu } from './demo'
import { byWorst, keyOf, type Mutant, type SourceFile } from './mutants'

/**
 * The source of a file in the editor with the marks of a mutation run: on each line with mutants, the icon of its
 * worst one, and a wavy underline under escaped code. A right click on such a line's number lists its mutants.
 */
const props = defineProps<{
  file: SourceFile
  /** The line the cursor stands on after a mutant was opened. */
  cursor: number | null
  applied: string[]
  rerunnable: boolean
  /** The tabs are drawn around it, as in the tour, where more files are open. */
  tabless?: boolean
}>()
const emit = defineEmits<{ reveal: [key: string], rerun: [keys: string[]], apply: [key: string], ignore: [key: string] }>()
const menu = useMenu()

const mutantsOf = (line: number) => props.file.mutants.filter(m => m.line === line).sort(byWorst)

/** A line as the file holds it: an applied mutant has written its own text there. */
function textOf(i: number) {
  const m = props.file.mutants.find(m => m.line === i + 1 && props.applied.includes(keyOf(m, props.file.path)))
  return m ? m.mutated ?? '' : props.file.code[i]
}

const markOf = (line: number) => {
  const all = mutantsOf(line)
  return all.length ? (all[0].status === 'Escaped' ? 'testo:failed' : 'testo:passed') : null
}

interface Pick {
  label: string
  run: () => void
}

const pick = ref<{ line: number, items: Pick[] } | null>(null)

function lineMenu(event: MouseEvent, line: number) {
  if (!markOf(line)) return
  menu.open(event, [[{ label: 'Mutants on This Line…', run: () => openPick(line) }]])
}

function openPick(line: number) {
  const all = mutantsOf(line)
  const key = (m: Mutant) => keyOf(m, props.file.path)
  const items: Pick[] = all.map(m => ({ label: `${m.status} · ${m.mutator}`, run: () => emit('reveal', key(m)) }))
  if (props.rerunnable) items.push({ label: `Rerun These Mutants (${all.length})`, run: () => emit('rerun', all.map(key)) })
  // Apply and Ignore act on one mutant, and only on the original code.
  if (all.length === 1 && !props.applied.includes(key(all[0]))) {
    items.push({ label: 'Apply Mutation', run: () => emit('apply', key(all[0])) }, { label: 'Ignore This Statement', run: () => emit('ignore', key(all[0])) })
  }
  pick.value = { line, items }
}

function choose(item: Pick) {
  pick.value = null
  item.run()
}

const escapedLines = computed(() => new Set(props.file.mutants.filter(m => m.status === 'Escaped').map(m => m.line)))
</script>

<template>
  <div v-if="!tabless" class="vsc-tabs">
    <span class="vsc-tab is-active"><VsIcon name="file:php" />{{ file.path.replace('src/', '') }}<span class="vsc-tab-path">src/</span></span>
  </div>
  <div class="vsc-editor">
    <div class="vsc-code">
      <VsCodeLine
        v-for="(text, i) in file.code"
        :key="`${file.path}:${i}`"
        :text="textOf(i)"
        :no="i + 1"
        :class="{ 'is-cursor': cursor === i + 1, 'is-escaped': escapedLines.has(i + 1) && textOf(i) === text }"
        @contextmenu="lineMenu($event, i + 1)"
      >
        <template #gutter>
          <span class="vsc-mark" :class="{ 'vsc-pulse': markOf(i + 1) === 'testo:failed' }"><VsIcon v-if="markOf(i + 1)" :name="markOf(i + 1)!" :size="14" /></span>
        </template>
      </VsCodeLine>
    </div>
    <div v-if="pick" class="vsc-quick" role="dialog" :aria-label="`Mutants on Line ${pick.line}`">
      <div class="vsc-quick-title">Mutants on Line {{ pick.line }}<button class="vsc-quick-close" aria-label="Close" @click="pick = null"><VsIcon name="close" :size="14" /></button></div>
      <div class="vsc-quick-input" />
      <button v-for="(item, i) in pick.items" :key="item.label" class="vsc-quick-item" :class="{ 'is-focused': i === 0 }" @click="choose(item)">{{ item.label }}</button>
    </div>
  </div>
</template>

<style scoped>
.vsc-editor {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.vsc-code :deep(.vsc-line-no) {
  width: 34px;
  padding-right: 2px;
}

.vsc-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 18px;
  margin-right: 8px;
}

.vsc-line:has(.vsc-mark .vsc-icon) {
  cursor: context-menu;
}

.is-cursor {
  background: var(--vsc-row-hover);
  box-shadow: inset 0 0 0 1px var(--vsc-border);
}

.is-escaped > :deep(span:last-child) {
  text-decoration: underline wavy #e05555;
  text-decoration-skip-ink: none;
  text-underline-offset: 3px;
}

.dark .is-escaped > :deep(span:last-child) {
  text-decoration-color: #c75450;
}

.vsc-quick {
  position: absolute;
  top: 6px;
  left: 50%;
  z-index: 5;
  width: min(360px, calc(100% - 16px));
  transform: translateX(-50%);
  padding: 4px 4px 6px;
  border: 1px solid var(--vsc-menu-border);
  border-radius: 6px;
  background: var(--vsc-widget);
  box-shadow: 0 4px 16px var(--vsc-shadow);
}

.vsc-quick-title {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  height: 24px;
  font-size: 12px;
}

.vsc-quick-close {
  position: absolute;
  right: 2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
}

.vsc-quick-input {
  height: 24px;
  margin: 2px 2px 6px;
  border: 1px solid var(--vsc-focus);
  border-radius: 2px;
  background: var(--vsc-input);
}

.vsc-quick-item {
  display: block;
  width: 100%;
  padding: 3px 10px;
  border-radius: 3px;
  text-align: left;
  cursor: pointer;
}

.vsc-quick-item:hover {
  background: var(--vsc-row-hover);
}

.vsc-quick-item.is-focused {
  background: var(--vsc-row-selected);
}
</style>
