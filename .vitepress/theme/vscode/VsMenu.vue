<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import VsIcon from './VsIcon.vue'
import type { MenuItem } from './demo'

/** A context menu as VS Code draws it: groups between separators, a submenu opening at the side on hover. */
const props = defineProps<{
  groups: MenuItem[][]
  x: number
  y: number
  /** A submenu: placed by its parent row, not by the click. */
  nested?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const box = ref<HTMLElement | null>(null)
const left = ref(props.x)
const top = ref(props.y)
const sub = ref<{ item: MenuItem, top: number } | null>(null)

/** Keeps the menu inside the window: VS Code opens it towards the side that has room. */
function place() {
  const el = box.value
  const frame = el?.closest<HTMLElement>('.vsc')
  if (!el || !frame) return
  if (props.nested) {
    const parent = el.parentElement!.getBoundingClientRect()
    const room = frame.getBoundingClientRect().right - parent.right
    el.classList.toggle('is-left', room < el.offsetWidth)
    return
  }
  left.value = Math.max(4, Math.min(props.x, frame.clientWidth - el.offsetWidth - 4))
  top.value = Math.max(4, Math.min(props.y, frame.clientHeight - el.offsetHeight - 4))
}

watch(() => [props.x, props.y, props.groups], () => {
  sub.value = null
  left.value = props.x
  top.value = props.y
  nextTick(place)
})

function choose(item: MenuItem) {
  if (item.items) return
  emit('close')
  item.run?.()
}

function hover(item: MenuItem, event: MouseEvent) {
  sub.value = item.items ? { item, top: (event.currentTarget as HTMLElement).offsetTop - 4 } : null
}

function outside(event: PointerEvent) {
  if (!props.nested && !box.value?.contains(event.target as Node)) emit('close')
}

function key(event: KeyboardEvent) {
  if (!props.nested && event.key === 'Escape') emit('close')
}

onMounted(() => {
  place()
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', key)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('keydown', key)
})
</script>

<template>
  <div
    ref="box"
    class="vsc-ctx"
    :class="{ 'is-nested': nested }"
    :style="nested ? { top: `${y}px` } : { left: `${left}px`, top: `${top}px` }"
    role="menu"
    @contextmenu.prevent
  >
    <template v-for="(group, g) in groups" :key="g">
      <div v-if="g > 0" class="vsc-ctx-sep" role="separator" />
      <div
        v-for="item in group"
        :key="item.label"
        class="vsc-ctx-item"
        :class="{ 'is-open': sub?.item === item }"
        role="menuitem"
        :aria-haspopup="item.items ? 'menu' : undefined"
        @mouseenter="hover(item, $event)"
        @click="choose(item)"
      >
        <span class="vsc-ctx-label">{{ item.label }}</span>
        <VsIcon v-if="item.items" name="chevron-right" :size="14" />
      </div>
    </template>
    <VsMenu v-if="sub" :groups="sub.item.items!" :x="0" :y="sub.top" nested @close="emit('close')" />
  </div>
</template>

<style scoped>
.vsc-ctx {
  position: absolute;
  z-index: 30;
  min-width: 180px;
  padding: 4px;
  border: 1px solid var(--vsc-menu-border);
  border-radius: 5px;
  background: var(--vsc-menu);
  color: var(--vsc-text);
  box-shadow: 0 2px 8px var(--vsc-shadow);
  font-size: 13px;
  line-height: 24px;
  white-space: nowrap;
}

.vsc-ctx.is-nested {
  left: calc(100% - 2px);
}

.vsc-ctx.is-nested.is-left {
  left: auto;
  right: calc(100% - 2px);
}

.vsc-ctx-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 6px 0 22px;
  border-radius: 3px;
  cursor: pointer;
}

.vsc-ctx-item:hover,
.vsc-ctx-item.is-open {
  background: var(--vsc-button);
  color: var(--vsc-button-text);
}

.vsc-ctx-label {
  flex: 1;
  padding-right: 18px;
}

.vsc-ctx-sep {
  height: 1px;
  margin: 4px 0;
  background: var(--vsc-menu-border);
}
</style>
