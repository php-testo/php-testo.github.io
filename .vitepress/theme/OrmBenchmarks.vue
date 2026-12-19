<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { data as runs, type Database, type Run, type ScenarioGroup } from './orm-benchmarks.data'
import HistoryChart, { type HistoryChartData } from './HistoryChart.vue'
import ParrotIcon from './ParrotIcon.vue'

const { lang } = useData()

function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10, h = n % 100
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many
}

const TEXT = {
  en: {
    empty: 'No published runs yet.',
    run: 'Run',
    older: 'Older',
    newer: 'Newer',
    latest: 'latest',
    date: 'Date',
    versions: 'Versions under test',
    was: 'was',
    machine: 'Machine',
    stack: 'Stack',
    summary: 'Overall',
    summaryHint: 'Geometric mean of the scores across all scenarios. Higher is better.',
    matrix: 'Scenarios',
    matrixHint: 'Overhead is the time an ORM adds to PDO per operation. Hover a scenario to see what it does, a cell for the time, its spread and the peak memory. The best result in each row is bold.',
    relative: 'Score',
    score: 'Score',
    absolute: 'Time per operation',
    overhead: 'Overhead',
    chart: 'Chart',
    chartHint: 'Geometric mean of the time per operation across all scenarios, split at the axis: PDO, which is the database and the driver, to the left, the overhead of the ORM to the right. Databases are sorted by the total, fastest first.',
    pdoPart: 'PDO: database and driver',
    total: 'Total',
    scenario: 'Scenario',
    duel: 'Head to head',
    duelHint: 'How many times one ORM is faster than the other in each scenario.',
    faster: 'faster',
    same: 'same',
    overall: 'Overall',
    databases: 'Across databases',
    databasesHint: 'One ORM on every database of the run: its score, or the time it adds to hand-written PDO per operation. Compare the columns to see where the ORM costs the most.',
    memory: 'Memory',
    memoryHint: 'Peak memory of the process loading all 10 000 posts.',
    history: 'History',
    historyTime: 'Overall score',
    historyTimeHint: 'The overall score of every published run. Higher is better. Hover the chart to see the values of a run, click to open it. Click an ORM in the legend to hide its line.',
    historyMemory: 'Memory',
    historyMemoryHint: 'Peak memory of the process loading all 10 000 posts, for every published run. Hover the chart to see the values of a run, click to open it. Click an ORM in the legend to hide its line.',
    tally: 'CPU work',
    tallyHint: 'Every scenario counted once on SQLite in memory under a CPU simulation (Tally): the CPU cycles of the ORM relative to PDO, lower is better. The counts are the same on any machine, so they show how the work of an ORM changes from release to release. They are no score: the simulation leaves out branch prediction and counts ORM code several times cheaper against PDO than a real processor runs it.',
    tallyRatio: '× PDO',
    cycles: 'Cycles',
    instructions: 'Instructions',
    historyTally: 'CPU work',
    historyTallyHint: 'Cycles relative to PDO, geometric mean across all scenarios, for every run counted with Tally. Lower is better. Hover the chart to see the values of a run, click to open it. Click an ORM in the legend to hide its line.',
    baseline: 'PDO baseline',
    expand: 'Expand',
    collapse: 'Close',
    peak: 'Peak memory',
    runs: (revs: number, iterations: number) => `${iterations} iterations of ${revs} ${revs === 1 ? 'operation' : 'operations'}, each iteration in a fresh process.`,
    groups: { read: 'Reads', relations: 'Relations', bulk: 'Bulk', write: 'Writes' } as Record<ScenarioGroup, string>,
    scenarios: {} as Record<string, string>,
    help: {
      findByPk: 'Loads one user by its primary key, starting from an empty identity map.',
      list10: 'Loads the first 10 users as entities, starting from an empty identity map.',
      list100: 'Loads the first 100 users as entities, starting from an empty identity map.',
      list1000: 'Loads all 1000 users as entities: shows the cost of hydration per row.',
      refetch100: 'Loads the same 100 users again while they are still in the identity map. ORMs that have one reuse the entities instead of building them again.',
      arrays100: 'Loads 100 users through the ORM query builder as plain arrays, without entities: the cost of the query layer alone.',
      eagerBelongsTo: 'Loads 100 posts together with their authors (10 distinct users) in advance, then reads the name of each author.',
      eagerHasMany: 'Loads 20 users together with all their posts in advance: 200 posts.',
      lazyBelongsTo: 'Loads 100 posts, then reaches each author through a lazy reference: 10 users loaded on demand.',
      allPosts: 'Loads all 10 000 posts as entities at once. The memory chart below shows the peak memory of this scenario.',
      insert: 'Creates 100 users and saves them. Writes run in a transaction that is rolled back.',
      insertGraph: 'Creates 20 users with 5 posts each and saves them together: the ORM orders the inserts and fills in the foreign keys.',
      update: 'Loads 100 users, changes the name of each and saves them: 100 UPDATE statements.',
      delete: 'Loads 100 posts and deletes them one by one.',
    } as Record<string, string>,
  },
  ru: {
    empty: 'Опубликованных прогонов пока нет.',
    run: 'Прогон',
    older: 'Раньше',
    newer: 'Позже',
    latest: 'последний',
    date: 'Дата',
    versions: 'Версии библиотек',
    was: 'было',
    machine: 'Машина',
    stack: 'Стек',
    summary: 'Итог',
    summaryHint: 'Среднее геометрическое попугаев по всем сценариям. Чем больше, тем лучше.',
    matrix: 'Сценарии',
    matrixHint: 'Оверхед — время, которое ORM добавляет к PDO на одну операцию. Наведите на сценарий, чтобы узнать, что он делает, на ячейку — чтобы увидеть время, разброс и пик памяти. Лучший результат в строке выделен.',
    relative: 'Попугаи',
    score: 'Попугаи',
    absolute: 'Время операции',
    overhead: 'Оверхед',
    chart: 'График',
    chartHint: 'Среднее геометрическое времени операции по всем сценариям, разделённое осью: слева PDO, то есть сама база и драйвер, справа оверхед ORM. Базы отсортированы по общему времени, самая быстрая сверху.',
    pdoPart: 'PDO: база и драйвер',
    total: 'Всего',
    scenario: 'Сценарий',
    duel: 'Один на один',
    duelHint: 'Во сколько раз одна ORM быстрее другой в каждом сценарии.',
    faster: 'быстрее',
    same: 'одинаково',
    overall: 'В целом',
    databases: 'На разных базах',
    databasesHint: 'Одна ORM на каждой базе прогона: её попугаи или время, которое она добавляет к ручному PDO на одну операцию. По столбцам видно, где ORM обходится дороже всего.',
    memory: 'Память',
    memoryHint: 'Пик памяти процесса, загружающего все 10 000 постов.',
    history: 'История',
    historyTime: 'Итоговые попугаи',
    historyTimeHint: 'Итоговые попугаи каждого опубликованного прогона. Чем больше, тем лучше. Наведите на график, чтобы увидеть значения прогона, кликните, чтобы его открыть. Клик по ORM в легенде скрывает её линию.',
    historyMemory: 'Память',
    historyMemoryHint: 'Пик памяти процесса, загружающего все 10 000 постов, для каждого опубликованного прогона. Наведите на график, чтобы увидеть значения прогона, кликните, чтобы его открыть. Клик по ORM в легенде скрывает её линию.',
    tally: 'Работа процессора',
    tallyHint: 'Каждый сценарий посчитан один раз на SQLite в памяти под симуляцией процессора (Tally): такты процессора у ORM относительно PDO, чем меньше, тем лучше. Числа одинаковы на любой машине, поэтому по ним видно, как меняется работа ORM от релиза к релизу. Попугаями они не служат: симуляция не учитывает предсказание переходов и считает код ORM относительно PDO в несколько раз дешевле, чем его выполняет настоящий процессор.',
    tallyRatio: '× PDO',
    cycles: 'Такты',
    instructions: 'Инструкции',
    historyTally: 'Работа процессора',
    historyTallyHint: 'Такты относительно PDO, среднее геометрическое по всем сценариям, для каждого прогона, посчитанного в Tally. Чем меньше, тем лучше. Наведите на график, чтобы увидеть значения прогона, кликните, чтобы его открыть. Клик по ORM в легенде скрывает её линию.',
    baseline: 'Базовый PDO',
    expand: 'Развернуть',
    collapse: 'Свернуть',
    peak: 'Пик памяти',
    runs: (revs: number, iterations: number) => `${iterations} ${plural(iterations, 'итерация', 'итерации', 'итераций')} по ${revs} ${plural(revs, 'операции', 'операции', 'операций')}, каждая итерация в новом процессе.`,
    groups: { read: 'Чтение', relations: 'Связи', bulk: 'Массовая загрузка', write: 'Запись' } as Record<ScenarioGroup, string>,
    help: {
      findByPk: 'Загружает одного пользователя по первичному ключу, identity map перед этим пустая.',
      list10: 'Загружает первых 10 пользователей сущностями, identity map перед этим пустая.',
      list100: 'Загружает первых 100 пользователей сущностями, identity map перед этим пустая.',
      list1000: 'Загружает всех 1000 пользователей сущностями: видна цена гидрации одной строки.',
      refetch100: 'Загружает тех же 100 пользователей ещё раз, пока они лежат в identity map. ORM, у которых она есть, берут готовые сущности, а не собирают их заново.',
      arrays100: 'Загружает 100 пользователей через построитель запросов ORM простыми массивами, без сущностей: цена одного слоя запросов.',
      eagerBelongsTo: 'Загружает 100 постов сразу вместе с авторами (10 разных пользователей) и читает имя каждого автора.',
      eagerHasMany: 'Загружает 20 пользователей сразу со всеми их постами: 200 постов.',
      lazyBelongsTo: 'Загружает 100 постов, а авторов достаёт через ленивую ссылку: 10 пользователей подгружаются по требованию.',
      allPosts: 'Загружает все 10 000 постов сущностями за раз. График памяти ниже показывает пик памяти в этом сценарии.',
      insert: 'Создаёт и сохраняет 100 пользователей. Запись идёт в транзакции, которая потом откатывается.',
      insertGraph: 'Создаёт 20 пользователей по 5 постов и сохраняет всё вместе: ORM сама упорядочивает вставки и проставляет внешние ключи.',
      update: 'Загружает 100 пользователей, меняет каждому имя и сохраняет: 100 запросов UPDATE.',
      delete: 'Загружает 100 постов и удаляет их по одному.',
    } as Record<string, string>,
    scenarios: {
      findByPk: 'Поиск по первичному ключу',
      list10: 'Список из 10 строк',
      list100: 'Список из 100 строк',
      list1000: 'Список из 1000 строк',
      refetch100: 'Повторная выборка 100 строк',
      arrays100: '100 строк массивами',
      eagerBelongsTo: 'Жадная belongs-to, 100 постов',
      eagerHasMany: 'Жадная has-many, 20 пользователей',
      lazyBelongsTo: 'Ленивая belongs-to, 100 постов',
      allPosts: 'Все 10 000 постов',
      insert: 'Вставка 100 пользователей',
      insertGraph: 'Вставка 20 пользователей + 100 постов',
      update: 'Обновление 100 пользователей',
      delete: 'Удаление 100 постов',
    } as Record<string, string>,
  },
}
const t = computed(() => lang.value.startsWith('ru') ? TEXT.ru : TEXT.en)
const locale = computed(() => lang.value.startsWith('ru') ? 'ru-RU' : 'en-US')

