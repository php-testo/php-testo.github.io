<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import VsIcon from './VsIcon.vue'
import { INSTALL_QUESTION, INSTALL_TERMINAL } from './setup'

/**
 * What «Install Infection» shows: the modal question before composer runs, then the terminal it runs in.
 * The question goes to the window's overlay, the terminal to the bottom of the editor area.
 */
const props = defineProps<{
  part: 'question' | 'terminal'
  lines?: string[]
}>()
const emit = defineEmits<{ answer: [yes: boolean] }>()

const terminalEl = ref<HTMLElement | null>(null)
watch(() => props.lines?.length, () => nextTick(() => terminalEl.value?.scrollTo({ top: terminalEl.value.scrollHeight })))
</script>

<template>
  <div v-if="part === 'question'" class="vsc-modal-back" @click.self="emit('answer', false)">
    <div class="vsc-modal" role="alertdialog" aria-modal="true">
      <div class="vsc-modal-body">
        <VsIcon name="warning" :size="32" class="vsc-warn" />
        <span>{{ INSTALL_QUESTION }}</span>
      </div>
      <div class="vsc-modal-buttons">
        <button class="vsc-button vsc-pulse" @click="emit('answer', true)">Yes</button>
        <button class="vsc-button is-secondary" @click="emit('answer', false)">Cancel</button>
      </div>
    </div>
  </div>
  <div v-else class="vsc-panel" style="height: 150px">
    <div class="vsc-panel-tabs">
      <span class="vsc-panel-tab">Problems</span>
      <span class="vsc-panel-tab">Output</span>
      <span class="vsc-panel-tab is-active">Terminal</span>
      <span class="vsc-terminal-name"><VsIcon name="terminal" />{{ INSTALL_TERMINAL }}</span>
    </div>
    <div ref="terminalEl" class="vsc-terminal">
      <div v-for="(line, i) in lines" :key="i" :class="{ 'vsc-pass': line.startsWith('  -') }">{{ line }}</div>
    </div>
  </div>
</template>

<style scoped>
.vsc-terminal-name {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  text-transform: none;
  font-size: 12px;
}
</style>
