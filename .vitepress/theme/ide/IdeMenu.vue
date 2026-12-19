<script lang="ts">
export interface IdeMenuItem {
  text: string
  icon?: string
  tint?: string
  bold?: boolean
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  /** Choosing it leaves the menu open, for checks that go together. */
  keep?: boolean
  /** What the item does, in the language of the page; shown under the cursor with the item's text as its title. */
  hint?: string
  /** Names the items under it and cannot be chosen. */
  title?: boolean
  submenu?: { width: number, items: IdeMenuEntry[] }
  press?: () => void
  /** Its name in `data-tour`, for the tour to point at it. */
  tour?: string
}

export type IdeMenuEntry = IdeMenuItem | 'separator'

const PADDING = 6
const SEPARATOR = 9

export const heightOf = (items: IdeMenuEntry[], row: number) =>
  PADDING * 2 + items.reduce((height, item) => height + (item === 'separator' ? SEPARATOR : row), 0)
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'

const props = withDefaults(defineProps<{
  x: number
  y: number
  width: number
  items: IdeMenuEntry[]
  /** Height of an item; a long menu takes less to fit the picture. */
  row?: number
}>(), { row: 24 })

/** An item has been chosen. */
const emit = defineEmits<{ close: [] }>()

const height = computed(() => heightOf(props.items, props.row))

const rows = computed(() => {
  let y = props.y + PADDING
  return props.items.map(item => {
    const row = { item, y }
    y += item === 'separator' ? SEPARATOR : props.row
    return row
  })
})

const root = ref<SVGGElement>()
const open = ref<{ index: number, x: number, y: number } | null>(null)

// On its way to an open submenu the cursor crosses other items: they wait before they take over.
let switching: ReturnType<typeof setTimeout> | undefined
const stay = () => clearTimeout(switching)
onBeforeUnmount(stay)

function enter(index: number) {
  stay()
  if (open.value && open.value.index !== index) switching = setTimeout(show, 250, index)
  else show(index)
}

// To the right of the menu, else to the left; a narrow picture has room for neither, and there it overlaps the menu.
function show(index: number) {
  const { item, y } = rows.value[index]
  if (item === 'separator' || !item.submenu) {
    open.value = null
    return
  }
  const { width, items } = item.submenu
  const scene = root.value!.ownerSVGElement!
  const right = props.x + props.width - 2
  const left = props.x - width + 2
  const x = right + width < scene.clientWidth - 4 ? right : left > 4 ? left : scene.clientWidth - width - 4
  open.value = { index, x, y: Math.max(4, Math.min(y - PADDING, scene.parentElement!.clientHeight - heightOf(items, props.row) - 4)) }
}

function press(index: number) {
  const { item } = rows.value[index]
  if (item === 'separator') return
  if (item.submenu) return show(index)
  item.press?.()
  if (!item.keep) emit('close')
}

const submenu = computed(() => {
  const item = open.value && props.items[open.value.index]
  return item && item !== 'separator' ? item.submenu : undefined
})
</script>

<template>
  <g ref="root" data-menu @contextmenu.prevent>
    <rect class="ide-popup" :x="x + .5" :y="y + .5" :width="width" :height="height" rx="8" />
    <template v-for="({ item, y: top }, i) in rows" :key="i">
      <line v-if="item === 'separator'" class="ide-separator" :x1="x + 12" :y1="top + 4.5" :x2="x + width - 12" :y2="top + 4.5" />
      <text v-else-if="item.title" class="ide-text-dim ide-text-bold" :x="x + 14" :y="top + row / 2 + 4.5">{{ item.text }}</text>
      <IdeHit
        v-else
        class="ide-row"
        :x="x + 6"
        :y="top"
        :width="width - 11"
        :height="row"
        :on="open?.index === i"
        :disabled="item.disabled"
        :hint="item.hint ? { title: item.text, text: item.hint } : undefined"
        :aria-pressed="item.checked"
        :aria-haspopup="item.submenu && 'menu'"
        :data-tour="item.tour"
        @mouseenter="enter(i)"
        @press="press(i)"
      >
        <path v-if="item.checked" class="ide-popup-check" :d="`M${x + 17} ${top + row / 2}l3 3l5.500 -6`" />
        <IdeIcon v-else-if="item.icon" :name="item.icon" :tint="item.tint" :x="x + 21" :y="top + row / 2" />
        <text :class="{ 'ide-text-bold': item.bold }" :x="x + 35" :y="top + row / 2 + 4.5">{{ item.text }}</text>
        <text v-if="item.shortcut" class="ide-text-dim" :x="x + width - 16" :y="top + row / 2 + 4.5" text-anchor="end">{{ item.shortcut }}</text>
        <IdeIcon v-if="item.submenu" name="chevron-right" :x="x + width - 19" :y="top + row / 2" />
      </IdeHit>
    </template>
    <IdeMenu v-if="open && submenu" :key="open.index" :x="open.x" :y="open.y" :width="submenu.width" :items="submenu.items" :row="row" @mouseenter="stay" @close="emit('close')" />
  </g>
</template>
