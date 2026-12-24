<script setup lang="ts">
import { ref } from 'vue'
import { VPImage } from 'vitepress/theme'
import './ide/ide.css'

interface Tab {
  name: string
  slot: string
  icon?: string
}

const props = defineProps<{
  tabs: Tab[]
}>()

const activeIndex = ref(0)

// Icon alias to light/dark paths mapping
const iconMap: Record<string, { light: string; dark: string }> = {
  'testo-class': {
    light: '/icon/light-testo-class.svg',
    dark: '/icon/dark-testo-class.svg',
  },
  'testo-function': {
    light: '/icon/light-testo-function.svg',
    dark: '/icon/dark-testo-function.svg',
  },
  'testo-php': {
    light: '/icon/light-testo-php.svg',
    dark: '/icon/dark-testo-php.svg',
  },
  'testo': {
    light: '/icon/light-khinkali-bordered.svg',
    dark: '/icon/dark-khinkali-bordered.svg',
  },
  'class': {
    light: '/icon/light-class.svg',
    dark: '/icon/dark-class.svg',
  },
}

const getIcon = (tab: Tab) => {
  const alias = tab.icon || 'testo'
  return iconMap[alias]
}
</script>

<template>
  <div class="ide code-tabs-ide">
    <!-- Tabs Bar -->
    <div class="ide-tabs">
      <button
        v-for="(tab, index) in tabs"
        :key="index"
        class="ide-tab"
        :class="{ active: activeIndex === index }"
        @click="activeIndex = index"
      >
        <span class="tab-icon">
          <VPImage :image="getIcon(tab)" />
        </span>
        <span class="tab-name">{{ tab.name }}</span>
      </button>
    </div>

    <!-- Code Content via slots -->
    <div class="ide-content">
      <template v-for="(tab, index) in tabs" :key="tab.slot">
        <div v-show="activeIndex === index" class="code-slot">
          <slot :name="tab.slot"></slot>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Drawn like the editor of the IDE window further down the home page (HomeIde.vue), with the same colours from ide.css. */
.code-tabs-ide {
  border: 1px solid var(--ide-frame);
  border-radius: 10px;
  overflow: hidden;
  background: var(--ide-bg);
  color: var(--ide-text);
  box-shadow: 0 12px 40px rgba(0, 0, 0, .12);
}

.ide-tabs {
  display: flex;
  height: 36px;
  border-bottom: 1px solid var(--ide-border);
  overflow-x: auto;
  scrollbar-width: none;
}

.ide-tabs::-webkit-scrollbar {
  display: none;
}

.ide-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  background: transparent;
  border: none;
  color: var(--ide-text);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.ide-tab:hover {
  background: var(--ide-hover);
}

.ide-tab.active {
  box-shadow: inset 0 -2px var(--ide-accent);
}

.tab-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-icon :deep(img) {
  width: 16px;
  height: 16px;
  max-width: 16px;
  max-height: 16px;
  object-fit: contain;
}

.ide-content {
  position: relative;
  background: var(--ide-console-bg);
}

.code-slot {
  width: 100%;
}

/* The code block is the editor of the window, not a card of its own. */
.code-slot :deep(div[class*="language-"]) {
  margin: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  background: var(--ide-console-bg) !important;
}

.code-slot :deep(.vp-code-group) {
  margin: 0 !important;
  border-radius: 0 !important;
}

.code-slot :deep(div[class*="language-"]:hover) {
  transform: none !important;
  box-shadow: none !important;
}

.code-slot :deep(span.lang) {
  display: none;
}

.code-slot :deep(button.copy) {
  top: 8px;
  right: 8px;
}

@media (max-width: 640px) {
  .ide-tab {
    padding: 0 10px;
    font-size: 12px;
  }
}
</style>
