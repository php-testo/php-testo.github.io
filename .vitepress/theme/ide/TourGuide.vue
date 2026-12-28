<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import JetBrainsPlugin from '../JetBrainsPlugin.vue'
import OpenIdePlugin from '../OpenIdePlugin.vue'
import VsCodePlugin from '../VsCodePlugin.vue'
import IdeButton from './IdeButton.vue'
import VsButton from '../vscode/VsButton.vue'
import TourText from './TourText.vue'
import type { TourCard } from './tour'

/** Dims the IDE around what the step is about and explains it on a card. The IDE under it stays clickable. */
const props = defineProps<{
  step: TourCard
  index: number
  total: number
  /** Why the tour cannot go on yet. */
  waiting?: string
  /** The tour of the VS Code extension: its buttons and only its own marketplace card. */
  vscode?: boolean
}>()

const emit = defineEmits<{ next: [], back: [], close: [], restart: [], explore: [] }>()

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const last = computed(() => props.index === props.total - 1)

interface Box { left: number, top: number, right: number, bottom: number }

const PADDING = 5
const GAP = 18
const EDGE = 12
// The width of the right panels in `tour.css`: the room they take before they open.
const SIDE_WIDTH = 620

const card = ref<HTMLElement>()
const lit = ref<Box[]>([])
const pointed = ref<Box[]>([])
// Popups are part of the scene's SVG, which no z-index lifts over the shade: they get holes of their own.
const popups = ref<Box[]>([])
const position = ref<{ x: number, y: number } | null>(null)

const boxesOf = (selector: string): Box[] => [...document.querySelectorAll(selector)]
  .map(element => element.getBoundingClientRect())
  .filter(box => box.width && box.height)
  .map(({ left, top, right, bottom }) => ({ left, top, right, bottom }))

const union = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map(b => b.left)),
  top: Math.min(...boxes.map(b => b.top)),
  right: Math.max(...boxes.map(b => b.right)),
  bottom: Math.max(...boxes.map(b => b.bottom)),
})

const clamp = (value: number, size: number, limit: number) => Math.max(EDGE, Math.min(value, limit - size - EDGE))

/** Beside what is lit, and not over a menu opened from it. */
function place(boxes: Box[], menus: Box[]) {
  const { offsetWidth: width, offsetHeight: height } = card.value!
  const { innerWidth, innerHeight } = window
  if (!props.step.target) return { x: (innerWidth - width) / 2, y: (innerHeight - height) / 2 }
  const corner = { x: innerWidth - width - 64, y: innerHeight - height - 48 }
  if (props.step.side === 'middle') {
    // In the middle of what the lit spots on the left leave free, so that the card covers none of them.
    const from = Math.max(EDGE, ...boxes.filter(b => b.right < innerWidth / 2).map(b => b.right + GAP))
    return { x: clamp((from + innerWidth - width) / 2, width, innerWidth), y: (innerHeight - height) / 2 }
  }
  if (props.step.side === 'still') {
    // Bounded by what holds still: the lit spots of such a step move, and a card that followed them would jump.
    const area = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
    const left = area('.tour-stripe.is-left')!.right
    const right = area('.tour-stripe.is-right')!.left - SIDE_WIDTH
    const top = area('.tour-editor')!.top
    // A hidden panel has no box, and the editor reaches down to the status bar.
    const bottom = area('.tour-run')?.top || area('.tour-status')!.top
    return { x: clamp((left + right - width) / 2, width, innerWidth), y: clamp((top + bottom - height) / 2, height, innerHeight) }
  }
  if (props.step.side === 'corner' || !boxes.length) return corner
  const box = union(boxes)
  const x = clamp((box.left + box.right - width) / 2, width, innerWidth)
  const y = clamp(box.top, height, innerHeight)
  const taken = union([...boxes, ...menus])
  const above = taken.top - GAP - height >= EDGE && { x, y: taken.top - GAP - height }
  const left = taken.left - GAP - width >= EDGE && { x: taken.left - GAP - width, y }
  const right = taken.right + GAP + width <= innerWidth - EDGE && { x: taken.right + GAP, y }
  const below = taken.bottom + GAP + height <= innerHeight - EDGE && { x, y: taken.bottom + GAP }
  // Below a list in the sidebar, or else out of the way in the corner, where it covers neither the editor's top nor the pop-ups.
  if (props.step.side === 'below') return below || corner
  return props.step.side === 'left' && left || above || right || left || below || corner
}

const differ = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

