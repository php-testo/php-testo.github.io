<script setup lang="ts">
import { computed } from 'vue'
import IdeButton from './IdeButton.vue'
import { CHANNELS, type Channel } from './run'

/** A text of the tour: HTML in which `[[Query.sql]]` stands for the tab of that channel, drawn as in the IDE. */
const props = defineProps<{ html: string }>()

/** The tabs that are not channels. */
const TABS: Record<string, string> = { Output: 'console', All: 'show' }

const parts = computed(() => props.html.split(/\[\[([^\]]+)\]\]/).map((part, i) => {
  if (i % 2 === 0) return { html: part }
  return part in CHANNELS ? { channel: part as Channel } : { tab: part }
}))
</script>

<template>
  <template v-for="(part, i) in parts" :key="i">
    <span v-if="part.html !== undefined" v-html="part.html" />
    <IdeButton v-else-if="part.channel" :channel="part.channel" />
    <IdeButton v-else :icon="TABS[part.tab!]">{{ part.tab }}</IdeButton>
  </template>
</template>
