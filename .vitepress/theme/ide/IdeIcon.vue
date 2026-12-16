<script lang="ts">
const sources = import.meta.glob('./icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const parsed = new Map<string, { viewBox: string, body: string }>()

function parse(file: string) {
  let icon = parsed.get(file)
  if (!icon) {
    const match = sources[`./icons/${file}.svg`]?.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/)
    if (!match) throw new Error(`No IDE icon "${file}"`)
    icon = { viewBox: match[1], body: match[2].trim() }
    parsed.set(file, icon)
  }
  return icon
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  name: string
  /** Centre of the icon, in the coordinates of the scene. */
  x: number
  y: number
  size?: number
  /** Repaints the whole icon in one colour, as `IconUtil.colorize` does in the plugin. */
  tint?: string
}>(), { size: 16 })

const body = (file: string) => {
  const { body } = parse(file)
  return props.tint ? body.replace(/(fill|stroke)="(?!none)([^"]*)"/g, (_, attribute, color) => `${attribute}="${tinted(color, props.tint!)}"`) : body
}

// The background of an icon, almost white or almost black, takes only a shade of the tint: else its outline drowns in it.
function tinted(color: string, tint: string) {
  if (color === 'white') return color
  const channels = color.match(/^#(..)(..)(..)$/)?.slice(1).map(hex => parseInt(hex, 16))
  if (!channels) return tint
  if (Math.min(...channels) > 215) return `color-mix(in srgb, ${tint} 12%, white)`
  if (Math.max(...channels) < 100) return `color-mix(in srgb, ${tint} 30%, black)`
  return tint
}

// Both variants go into the markup and CSS picks one: the theme is unknown while the page is prerendered.
const light = computed(() => body(props.name))
const dark = computed(() => body(`${props.name}_dark`))
const viewBox = computed(() => parse(props.name).viewBox)
</script>

<template>
  <svg :x="x - size / 2" :y="y - size / 2" :width="size" :height="size" :viewBox="viewBox" fill="none" aria-hidden="true">
    <g class="ide-light" v-html="light" />
    <g class="ide-dark" v-html="dark" />
  </svg>
</template>
