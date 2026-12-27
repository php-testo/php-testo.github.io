<script setup lang="ts">
import { computed, ref } from 'vue'
import VsCodeLine from './VsCodeLine.vue'
import VsIcon from './VsIcon.vue'
import VsWindow from './VsWindow.vue'
import { useTr } from './demo'
import { FILES } from './mutants'

/** The Test Coverage view of a run with Coverage, and the covered lines of the open file. */
const tr = useTr()

/** Lines a test can run, and those the tests ran, per file. */
const LINES: Record<string, { run: number[], covered: number[], tests: number }> = {
  'src/Discount.php': { run: [11, 12, 15], covered: [11, 12, 15], tests: 2 },
  'src/Grader.php': { run: [11, 12, 15, 16, 19], covered: [11, 12, 15, 16], tests: 1 },
  'src/Greeter.php': { run: [11, 13, 14, 17], covered: [11, 13, 14, 17], tests: 2 },
  'src/Pricing.php': { run: [11, 12, 15], covered: [11, 15], tests: 1 },
}

const percent = (covered: number, run: number) => run ? covered / run * 100 : 0
const fileOf = (path: string) => percent(LINES[path].covered.length, LINES[path].run.length)
const total = computed(() => {
  const all = Object.values(LINES)
  return percent(all.reduce((n, f) => n + f.covered.length, 0), all.reduce((n, f) => n + f.run.length, 0))
})

const open = ref('src/Grader.php')
const inline = ref(true)
const file = computed(() => FILES.find(f => f.path === open.value)!)
const lines = computed(() => LINES[open.value])
/** The method starts two lines below the class's brace, where its lens sits. */
const METHOD_LINE = 9

const coverageOf = (no: number) => !inline.value || !lines.value.run.includes(no) ? undefined : lines.value.covered.includes(no) ? 'is-covered' : 'is-missed'
</script>

<template>
  <div>
    <VsWindow active="testing" :label="tr('The Test Coverage view after a run with Coverage, and the covered lines in the editor', 'Панель Test Coverage после прогона с покрытием и покрытые строки в редакторе')" :height="420" :side-width="300">
      <template #side>
        <div class="vsc-view-title">Testing<span class="vsc-tools"><span class="vsc-tool"><VsIcon name="more" /></span></span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-right" /></span>Test Explorer</span></div>
        <div class="vsc-section"><span class="vsc-section-name"><span class="vsc-twisty"><VsIcon name="chevron-down" /></span>Test Coverage</span></div>
        <div class="vsc-scroll" role="tree">
          <div class="vsc-row" style="padding-left: 8px; cursor: default" role="treeitem" aria-expanded="true">
            <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
            <span class="vsc-row-label">shop</span>
            <span class="vsc-row-end">{{ total.toFixed(2) }}%</span><span class="vsc-bar"><span :style="{ width: `${total}%` }" /></span>
          </div>
          <div class="vsc-row" style="padding-left: 22px; cursor: default" role="treeitem" aria-expanded="true">
            <span class="vsc-twisty"><VsIcon name="chevron-down" /></span>
            <span class="vsc-row-label">src</span>
            <span class="vsc-row-end">{{ total.toFixed(2) }}%</span><span class="vsc-bar"><span :style="{ width: `${total}%` }" /></span>
          </div>
          <div
            v-for="f in FILES"
            :key="f.path"
            class="vsc-row"
            :class="{ 'is-selected': open === f.path, 'vsc-pulse-row': open === 'src/Grader.php' && f.path === 'src/Pricing.php' }"
            style="padding-left: 58px"
            role="treeitem"
            @click="open = f.path"
          >
            <span class="vsc-row-label">{{ f.path.replace('src/', '') }}</span>
            <span class="vsc-row-end">{{ fileOf(f.path).toFixed(2) }}%</span><span class="vsc-bar" :class="{ 'is-full': fileOf(f.path) === 100 }"><span :style="{ width: `${fileOf(f.path)}%` }" /></span>
          </div>
        </div>
      </template>

      <div class="vsc-tabs">
        <span class="vsc-tab is-active"><span class="vsc-php-dot" />{{ file.path.replace('src/', '') }}<span class="vsc-tab-path">src/</span></span>
        <span class="vsc-tools vsc-editor-tools">
          <button class="vsc-tool" :class="{ 'is-on': inline }" data-tip="Toggle Inline Coverage" aria-label="Toggle Inline Coverage" @click="inline = !inline"><VsIcon name="coverage" /></button>
        </span>
      </div>
      <div class="vsc-code">
        <template v-for="(text, i) in file.code" :key="`${open}${i}`">
          <div v-if="i + 1 === METHOD_LINE" class="vsc-lens">{{ lines.tests }} covering test{{ lines.tests > 1 ? 's' : '' }}</div>
          <VsCodeLine :text="text" :no="i + 1" :class="coverageOf(i + 1)" />
        </template>
      </div>
    </VsWindow>
    <div class="vsc-caption">
      <span>{{ tr('Open another file from the Test Coverage view; the button in the editor hides the marks.', 'Откройте другой файл из панели Test Coverage, а кнопкой в редакторе можно скрыть отметки.') }}</span>
    </div>
  </div>
</template>

<style scoped>
.vsc-bar {
  flex: none;
  width: 26px;
  height: 9px;
  margin-left: 4px;
  border: 1px solid var(--vsc-fail);
  border-radius: 3px;
  overflow: hidden;
}

.vsc-bar span {
  display: block;
  height: 100%;
  background: var(--vsc-fail);
}

.vsc-bar.is-full {
  border-color: var(--vsc-pass);
}

.vsc-bar.is-full span {
  background: var(--vsc-pass);
}

.vsc-php-dot {
  flex: none;
  width: 14px;
  height: 9px;
  border-radius: 50%;
  background: var(--vsc-php);
}

.vsc-editor-tools {
  align-self: center;
  padding-right: 8px;
}

.vsc-lens {
  padding-left: 76px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe WPC", "Segoe UI", system-ui, sans-serif;
  font-size: 11.5px;
  line-height: 17px;
  color: var(--vsc-text-dim);
}

.is-covered {
  background: linear-gradient(90deg, var(--vsc-cover) 44px, color-mix(in srgb, var(--vsc-cover) 45%, transparent) 44px);
}

.is-missed {
  background: linear-gradient(90deg, var(--vsc-uncover) 44px, color-mix(in srgb, var(--vsc-uncover) 45%, transparent) 44px);
}

.vsc-pulse-row {
  box-shadow: inset 2px 0 0 var(--vsc-focus);
}
</style>
