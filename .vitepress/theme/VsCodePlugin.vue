<script setup lang="ts">
const pluginUrl = 'https://marketplace.visualstudio.com/items?itemName=Testo.testo-vscode'
</script>

<template>
  <a :href="pluginUrl" target="_blank" rel="noopener" class="vscode-plugin-card">
    <span class="vscode-plugin-card-gradient"></span>
    <span class="vscode-plugin-card-body">
      <span class="vscode-plugin-card-icon">
        <img src="/images/vscode-icon.svg" alt="VS Code" width="40" height="40" />
      </span>
      <span class="vscode-plugin-card-content">
        <span class="vscode-plugin-card-title">Testo for VS Code</span>
        <span class="vscode-plugin-card-meta">Visual Studio Marketplace</span>
      </span>
      <span class="vscode-plugin-card-arrow">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 17L17 7M17 7H7M17 7v10"/>
        </svg>
      </span>
    </span>
  </a>
</template>

<style scoped>
.vscode-plugin-card {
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

.vscode-plugin-card:hover {
  border-color: var(--vp-c-divider);
  box-shadow: 0 8px 24px rgba(0, 101, 169, 0.14), 0 4px 12px rgba(31, 156, 240, 0.1);
  transform: translateY(-2px);
}

/* The two blues of the VS Code icon. */
.vscode-plugin-card-gradient {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: linear-gradient(to bottom, #0065a9, #007acc, #1f9cf0);
}

.vscode-plugin-card-body {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px 16px 24px;
}

.vscode-plugin-card-icon {
  flex-shrink: 0;
  display: flex;
}

.vscode-plugin-card-content {
  flex: 1;
  min-width: 0;
}

.vscode-plugin-card-title {
  display: block;
  font-weight: 600;
  font-size: 15px;
  color: var(--vp-c-text-1);
  line-height: 1.4;
}

.vscode-plugin-card-meta {
  display: block;
  font-size: 13px;
  color: var(--vp-c-text-3);
  margin-top: 2px;
}

.vscode-plugin-card-arrow {
  flex-shrink: 0;
  color: var(--vp-c-text-3);
  transition: color 0.2s ease;
}

.vscode-plugin-card:hover .vscode-plugin-card-arrow {
  color: var(--vp-c-brand-1);
}
</style>