const COLORS = ['#d4a574', '#5b8def', '#3fb68b', '#e5675e', '#9b72d8', '#e0a93b', '#4cb5c4']

// Runs are sorted from the newest; the URL keeps the open one: `?run=1.2.0`.
const index = ref(0)
const run = computed<Run | undefined>(() => runs[index.value])
const previous = computed<Run | undefined>(() => runs[index.value + 1])
const dbId = ref<string>('')
const db = computed(() => run.value?.databases.find(d => d.id === dbId.value) ?? run.value?.databases[0])
const mode = ref<'relative' | 'absolute' | 'overhead'>('relative')

onMounted(() => {
  const wanted = new URLSearchParams(location.search).get('run')
  const found = runs.findIndex(r => r.release === wanted)
  found > 0 && (index.value = found)
})
watch(index, i => {
  const url = new URL(location.href)
  i === 0 ? url.searchParams.delete('run') : url.searchParams.set('run', runs[i].release)
  history.replaceState(history.state, '', url)
})

const contenders = computed(() => run.value?.contenders ?? [])
const color = (id: string) => {
  // Stable across runs: by the order of first appearance in the whole history.
  const all = [...new Set(runs.slice().reverse().flatMap(r => r.contenders.map(c => c.id)))]
  return COLORS[all.indexOf(id) % COLORS.length]
}
const label = (id: string) => contenders.value.find(c => c.id === id)?.label ?? id
const scenarioLabel = (s: { id: string, label: string }) => t.value.scenarios[s.id] ?? s.label

