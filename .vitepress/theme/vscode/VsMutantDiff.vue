<script setup lang="ts">
import { computed } from 'vue'
import { changedPart, findMutant, snippetOf } from './mutants'

/**
 * The Mutant Diff view under Mutations: the snippet of Infection's diff for the selected mutant, unified or side by
 * side, numbered from its first line in the file. It draws plain text, as the extension does: colours come with Open
 * Diff in Editor.
 */
const props = defineProps<{ mutant: string | null, mode: 'unified' | 'split' }>()

const hit = computed(() => findMutant(props.mutant))

interface Cell {
  no?: number
  text: string
  /** The changed part, between the text before and after it. */
  mark?: [string, string, string]
}

interface Row {
  left?: Cell
  right?: Cell
  sign: ' ' | '-' | '+'
}

/** Unified: the removed line before the added one, as Infection's diff writes them. */
const unified = computed<Row[]>(() => {
  if (!hit.value) return []
  const { file, mutant } = hit.value
  const { first, lines } = snippetOf(file, mutant)
  const rows: Row[] = []
  let right = first
  lines.forEach((text, i) => {
    const no = first + i
    if (no !== mutant.line) {
      rows.push({ left: { no, text }, right: { no: right++, text }, sign: ' ' })
      return
    }
    const mutated = mutant.mutated
    rows.push({ left: { no, text, mark: mutated === null ? undefined : changedPart(mutated, text) }, sign: '-' })
    if (mutated !== null) rows.push({ right: { no: right++, text: mutated, mark: changedPart(text, mutated) }, sign: '+' })
  })
  return rows
})

/** Side by side: a changed pair on one row, an empty cell where the mutant removed the line. */
const split = computed(() => {
  const rows: Row[] = []
  for (const row of unified.value) {
    const last = rows[rows.length - 1]
    if (row.sign === '+' && last?.sign === '-') last.right = row.right
    else rows.push({ ...row })
  }
  return rows
})
</script>

<template>
  <div class="vsc-diff">
    <p v-if="!hit" class="vsc-diff-message">Select a mutant to see what it changes.</p>
    <template v-else>
      <div class="vsc-diff-title">{{ hit.mutant.mutator }} · {{ hit.file.path.replace('src/', '') }}</div>
      <table v-if="mode === 'unified'">
        <thead><tr><th>Original</th><th>Mutant</th><th /><th /></tr></thead>
        <tbody>
          <tr v-for="(row, i) in unified" :key="i" :class="{ 'is-del': row.sign === '-', 'is-ins': row.sign === '+' }">
            <td class="vsc-diff-no">{{ row.left?.no }}</td>
            <td class="vsc-diff-no">{{ row.right?.no }}</td>
            <td class="vsc-diff-sign">{{ row.sign }}</td>
            <td class="vsc-diff-code">
              <template v-for="cell in [row.sign === '+' ? row.right! : row.left!]" :key="0">
                <template v-if="cell.mark">{{ cell.mark[0] }}<mark>{{ cell.mark[1] }}</mark>{{ cell.mark[2] }}</template>
                <template v-else>{{ cell.text }}</template>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <table v-else>
        <thead><tr><th colspan="2">Original</th><th colspan="2">Mutant</th></tr></thead>
        <tbody>
          <tr v-for="(row, i) in split" :key="i">
            <template v-for="(cell, side) in [row.left, row.right]" :key="side">
              <td class="vsc-diff-no" :class="{ 'is-del': row.sign === '-' && side === 0, 'is-ins': row.sign === '-' && side === 1 && cell }">{{ cell?.no }}</td>
              <td class="vsc-diff-code" :class="{ 'is-del': row.sign === '-' && side === 0, 'is-ins': row.sign === '-' && side === 1 && cell }">
                <template v-if="cell?.mark">{{ cell.mark[0] }}<mark>{{ cell.mark[1] }}</mark>{{ cell.mark[2] }}</template>
                <template v-else>{{ cell?.text }}</template>
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>

<style scoped>
.vsc-diff {
  flex: none;
  max-height: 190px;
  overflow: auto;
  padding: 4px 8px 8px 20px;
  scrollbar-width: thin;
}

.vsc-diff-message {
  margin: 6px 0;
  color: var(--vsc-text-dim);
}

.vsc-diff-title {
  margin: 2px 0 6px;
  font-weight: 600;
  white-space: nowrap;
}

/* The page styles every table of the docs: the view sets each of those properties back. */
.vsc-diff table {
  display: table;
  margin: 0;
  overflow: visible;
  border-collapse: collapse;
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-ligatures: none;
}

.vsc-diff tr {
  border: 0;
  background: none;
}

.vsc-diff th {
  border: 0;
  background: none;
  padding: 0 6px 2px 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe WPC", "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  font-weight: 400;
  text-align: left;
  color: var(--vsc-text-dim);
}

.vsc-diff td {
  border: 0;
  font-size: inherit;
  padding: 0;
  white-space: pre;
}

.vsc-diff .vsc-diff-no {
  padding-right: 8px;
  text-align: right;
  color: var(--vsc-text-dim);
  user-select: none;
}

.vsc-diff-sign {
  width: 14px;
  color: var(--vsc-text-dim);
}

.vsc-diff .vsc-diff-code {
  padding-right: 12px;
}

.vsc-diff .is-del,
.vsc-diff .is-del td {
  background: var(--vsc-diff-del);
}

.vsc-diff .is-ins,
.vsc-diff .is-ins td {
  background: var(--vsc-diff-ins);
}

mark {
  border-radius: 2px;
  background: var(--vsc-diff-mark);
  color: inherit;
}
</style>