// Every frame and not on events: the panels open, grow and scroll by themselves.
let frame = 0
function track() {
  const boxes = (props.step.target?.split(' ') ?? [])
    .flatMap(name => {
      const found = boxesOf(`.tour [data-tour~="${name}"]`)
      return props.step.apart || !found.length ? found : [union(found)]
    })
    .map(b => ({ left: b.left - PADDING, top: b.top - PADDING, right: b.right + PADDING, bottom: b.bottom + PADDING }))
  const point = (props.step.point ? boxesOf(`.tour [data-tour~="${props.step.point}"]`) : [])
    .map(b => ({ left: b.left - 3, top: b.top - 3, right: b.right + 3, bottom: b.bottom + 3 }))
  if (differ(point, pointed.value)) pointed.value = point
  const open = boxesOf('.tour :is(.ide-popup, .vsc-ctx)')
  const spot = place(boxes, open)
  if (differ(boxes, lit.value)) lit.value = boxes
  if (differ(open, popups.value)) popups.value = open
  if (differ(spot, position.value)) position.value = spot
  frame = requestAnimationFrame(track)
}

onMounted(track)
onBeforeUnmount(() => cancelAnimationFrame(frame))

// On a low screen the panels scroll.
watch(() => props.step.id, async () => {
  await nextTick()
  if (props.step.target) document.querySelector(`.tour [data-tour~="${props.step.target.split(' ')[0]}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
})

const frameOf = (box: Box) => ({ x: `${box.left}px`, y: `${box.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px` })
</script>

<template>
  <svg class="tour-shade" aria-hidden="true">
    <mask id="tour-holes">
      <rect width="100%" height="100%" fill="white" />
      <rect v-for="(box, i) in lit" :key="i" class="tour-hole" :style="frameOf(box)" rx="7" fill="black" />
      <rect v-for="(box, i) in popups" :key="`popup ${i}`" :style="frameOf(box)" rx="8" fill="black" />
    </mask>
    <rect class="tour-dim" width="100%" height="100%" mask="url(#tour-holes)" />
  </svg>
  <!-- Over the menus and dialogs, which lie over the shade: a ring around a part of one would go under it. -->
  <svg class="tour-shade tour-rings" :class="{ 'is-calling': step.apart }" aria-hidden="true">
    <rect v-for="(box, i) in lit" :key="i" class="tour-hole tour-ring" :style="frameOf(box)" rx="7" />
    <rect v-for="(box, i) in pointed" :key="`point ${i}`" class="tour-hole tour-ring tour-point" :style="frameOf(box)" rx="6" />
  </svg>

  <section
    ref="card"
    class="tour-card"
    :class="{ 'is-placed': position, 'is-wide': step.wide }"
    :style="position ? { transform: `translate(${Math.round(position.x)}px, ${Math.round(position.y)}px)` } : undefined"
    :aria-label="vscode ? tr('The tour of the VS Code extension', 'Тур по расширению для VS Code') : tr('The tour of the IDE plugin', 'Тур по плагину для IDE')"
  >
    <header>
      <span>{{ index + 1 }} / {{ total }}</span>
      <div class="tour-progress"><i :style="{ width: `${(index + 1) / total * 100}%` }" /></div>
      <button type="button" class="tour-close" :aria-label="tr('Close the tour', 'Закрыть тур')" :title="tr('Close the tour', 'Закрыть тур')" @click="emit('close')">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8" /></svg>
      </button>
    </header>
    <div aria-live="polite">
      <h1>{{ step.title }}</h1>
      <p v-if="step.text"><TourText :vscode="vscode" :html="step.text" /></p>
      <ul v-if="step.ways" class="tour-ways">
        <li v-for="way in step.ways" :key="way.text">
          <span v-if="Array.isArray(way.icon)" class="tour-group">
            <component :is="vscode ? VsButton : IdeButton" v-for="icon in way.icon" :key="icon" :icon="icon" />
          </span>
          <component :is="vscode ? VsButton : IdeButton" v-else :icon="way.icon">{{ way.label }}</component>
          <span><TourText :vscode="vscode" :html="way.text" /></span>
        </li>
      </ul>
      <p v-if="step.after"><TourText :vscode="vscode" :html="step.after" /></p>
      <div v-if="step.plugins" class="tour-plugins">
        <template v-if="!vscode">
          <JetBrainsPlugin />
          <OpenIdePlugin />
        </template>
        <VsCodePlugin />
      </div>
      <p v-if="step.task" class="tour-task"><TourText :vscode="vscode" :html="step.task" /></p>
    </div>
    <footer>
      <template v-if="last">
        <button type="button" @click="emit('back')">{{ tr('Back', 'Назад') }}</button>
        <button type="button" @click="emit('restart')">{{ tr('Start over', 'Пройти ещё раз') }}</button>
        <button type="button" class="is-main" @click="emit('explore')">{{ tr('Look around', 'Осмотреться') }}</button>
      </template>
      <template v-else>
        <button v-if="index" type="button" @click="emit('back')">{{ tr('Back', 'Назад') }}</button>
        <button type="button" class="is-main" :disabled="!!waiting" @click="emit('next')">{{ waiting ?? step.next ?? tr('Next', 'Дальше') }}</button>
      </template>
    </footer>
  </section>
</template>
