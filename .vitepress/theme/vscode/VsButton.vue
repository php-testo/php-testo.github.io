<script setup lang="ts">
import VsIcon from './VsIcon.vue'
import './vscode.css'

/** A button of VS Code or the extension in the middle of a text: its icon and, when the real one has it, the label. */
defineProps<{
  /** Any name `VsIcon` takes: a codicon, `testo:<status>`, `testo:activity`, `testo:mutation`, `file:php`. */
  icon?: string
  /** Opens a menu: ends with an arrow. */
  menu?: boolean
  /** Only the icon, without the frame: a mark rather than a button. */
  plain?: boolean
}>()
</script>

<template>
  <span class="vsc-inline-button" :class="{ 'is-plain': plain }">
    <VsIcon v-if="icon" :name="icon" />
    <span v-if="$slots.default"><slot /></span>
    <VsIcon v-if="menu" name="chevron-down" :size="12" />
  </span>
</template>

<style scoped>
.vsc-inline-button {
  --vsc-seti-php: #9068b0;
  --vsc-seti-json: #b7b73b;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  height: 22px;
  padding: 0 5px;
  border: 1px solid #e5e5e5;
  border-radius: 4px;
  background: #f8f8f8;
  color: #3b3b3b;
  position: relative;
  top: -1px;
  font: 13px/1 -apple-system, BlinkMacSystemFont, "Segoe WPC", "Segoe UI", system-ui, Ubuntu, sans-serif;
  vertical-align: middle;
  white-space: nowrap;
}

:global(.dark) .vsc-inline-button {
  border-color: #2b2b2b;
  background: #181818;
  color: #cccccc;
}

.vsc-inline-button.is-plain {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
}
</style>
