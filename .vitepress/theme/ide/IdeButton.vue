<script setup lang="ts">
import { computed } from 'vue'
import IdeIcon from './IdeIcon.vue'
import { CHANNELS, type Channel } from './run'
import './ide.css'

/** A button of the IDE in the middle of a text: its icon and, when the real one has it, the label. */
const props = defineProps<{
  icon?: string
  /** Name of a colour of the IDE palette, as in `--ide-passed`. */
  tint?: string
  /** The tab of a channel, with its own icon and label. */
  channel?: Channel
  /** Opens a menu: ends with an arrow. */
  menu?: boolean
  /** Only the icon, without the frame: a mark rather than a button. */
  plain?: boolean
}>()

const look = computed(() => props.channel
  ? CHANNELS[props.channel]
  : { icon: props.icon, tint: props.tint && `var(--ide-${props.tint})` })
</script>

<template>
  <span class="ide-button" :class="{ 'is-plain': plain }">
    <IdeIcon v-if="look.icon" :name="look.icon" :tint="look.tint" :x="8" :y="8" />
    <span v-if="channel || $slots.default"><slot>{{ channel }}</slot></span>
    <svg v-if="menu" width="7" height="4" aria-hidden="true"><path class="ide-dropdown" d="M0 0h7l-3.500 4z" /></svg>
  </span>
</template>
