<script setup lang="ts">
import { inject, onBeforeUnmount } from 'vue'
import { ideHintsKey, type IdeHint } from './IdeFrame.vue'

/** `IdeHit` for the HTML of a report: an element that explains itself and may be clicked. */
const props = defineProps<{
  hint?: IdeHint
  on?: boolean
  disabled?: boolean
  /** Only explains itself: no click, no button role. */
  passive?: boolean
}>()

const emit = defineEmits<{ press: [] }>()

const hints = inject(ideHintsKey)!
let shown = false

function show(event: Event) {
  if (!props.hint) return
  shown = true
  hints.show(event.currentTarget as Element, props.hint, event instanceof MouseEvent ? event.clientX : undefined)
}

function hide() {
  if (shown) hints.hide()
  shown = false
}

function press() {
  if (props.disabled || props.passive) return
  hide()
  emit('press')
}

onBeforeUnmount(hide)
</script>

<template>
  <component
    :is="passive ? 'span' : 'button'"
    :type="passive ? undefined : 'button'"
    :aria-pressed="passive ? undefined : on"
    :aria-disabled="disabled || undefined"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
    @click="press"
  >
    <slot />
  </component>
</template>
