<script setup lang="ts">
import { computed } from 'vue'

/**
 * An icon the extension or VS Code itself shows, from the files in `icons/` (licences in `icons/NOTICE.md`):
 * - a codicon by its name (`play`, `debug-rerun`): it takes the colour of the text around it;
 * - `testo:<status>`: the coloured status icon of the Testo panel, its light or dark variant by the page's theme;
 * - `testo:activity`, `testo:mutation`: the extension's view icons, in the colour of the text;
 * - `file:php`, `file:json`: the file icon of VS Code's default Seti theme.
 */
const props = defineProps<{ name: string, size?: number }>()

const kind = computed(() => {
  const [prefix, rest] = props.name.includes(':') ? props.name.split(':') : ['', props.name]
  if (prefix === 'file') return { type: 'file' as const, ext: rest }
  if (prefix === 'testo' && MASKS[rest]) return { type: 'mask' as const, url: MASKS[rest] }
  if (prefix === 'testo') return { type: 'status' as const, light: STATUS[rest], dark: STATUS[`${rest}_dark`] ?? STATUS[rest] }
  return { type: 'codicon' as const, svg: CODICONS[rest] ?? '' }
})
</script>

<script lang="ts">
const byName = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.svg$/g, ''), value]))

const CODICONS = byName(import.meta.glob<string>('./icons/codicons/*.svg', { query: '?raw', import: 'default', eager: true }))
const STATUS = byName(import.meta.glob<string>(['./icons/testo/*.svg', '!./icons/testo/activity.svg', '!./icons/testo/mutation.svg'], { query: '?url', import: 'default', eager: true }))
// The build inlines these small SVGs as data URIs, whose spaces and quotes break an unquoted CSS `url()`.
const MASKS = byName(import.meta.glob<string>(['./icons/testo/activity.svg', './icons/testo/mutation.svg'], { query: '?url', import: 'default', eager: true }))
</script>

<template>
  <span class="vsc-icon" :style="{ '--vsc-icon-size': `${size ?? 16}px` }" aria-hidden="true">
    <span v-if="kind.type === 'codicon'" class="vsc-icon-svg" v-html="kind.svg" />
    <template v-else-if="kind.type === 'status'">
      <img class="vsc-icon-light" :src="kind.light" alt="">
      <img class="vsc-icon-dark" :src="kind.dark" alt="">
    </template>
    <span v-else-if="kind.type === 'mask'" class="vsc-icon-mask" :style="{ '--vsc-icon-url': `url(${JSON.stringify(kind.url)})` }" />
    <span v-else class="vsc-seti" :class="`vsc-seti-${kind.ext}`" />
  </span>
</template>

<style scoped>
.vsc-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--vsc-icon-size);
  height: var(--vsc-icon-size);
}

.vsc-icon-svg,
.vsc-icon-svg :deep(svg),
.vsc-icon img,
.vsc-icon-mask {
  display: block;
  width: 100%;
  height: 100%;
}

.vsc-icon-dark,
:global(.dark) .vsc-icon-light {
  display: none !important;
}

:global(.dark) .vsc-icon-dark {
  display: block !important;
}

.vsc-icon-mask {
  background: currentColor;
  mask: var(--vsc-icon-url) center / contain no-repeat;
}

/* Seti draws its glyphs at 150% of the label's size, as VS Code's file icon theme sets it. */
.vsc-seti {
  font-family: "vsc-seti";
  font-size: calc(var(--vsc-icon-size) * 1.5);
  line-height: 1;
}

.vsc-seti-php::before {
  content: "\E070";
  color: var(--vsc-seti-php);
}

.vsc-seti-json::before {
  content: "\E055";
  color: var(--vsc-seti-json);
}
</style>