const groups = computed(() => {
  const out: { group: ScenarioGroup, scenarios: Run['scenarios'] }[] = []
  for (const s of run.value?.scenarios ?? []) {
    const last = out[out.length - 1]
    last?.group === s.group ? last.scenarios.push(s) : out.push({ group: s.group, scenarios: [s] })
  }
  return out
})

function geomean(values: number[]): number {
  return Math.exp(values.reduce((sum, v) => sum + Math.log(v), 0) / values.length)
}
function overallRatio(r: Run, dbKey: string, contender: string): number | null {
  const d = r.databases.find(x => x.id === dbKey)
  const results = d?.results[contender]
  return results ? geomean(r.scenarios.map(s => results[s.id].ratio)) : null
}
// The score of plain PDO.
const PDO_SCORE = 1000

// Per scenario, the time of the metronome, ORM-like PHP code without a database, on the runner of `d`: the overhead
// is measured against it, so neither the database latency nor the speed of the runner moves the score. Runs without
// it fall back to PDO on SQLite in memory timed on that runner, then to the fastest PDO of the run, which comes from
// another runner. Each changes the scale, so the published runs have to share one.
const fallbackCache = new WeakMap<Run, Record<string, number>>()
function reference(r: Run, d: Database, scenario: string): number {
  const own = d.metronome?.[scenario]?.time ?? d.reference?.[scenario]?.time
  if (own) return own
  let fallback = fallbackCache.get(r)
  if (!fallback) {
    fallback = Object.fromEntries(r.scenarios.map(s => [s.id, Math.min(...r.databases.map(x => x.baseline[s.id].time))]))
    fallbackCache.set(r, fallback)
  }
  return fallback[scenario]
}
function scenarioScore(r: Run, d: Database, contender: string, scenario: string): number {
  const ref = reference(r, d, scenario)
  const overhead = d.results[contender][scenario].time - d.baseline[scenario].time
  // An ORM faster than PDO by more than the reference itself would get a negative score; cap it at 10× PDO.
  return PDO_SCORE * ref / Math.max(ref + overhead, ref / 10)
}
function score(r: Run, dbKey: string, contender: string): number | null {
  const d = r.databases.find(x => x.id === dbKey)
  return d?.results[contender] ? geomean(r.scenarios.map(s => scenarioScore(r, d, contender, s.id))) : null
}

const ranking = computed(() => {
  if (!run.value || !db.value) return []
  const rows = contenders.value.map(c => ({ id: c.id, score: score(run.value!, db.value!.id, c.id)! }))
  rows.sort((a, b) => b.score - a.score)
  const max = Math.max(...rows.map(r => r.score))
  return rows.map(r => ({ ...r, width: (r.score / max) * 100 }))
})

function cell(scenario: string, contender: string) {
  const m = db.value!.results[contender][scenario]
  const ratios = contenders.value.map(c => db.value!.results[c.id][scenario].ratio)
  const best = Math.min(...ratios)
  const worst = Math.max(...ratios)
  // 0 for the best ORM of the row, 1 for the worst: green to red.
  const k = worst === best ? 0 : Math.log(m.ratio / best) / Math.log(worst / best)
  const overhead = m.time - db.value!.baseline[scenario].time
  const points = scenarioScore(run.value!, db.value!, contender, scenario)
  return {
    ...m,
    score: points,
    overhead,
    best: m.ratio === best,
    style: { background: `hsla(${Math.round(130 - 130 * k)}, 65%, 50%, 0.16)` },
    lines: [
      `${formatTime(m.time)} ± ${m.rstdev.toFixed(1)}% · ${t.value.overhead}: ${formatOverhead(overhead)}`,
      `${t.value.score}: ${formatScore(points)} · ${m.ratio.toFixed(2)}× PDO`,
      `${t.value.peak}: ${formatBytes(m.memory)}`,
    ],
  }
}

const duelA = ref('')
const duelB = ref('')
watch(contenders, list => {
  list.some(c => c.id === duelA.value) || (duelA.value = list[0]?.id ?? '')
  list.some(c => c.id === duelB.value) || (duelB.value = list[1]?.id ?? '')
}, { immediate: true })
const duel = computed(() => {
  if (!db.value || !duelA.value || !duelB.value) return []
  const a = db.value.results[duelA.value]
  const b = db.value.results[duelB.value]
  const row = (key: string, name: string, x: number, y: number) => {
    // Positive: A is faster. The bar spans up to 8× either way.
    const log = Math.log2(y / x)
    return { key, name, factor: Math.max(x, y) / Math.min(x, y), winner: log > 0 ? 'a' : log < 0 ? 'b' : null, width: Math.min(Math.abs(log) / 3, 1) * 50 }
  }
  return [
    ...run.value!.scenarios.map(s => row(s.id, scenarioLabel(s), a[s.id].time, b[s.id].time)),
    row('overall', t.value.overall, overallRatio(run.value!, db.value.id, duelA.value)!, overallRatio(run.value!, db.value.id, duelB.value)!),
  ]
})

const across = ref('')
const acrossMode = ref<'relative' | 'overhead' | 'chart'>('relative')

// One row per database, fastest first: PDO to the left of the axis, the overhead of the ORM to the right, both on one scale.
const acrossChart = computed(() => {
  if (!run.value || !across.value) return []
  const scenarios = run.value.scenarios
  const rows = run.value.databases.map(d => {
    const pdo = geomean(scenarios.map(s => d.baseline[s.id].time))
    const total = geomean(scenarios.map(s => d.results[across.value][s.id].time))
    return { id: d.id, label: d.label, pdo, total, overhead: Math.max(total - pdo, 0) }
  })
  rows.sort((a, b) => a.total - b.total)
  const max = Math.max(...rows.flatMap(r => [r.pdo, r.overhead]))
  return rows.map(r => ({ ...r, pdoWidth: (r.pdo / max) * 100, overheadWidth: (r.overhead / max) * 100 }))
})
watch(contenders, list => {
  list.some(c => c.id === across.value) || (across.value = list[0]?.id ?? '')
}, { immediate: true })

