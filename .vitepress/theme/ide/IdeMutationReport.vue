<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import IdeIcon from './IdeIcon.vue'
import IdeWebView from './IdeWebView.vue'
import ReportHit from './ReportHit.vue'
import { highlightPhp } from './code'
import { MUTANTS, MUTATORS } from './mutants'
import { mutate, SOURCES } from './sources'

/** The HTML report of Infection over the mutants of the Mutations panel. */
const { lang } = useData()
const tr = (en: string, ru: string) => lang.value === 'ru' ? ru : en

/** Only the page, without the tab of IDEA: the same report on the page of the VS Code extension. */
defineProps<{ bare?: boolean }>()

type Status = 'Killed' | 'Survived' | 'Timeout'

// The report has its own names for the statuses of the plugin.
const STATUS = { 'Killed': 'Killed', 'Escaped': 'Survived', 'Timed out': 'Timeout' } as const
const STATUSES: Record<Status, { icon: string, en: string, ru: string }> = {
  Killed: { icon: '✅', en: 'A test failed because of the mutation, so the tests noticed it.', ru: 'Из-за мутации упал тест, то есть тесты её заметили.' },
  Survived: { icon: '👽', en: 'Every test still passed: nothing checks this code.', ru: 'Все тесты прошли: этот код ничто не проверяет.' },
  Timeout: { icon: '⏰', en: 'The mutation made the tests run too long, for example in an endless loop. It counts as noticed.', ru: 'Из-за мутации тесты выполнялись слишком долго, например зациклились. Такая мутация считается замеченной.' },
}

const mutants = MUTANTS.map(({ index, file, mutator, line, status }) => {
  // The paths of the report start from the folder with the sources.
  const path = file.replace('src/', '')
  return { index, path, mutator, line, status: STATUS[status] as Status, ...mutate(path, line, mutator) }
})
type Mutant = typeof mutants[number]

/** A file, a folder, or an empty string for the whole project. */
const path = ref('')
const isFile = (path: string) => path in SOURCES
const inside = (path: string) => mutants.filter(m => !path || m.path === path || m.path.startsWith(`${path}/`))

const COLUMNS: { name: string, wide?: boolean, bold?: boolean, en: string, ru: string, of: (mutants: Mutant[]) => number }[] = [
  { name: 'Killed', ...STATUSES.Killed, of: list => list.filter(m => m.status === 'Killed').length },
  { name: 'Survived', ...STATUSES.Survived, of: list => list.filter(m => m.status === 'Survived').length },
  { name: 'Timeout', ...STATUSES.Timeout, of: list => list.filter(m => m.status === 'Timeout').length },
  { name: 'No coverage', en: 'No test runs this code.', ru: 'Этот код не выполняет ни один тест.', of: () => 0 },
  { name: 'Ignored', en: 'Infection was told to skip these mutants.', ru: 'Этих мутантов Infection пропустила по настройкам.', of: () => 0 },
  { name: 'Runtime errors', en: 'The mutated code crashed.', ru: 'Изменённый код завершился с фатальной ошибкой.', of: () => 0 },
  { name: 'Compile errors', en: 'The mutated code is not valid PHP.', ru: 'После изменения получился некорректный PHP-код.', of: () => 0 },
  { name: 'Detected', bold: true, en: 'Killed and timed out together.', ru: 'Killed и Timeout вместе.', of: list => list.filter(m => m.status !== 'Survived').length },
  { name: 'Undetected', bold: true, en: 'Survived and not covered together.', ru: 'Survived и No coverage вместе.', of: list => list.filter(m => m.status === 'Survived').length },
  { name: 'Total', bold: true, en: 'All the mutants.', ru: 'Все мутанты.', of: list => list.length },
]

const scoreOf = (list: Mutant[]) => list.filter(m => m.status !== 'Survived').length / list.length * 100
const gradeOf = (score: number) => score >= 90 ? 'is-high' : score >= 50 ? 'is-medium' : 'is-low'

const rowOf = (name: string, path: string) => ({ name, path, folder: !isFile(path), mutants: inside(path), score: scoreOf(inside(path)) })

