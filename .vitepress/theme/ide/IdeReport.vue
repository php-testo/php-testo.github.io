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
  /** Left edge of the button, for one that follows something instead. */
  left?: number
  /** Only the icon, without the label. */
  compact?: boolean
  /**
   * The run is still going: a click then asks to open the report as soon as it is ready. Left out where there is no
   * report to open, and a click shows the menu.
   */
  pending?: boolean
}>(), { right: 0, pending: undefined })

const emit = defineEmits<{ open: [] }>()

const menuOpen = defineModel<boolean>('menuOpen', { default: false })

const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

const armed = ref(false)
watch(() => props.pending, pending => {
  if (!pending && armed.value) emit('open')
  armed.value = false
})

function press() {
  if (props.pending === undefined) openMenu()
  else if (props.pending) armed.value = !armed.value
  else emit('open')
}

const THIS_RUN = 'Open When This Run Finishes'
const autoOpen = reactive(new Set<string>())

const hint = computed(() => ({
  title: 'HTML report',
  text: props.pending
    ? tr('The run is still going. Click, and the report opens as soon as it is ready.', 'Тесты ещё выполняются. Нажмите, и отчёт откроется, как только будет готов.')
    : tr('The report is ready: open it in the IDE or in the browser.', 'Отчёт готов: откройте его в IDE или в браузере.'),
}))

const root = ref<SVGGElement>()
const { menu, toggleMenu } = useMenu<'report'>(root)
watch(menu, value => { menuOpen.value = value !== null })

// In the coordinates of the scene, where the menu finds room for its submenus.
const menuX = ref(0)

function openMenu() {
  menuX.value = props.left ?? Math.max(4, root.value!.ownerSVGElement!.clientWidth - 189 - props.right)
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
    <svg :x="left === undefined ? '100%' : left + 126" overflow="visible">
      <line v-if="left !== undefined" class="ide-separator" x1="-127.5" :y1="y + 2" x2="-127.5" :y2="y + 20" />
      <IdeHit :x="(compact ? -48 : -126) - right" :y="y" :width="compact ? 24 : 102" :height="22" :hint="hint" :data-menu="pending === undefined ? '' : undefined" data-tour="html-report" @press="press">
        <IdeIcon name="report" :tint="armed ? 'var(--ide-passed)' : pending ? undefined : 'var(--ide-icon-accent)'" :x="(compact ? -36 : -115) - right" :y="y + 11" />
        <text v-if="!compact" :x="-103 - right" :y="y + 15.5">HTML report</text>
      </IdeHit>
      <IdeHit :x="-24 - right" :y="y" :width="20" :height="22" :hint="{ title: 'HTML report', text: tr('Chooses where to open the report and when to do it by itself.', 'Выбор, где открывать отчёт и когда делать это автоматически.') }" :on="menu !== null" data-menu data-tour="html-report" @press="openMenu">
        <IdeIcon name="chevron-down" :x="-14 - right" :y="y + 11" />
      </IdeHit>
    </svg>
    <IdeMenu v-if="menu" :x="menuX" :y="y + 24" :width="180" :items="items" @close="menu = null" />
  </g>
</template>
