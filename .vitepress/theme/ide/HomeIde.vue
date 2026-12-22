<script setup lang="ts">
import IdeIcon from './IdeIcon.vue'
import IdeRun from './IdeRun.vue'
import './ide.css'

/**
 * A whole IDE window for the home page: the slot is a Markdown preview open in the editor, and the Run panel of the
 * plugin works under it. The buttons of the IDE that the page does not need are grey squares.
 */
</script>

<template>
  <div class="ide ide-window">
    <div class="ide-window-bar">
      <span class="ide-window-project"><span class="ide-window-badge">TD</span>testo-demo</span>
      <span class="ide-window-squares" aria-hidden="true"><i /><i /><i /></span>
      <span class="ide-window-launch">
        <svg width="16" height="16" aria-hidden="true"><IdeIcon name="testo" :x="8" :y="8" /></svg>
        testo.php
        <svg width="16" height="16" aria-hidden="true"><IdeIcon name="run" :x="8" :y="8" /></svg>
        <svg width="16" height="16" aria-hidden="true"><IdeIcon name="debug" tint="var(--ide-run)" :x="8" :y="8" /></svg>
      </span>
    </div>
    <div class="ide-window-body">
      <div class="ide-window-stripe" aria-hidden="true"><i /><i /><i /><i /></div>
      <div class="ide-window-main">
        <div class="ide-window-tabs">
          <span class="ide-window-tab">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="1.5" y="3.5" width="13" height="9" rx="1.5" fill="none" stroke="var(--ide-accent)" />
              <path d="M4 10.5v-5l2 2.500 2-2.500v5M11.500 5.500v5M9.500 8.500l2 2 2-2" fill="none" stroke="var(--ide-accent)" />
            </svg>
            testo-plugin.md
          </span>
        </div>
        <div class="ide-window-page">
          <slot />
        </div>
        <IdeRun />
      </div>
    </div>
  </div>
</template>

<style>
.ide-window {
  border: 1px solid var(--ide-frame);
  border-radius: 10px;
  overflow: hidden;
  background: var(--ide-bg);
  color: var(--ide-text);
  box-shadow: 0 12px 40px rgba(0, 0, 0, .12);
}

.ide-window-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 40px;
  padding: 0 12px;
  border-bottom: 1px solid var(--ide-border);
  font-size: 13px;
}

.ide-window-project {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.ide-window-badge {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #e5a75a;
  color: #fff;
  font-size: 10px;
}

.ide-window-squares,
.ide-window-stripe {
  display: flex;
  gap: 8px;
}

.ide-window-squares i,
.ide-window-stripe i {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  background: var(--ide-separator);
}

.ide-window-launch {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--ide-hover);
}

.ide-window-body {
  display: flex;
}

.ide-window-stripe {
  flex-direction: column;
  align-items: center;
  width: 40px;
  padding-top: 12px;
  flex: none;
  border-right: 1px solid var(--ide-border);
}

.ide-window-main {
  flex: 1;
  min-width: 0;
}

.ide-window-tabs {
  display: flex;
  height: 36px;
  border-bottom: 1px solid var(--ide-border);
}

.ide-window-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  font-size: 13px;
  box-shadow: inset 0 -2px var(--ide-accent);
}

.ide-window-page {
  padding: 24px 32px 28px;
  background: var(--ide-console-bg);
}

.ide-window-page > :first-child {
  margin-top: 0;
}

/* The Run panel is a tool window of this one, not a picture of its own. */
.ide-window .ide-window-main > .ide {
  margin: 0;
}

.ide-window .ide-window-main > .ide > .ide-scroll {
  border: 0;
  border-top: 1px solid var(--ide-frame);
  border-radius: 0;
}

@media (max-width: 640px) {
  .ide-window-stripe,
  .ide-window-squares {
    display: none;
  }

  .ide-window-page {
    padding: 20px;
  }
}
</style>
