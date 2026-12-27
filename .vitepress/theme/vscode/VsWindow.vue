<script setup lang="ts">
import VsIcon from './VsIcon.vue'
import type { DemoEvent } from './demo'
import './vscode.css'

/** The window of VS Code around a demo: title bar, activity bar, sidebar, editor area and status bar. */
const props = withDefaults(defineProps<{
  /** The view of the activity bar that is open. */
  active: 'explorer' | 'testing' | 'testo' | 'mutations'
  label: string
  height?: number
  sideWidth?: number
  narrowSide?: number
  narrowMain?: number
  events?: DemoEvent[]
}>(), { height: 420, sideWidth: 290, narrowSide: 300, narrowMain: 280, events: () => [] })

const ACTIVITY = [
  { id: 'explorer', icon: 'files' },
  { id: 'search', icon: 'search' },
  { id: 'git', icon: 'git' },
  { id: 'debug', icon: 'run-debug' },
  { id: 'extensions', icon: 'extensions' },
  { id: 'testing', icon: 'beaker' },
  { id: 'testo', icon: 'testo' },
  { id: 'mutations', icon: 'infection' },
]
</script>

<template>
  <figure
    class="vsc"
    role="group"
    :aria-label="label"
    :style="{
      '--vsc-height': `${props.height}px`,
      '--vsc-side-width': `${props.sideWidth}px`,
      '--vsc-narrow-side': `${props.narrowSide}px`,
      '--vsc-narrow-main': `${props.narrowMain}px`,
    }"
  >
    <div class="vsc-title">
      <span class="vsc-dots" aria-hidden="true"><span /><span /><span /></span>
      <span class="vsc-menu" aria-hidden="true"><span>File</span><span>Edit</span><span>View</span><span>Run</span><span>Terminal</span></span>
      <span class="vsc-title-text">shop — Visual Studio Code</span>
    </div>
    <div class="vsc-body">
      <nav class="vsc-activity" aria-hidden="true">
        <span v-for="item in ACTIVITY" :key="item.id" class="vsc-activity-item" :class="{ 'is-active': item.id === active }">
          <VsIcon :name="item.icon" :size="20" />
        </span>
        <span class="vsc-activity-spacer" />
        <span class="vsc-activity-item"><VsIcon name="account" :size="20" /></span>
        <span class="vsc-activity-item"><VsIcon name="gear" :size="20" /></span>
      </nav>
      <div class="vsc-side"><slot name="side" /></div>
      <div class="vsc-main"><slot /></div>
    </div>
    <div class="vsc-status">
      <span>⑂ main</span>
      <span class="vsc-status-right">
        <slot name="status" />
        <span>PHP</span>
        <VsIcon name="bell" />
      </span>
    </div>
    <slot name="overlay" />
    <TransitionGroup tag="div" name="vsc-event" class="vsc-events" aria-live="polite">
      <div v-for="event in events" :key="event.id" class="vsc-event" :class="{ 'is-error': event.kind === 'error' }">
        <span class="vsc-event-icon"><VsIcon :name="event.kind === 'error' ? 'close' : 'check'" :size="13" /></span>
        <span>{{ event.text }}</span>
      </div>
    </TransitionGroup>
  </figure>
</template>
