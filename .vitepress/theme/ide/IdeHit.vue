<script setup lang="ts">
import { inject, onBeforeUnmount, watch } from 'vue'
import { ideHintsKey, type IdeHint } from './IdeFrame.vue'

/** A spot of the picture that lights up under the cursor, explains itself and may be clicked. */
const props = withDefaults(defineProps<{
  x: number
  y: number
  /** A string is a CSS length: the scene is as wide as the page lets it. */
  width: number | string
  height: number
  radius?: number
  hint?: IdeHint
  /** Pressed, for a toggle; leave it out for a plain button. */
  on?: boolean
  disabled?: boolean
  /** Only explains itself: no click, no button role. */
  passive?: boolean
}>(), { radius: 4, on: undefined })

const emit = defineEmits<{ press: [] }>()

const hints = inject(ideHintsKey)!
let shown = false
let target: Element
let clientX: number | undefined

function show(event: Event) {
  if (!props.hint) return
  shown = true
  target = event.currentTarget as Element
  clientX = event instanceof MouseEvent ? event.clientX : undefined
  hints.show(target, props.hint, clientX)
}

// The figures of a run keep moving while their hint is open. Compared by content: showing a hint renders the scene
// again, and a hint written in a template is a new object every time.
watch(() => JSON.stringify(props.hint), () => { if (shown && props.hint) hints.show(target, props.hint, clientX) })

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
  <g
    class="ide-hit"
    :class="{ 'is-on': on, 'is-disabled': disabled, 'is-passive': passive }"
    :role="passive ? undefined : 'button'"
    :tabindex="passive ? undefined : 0"
    :aria-label="hint?.title"
    :aria-pressed="passive ? undefined : on"
    :aria-disabled="disabled || undefined"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
    @click="press"
    @keydown.enter.prevent="press"
    @keydown.space.prevent="press"
  >
    <rect class="ide-hit-area" :x="x" :y="y" :style="{ width: typeof width === 'number' ? `${width}px` : width }" :height="height" :rx="radius" />
    <slot />
  </g>
</template>
