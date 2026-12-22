<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData } from 'vitepress'
import IdeFrame from './IdeFrame.vue'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu, { type IdeMenuEntry } from './IdeMenu.vue'
import { HISTORY_HINT, historyColor, KEEPING, KIND_ICON, REPLAY_HINT, RUNS, titleOf } from './history'
import { useMenu } from './scene'

/** The toolbar of the Run tool window with only the history of runs at work: the rest is there to find it by. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const shown = ref(RUNS[0])
const retention = ref(10)
const keep = ref('Keep')

const toolbar = ref<SVGGElement>()
const { menu, toggleMenu } = useMenu<'history' | 'replay'>(toolbar)

const Y = 4
const MENU_Y = Y + 24

const menus = computed<Record<'history' | 'replay', { x: number, y: number, width: number, items: IdeMenuEntry[] }>>(() => ({
  history: {
    x: 240,
    y: MENU_Y,
    width: 352,
    items: [
      ...RUNS.map(entry => ({
        icon: KIND_ICON[entry.kind],
        tint: historyColor(entry),
        bold: entry === shown.value,
        text: titleOf(entry),
        press: () => { shown.value = entry },
      })),
      'separator',
      {
        text: 'Run History Retention',
        submenu: {
          width: 170,
          items: [5, 10, 20, 50].map(n => ({ text: `Keep Last ${n} Runs`, checked: retention.value === n, press: () => { retention.value = n } })),
        },
      },
      { icon: 'delete', text: 'Clear Testo Run History' },
    ],
  },
  replay: {
    x: 264,
    y: MENU_Y,
    width: 190,
    items: [
      { text: 'In history', title: true },
      ...KEEPING.map(({ text, en, ru }) => ({ text, hint: tr(en, ru), checked: keep.value === text, press: () => { keep.value = text } })),
      'separator',
      { icon: 'export', text: 'Export Replay…' },
      { icon: 'import', text: 'Import Replay…' },
      { icon: 'folder', text: 'Show in Explorer' },
    ],
  },
}))

// The buttons around the history, in the order of the toolbar: icon, left edge, separator after it.
const IDLE: { icon: string, x: number, line?: number, dropdown?: string }[] = [
  { icon: 'run', x: 6, dropdown: 'M31.500 13.500h7l-3.500 4z' },
  { icon: 'rerun-failed', x: 44 },
  { icon: 'stop', x: 68, line: 94.5 },
  { icon: 'show-passed', x: 99 },
  { icon: 'show-ignored', x: 123, line: 149.5 },
  { icon: 'sort', x: 154, line: 180.5, dropdown: 'M174 19v4h-4z' },
  { icon: 'expand-all', x: 185 },
  { icon: 'collapse-all', x: 209, line: 235.5 },
]
</script>

<template>
  <IdeFrame strip :height="30" :min-width="330" :quiet="menu !== null" :label="tr('The history of runs in the Run tool window', 'История запусков на панели Run')">
    <g ref="toolbar">
      <template v-for="button in IDLE" :key="button.icon">
        <IdeHit :x="button.x" :y="Y" :width="22" :height="22" disabled>
          <IdeIcon :name="button.icon" :x="button.x + 11" :y="Y + 11" />
          <path v-if="button.dropdown" class="ide-dropdown" :d="button.dropdown" />
        </IdeHit>
        <line v-if="button.line" class="ide-separator" :x1="button.line" :y1="Y + 2" :x2="button.line" :y2="Y + 20" />
      </template>

      <IdeHit :x="240" :y="Y" :width="22" :height="22" :hint="{ title: 'Test History', text: tr(HISTORY_HINT.en, HISTORY_HINT.ru) }" :on="menu === 'history'" data-menu @press="toggleMenu('history')">
        <IdeIcon name="history" :x="251" :y="Y + 11" />
        <path class="ide-dropdown" :d="`M260 ${Y + 15}v4h-4z`" />
      </IdeHit>
      <IdeHit :x="264" :y="Y" :width="22" :height="22" :hint="{ title: 'Replay', text: tr(REPLAY_HINT.en, REPLAY_HINT.ru) }" :on="menu === 'replay'" data-menu @press="toggleMenu('replay')">
        <IdeIcon :name="KIND_ICON[shown.kind]" :x="275" :y="Y + 11" />
        <path class="ide-dropdown" :d="`M284 ${Y + 15}v4h-4z`" />
      </IdeHit>
      <line class="ide-separator" x1="290.5" :y1="Y + 2" x2="290.5" :y2="Y + 20" />
      <IdeHit :x="295" :y="Y" :width="22" :height="22" disabled>
        <IdeIcon name="more" :x="306" :y="Y + 11" />
      </IdeHit>

      <IdeMenu v-if="menu" :key="menu" v-bind="menus[menu]" @close="menu = null" />
    </g>
  </IdeFrame>
</template>