// Tally counts one call of each scenario on SQLite in memory, the same for every database tab.
const tallyMode = ref<'ratio' | 'cycles'>('ratio')
function tallyCell(scenario: string, contender: string) {
  const tally = run.value!.tally!
  const m = tally.results[contender][scenario]
  const ratios = contenders.value.map(c => tally.results[c.id][scenario].ratio)
  const best = Math.min(...ratios)
  const worst = Math.max(...ratios)
  const k = worst === best ? 0 : Math.log(m.ratio / best) / Math.log(worst / best)
  return {
    ...m,
    best: m.ratio === best,
    style: { background: `hsla(${Math.round(130 - 130 * k)}, 65%, 50%, 0.16)` },
    lines: [
      `${t.value.cycles}: ${formatCount(m.cycles)} · ${m.ratio.toFixed(2)}× PDO`,
      `${t.value.instructions}: ${formatCount(m.instructions)}`,
      `${t.value.peak}: ${formatBytes(m.memory)}`,
    ],
  }
}
function tallyOverall(r: Run, contender: string): number | null {
  const results = r.tally?.results[contender]
  return results ? geomean(r.scenarios.map(s => results[s.id].ratio)) : null
}
const tallyHistory = computed<HistoryChartData | null>(() => {
  const points = runs.map((r, i) => ({ i, r })).filter(p => p.r.tally).reverse()
  if (points.length < 2) return null
  const ids = [...new Set(points.flatMap(p => p.r.contenders.map(c => c.id)))]
  return {
    columns: points.map(p => ({ index: p.i, label: formatShortDate(p.r.date), date: formatDate(p.r.date) })),
    lines: ids.map(id => ({ id, label: label(id), color: color(id), dashed: false, values: points.map(p => tallyOverall(p.r, id)) })),
    format: v => `${v.toFixed(1)}×`,
  }
})

// A table opens over the whole screen when the page column is too narrow for it; Esc closes it.
const expanded = ref<string | null>(null)
const ICON_EXPAND = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
const ICON_CLOSE = 'M6 6l12 12M18 6L6 18'
const ICON_CHART = 'M4 6h10M4 12h16M4 18h7'
function toggle(key: string) {
  expanded.value = expanded.value === key ? null : key
}
function onKey(event: KeyboardEvent) {
  event.key === 'Escape' && (expanded.value = null)
}
watch(expanded, open => {
  document.documentElement.style.overflow = open ? 'hidden' : ''
  open ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey)
  hideTip()
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = ''
  window.removeEventListener('keydown', onKey)
})

// PDO is not a bar but the baseline line across the bars.
const memory = computed(() => {
  const pdo = db.value?.baseline.allPosts?.memory ?? 0
  const rows = contenders.value
    .map(c => ({ id: c.id, label: c.label, bytes: db.value?.results[c.id].allPosts?.memory ?? 0 }))
    .filter(r => r.bytes > 0)
  const max = Math.max(pdo, ...rows.map(r => r.bytes))
  return {
    rows: rows.map(r => ({ ...r, width: (r.bytes / max) * 100 })),
    baseline: pdo > 0 ? { bytes: pdo, at: (pdo / max) * 100 } : null,
  }
})

// One tooltip for the whole component, placed next to the hovered element; `title` is slow and unstyled.
const tip = ref<{ title: string, lines: string[], x: number, y: number, below: boolean } | null>(null)
function showTip(event: MouseEvent | FocusEvent, title: string, ...lines: string[]) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const below = rect.top < 160
  tip.value = { title, lines: lines.filter(Boolean), x: rect.left + rect.width / 2, y: below ? rect.bottom + 8 : rect.top - 8, below }
}
function hideTip() {
  tip.value = null
}
const scenarioHelp = (s: Run['scenarios'][number]) => [
  t.value.help[s.id] ?? '',
  t.value.runs(s.revs, s.iterations),
]

const versionChanges = computed(() => {
  const before = new Map(previous.value?.contenders.map(c => [c.id, c.version]) ?? [])
  return contenders.value.map(c => ({ ...c, was: before.has(c.id) && before.get(c.id) !== c.version ? before.get(c.id) : null }))
})

// The history charts: oldest run on the left, one line per ORM, PDO dashed if given.
type Value = (r: Run, db: string, contender: string) => number | null
function historyChart(
  value: Value,
  baseline: ((r: Run, db: string) => number | null) | null,
  format: (v: number) => string,
): HistoryChartData | null {
  if (!db.value) return null
  const key = db.value.id
  const points = runs.map((r, i) => ({ i, r })).filter(p => p.r.databases.some(d => d.id === key)).reverse()
  if (points.length < 2) return null
  const ids = [...new Set(points.flatMap(p => p.r.contenders.map(c => c.id)))]
  const series = [
    ...(baseline ? [{ id: 'pdo', label: 'PDO', color: 'var(--vp-c-text-3)', dashed: true, of: (r: Run) => baseline(r, key) }] : []),
    ...ids.map(id => ({ id, label: label(id), color: color(id), dashed: false, of: (r: Run) => value(r, key, id) })),
  ]
  return {
    columns: points.map(p => ({ index: p.i, label: formatShortDate(p.r.date), date: formatDate(p.r.date) })),
    lines: series.map(({ of, ...s }) => ({ ...s, values: points.map(p => of(p.r)) })),
    format,
  }
}
const history = computed(() => ({
  time: {
    title: t.value.historyTime,
    hint: t.value.historyTimeHint,
    // PDO's 1000 parrots would squeeze every ORM line to the bottom of the chart.
    chart: historyChart(score, null, formatScore),
  },
  memory: {
    title: t.value.historyMemory,
    hint: t.value.historyMemoryHint,
    chart: historyChart(
      (r, d, c) => r.databases.find(x => x.id === d)?.results[c]?.allPosts?.memory ?? null,
      (r, d) => r.databases.find(x => x.id === d)?.baseline.allPosts?.memory ?? null,
      formatBytes,
    ),
  },
}))


