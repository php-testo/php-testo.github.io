<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

/** The card that leads to the interactive tour of the IDE plugin, or of the VS Code extension, drawn like the cards of the marketplaces. */
const props = defineProps<{ vscode?: boolean }>()
const { lang } = useData()
const ru = computed(() => lang.value === 'ru')
const href = computed(() => withBase(`${ru.value ? '/ru' : ''}/docs/guide/${props.vscode ? 'vscode-tour' : 'ide-tour'}`))
const title = computed(() => props.vscode
  ? ru.value ? 'Интерактивный тур по расширению' : 'Interactive tour of the extension'
  : ru.value ? 'Интерактивный тур по плагину' : 'Interactive tour of the plugin')
const meta = computed(() => props.vscode
  ? ru.value ? 'Окно VS Code во весь экран, прямо в браузере' : 'A full-screen VS Code right in the browser'
  : ru.value ? 'Окно IDE во весь экран, прямо в браузере' : 'A full-screen IDE right in the browser')
</script>

<template>
  <a :href="href" class="ide-tour-card">
    <span class="ide-tour-card-gradient"></span>
    <span class="ide-tour-card-body">
      <span class="ide-tour-card-icon" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="40" height="40">
          <rect width="40" height="40" rx="10" fill="url(#ide-tour-card-fill)" />
          <rect x="8" y="10" width="24" height="18" rx="3" fill="none" stroke="#fff" stroke-width="2" />
          <path d="M17.5 15.5v7l6-3.5z" fill="#fff" />
          <path d="M14 32h12" stroke="#fff" stroke-width="2" stroke-linecap="round" />
          <defs>
            <linearGradient id="ide-tour-card-fill" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop stop-color="#e6c199" />
              <stop offset="1" stop-color="#b8864d" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      <span class="ide-tour-card-content">
        <span class="ide-tour-card-title">{{ title }}</span>
        <span class="ide-tour-card-meta">{{ meta }}</span>
      </span>
      <span class="ide-tour-card-arrow">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </span>
  </a>
</template>

<style scoped>
.ide-tour-card {
  display: block;
  position: relative;
  margin: 24px 0;
  border-radius: 12px;
  overflow: hidden;
  text-decoration: none;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  transition: all 0.3s ease;
}

.ide-tour-card:hover {
  box-shadow: 0 8px 24px rgba(212, 165, 116, 0.18), 0 4px 12px rgba(184, 134, 77, 0.1);
  transform: translateY(-2px);
}

.ide-tour-card-gradient {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: linear-gradient(to bottom, #e6c199, #d4a574, #b8864d);
}

.ide-tour-card-body {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px 16px 24px;
}

.ide-tour-card-icon {
  flex-shrink: 0;
  display: flex;
}

.ide-tour-card-content {
  flex: 1;
  min-width: 0;
}

.ide-tour-card-title {
  display: block;
  font-weight: 600;
  font-size: 15px;
  color: var(--vp-c-text-1);
  line-height: 1.4;
}

.ide-tour-card-meta {
  display: block;
  font-size: 13px;
  color: var(--vp-c-text-3);
  margin-top: 2px;
}

.ide-tour-card-arrow {
  flex-shrink: 0;
  color: var(--vp-c-text-3);
  transition: color 0.2s ease, transform 0.2s ease;
}

.ide-tour-card:hover .ide-tour-card-arrow {
  color: var(--vp-c-brand-1);
  transform: translateX(2px);
}
</style>
