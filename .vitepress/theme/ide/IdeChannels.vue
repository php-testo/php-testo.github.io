<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { ideHintsKey } from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu from './IdeMenu.vue'
import { CHANNELS, LEVELS, type Card, type Channel, type Message } from './run'
import { useMenu } from './scene'

/** The output of the selected tests, a tab per channel. Takes the scene from `x` to its right edge. */
const props = defineProps<{
  x: number
  y: number
  height: number
  output: Card[]
  messages: Message[]
  /** Names the selected tests: the output of others is read from its start. */
  scope: string
}>()

/** The name of a test was clicked. */
const emit = defineEmits<{ open: [test: string] }>()

type Tab = 'Output' | 'All' | Channel

const tab = defineModel<Tab>('tab', { default: 'Output' })
const menuOpen = defineModel<boolean>('menuOpen', { default: false })

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const TABS_HEIGHT = 30
const STRIP = 30

const root = ref<SVGGElement>()
const { menu, toggleMenu } = useMenu<'level'>(root)
watch(menu, value => { menuOpen.value = value !== null })

const level = ref('info')
const softWrap = ref(true)
const levelWidth = computed(() => level.value.length * 7 + 34)

const levels = computed(() => LEVELS.map(name => ({
  text: name[0].toUpperCase() + name.slice(1),
  checked: level.value === name,
  press: () => { level.value = name },
})))

const shown = computed(() => props.messages.filter(({ level: own = '' }) => LEVELS.indexOf(own) <= LEVELS.indexOf(level.value)))

const tabs = computed(() => {
  const channels = (Object.keys(CHANNELS) as Channel[]).filter(name => shown.value.some(m => m.channel === name))
  let x = props.x + 1
  return [
    { name: 'Output' as Tab, icon: 'console', width: 73, tint: undefined, text: tr('What belongs to no channel, first of all the error a test failed with.', 'Всё, что не относится ни к одному каналу, и прежде всего ошибка, с которой упал тест.') },
    { name: 'All' as Tab, icon: 'show', width: 47, tint: undefined, text: tr('The messages of every channel together.', 'Сообщения всех каналов вместе.') },
    ...channels.map(name => ({ name: name as Tab, tint: undefined, ...CHANNELS[name], text: tr(CHANNELS[name].en, CHANNELS[name].ru) })),
  ].map(item => {
    const placed = { ...item, x }
    x += item.width
    return placed
  })
})

watch(tabs, value => {
  if (!value.some(({ name }) => name === tab.value)) tab.value = 'Output'
})

const cards = computed<Card[]>(() => tab.value === 'Output' ? props.output : shown.value.filter(m => tab.value === 'All' || m.channel === tab.value))

const hints = inject(ideHintsKey)!
const explain = (event: MouseEvent, test: string) => hints.show(event.currentTarget as Element, {
  title: test,
  text: tr('Click to select this test in the tree.', 'Нажмите, и этот тест выделится в дереве.'),
}, event.clientX)

function open(test: string) {
  hints.hide()
  emit('open', test)
}

const tools = computed(() => [
  { icon: 'up', title: 'Up the Stack Trace', disabled: true },
  { icon: 'down', title: 'Down the Stack Trace', disabled: true },
  { icon: 'soft-wrap', title: 'Soft-Wrap', text: tr('Wraps long lines.', 'Переносит длинные строки.'), on: softWrap.value, press: () => { softWrap.value = !softWrap.value } },
  { icon: 'scroll-down', title: 'Scroll to the End' },
  { icon: 'print', title: 'Print', disabled: true },
  { icon: 'delete', title: 'Clear All' },
])
</script>

<template>
  <g ref="root">
    <IdeHit
      v-for="item in tabs"
      :key="item.name"
      data-tour="channels"
      :x="item.x + 2"
      :y="y + 3"
      :width="item.width - 2"
      :height="23"
      :hint="{ title: item.name, text: item.text }"
      @press="tab = item.name"
    >
      <IdeIcon :name="item.icon" :tint="item.tint" :x="item.x + 15" :y="y + 14.5" />
      <text :x="item.x + 27" :y="y + 19">{{ item.name }}</text>
      <rect v-if="tab === item.name" class="ide-underline-muted" :x="item.x + 2" :y="y + 27" :width="item.width - 2" height="3" rx="1.5" />
    </IdeHit>

    <!-- HTML inside the SVG: the console wraps and scrolls its text. -->
    <foreignObject :x="x" :y="y + TABS_HEIGHT" :height="height - TABS_HEIGHT" :style="{ width: `calc(100% - ${x + STRIP}px)` }">
      <div :key="`${scope} ${tab}`" class="ide-console" :class="{ 'is-wrapped': softWrap }" :style="{ height: `${height - TABS_HEIGHT}px` }">
        <div v-for="(card, i) in cards" :key="i" class="ide-card" :class="{ 'is-code': card.code }">
          <div v-if="card.title" :class="tab === 'Output' ? 'ide-output-title' : 'ide-card-title'">
            <span>
              <IdeIcon v-if="tab === 'Output'" name="testo" :x="8" :y="8" />
              <template v-else>#{{ i + 1 }} · </template>
              <button type="button" class="is-link" @click="open(card.title)" @mouseenter="explain($event, card.title)" @mouseleave="hints.hide()">{{ card.title }}</button>
            </span>
            <span v-if="tab !== 'Output'">{{ card.level }}</span>
          </div>
          <template v-for="(line, j) in card.lines" :key="j">
            <div v-if="typeof line === 'string'" :class="{ 'is-error': line.includes('✗') }">{{ line }}</div>
            <!-- The zero-width space keeps the height of an empty line. -->
            <div v-else><span v-for="([text, style], k) in line" :key="k" :class="style">{{ text }}</span>&#8203;</div>
          </template>
        </div>
      </div>
    </foreignObject>

    <svg x="100%" overflow="visible">
      <!-- Over the tabs that find no room beside the level -->
      <rect class="ide-panel" :x="-STRIP - levelWidth - 9" :y="y + 1" :width="levelWidth + 9 + STRIP" height="29" />
      <IdeHit
        :x="-STRIP - levelWidth - 3"
        :y="y + 4"
        :width="levelWidth"
        :height="21"
        :hint="{ title: 'Minimum log level shown', text: tr('Hides the messages below this level.', 'Прячет сообщения ниже этого уровня.') }"
        :on="menu === 'level'"
        data-menu
        data-tour="console"
        @press="toggleMenu('level')"
      >
        <rect class="ide-badge" :x="-STRIP - levelWidth - 2.5" :y="y + 4.5" :width="levelWidth - 1" height="20" rx="4" />
        <text class="ide-text-small" :x="-STRIP - levelWidth + 5" :y="y + 18.5">{{ level }} +</text>
        <path class="ide-dropdown" :d="`M${-STRIP - 17} ${y + 12.5}h7l-3.500 4z`" />
      </IdeHit>
      <rect class="ide-line-fill" :x="-STRIP" :y="y" width="1" :height="height" />
      <IdeHit
        v-for="(tool, i) in tools"
        :key="tool.icon"
        data-tour="console"
        :x="-26"
        :y="y + 4 + i * 26"
        :width="22"
        :height="22"
        :hint="{ title: tool.title, text: tool.text }"
        :on="tool.on"
        :disabled="tool.disabled"
        @press="tool.press?.()"
      >
        <IdeIcon :name="tool.icon" :x="-15" :y="y + 15 + i * 26" />
      </IdeHit>
      <IdeMenu v-if="menu" :x="-STRIP - 133" :y="y + 27" :width="130" :items="levels" @close="menu = null" />
    </svg>
  </g>
</template>
