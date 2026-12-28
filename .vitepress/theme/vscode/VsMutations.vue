<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import VsIcon from './VsIcon.vue'
import VsMutantDiff from './VsMutantDiff.vue'
import VsMutantEditor from './VsMutantEditor.vue'
import VsMutantTree from './VsMutantTree.vue'
import VsMutationRuns from './VsMutationRuns.vue'
import VsWindow from './VsWindow.vue'
import { provideMenu, useDemo, useTr } from './demo'
import { ESCAPED_KEY, RUNS, findMutant, keyOf } from './mutants'

/**
 * The Mutations sidebar after a run: the mutants, the diff of the selected one and the kept runs, with the run's
 * marks in the editor.
 */
const tr = useTr()
const menu = provideMenu()
const { events, say } = useDemo()

const shownRun = ref('all')
const run = computed(() => RUNS.find(r => r.id === shownRun.value)!)
const groupBy = ref<'file' | 'mutator' | 'status'>('file')
const selected = ref<string | null>(ESCAPED_KEY)
const mode = ref<'unified' | 'split'>('unified')
const applied = ref<string[]>([])
const openPath = ref(findMutant(ESCAPED_KEY)!.file.path)
const cursor = ref<number | null>(null)
const tree = ref<InstanceType<typeof VsMutantTree>>()

const file = computed(() => run.value.files.find(f => f.path === openPath.value) ?? run.value.files[0])

watch(shownRun, () => {
  const escaped = run.value.files.flatMap(f => f.mutants.filter(m => m.status === 'Escaped').map(m => keyOf(m, f.path)))
  selected.value = escaped[0] ?? null
  cursor.value = null
  if (!run.value.files.some(f => f.path === openPath.value)) openPath.value = run.value.files[0].path
  say(tr(`Mutations shows the mutation run of «${run.value.label}»`, `Mutations показывает мутационный прогон «${run.value.label}»`))
})

/** Double-click, Enter or Edit Source: the mutant's file, the cursor where the mutation starts. */
function open(key: string) {
  const hit = findMutant(key)
  if (!hit) return
  selected.value = key
  openPath.value = hit.file.path
  cursor.value = hit.mutant.line
}

function apply(key: string) {
  const hit = findMutant(key)!
  applied.value = [...applied.value.filter(k => findMutant(k)!.mutant.line !== hit.mutant.line || findMutant(k)!.file !== hit.file), key]
  open(key)
  say(tr(`Apply Mutation: ${hit.mutant.mutator} is written into ${hit.file.path.replace('src/', '')}`, `Apply Mutation: ${hit.mutant.mutator} записан в ${hit.file.path.replace('src/', '')}`))
}

function revert(key: string) {
  applied.value = applied.value.filter(k => k !== key)
  say(tr('Revert Mutation: the original code is back', 'Revert Mutation: исходный код вернулся'))
}

function reveal(key: string) {
  selected.value = key
  groupBy.value = 'file'
}

function groupMenu(event: MouseEvent) {
  menu.open(event, [[
    { label: 'File', run: () => groupBy.value = 'file' },
    { label: 'Mutator', run: () => groupBy.value = 'mutator' },
    { label: 'Status', run: () => groupBy.value = 'status' },
  ]])
}

function moreMenu(event: MouseEvent) {
  menu.open(event, [
    [{ label: 'Filter by Mutator…' }, { label: 'Mutant Statuses in Editor…' }],
    [{ label: 'Show Output' }],
    [{ label: 'Mutation Options…' }],
    [{ label: 'Check Mutation Testing Setup' }],
  ])
}

const isApplied = computed(() => !!selected.value && applied.value.includes(selected.value))
</script>

