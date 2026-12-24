<script setup lang="ts">
const props = defineProps<{
  url: string
}>()
</script>

<template>
  <a :href="props.url" target="_blank" rel="noopener" class="vscode-plugin-button">
    <span class="vscode-plugin-label">
      Testo for
      <span class="vscode-plugin-wordmark">VS Code</span>
    </span>
  </a>
</template>

<style scoped>
.vscode-plugin-button {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  /* The two blues of the VS Code icon. */
  background: linear-gradient(135deg, #0065a9 0%, #007acc 55%, #1f9cf0 100%);
  border-radius: 8px;
  text-decoration: none;
  color: #fff;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(0, 101, 169, 0.35);
}

.vscode-plugin-button:hover {
  transform: translateY(-2px);
  color: #fff;
  box-shadow: 0 4px 16px rgba(31, 156, 240, 0.4);
}

.vscode-plugin-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* VS Code has no wordmark: set its name the size of the PhpStorm and OpenIDE wordmarks next to it. */
.vscode-plugin-wordmark {
  font-size: 18px;
  font-weight: 700;
  line-height: 16px;
  letter-spacing: -0.01em;
}
</style>
