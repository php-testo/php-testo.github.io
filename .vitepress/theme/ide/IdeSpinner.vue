<script setup lang="ts">
defineProps<{
  /** Centre of the spinner, in the coordinates of the scene. */
  x: number
  y: number
}>()
</script>

<template>
  <g :transform="`translate(${x} ${y})`">
    <g class="ide-spinner">
      <line v-for="i in 8" :key="i" y1="-3" y2="-5.5" :transform="`rotate(${i * 45})`" :opacity="i / 8" />
    </g>
  </g>
</template>