<template>
  <div>
    <VsWindow active="mutations" :label="tr('The Mutations sidebar after a run: the mutants, the diff of an escaped one and the kept runs, with the marks in the editor', 'Боковая панель Mutations после прогона: мутанты, дифф выжившего мутанта, сохранённые прогоны и отметки в редакторе')" :events="events" :height="600" :side-width="420" :narrow-side="560" :narrow-main="320">
      <template #side>
        <div class="vsc-view-title">Mutations<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="ellipsis" /></span></span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Infection Options</span></div>
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutations</span>
          <span class="vsc-tools">
            <span class="vsc-tool" data-tip="Select Mutation Run…"><VsIcon name="history" /></span>
            <span class="vsc-tool" data-tip="Rerun Mutation Testing"><VsIcon name="debug-rerun" /></span>
            <span class="vsc-tool" data-tip="Rerun Escaped Mutants"><VsIcon name="refresh" /></span>
            <span class="vsc-tool" data-tip="Show Only Escaped"><VsIcon name="filter" /></span>
            <button class="vsc-tool" data-tip="Group By" aria-label="Group By" @click="groupMenu"><VsIcon name="list-tree" /></button>
            <span class="vsc-tool" data-tip="Pin"><VsIcon name="pin" /></span>
            <span class="vsc-tool" data-tip="Hide Mutants in Editor"><VsIcon name="eye" /></span>
            <button class="vsc-tool" data-tip="More Actions…" aria-label="More Actions…" @click="moreMenu"><VsIcon name="ellipsis" /></button>
          </span>
        </div>
        <VsMutantTree
          ref="tree"
          :key="`${shownRun}:${groupBy}`"
          v-model="selected"
          :group-by="groupBy"
          :files="run.files"
          :seconds="run.seconds"
          :applied="applied"
          @open="open"
          @apply="apply"
          @revert="revert"
        />
        <div class="vsc-section">
          <span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutant Diff</span>
          <span v-if="selected" class="vsc-tools">
            <button v-if="isApplied" class="vsc-tool" data-tip="Revert Mutation" aria-label="Revert Mutation" @click="revert(selected)"><VsIcon name="discard" /></button>
            <button v-else class="vsc-tool" data-tip="Apply Mutation" aria-label="Apply Mutation" @click="apply(selected)"><VsIcon name="check" /></button>
            <button class="vsc-tool" data-tip="Open Diff in Editor" aria-label="Open Diff in Editor" @click="say(tr('Open Diff in Editor: Original and Mutant open side by side in an editor tab', 'Open Diff in Editor: Original и Mutant открываются рядом во вкладке редактора'))"><VsIcon name="go-to-file" /></button>
            <button v-if="mode === 'split'" class="vsc-tool" data-tip="Unified" aria-label="Unified" @click="mode = 'unified'"><VsIcon name="list-flat" /></button>
            <button v-else class="vsc-tool vsc-pulse" data-tip="Side by Side" aria-label="Side by Side" @click="mode = 'split'"><VsIcon name="split-horizontal" /></button>
          </span>
        </div>
        <VsMutantDiff :mutant="selected" :mode="mode" />
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Mutation Runs</span></div>
        <VsMutationRuns
          v-model="shownRun"
          @say="(en, ru) => say(tr(en, ru))"
          @rerun="id => say(tr(`Rerun Mutation Testing: Infection runs again on the run of «${RUNS.find(r => r.id === id)!.label}»`, `Rerun Mutation Testing: Infection снова запущен на прогоне «${RUNS.find(r => r.id === id)!.label}»`))"
        />
      </template>

      <VsMutantEditor
        :file="file"
        :cursor="cursor"
        :applied="applied"
        rerunnable
        @reveal="reveal"
        @rerun="keys => tree?.rerun(keys)"
        @apply="apply"
        @ignore="say(tr('Ignore This Statement: a // @infection-ignore-all comment goes above the statement', 'Ignore This Statement: над инструкцией появляется комментарий // @infection-ignore-all'))"
      />
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Click a mutant to see its diff, double-click it to open its line. A right click on a marked line number lists the line\'s mutants; a right click on a run pins it.', 'Клик по мутанту показывает его дифф, двойной клик открывает его строку. Правый клик по номеру отмеченной строки показывает мутантов этой строки, а правый клик по прогону закрепляет его.') }}</span>
    </div>
  </div>
</template>
