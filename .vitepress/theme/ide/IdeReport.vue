<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useData } from 'vitepress'
import IdeHit from './IdeHit.vue'
import IdeIcon from './IdeIcon.vue'
import IdeMenu, { type IdeMenuEntry } from './IdeMenu.vue'
import { useMenu } from './scene'

/** The report button of a finished run. */
const props = withDefaults(defineProps<{
  y: number
  /** Distance from the right edge of the scene. */
  right?: number
}>(), { right: 0 })

const menuOpen = defineModel<boolean>('menuOpen', { default: false })

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const THIS_RUN = 'Open When This Run Finishes'
const autoOpen = reactive(new Set<string>())

const hint = computed(() => ({
  title: 'HTML report',
  text: tr('The report is ready: open it in the IDE or in the browser.', 'Отчёт готов: откройте его в IDE или в браузере.'),
}))

const root = ref<SVGGElement>()
const { menu, toggleMenu } = useMenu<'report'>(root)
watch(menu, value => { menuOpen.value = value !== null })

// In the coordinates of the scene, where the menu finds room for its submenus; the button itself hangs on the right edge.
const menuX = ref(0)

function openMenu() {
  menuX.value = Math.max(4, root.value!.ownerSVGElement!.clientWidth - 189 - props.right)
  toggleMenu('report')
}

const open = (text: string, icon: string): IdeMenuEntry => ({
  text,
  icon,
  submenu: {
    width: 236,
    items: [THIS_RUN, 'Always Open in This Project', 'Always Open in Every Project'].map(when => ({
      text: when,
      checked: autoOpen.has(text + when),
      press: () => { autoOpen.delete(text + when) || autoOpen.add(text + when) },
    })),
  },
})

const items = computed<IdeMenuEntry[]>(() => [
  open('Open in WebView', 'preview'),
  open('Open in Browser', 'web'),
  { icon: 'folder', text: 'Show in Explorer' },
  { icon: 'copy', text: 'Copy Report Path' },
])
</script>

<template>
  <g ref="root">
    <svg x="100%" overflow="visible">
      <IdeHit :x="-126 - right" :y="y" :width="102" :height="22" :hint="hint" data-menu @press="openMenu">
        <IdeIcon name="report" tint="var(--ide-icon-accent)" :x="-115 - right" :y="y + 11" />
        <text :x="-103 - right" :y="y + 15.5">HTML report</text>
      </IdeHit>
      <IdeHit :x="-24 - right" :y="y" :width="20" :height="22" :hint="{ title: 'HTML report', text: tr('Chooses where to open the report and when to do it by itself.', 'Выбор, где открывать отчёт и когда делать это автоматически.') }" :on="menu !== null" data-menu @press="openMenu">
        <IdeIcon name="chevron-down" :x="-14 - right" :y="y + 11" />
      </IdeHit>
    </svg>
    <IdeMenu v-if="menu" :x="menuX" :y="y + 24" :width="180" :items="items" @close="menu = null" />
  </g>
</template>
