<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import type { TourStep } from './tour'

/** Dims the IDE around what the step is about and explains it on a card. The IDE under it stays clickable. */
const props = defineProps<{
  step: TourStep
  index: number
  total: number
  /** Why the tour cannot go on yet. */
  waiting?: string
}>()

const emit = defineEmits<{ next: [], back: [], close: [], restart: [], explore: [] }>()

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const last = computed(() => props.index === props.total - 1)

interface Box { left: number, top: number, right: number, bottom: number }

const PADDING = 5
const GAP = 18
const EDGE = 12

const card = ref<HTMLElement>()
const lit = ref<Box[]>([])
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
  if (props.step.side === 'corner' || !boxes.length) return corner
  const box = union(boxes)
  const x = clamp((box.left + box.right - width) / 2, width, innerWidth)
  const y = clamp(box.top, height, innerHeight)
  const taken = union([...boxes, ...menus])
  const above = taken.top - GAP - height >= EDGE && { x, y: taken.top - GAP - height }
  const left = taken.left - GAP - width >= EDGE && { x: taken.left - GAP - width, y }
  const right = taken.right + GAP + width <= innerWidth - EDGE && { x: taken.right + GAP, y }
  const below = taken.bottom + GAP + height <= innerHeight - EDGE && { x, y: taken.bottom + GAP }
  return props.step.side === 'left' && left || above || right || left || below || corner
}

const differ = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

// Every frame and not on events: the panels open, grow and scroll by themselves.
let frame = 0
function track() {
  const found = props.step.target ? boxesOf(`.tour [data-tour~="${props.step.target}"]`) : []
  const boxes = (props.step.apart || !found.length ? found : [union(found)])
    .map(b => ({ left: b.left - PADDING, top: b.top - PADDING, right: b.right + PADDING, bottom: b.bottom + PADDING }))
  const open = boxesOf('.tour .ide-popup')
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
  if (props.step.target) document.querySelector(`.tour [data-tour~="${props.step.target}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
})

const frameOf = (box: Box) => ({ x: `${box.left}px`, y: `${box.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px` })
</script>

<template>
  <svg class="tour-shade" :class="{ 'is-calling': step.apart }" aria-hidden="true">
    <mask id="tour-holes">
      <rect width="100%" height="100%" fill="white" />
      <rect v-for="(box, i) in lit" :key="i" class="tour-hole" :style="frameOf(box)" rx="7" fill="black" />
      <rect v-for="(box, i) in popups" :key="`popup ${i}`" :style="frameOf(box)" rx="8" fill="black" />
    </mask>
    <rect class="tour-dim" width="100%" height="100%" mask="url(#tour-holes)" />
    <rect v-for="(box, i) in lit" :key="i" class="tour-hole tour-ring" :style="frameOf(box)" rx="7" />
  </svg>

  <section
    ref="card"
    class="tour-card"
    :class="{ 'is-placed': position }"
    :style="position ? { transform: `translate(${Math.round(position.x)}px, ${Math.round(position.y)}px)` } : undefined"
    :aria-label="tr('The tour of the IDE plugin', 'Тур по плагину для IDE')"
  >
    <header>
      <span>{{ index + 1 }} / {{ total }}</span>
      <div class="tour-progress"><i :style="{ width: `${(index + 1) / total * 100}%` }" /></div>
      <button type="button" class="tour-close" :aria-label="tr('Leave the tour', 'Выйти из тура')" :title="tr('Leave the tour', 'Выйти из тура')" @click="emit('close')">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8" /></svg>
      </button>
    </header>
    <div aria-live="polite">
      <h1>{{ step.title }}</h1>
      <p v-html="step.text" />
      <p v-if="step.task" class="tour-task" v-html="step.task" />
    </div>
    <footer>
      <template v-if="last">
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
