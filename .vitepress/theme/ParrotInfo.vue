<script setup lang="ts">
import ParrotIcon from './ParrotIcon.vue'
</script>

<template>
  <div class="parrot-info">
    <ParrotIcon class="parrot-info-icon" />
    <div class="parrot-info-text"><slot /></div>
  </div>
</template>

<style scoped>
.parrot-info {
  display: flex;
  align-items: center;
  gap: 20px;
  margin: 16px 0;
  padding: 16px 20px;
  border: 1px solid var(--vp-custom-block-info-border);
  border-radius: 8px;
  background: var(--vp-custom-block-info-bg);
}

.parrot-info-icon {
  flex: none;
  font-size: 64px;
  color: var(--vp-c-brand-1);
}

.parrot-info-text :slotted(p) {
  margin: 8px 0;
}

.parrot-info-text :slotted(ul) {
  margin: 8px 0;
}

.parrot-info-text :slotted(.formula) {
  margin: 12px 0;
  font-size: 1.1em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.parrot-info-text :slotted(p:first-child) {
  margin-top: 0;
}

.parrot-info-text :slotted(p:last-child) {
  margin-bottom: 0;
}

@media (max-width: 640px) {
  .parrot-info {
    gap: 14px;
    padding: 12px 16px;
  }

  .parrot-info-icon {
    font-size: 44px;
  }
}
</style>
