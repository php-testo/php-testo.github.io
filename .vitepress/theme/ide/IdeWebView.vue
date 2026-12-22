<script setup lang="ts">
import IdeFrame from './IdeFrame.vue'
import IdeIcon from './IdeIcon.vue'
import './reports.css'

/** An editor tab with a web page in it. The page is HTML inside the SVG: it wraps and scrolls by itself. */
defineProps<{
  height: number
  minWidth?: number
  label: string
  /** The name of the tab, and how wide it is. */
  tab: string
  tabWidth: number
}>()

const TOP = 35
</script>

<template>
  <IdeFrame :height="height" :min-width="minWidth" :label="label">
    <IdeIcon name="report" :x="22" :y="18" />
    <text x="35" y="22">{{ tab }}</text>
    <IdeIcon name="close-small" :x="tabWidth + 46" :y="18" />
    <rect class="ide-underline" x="8" y="31" :width="tabWidth + 50" height="3" rx="1.5" />
    <line class="ide-line" y1="34.5" x2="100%" y2="34.5" />
    <foreignObject x="0" :y="TOP" width="100%" :height="height - TOP">
      <div class="report" :style="{ height: `${height - TOP}px` }">
        <slot />
      </div>
    </foreignObject>
  </IdeFrame>
</template>
