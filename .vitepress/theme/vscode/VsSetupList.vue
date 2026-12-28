<script setup lang="ts">
import { computed } from 'vue'
import VsIcon from './VsIcon.vue'
import { useMenu } from './demo'
import { FIXES, START_LABEL, setupChecks, startable, type Fix, type SetupCheck, type SetupState } from './setup'

/** The rows under «Mutation testing setup»: each check with its fix, then the start once Infection is set up. */
const props = defineProps<{
  state: SetupState
  /** A fix or a run is going on: the buttons wait for it. */
  busy?: boolean
  /** The row whose button pulses: the next thing to click. */
  suggested?: string | null
}>()
const emit = defineEmits<{ fix: [id: Fix], start: [], recheck: [] }>()
const selected = defineModel<string | null>({ default: null })
const menu = useMenu()

const checks = computed(() => setupChecks(props.state))
const canStart = computed(() => startable(props.state))

/** A click on a failed check starts its fix, as in the extension; a test run starts only from its own button. */
function pick(check: SetupCheck) {
  selected.value = check.id
  if (check.fix && check.fix !== 'runAllWithMutation' && !props.busy) emit('fix', check.fix)
}

/** A failed check's menu holds its fix, the same command as the button on its row. */
function fixMenu(event: MouseEvent, check: SetupCheck) {
  if (!check.fix || props.busy) return
  const id = check.fix
  menu.open(event, [[{ label: FIXES[id].label, run: () => emit('fix', id) }]])
}

function start() {
  selected.value = 'start'
  if (!props.busy) emit('start')
}
</script>

<template>
  <div class="vsc-scroll" role="tree">
    <div class="vsc-row vsc-setup-root" style="padding-left: 8px" role="treeitem" aria-expanded="true">
      <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
      <VsIcon name="tools" />
      <span class="vsc-row-label">Mutation testing setup</span>
      <button class="vsc-action vsc-setup-check" data-tip="Check Mutation Testing Setup" aria-label="Check Mutation Testing Setup" :disabled="busy" @click.stop="emit('recheck')"><VsIcon name="checklist" /></button>
    </div>
    <div
      v-for="check in checks"
      :key="check.id"
      class="vsc-row"
      :class="{ 'is-selected': selected === check.id }"
      style="padding-left: 30px"
      role="treeitem"
      :title="check.fix ? `${check.text}\n\n${FIXES[check.fix].label}` : check.text"
      @click="pick(check)"
      @contextmenu="fixMenu($event, check)"
    >
      <VsIcon :name="check.passed ? 'pass' : 'error'" :class="check.passed ? 'vsc-pass' : 'vsc-fail'" />
      <span class="vsc-row-label">{{ check.text }}</span>
      <button
        v-if="check.fix"
        class="vsc-action"
        :class="{ 'vsc-pulse': suggested === check.id }"
        :data-tip="FIXES[check.fix].label"
        :aria-label="FIXES[check.fix].label"
        :disabled="busy"
        style="margin-left: auto"
        @click.stop="emit('fix', check.fix)"
      >
        <VsIcon :name="FIXES[check.fix].icon" />
      </button>
    </div>
    <div
      v-if="canStart"
      class="vsc-row"
      :class="{ 'is-selected': selected === 'start' }"
      style="padding-left: 30px"
      role="treeitem"
      @click="start"
    >
      <VsIcon name="play" class="vsc-pass" />
      <span class="vsc-row-label" :class="{ 'vsc-start': suggested === 'start' }">{{ START_LABEL }}</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-start {
  color: var(--vsc-link);
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

.vsc-setup-check {
  display: none;
  margin-left: auto;
}

.vsc-setup-root:hover .vsc-setup-check {
  display: flex;
}
</style>
