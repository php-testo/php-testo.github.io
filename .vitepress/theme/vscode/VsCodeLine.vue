<script setup lang="ts">
import { computed } from 'vue'
import { highlight } from './code'

/** One line of code in an editor: its number, then the highlighted text. */
const props = defineProps<{ text: string, no?: number | string, json?: boolean }>()
const tokens = computed(() => highlight(props.text, props.json))
</script>

<template>
  <div class="vsc-line">
    <span class="vsc-line-no">{{ no }}</span>
    <slot name="gutter" />
    <span><span v-for="(t, i) in tokens" :key="i" :class="t.cls">{{ t.text }}</span></span>
  </div>
</template>
