<script setup lang="ts">
import { computed } from 'vue'
import IdeButton from './IdeButton.vue'
import VsButton from '../vscode/VsButton.vue'
import { CHANNELS, type Channel } from './run'

/** A text of the tour: HTML in which `[[Query.sql]]` stands for the tab of that channel, drawn as in the IDE, and `[[icon:settings]]` for a button with that icon. */
const props = defineProps<{ html: string, vscode?: boolean }>()

/** The tabs that are not channels. */
const TABS: Record<string, string> = { Output: 'console', All: 'show' }

const parts = computed(() => props.html.split(/\[\[([^\]]+)\]\]/).map((part, i) => {
  if (i % 2 === 0) return { html: part }
  if (part.startsWith('icon:')) return { icon: part.slice(5) }
  return part in CHANNELS ? { channel: part as Channel } : { tab: part }
}))
</script>

<template>
  <template v-for="(part, i) in parts" :key="i">
    <span v-if="part.html !== undefined" v-html="part.html" />
    <component :is="vscode ? VsButton : IdeButton" v-else-if="part.icon" :icon="part.icon" />
    <IdeButton v-else-if="part.channel" :channel="part.channel" />
    <IdeButton v-else :icon="TABS[part.tab!]">{{ part.tab }}</IdeButton>
  </template>
</template>
