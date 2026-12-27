<script setup lang="ts">
/** A 16 px icon drawn after VS Code's codicons; it takes the colour of the text around it. */
defineProps<{ name: string, size?: number }>()
</script>

<script lang="ts">
const ICONS = {
  'chevron-right': 'M6 4l4 4-4 4',
  'chevron-down': 'M4 6l4 4 4-4',
  check: 'M3 8.5l3 3 7-7',
  close: 'M4 4l8 8M12 4l-8 8',
  dash: 'M4.5 8h7',
  'pass-circle': 'M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM5.2 8.2l2 2 3.8-4',
  'error-circle': 'M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6',
  play: 'M5 3.2v9.6l7.2-4.8z',
  'run-all': 'M3.5 3.2v9.6l6.6-4.8zM12.5 3.5v9',
  debug: 'M5 7a3 3 0 0 1 6 0v3a3 3 0 0 1-6 0zM8 7v6M2.5 8.5H5M11 8.5h2.5M3.5 4.5l2 1.5M12.5 4.5l-2 1.5M3.5 13l1.8-1.3M12.5 13l-1.8-1.3',
  refresh: 'M12.8 8.5A4.8 4.8 0 1 1 11.2 4.4M11.8 1.8v3.1H8.7M8 8h.01',
  rerun: 'M12.8 8.5A4.8 4.8 0 1 1 11.2 4.4M11.8 1.8v3.1H8.7',
  stop: 'M4 4h8v8H4z',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  filter: 'M2.5 3.5h11l-4.3 5V13l-2.4-1.2V8.5z',
  history: 'M2.8 8a5.2 5.2 0 1 0 1.6-3.7M2.6 2.4v2.8h2.8M8 5v3.3l2.2 1.4',
  lock: 'M4 7.5h8v6H4zM5.5 7.5V5.5a2.5 2.5 0 0 1 5 0v2',
  unlock: 'M4 7.5h8v6H4zM5.5 7.5V5.5a2.5 2.5 0 0 1 4.9-.7',
  tools: 'M10.6 2.3a3.2 3.2 0 0 0-3 4.2L2.8 11.3l1.9 1.9 4.8-4.8a3.2 3.2 0 0 0 4.2-3l-1.9 1.9-1.7-.3-.3-1.7z',
  package: 'M8 1.8l5.5 3v6.4L8 14.2l-5.5-3V4.8zM2.5 4.8L8 7.8l5.5-3M8 7.8v6.4',
  'new-file': 'M4 1.8h5l3 3v9.4H4zM9 1.8v3h3M8 7.5v4.5M5.8 9.7h4.4',
  'link-external': 'M9 2.5h4.5V7M13.5 2.5L7.5 8.5M11.5 9.5v4h-9v-9h4',
  gear: 'M8 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4',
  files: 'M5 1.5h5l3 3v8H5zM10 1.5v3h3M3 4v10.5h7.5',
  search: 'M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM10.3 10.3l3.7 3.7',
  git: 'M4.5 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM4.5 11a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.5 4.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM4.5 5v6M11.5 7.5c0 2.5-4 2-7 3.5',
  'run-debug': 'M3.5 2.5v11l8-5.5zM12.5 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  extensions: 'M2 6.5h4v4H2zM6 6.5h4v4H6zM2 10.5h4v4H2zM6 10.5h4v4H6zM9.5 2.5h4v4h-4z',
  beaker: 'M5.8 1.8h4.4M6.5 1.8v4.4L2.6 13a1 1 0 0 0 .9 1.4h9a1 1 0 0 0 .9-1.4L9.5 6.2V1.8M4.4 10h7.2',
  testo: 'M1.8 11.8C1.8 7.6 4.6 4.3 8 4.3s6.2 3.3 6.2 7.5zM8 4.3v7.5M5.3 5.8l.9 6M10.7 5.8l-.9 6M8 2.2v2.1',
  infection: 'M8 2.2a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zM4.6 8a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zM11.4 8a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z',
  account: 'M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM8 4.3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM3.9 12.4c1-1.6 2.4-2.4 4.1-2.4s3.1.8 4.1 2.4',
  bell: 'M4 11V7a4 4 0 0 1 8 0v4l1.2 1.5H2.8zM6.5 14.2h3',
  split: 'M2.5 2.5h11v11h-11zM8 2.5v11',
  unified: 'M2.5 2.5h11v11h-11zM5 6h6M5 8h6M5 10h4',
  'arrow-up': 'M8 13V3M4 7l4-4 4 4',
  'arrow-down': 'M8 3v10M4 9l4 4 4-4',
  terminal: 'M2 3h12v10H2zM4.5 6l2 2-2 2M8 10.5h3',
  folder: 'M1.5 3.5h4.5L7.5 5h7v7.5h-13z',
  sliders: 'M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7M10.5 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM5.5 10a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  export: 'M8 10V2.5M5 5.5l3-3 3 3M3 10v3.5h10V10',
  'collapse-all': 'M4.5 5.5h8v8h-8zM6.5 9.5h4M2.5 11V3.5H10',
  'expand-all': 'M4.5 5.5h8v8h-8zM6.5 9.5h4M8.5 7.5v4M2.5 11V3.5H10',
  'list-tree': 'M2.5 3.5h5M4.5 7h6M4.5 10.5h6M2.5 3.5v7h2',
  eye: 'M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  loading: 'M8 2.5a5.5 5.5 0 1 1-5.5 5.5',
  warning: 'M8 2l6.5 11.5h-13zM8 6.5V10M8 11.8v.01',
  info: 'M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM8 7.2V11M8 4.9v.01',
  flaky: 'M12.8 8A4.8 4.8 0 1 1 8 3.2M12.8 2.5v3.3H9.5',
  report: 'M3 3v4.5a2 2 0 0 0 2 2h8M10 6.5l3 3-3 3',
  coverage: 'M8 1.8l5.5 2.2v4c0 3-2.4 5.3-5.5 6.2-3.1-.9-5.5-3.2-5.5-6.2V4zM5.5 8l1.8 1.8L10.8 6.3',
  edit: 'M10.5 2.5l3 3-8 8h-3v-3z',
  save: 'M2.5 2.5h9l2 2v9h-11zM5 2.5v3.5h5V2.5M5 13.5V9.5h6v4',
  'go-to-file': 'M3.5 1.8h5.5l3 3V14h-8.5zM9 1.8v3h3M6 9.5h4.5M8.8 7.8l1.7 1.7-1.7 1.7',
} as const
</script>

<template>
  <svg class="vsc-icon" :width="size ?? 16" :height="size ?? 16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="(ICONS as Record<string, string>)[name]" :stroke-width="name === 'more' ? 2.4 : undefined" />
  </svg>
</template>

<style scoped>
.vsc-icon {
  display: block;
  flex: none;
}
</style>
