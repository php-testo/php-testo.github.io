<script lang="ts">
import type { InjectionKey } from 'vue'

export interface IdeHint {
  /** The text the IDE itself shows, always English. */
  title: string
  /** What it does, in the language of the page. */
  text?: string
  /** A table in place of the title, which then only names the spot for a screen reader. */
  rows?: { label: string, value: string, bold?: boolean }[]
}

export interface IdeHints {
  /** `clientX` is where the cursor is; without one the hint lines up with the target. */
  show(target: Element, hint: IdeHint, clientX?: number): void
  hide(): void
}

export const ideHintsKey: InjectionKey<IdeHints> = Symbol('ide-hints')
</script>

<script setup lang="ts">
import { nextTick, provide, ref } from 'vue'
import './ide.css'

const props = withDefaults(defineProps<{
  height: number
  /** A narrower page scrolls the picture. */
  minWidth?: number
  /** Accessible name of the picture. */
  label: string
  /** Shows no hints but those of the open menu's own items: the rest would end up over the menu. */
  quiet?: boolean
  /** A toolbar alone, too low for its menus: they open over the text under the picture. */
  strip?: boolean
}>(), { minWidth: 460 })

const GAP = 6

const root = ref<HTMLElement>()
const tip = ref<HTMLElement>()
const hint = ref<IdeHint | null>(null)
const ofMenu = ref(false)
const position = ref({ left: '0px', top: '0px' })

provide(ideHintsKey, {
  async show(target, value, clientX) {
    ofMenu.value = !!target.closest('[data-menu]')
    if (props.quiet && !ofMenu.value) return
    hint.value = value
    await nextTick()
    if (!root.value || !tip.value) return
    const frame = root.value.getBoundingClientRect()
    const box = target.getBoundingClientRect()
    const left = Math.min((clientX ?? box.left) - frame.left, frame.width - tip.value.offsetWidth - GAP)
    // A side panel of the tour scrolls, so it cuts what sticks out of it.
    const height = tip.value.offsetHeight
    const cut = box.bottom + GAP + height > (root.value.closest('.tour-right')?.getBoundingClientRect().bottom ?? Infinity)
    const top = cut ? box.top - GAP - height : box.bottom + GAP
    position.value = { left: `${Math.max(GAP, left)}px`, top: `${top - frame.top}px` }
  },
  hide() {
    hint.value = null
  },
})
</script>

<template>
  <!-- The hint is HTML over the SVG: it wraps its text and may stick out of the picture. -->
  <div ref="root" class="ide" :class="{ 'is-strip': strip, 'is-open': strip && quiet }">
    <div class="ide-scroll" @scroll="hint = null">
      <svg
        class="ide-scene"
        :height="height"
        :style="{ minWidth: `${minWidth}px` }"
        role="group"
        :aria-label="label"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect class="ide-panel" width="100%" :height="height" />
        <slot />
      </svg>
    </div>
    <div v-if="hint && (!quiet || ofMenu)" ref="tip" class="ide-tip" :style="position" role="tooltip">
      <table v-if="hint.rows" class="ide-tip-table">
        <tbody>
          <tr v-for="row in hint.rows" :key="row.label" :class="{ 'is-bold': row.bold }">
            <td>{{ row.label }}</td>
            <td>{{ row.value }}</td>
          </tr>
        </tbody>
      </table>
      <div v-else>{{ hint.title }}</div>
      <div v-if="hint.text" class="ide-tip-text">{{ hint.text }}</div>
    </div>
  </div>
</template>