const rows = computed(() => {
  const here = path.value
  const name = here.split('/').at(-1)!
  if (isFile(here)) return [rowOf(name, here)]
  const start = here ? here.length + 1 : 0
  const children = [...new Set(inside(here).map(m => m.path.slice(start).split('/')[0]))].map(child => {
    const full = here ? `${here}/${child}` : child
    // A folder with a single file is shown as that file.
    const files = new Set(inside(full).map(m => m.path))
    const [only] = files
    return files.size === 1 ? rowOf(only.slice(start), only) : rowOf(child, full)
  })
  return [rowOf(name || 'All files', here), ...children]
})

const title = computed(() => path.value.split('/').at(-1) || 'All files')
const crumbs = computed(() => path.value.split('/').filter(Boolean).map((name, i, all) => ({ name, path: all.slice(0, i + 1).join('/') })))
const survived = computed(() => inside(path.value).filter(m => m.status === 'Survived').length)
const detected = computed(() => inside(path.value).length - survived.value)

const visible = reactive(new Set<Status>())
const picked = shallowRef<Mutant | null>(null)
const page = ref<HTMLElement>()

async function open(next: string) {
  if (next === path.value) return
  path.value = next
  picked.value = null
  visible.clear()
  // The survivors are what the report is read for; a file without them shows everything.
  for (const status of inside(next).some(m => m.status === 'Survived') ? ['Survived'] : Object.keys(STATUSES)) visible.add(status as Status)
  await nextTick()
  page.value?.scrollTo(0, 0)
}

const filters = computed(() => (Object.keys(STATUSES) as Status[]).map(status => ({ status, count: inside(path.value).filter(m => m.status === status).length })).filter(f => f.count))

function toggle(status: Status) {
  visible.delete(status) || visible.add(status)
  if (picked.value && !visible.has(picked.value.status)) picked.value = null
}

const lines = computed(() => isFile(path.value) ? highlightPhp(SOURCES[path.value]) : [])
const marked = computed(() => inside(path.value).filter(m => visible.has(m.status)))
const markedAt = (line: number) => marked.value.find(m => m.line === line)
const mutatedLine = computed(() => picked.value ? highlightPhp(picked.value.mutated)[0] : [])

const pick = (mutant: Mutant) => { picked.value = picked.value === mutant ? null : mutant }

async function step(by: number) {
  const all = marked.value
  if (!all.length) return
  const at = picked.value ? all.indexOf(picked.value) : by > 0 ? -1 : 0
  picked.value = all[(at + by + all.length) % all.length]
  await nextTick()
  // Not `scrollIntoView`: it would scroll the page of the site as well.
  const row = page.value?.querySelector<HTMLElement>('.is-old')
  if (row) page.value!.scrollTo({ top: row.offsetTop - page.value!.clientHeight / 2, behavior: 'smooth' })
}

const mutantHint = ({ mutator, status }: Mutant) => ({ title: `${mutator} ${status}`, text: tr(MUTATORS[mutator].en, MUTATORS[mutator].ru) })
</script>

