<script lang="ts">
export interface IdeMenuItem {
  text: string
  icon?: string
  tint?: string
  bold?: boolean
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  /** Names the items under it and cannot be chosen. */
  title?: boolean
  submenu?: { width: number, items: IdeMenuEntry[] }
  press?: () => void
}

export type IdeMenuEntry = IdeMenuItem | 'separator'

const ROW = 24
const PADDING = 6
const SEPARATOR = 9

const heightOf = (items: IdeMenuEntry[]) =>
  PADDING * 2 + items.reduce((height, item) => height + (item === 'separator' ? SEPARATOR : ROW), 0)
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'

const props = defineProps<{
  x: number
  y: number
  width: number
  items: IdeMenuEntry[]
}>()

/** An item has been chosen. */
const emit = defineEmits<{ close: [] }>()

const height = computed(() => heightOf(props.items))

const rows = computed(() => {
  let y = props.y + PADDING
  return props.items.map(item => {
    const row = { item, y }
    y += item === 'separator' ? SEPARATOR : ROW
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
  open.value = { index, x, y: Math.max(4, Math.min(y - PADDING, scene.clientHeight - heightOf(items) - 4)) }
}

function press(index: number) {
  const { item } = rows.value[index]
  if (item === 'separator') return
  if (item.submenu) return show(index)
  item.press?.()
  emit('close')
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
      <text v-else-if="item.title" class="ide-text-dim ide-text-bold" :x="x + 14" :y="top + 16.5">{{ item.text }}</text>
      <IdeHit
        v-else
        class="ide-row"
        :x="x + 6"
        :y="top"
        :width="width - 11"
        :height="ROW"
        :on="open?.index === i"
        :disabled="item.disabled"
        :aria-pressed="item.checked"
        :aria-haspopup="item.submenu && 'menu'"
        @mouseenter="enter(i)"
        @press="press(i)"
      >
        <path v-if="item.checked" class="ide-popup-check" :d="`M${x + 17} ${top + 12}l3 3l5.500 -6`" />
        <IdeIcon v-else-if="item.icon" :name="item.icon" :tint="item.tint" :x="x + 21" :y="top + 12" />
        <text :class="{ 'ide-text-bold': item.bold }" :x="x + 35" :y="top + 16.5">{{ item.text }}</text>
        <text v-if="item.shortcut" class="ide-text-dim" :x="x + width - 16" :y="top + 16.5" text-anchor="end">{{ item.shortcut }}</text>
        <IdeIcon v-if="item.submenu" name="chevron-right" :x="x + width - 19" :y="top + 12" />
      </IdeHit>
    </template>
    <IdeMenu v-if="open && submenu" :key="open.index" :x="open.x" :y="open.y" :width="submenu.width" :items="submenu.items" @mouseenter="stay" @close="emit('close')" />
  </g>
</template>
