<script setup lang="ts">
import { computed } from 'vue'
import IdeFrame from './IdeFrame.vue'
import IdeIcon from './IdeIcon.vue'
import './reports.css'

/** An editor tab with a web page in it. The page is HTML inside the SVG: it wraps and scrolls by itself. */
const props = defineProps<{
  /** The height with the tab; without it the picture is lower by the tab, the page keeps its height. */
  height: number
  minWidth?: number
  label: string
  /** The name of the tab, and how wide it is. */
  tab: string
  tabWidth: number
  /** Only the page, without the tab of IDEA: for the same page shown outside IDEA. */
  bare?: boolean
}>()

const TAB = 35
const top = computed(() => props.bare ? 0 : TAB)
</script>

<template>
  <IdeFrame :height="height - TAB + top" :min-width="minWidth" :label="label">
    <template v-if="!bare">
      <IdeIcon name="report" :x="22" :y="18" />
      <text x="35" y="22">{{ tab }}</text>
      <IdeIcon name="close-small" :x="tabWidth + 46" :y="18" />
      <rect class="ide-underline" x="8" y="31" :width="tabWidth + 50" height="3" rx="1.5" />
      <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />
    </template>
    <foreignObject x="0" :y="top" width="100%" :height="height - TAB">
      <div class="report" :style="{ height: `${height - TAB}px` }">
        <slot />
      </div>
    </foreignObject>
  </IdeFrame>
</template>