<template>
  <IdeWebView :bare="bare" :height="500" :min-width="600" tab="Mutation report" :tab-width="97" :label="tr('The HTML report of Infection', 'HTML-отчёт Infection')">
    <div ref="page" class="inf">
      <div class="inf-title"><b>{{ title }}</b> Infection</div>

      <nav class="inf-tabs">
        <span class="is-on">👽 Mutants</span>
        <ReportHit passive :hint="{ title: 'Tests', text: tr('The same from the side of the tests: which mutants each of them caught. Not shown in this picture.', 'То же самое со стороны тестов: каких мутантов поймал каждый из них. На этой картинке не показано.') }">🧪 Tests</ReportHit>
      </nav>

      <div class="inf-crumbs">
        <ReportHit :disabled="!path" :class="{ 'is-link': path }" @press="open('')">All files</ReportHit>
        <template v-for="crumb in crumbs" :key="crumb.path">
          <span>/</span>
          <ReportHit :disabled="crumb.path === path" :class="{ 'is-link': crumb.path !== path }" @press="open(crumb.path)">{{ crumb.name }}</ReportHit>
        </template>
      </div>

      <div class="inf-bar">
        <ReportHit passive class="is-detected" :style="{ flex: detected }" :hint="{ title: `Detected: ${detected}`, text: tr('The mutants your tests noticed.', 'Мутанты, которых заметили ваши тесты.') }">{{ detected }}</ReportHit>
        <ReportHit v-if="survived" passive class="is-undetected" :style="{ flex: survived }" :hint="{ title: `Undetected: ${survived}`, text: tr('The mutants your tests missed.', 'Мутанты, которых ваши тесты пропустили.') }">{{ survived }}</ReportHit>
      </div>

      <div class="inf-table">
        <div class="inf-row is-head">
          <span>File / Directory</span>
          <ReportHit passive class="inf-score" :hint="{ title: 'Mutation Score', text: tr('The share of noticed mutants in percent. “Of covered” leaves out the code no test reaches.', 'Доля замеченных мутантов в процентах. «Of covered» не учитывает код, до которого тесты не доходят.') }"><b>Mutation Score</b><span>Of total</span><span>Of covered</span></ReportHit>
          <ReportHit v-for="column in COLUMNS" :key="column.name" passive :hint="{ title: column.name, text: tr(column.en, column.ru) }"><u>{{ column.name }}</u></ReportHit>
        </div>
        <ReportHit v-for="row in rows" :key="row.path" class="inf-row" :disabled="row.path === path" @press="open(row.path)">
          <span class="inf-file"><svg width="16" height="16"><IdeIcon :name="row.folder ? 'folder' : 'class'" :tint="row.folder ? '#02a6f2' : '#a074c4'" :x="8" :y="8" /></svg>{{ row.name }}</span>
          <span v-for="n in 2" :key="n" class="inf-percent" :class="gradeOf(row.score)"><i><i :style="{ width: `${row.score}%` }" /></i>{{ row.score.toFixed(2) }}</span>
          <span v-for="column in COLUMNS" :key="column.name" :class="{ 'is-bold': column.bold }">{{ column.of(row.mutants) }}</span>
        </ReportHit>
      </div>

      <template v-if="lines.length">
        <div class="inf-filters">
          <ReportHit class="inf-step" :hint="{ title: 'Select previous mutant' }" @press="step(-1)">←</ReportHit>
          <ReportHit class="inf-step" :hint="{ title: 'Select next mutant' }" @press="step(1)">→</ReportHit>
          <ReportHit v-for="{ status, count } in filters" :key="status" class="inf-filter" :on="visible.has(status)" :hint="{ title: status, text: tr(STATUSES[status].en, STATUSES[status].ru) }" @press="toggle(status)">
            <i>{{ visible.has(status) ? '✓' : '' }}</i><span :class="`is-${status}`">{{ STATUSES[status].icon }} {{ status }} ({{ count }})</span>
          </ReportHit>
        </div>

        <div class="inf-code">
          <template v-for="(line, i) in lines" :key="`${path} ${i}`">
            <div class="inf-line" :class="{ 'is-old': picked?.line === i + 1 }">
              <i>{{ i + 1 }}</i><span v-for="([text, style], k) in line" :key="k" :class="style">{{ text }}</span>
              <template v-for="mutant in [markedAt(i + 1)]" :key="mutant?.index">
                <template v-if="mutant">
                  <span class="inf-squiggle" :class="`is-${mutant.status}`" :style="{ left: `calc(46px + ${mutant.start}ch)`, width: `${mutant.length}ch` }" />
                  <ReportHit class="inf-dot" :class="[`is-${mutant.status}`, { 'is-open': picked === mutant }]" :aria-label="`${mutant.mutator} ${mutant.status}`" :on="picked === mutant" :hint="mutantHint(mutant)" @press="pick(mutant)" />
                </template>
              </template>
            </div>
            <div v-if="picked?.line === i + 1" class="inf-line is-new">
              <i /><span v-for="([text, style], k) in mutatedLine" :key="k" :class="style">{{ text }}</span>&#8203;
            </div>
          </template>
        </div>
      </template>

      <div v-if="picked" class="inf-drawer">{{ STATUSES[picked.status].icon }} {{ picked.mutator }} {{ picked.status }} ({{ picked.line }}:{{ picked.start + 1 }})</div>
    </div>
  </IdeWebView>
</template>
