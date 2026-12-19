import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

/**
 * The runs of php-testo/benchmarks-orm, one file per release in `data/benchmarks/orm/`. The Publish workflow of that
 * repository adds them after validating each against its schema; the checks here only make sure a file the page
 * can't render fails the build instead of the page.
 */

export type ScenarioGroup = 'read' | 'relations' | 'bulk' | 'write'

export interface Measurement {
  /** Microseconds per operation. */
  time: number
  rstdev: number
  /** Peak memory of the process, bytes. */
  memory: number
  /** The time divided by the PDO baseline. */
  ratio: number
}

export interface Database {
  id: 'sqlite' | 'pgsql' | 'mysql'
  label: string
  server: string
  date: string
  machine: { cpu: string, cores: number, os: string, runner: string | null, php: string }
  baseline: Record<string, { time: number, memory: number, runs: number }>
  /** PDO on SQLite in memory timed on this runner, keyed by scenario. Absent from runs measured without it. */
  reference?: Record<string, { time: number, runs: number }>
  /** ORM-like PHP code without a database timed on this runner, keyed by scenario. Absent from runs measured without it. */
  metronome?: Record<string, { time: number, runs: number }>
  results: Record<string, Record<string, Measurement>>
}

export interface Run {
  schema: 1
  release: string
  date: string
  source: { repository: string, commit: string | null, run: string | null }
  php: string
  scenarios: { id: string, group: ScenarioGroup, label: string, revs: number, iterations: number }[]
  contenders: { id: string, label: string, short?: string, package: string, version: string }[]
  databases: Database[]
  /** One call of each scenario on SQLite in memory under a CPU simulation. Absent from runs counted without it. */
  tally?: {
    version: string
    machine: Database['machine']
    baseline: Record<string, TallyCounts>
    results: Record<string, Record<string, TallyCounts & { ratio: number }>>
  }
}

/** Cycles are the instructions plus the estimated cost of the simulated cache misses; memory is in bytes. */
export interface TallyCounts {
  instructions: number
  cycles: number
  memory: number
}

declare const data: Run[]
export { data }

function check(run: Run, file: string): Run {
  const fail = (what: string): never => {
    throw new Error(`${file}: ${what}`)
  }
  run.schema === 1 || fail(`schema ${run.schema}, the page renders schema 1`)
  basename(file, '.json') === run.release || fail(`holds release ${run.release}`)
  Number.isNaN(Date.parse(run.date)) && fail(`bad date ${run.date}`)
  run.scenarios?.length && run.contenders?.length && run.databases?.length || fail('no scenarios, contenders or databases')
  for (const db of run.databases) {
    for (const scenario of run.scenarios) {
      db.baseline[scenario.id]?.time > 0 || fail(`${db.id}: no PDO time for ${scenario.id}`)
      for (const contender of run.contenders) {
        db.results[contender.id]?.[scenario.id]?.ratio > 0 || fail(`${db.id}: no ${contender.id} result for ${scenario.id}`)
      }
    }
  }
  return run
}

// The page opens on the first database and lists the others in this order, whatever order a run file has.
const DATABASE_ORDER: Database['id'][] = ['pgsql', 'mysql', 'sqlite']

export default {
  watch: ['../../data/benchmarks/orm/*.json'],
  load(files: string[]): Run[] {
    return files
      .map(file => check(JSON.parse(readFileSync(file, 'utf-8')), file))
      .map(run => ({ ...run, databases: run.databases.toSorted((a, b) => DATABASE_ORDER.indexOf(a.id) - DATABASE_ORDER.indexOf(b.id)) }))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  },
}