function formatTime(us: number): string {
  if (us >= 1000) return `${(us / 1000).toFixed(2)} ms`
  return us >= 100 ? `${us.toFixed(0)} µs` : `${us.toFixed(1)} µs`
}
function formatOverhead(us: number): string {
  return `${us < 0 ? '−' : '+'}${formatTime(Math.abs(us))}`
}
function formatScore(score: number): string {
  return score.toFixed(0)
}
function formatCount(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}G`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  return `${(n / 1e3).toFixed(0)}K`
}
function formatBytes(bytes: number): string {
  return `${(bytes / 1048576).toFixed(1)} MiB`
}
// The difference from the PDO baseline, in the units of the chart.
function formatDelta(bytes: number): string {
  return `${bytes < 0 ? '−' : '+'}${formatBytes(Math.abs(bytes))}`
}
function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: '2-digit' })
}
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(locale.value, { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<template>
  <div class="orm-bench">
    <p v-if="!run" class="empty">{{ t.empty }}</p>
    <template v-else>
      <div class="run-bar">
        <button :disabled="index >= runs.length - 1" :title="t.older" :aria-label="t.older" @click="index++">←</button>
        <select v-model="index" :aria-label="t.run">
          <option v-for="(r, i) in runs" :key="r.release" :value="i">
            {{ formatDate(r.date) }}{{ i === 0 ? ` · ${t.latest}` : '' }}
          </option>
        </select>
        <button :disabled="index === 0" :title="t.newer" :aria-label="t.newer" @click="index--">→</button>
      </div>

      <dl class="meta">
        <div>
          <dt>{{ t.date }}</dt>
          <dd>{{ formatDate(run.date) }}</dd>
        </div>
        <div>
          <dt>PHP</dt>
          <dd>{{ run.php }}</dd>
        </div>
      </dl>

      <h3 class="section">{{ t.versions }}</h3>
      <ul class="versions">
        <li v-for="c in versionChanges" :key="c.id">
          <span class="dot" :style="{ background: color(c.id) }" />
          <a :href="`https://packagist.org/packages/${c.package}#${c.version}`" target="_blank" rel="noopener">{{ c.label }}</a>
          <code>{{ c.version }}</code>
          <span v-if="c.was" class="was">{{ t.was }} {{ c.was }}</span>
        </li>
      </ul>

      <!-- The sections of the selected database; the tabs stay stuck while one of them is on screen. -->
      <div class="per-db">
      <div class="db-tabs" role="tablist">
        <button
          v-for="d in run.databases"
          :key="d.id"
          role="tab"
          :aria-selected="d.id === db?.id"
          :class="{ active: d.id === db?.id }"
          @click="dbId = d.id"
        >{{ d.label }}</button>
      </div>

      <template v-if="db">
        <p class="machine">
          {{ t.machine }}: {{ db.machine.cpu }}<template v-if="db.machine.cores">, {{ db.machine.cores }} cores</template>
          · {{ db.machine.runner ?? db.machine.os }}<br>
          {{ t.stack }}: PHP {{ db.machine.php }} · {{ db.server }}
        </p>

        <div class="section-head">
          <h3 class="section">{{ t.summary }}</h3>
          <button v-if="history.time.chart" class="history-toggle" @click="toggle('history-time')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" /></svg>
            {{ t.history }}
          </button>
        </div>
        <p class="hint">{{ t.summaryHint }}</p>
        <div class="bars">
          <div v-for="r in ranking" :key="r.id" class="bar-row">
            <span class="bar-label">{{ label(r.id) }}</span>
            <span class="bar-track"><span class="bar" :style="{ width: `${r.width}%`, background: color(r.id) }" /></span>
            <span class="bar-value">{{ formatScore(r.score) }} <ParrotIcon /></span>
          </div>
        </div>
        <div v-if="expanded === 'history-time' && history.time.chart" class="overlay">
          <button class="expand close" @click="toggle('history-time')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_CLOSE" /></svg>
            {{ t.collapse }}
          </button>
          <h3 class="overlay-title">{{ history.time.title }} · {{ db.label }}</h3>
          <HistoryChart
            :chart="history.time.chart"
            :title="history.time.title"
            :hint="history.time.hint"
            :active="index"
            @select="index = $event"
          />
        </div>

        <h3 class="section">{{ t.matrix }}</h3>
        <p class="hint">{{ t.matrixHint }}</p>
        <div class="toolbar" :class="{ expanded: expanded === 'matrix' }">
          <div class="toggle">
            <button :class="{ active: mode === 'relative' }" @click="mode = 'relative'"><ParrotIcon /> {{ t.relative }}</button>
            <button :class="{ active: mode === 'absolute' }" @click="mode = 'absolute'">{{ t.absolute }}</button>
            <button :class="{ active: mode === 'overhead' }" @click="mode = 'overhead'">{{ t.overhead }}</button>
          </div>
          <button class="expand" @click="toggle('matrix')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="expanded === 'matrix' ? ICON_CLOSE : ICON_EXPAND" /></svg>
            {{ expanded === 'matrix' ? t.collapse : t.expand }}
          </button>
        </div>
        <div class="table-wrap" :class="{ expanded: expanded === 'matrix' }">
          <table class="matrix">
            <thead>
              <tr>
                <th>{{ t.scenario }}</th>
                <th>PDO</th>
                <th v-for="c in contenders" :key="c.id" :title="c.label">
                  <span class="dot" :style="{ background: color(c.id) }" /> {{ c.short ?? c.label }}
                </th>
              </tr>
            </thead>
            <tbody v-for="g in groups" :key="g.group">
              <tr class="group-row">
                <th :colspan="contenders.length + 2">{{ t.groups[g.group] }}</th>
              </tr>
              <tr v-for="s in g.scenarios" :key="s.id">
                <td class="scenario has-tip" tabindex="0" @mouseenter="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @focus="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @mouseleave="hideTip" @blur="hideTip">{{ scenarioLabel(s) }}</td>
                <td class="num pdo">{{ formatTime(db.baseline[s.id].time) }}</td>
                <td
                  v-for="c in contenders"
                  :key="c.id"
                  class="num"
                  :class="{ best: cell(s.id, c.id).best }"
                  :style="cell(s.id, c.id).style"
                  @mouseenter="showTip($event, `${label(c.id)} · ${scenarioLabel(s)}`, ...cell(s.id, c.id).lines)"
                  @mouseleave="hideTip"
                >
                  {{ mode === 'relative' ? formatScore(cell(s.id, c.id).score) : mode === 'absolute' ? formatTime(cell(s.id, c.id).time) : formatOverhead(cell(s.id, c.id).overhead) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="section">{{ t.duel }}</h3>
        <p class="hint">{{ t.duelHint }}</p>
        <div class="duel-pick">
          <select v-model="duelA"><option v-for="c in contenders" :key="c.id" :value="c.id">{{ c.label }}</option></select>
          <span>vs</span>
          <select v-model="duelB"><option v-for="c in contenders" :key="c.id" :value="c.id">{{ c.label }}</option></select>
        </div>
        <div class="duel">
          <div class="duel-row duel-head">
            <span />
            <span class="duel-track">
              <span class="left" :style="{ color: color(duelA) }">← {{ label(duelA) }} {{ t.faster }}</span>
              <span :style="{ color: color(duelB) }">{{ label(duelB) }} {{ t.faster }} →</span>
            </span>
            <span />
          </div>
          <div v-for="r in duel" :key="r.key" class="duel-row" :class="{ total: r.key === 'overall' }">
            <span class="duel-name">{{ r.name }}</span>
            <span class="duel-track">
              <span class="half left"><span v-if="r.winner === 'a'" class="bar" :style="{ width: `${r.width * 2}%`, background: color(duelA) }" /></span>
              <span class="half right"><span v-if="r.winner === 'b'" class="bar" :style="{ width: `${r.width * 2}%`, background: color(duelB) }" /></span>
            </span>
            <span class="duel-value">{{ r.winner ? `${r.factor.toFixed(2)}×` : t.same }}</span>
          </div>
        </div>
      </template>

      <template v-if="db && memory.rows.length">
        <div class="section-head">
          <h3 class="section">{{ t.memory }}</h3>
          <button v-if="history.memory.chart" class="history-toggle" @click="toggle('history-memory')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" /></svg>
            {{ t.history }}
          </button>
        </div>
        <p class="hint">{{ t.memoryHint }}</p>
        <div class="bars with-baseline">
          <div v-if="memory.baseline" class="baseline" :style="{ '--at': memory.baseline.at / 100 }">
            <span class="baseline-label">{{ t.baseline }} · {{ formatBytes(memory.baseline.bytes) }}</span>
          </div>
          <div v-for="r in memory.rows" :key="r.id" class="bar-row">
            <span class="bar-label">{{ r.label }}</span>
            <span class="bar-track"><span class="bar" :style="{ width: `${r.width}%`, background: color(r.id) }" /></span>
            <span class="bar-value">
              {{ formatBytes(r.bytes) }}
              <span v-if="memory.baseline" class="delta">{{ formatDelta(r.bytes - memory.baseline.bytes) }}</span>
            </span>
          </div>
        </div>
        <div v-if="expanded === 'history-memory' && history.memory.chart" class="overlay">
          <button class="expand close" @click="toggle('history-memory')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_CLOSE" /></svg>
            {{ t.collapse }}
          </button>
          <h3 class="overlay-title">{{ history.memory.title }} · {{ db.label }}</h3>
          <HistoryChart
            :chart="history.memory.chart"
            :title="history.memory.title"
            :hint="history.memory.hint"
            :active="index"
            @select="index = $event"
          />
        </div>
      </template>
      </div>

      <template v-if="run.databases.length > 1">
        <h3 class="section">{{ t.databases }}</h3>
        <p class="hint">{{ acrossMode === 'chart' ? t.chartHint : t.databasesHint }}</p>
        <div class="toolbar" :class="{ expanded: expanded === 'across' }">
          <div class="toggle">
            <select v-model="across"><option v-for="c in contenders" :key="c.id" :value="c.id">{{ c.label }}</option></select>
            <button :class="{ active: acrossMode === 'relative' }" @click="acrossMode = 'relative'"><ParrotIcon /> {{ t.relative }}</button>
            <button :class="{ active: acrossMode === 'overhead' }" @click="acrossMode = 'overhead'">{{ t.overhead }}</button>
            <button class="with-icon" :class="{ active: acrossMode === 'chart' }" @click="acrossMode = 'chart'">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_CHART" /></svg>
              {{ t.chart }}
            </button>
          </div>
          <button class="expand" @click="toggle('across')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="expanded === 'across' ? ICON_CLOSE : ICON_EXPAND" /></svg>
            {{ expanded === 'across' ? t.collapse : t.expand }}
          </button>
        </div>
        <div class="table-wrap" :class="{ expanded: expanded === 'across' }">
          <div v-if="acrossMode === 'chart'" class="split">
            <div class="split-row split-head">
              <span />
              <span class="split-num" />
              <span class="split-track">
                <span class="left">← {{ t.pdoPart }}</span>
                <span :style="{ color: color(across) }">{{ t.overhead }} {{ label(across) }} →</span>
              </span>
              <span class="split-num right" />
              <span class="split-value">{{ t.total }}</span>
            </div>
            <div
              v-for="r in acrossChart"
              :key="r.id"
              class="split-row"
              @mouseenter="showTip($event, `${label(across)} · ${r.label}`, `${t.pdoPart}: ${formatTime(r.pdo)}`, `${t.overhead}: ${formatOverhead(r.overhead)}`, `${t.total}: ${formatTime(r.total)}`)"
              @mouseleave="hideTip"
            >
              <span class="split-name">{{ r.label }}</span>
              <span class="split-num">{{ formatTime(r.pdo) }}</span>
              <span class="split-track">
                <span class="half left"><span class="bar pdo-part" :style="{ width: `${r.pdoWidth}%` }" /></span>
                <span class="half"><span class="bar" :style="{ width: `${r.overheadWidth}%`, background: color(across) }" /></span>
              </span>
              <span class="split-num right">{{ formatOverhead(r.overhead) }}</span>
              <span class="split-value">{{ formatTime(r.total) }}</span>
            </div>
          </div>
          <table v-else class="matrix">
            <thead>
              <tr>
                <th>{{ t.scenario }}</th>
                <th v-for="d in run.databases" :key="d.id">{{ d.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in run.scenarios" :key="s.id">
                <td class="scenario has-tip" tabindex="0" @mouseenter="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @focus="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @mouseleave="hideTip" @blur="hideTip">{{ scenarioLabel(s) }}</td>
                <td v-for="d in run.databases" :key="d.id" class="num" @mouseenter="showTip($event, `${label(across)} · ${d.label}`, `${formatTime(d.results[across][s.id].time)} ± ${d.results[across][s.id].rstdev.toFixed(1)}% · PDO ${formatTime(d.baseline[s.id].time)}`, `${t.score}: ${formatScore(scenarioScore(run, d, across, s.id))} · ${d.results[across][s.id].ratio.toFixed(2)}× PDO`)" @mouseleave="hideTip">
                  {{ acrossMode === 'relative' ? formatScore(scenarioScore(run, d, across, s.id)) : formatOverhead(d.results[across][s.id].time - d.baseline[s.id].time) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-if="run.tally">
        <div class="section-head">
          <h3 class="section">{{ t.tally }}</h3>
          <button v-if="tallyHistory" class="history-toggle" @click="toggle('history-tally')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" /></svg>
            {{ t.history }}
          </button>
        </div>
        <p class="hint">{{ t.tallyHint }}</p>
        <div v-if="expanded === 'history-tally' && tallyHistory" class="overlay">
          <button class="expand close" @click="toggle('history-tally')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_CLOSE" /></svg>
            {{ t.collapse }}
          </button>
          <h3 class="overlay-title">{{ t.historyTally }}</h3>
          <HistoryChart :chart="tallyHistory" :title="t.historyTally" :hint="t.historyTallyHint" :active="index" @select="index = $event" />
        </div>
        <div class="toolbar" :class="{ expanded: expanded === 'tally' }">
          <div class="toggle">
            <button :class="{ active: tallyMode === 'ratio' }" @click="tallyMode = 'ratio'">{{ t.tallyRatio }}</button>
            <button :class="{ active: tallyMode === 'cycles' }" @click="tallyMode = 'cycles'">{{ t.cycles }}</button>
          </div>
          <button class="expand" @click="toggle('tally')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="expanded === 'tally' ? ICON_CLOSE : ICON_EXPAND" /></svg>
            {{ expanded === 'tally' ? t.collapse : t.expand }}
          </button>
        </div>
        <div class="table-wrap" :class="{ expanded: expanded === 'tally' }">
          <table class="matrix">
            <thead>
              <tr>
                <th>{{ t.scenario }}</th>
                <th>PDO</th>
                <th v-for="c in contenders" :key="c.id" :title="c.label">
                  <span class="dot" :style="{ background: color(c.id) }" /> {{ c.short ?? c.label }}
                </th>
              </tr>
            </thead>
            <tbody v-for="g in groups" :key="g.group">
              <tr class="group-row">
                <th :colspan="contenders.length + 2">{{ t.groups[g.group] }}</th>
              </tr>
              <tr v-for="s in g.scenarios" :key="s.id">
                <td class="scenario has-tip" tabindex="0" @mouseenter="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @focus="showTip($event, scenarioLabel(s), ...scenarioHelp(s))" @mouseleave="hideTip" @blur="hideTip">{{ scenarioLabel(s) }}</td>
                <td class="num pdo">{{ formatCount(run.tally.baseline[s.id].cycles) }}</td>
                <td
                  v-for="c in contenders"
                  :key="c.id"
                  class="num"
                  :class="{ best: tallyCell(s.id, c.id).best }"
                  :style="tallyCell(s.id, c.id).style"
                  @mouseenter="showTip($event, `${label(c.id)} · ${scenarioLabel(s)}`, ...tallyCell(s.id, c.id).lines)"
                  @mouseleave="hideTip"
                >
                  {{ tallyMode === 'ratio' ? `${tallyCell(s.id, c.id).ratio.toFixed(1)}×` : formatCount(tallyCell(s.id, c.id).cycles) }}
                </td>
              </tr>
            </tbody>
            <tbody>
              <tr class="total-row">
                <th>{{ t.overall }}</th>
                <td class="num pdo">1.0×</td>
                <td v-for="c in contenders" :key="c.id" class="num">{{ tallyOverall(run, c.id)!.toFixed(1) }}×</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

    </template>

    <Teleport to="body">
      <div
        v-if="tip"
        class="orm-bench-tip"
        :class="{ below: tip.below }"
        :style="{ left: `${tip.x}px`, top: `${tip.y}px` }"
        role="tooltip"
      >
        <strong>{{ tip.title }}</strong>
        <span v-for="line in tip.lines" :key="line">{{ line }}</span>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.orm-bench {
  margin-top: 24px;
}

.empty {
  color: var(--vp-c-text-2);
}

.run-bar,
.duel-pick,
.toggle {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

button,
select {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 4px 12px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 14px;
  cursor: pointer;
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}

button.active {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 32px;
  margin: 20px 0 0;
}

.meta dt {
  font-size: 12px;
  color: var(--vp-c-text-2);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.meta dd {
  margin: 0;
}

.section {
  margin-top: 40px;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  max-width: 960px;
  gap: 8px 16px;
  margin-top: 40px;
}

.section-head .section {
  margin: 0;
}

.history-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
}

.history-toggle svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.history-toggle:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.hint,
.machine {
  color: var(--vp-c-text-2);
  font-size: 14px;
}

.versions {
  list-style: none;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
}

.versions li {
  margin: 0;
}

.was {
  margin-left: 6px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
}

/*
 * Stuck under the bar VitePress keeps on screen: its 48px "Menu" bar on a narrow screen, the nav from 960px on.
 * The database tabs stick while the sections of one database are on screen, the run picker while any part of the
 * run is: both at the same height, the tabs on the left, the picker on the right, with one line under them.
 */
.orm-bench {
  --stick-top: calc(var(--vp-layout-top-height, 0px) + 48px);
  --stick-height: 42px;
}

@media (min-width: 960px) {
  .orm-bench {
    --stick-top: calc(var(--vp-layout-top-height, 0px) + var(--vp-nav-height));
  }
}

.db-tabs {
  position: sticky;
  z-index: calc(var(--vp-z-index-local-nav) - 2);
  top: var(--stick-top);
  display: flex;
  gap: 4px;
  box-sizing: border-box;
  height: var(--stick-height);
  margin-top: 40px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-local-nav-bg-color);
}

@media (min-width: 768px) {
  .orm-bench .run-bar {
    position: sticky;
    z-index: calc(var(--vp-z-index-local-nav) - 1);
    top: var(--stick-top);
    flex-wrap: nowrap;
    box-sizing: border-box;
    width: fit-content;
    height: var(--stick-height);
    margin-left: auto;
    padding-left: 12px;
    border-bottom: 1px solid var(--vp-c-divider);
    background: var(--vp-local-nav-bg-color);
  }
}

.db-tabs button {
  height: 100%;
  border: none;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: none;
  padding: 0 16px;
  font-size: 15px;
}

.db-tabs button.active {
  border-bottom-color: var(--vp-c-brand-1);
}

/* Charts don't grow with the wide page: past this width the bars stop being comparable at a glance. */
.bars,
.duel,
.duel-pick {
  max-width: 960px;
}

.bars {
  --label: 170px;
  --value: 80px;
  --gap: 12px;
  display: grid;
  gap: 6px;
}

.bar-row {
  display: grid;
  grid-template-columns: var(--label) 1fr var(--value);
  gap: var(--gap);
  align-items: center;
  font-size: 14px;
}

/* Room for the size and its difference from PDO. */
.with-baseline {
  --value: 170px;
  position: relative;
  padding-top: 26px;
}

/* A dashed line through every bar at the PDO value: `--at` is its share of the track. */
.baseline {
  position: absolute;
  top: 0;
  bottom: -4px;
  left: calc(var(--label) + var(--gap) + (100% - var(--label) - var(--value) - 2 * var(--gap)) * var(--at));
  border-left: 2px dashed var(--vp-c-text-2);
  pointer-events: none;
  z-index: 1;
}

.baseline-label {
  position: absolute;
  top: 0;
  left: 6px;
  white-space: nowrap;
  font-size: 12px;
  line-height: 18px;
  color: var(--vp-c-text-2);
}

.delta {
  margin-left: 8px;
  font-size: 12px;
  color: var(--vp-c-text-3);
}

.has-tip {
  cursor: help;
  text-decoration: underline dotted var(--vp-c-text-3);
  text-underline-offset: 4px;
}

.orm-bench-tip {
  position: fixed;
  z-index: 300;
  max-width: 340px;
  transform: translate(-50%, -100%);
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-elv);
  box-shadow: var(--vp-shadow-3);
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.5;
  pointer-events: none;
}

.orm-bench-tip.below {
  transform: translate(-50%, 0);
}

.orm-bench-tip strong {
  color: var(--vp-c-text-1);
}

.bar-track {
  height: 14px;
}

.bar {
  display: block;
  height: 100%;
  border-radius: 3px;
}

.with-icon {
  display: flex;
  align-items: center;
  gap: 6px;
}

.with-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* PDO to the left of the axis, the overhead of the ORM to the right. */
.split {
  max-width: 960px;
  font-size: 14px;
}

.split-row {
  display: grid;
  grid-template-columns: 120px 72px 1fr 80px 72px;
  gap: 10px;
  align-items: center;
  padding: 4px 0;
}

.split-head {
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.split-head .split-track {
  height: auto;
  gap: 12px;
}

.split-head .left {
  text-align: right;
}

.split-track {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: 18px;
}

.split-track .half {
  display: flex;
}

.split-track .half.left {
  justify-content: flex-end;
  border-right: 1px solid var(--vp-c-text-3);
}

.split-track .half.left .bar {
  border-radius: 3px 0 0 3px;
}

.split-track .half:not(.left) .bar {
  border-radius: 0 3px 3px 0;
}

.split-num,
.split-value {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.split-num {
  color: var(--vp-c-text-2);
}

.split-num.right {
  text-align: left;
}

.split-value {
  font-weight: 600;
}

.pdo-part {
  background: var(--vp-c-text-3);
}

.table-wrap.expanded .split {
  max-width: 1100px;
  margin: 0 auto;
}

.bar-value,
.num,
.duel-value {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.table-wrap {
  overflow-x: auto;
  margin-top: 12px;
}

.expand {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  font-size: 14px;
}

.expand svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.expand:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

/* Over the whole page, above the nav; a table stays as wide as its content and scrolls if the screen is too narrow. */
.overlay,
.table-wrap.expanded {
  position: fixed;
  inset: 0;
  z-index: 200;
  margin: 0;
  padding: 64px 32px 32px;
  overflow: auto;
  background: var(--vp-c-bg);
}

.close {
  position: fixed;
  z-index: 202;
  top: 16px;
  right: 32px;
  margin: 0;
}

.table-wrap.expanded .matrix {
  margin: 0 auto;
  font-size: 15px;
}

/* As wide as the content: the page lifts its width limit, and a narrow screen scrolls the table instead. */
.matrix {
  display: table;
  width: auto;
  margin: 0;
  font-size: 14px;
}

.matrix th,
.matrix td {
  padding: 6px 10px;
  white-space: nowrap;
}

.matrix .group-row th {
  text-align: left;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
}

.matrix .pdo {
  color: var(--vp-c-text-2);
}

.matrix .best {
  font-weight: 650;
}

.matrix .total-row th,
.matrix .total-row td {
  text-align: left;
  font-weight: 650;
  border-top: 2px solid var(--vp-c-divider);
}

.matrix .total-row td {
  text-align: right;
}

.duel {
  margin-top: 12px;
  font-size: 14px;
}

.duel-head,
.duel-row {
  display: grid;
  grid-template-columns: 1fr 2fr 80px;
  gap: 12px;
  align-items: center;
  padding: 3px 0;
}

.duel-head {
  font-size: 13px;
}

.duel-head .duel-track {
  height: auto;
  gap: 12px;
}

.duel-head .left {
  text-align: right;
}

.duel-row.total {
  border-top: 1px solid var(--vp-c-divider);
  margin-top: 6px;
  padding-top: 8px;
  font-weight: 600;
}

.duel-track {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: 14px;
}

.half {
  display: flex;
}

.half.left {
  justify-content: flex-end;
  border-right: 1px solid var(--vp-c-text-3);
}

/* The controls of a table, outside its scrolling area, so the expand button stays in place. */
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

/* With its table over the whole screen, the toolbar becomes the header of the overlay. The close button belongs to it:
   the table layer sits under the header, so a button inside the table would be covered whatever its z-index. */
.toolbar.expanded {
  position: fixed;
  z-index: 201;
  top: 0;
  left: 0;
  right: 0;
  min-height: 64px;
  padding: 12px 32px;
  background: var(--vp-c-bg);
  border-bottom: 1px solid var(--vp-c-divider);
}

.overlay-title,
.overlay .history {
  max-width: 1100px;
  margin-left: auto;
  margin-right: auto;
}

.overlay-title {
  margin-top: 0;
}

@media (max-width: 640px) {
  /* The controls wrap here, so the table starts below two rows of them. */
  .toolbar.expanded {
    padding: 12px 16px;
  }

  .table-wrap.expanded {
    padding: 120px 16px 24px;
  }

  .close {
    right: 16px;
  }

  /* The times next to the axis stay in the tooltip. */
  .split-row {
    grid-template-columns: 76px 1fr 64px;
  }

  .split-num {
    display: none;
  }

  .bars.with-baseline {
    --value: 76px;
  }

  .delta {
    display: block;
    margin-left: 0;
  }

  .bars {
    --label: 110px;
    --value: 64px;
  }

  .duel-row {
    grid-template-columns: 1fr 1fr 64px;
  }
}
</style>
