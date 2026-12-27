/** A small highlighter for the PHP and JSON of the demos: enough colours to read as an editor. */
export interface Token {
  text: string
  cls?: string
}

const PHP = /(<\?php|\/\/.*$|'[^']*'|"[^"]*"|\$\w+|\b\d+\b|\b(?:declare|namespace|use|final|class|public|private|function|new|static|fn|int|string|bool|void|array|true|false|null)\b|\b(?:return|if|else|foreach|yield)\b|#\[[\w\\]+|\b[A-Z]\w*\b|\b\w+(?=\())/g
const JSON5 = /("[^"]*"(?=\s*:)|"[^"]*"|\b\d+\b|\b(?:true|false|null)\b)/g

function classOf(text: string, json: boolean): string | undefined {
  if (json) {
    if (/^"/.test(text)) return 'vsc-tok-string'
    return 'vsc-tok-number'
  }
  if (text === '<?php') return 'vsc-tok-keyword'
  if (text.startsWith('//')) return 'vsc-tok-comment'
  if (/^['"]/.test(text)) return 'vsc-tok-string'
  if (text.startsWith('$')) return 'vsc-tok-variable'
  if (/^\d/.test(text)) return 'vsc-tok-number'
  if (text.startsWith('#[')) return 'vsc-tok-type'
  if (/^(return|if|else|foreach|yield)$/.test(text)) return 'vsc-tok-control'
  if (/^[a-z]/.test(text) && /^(declare|namespace|use|final|class|public|private|function|new|static|fn|int|string|bool|void|array|true|false|null)$/.test(text)) return 'vsc-tok-keyword'
  if (/^[A-Z]/.test(text)) return 'vsc-tok-type'
  return 'vsc-tok-function'
}

export function highlight(line: string, json = false): Token[] {
  const re = json ? JSON5 : PHP
  const tokens: Token[] = []
  let last = 0
  for (const match of line.matchAll(re)) {
    const at = match.index ?? 0
    if (at > last) tokens.push({ text: line.slice(last, at) })
    let cls = classOf(match[0], json)
    if (json && /"\s*$/.test(match[0]) && line.slice(at + match[0].length).trimStart().startsWith(':')) cls = 'vsc-tok-key'
    tokens.push({ text: match[0], cls })
    last = at + match[0].length
  }
  if (last < line.length) tokens.push({ text: line.slice(last) })
  return tokens
}
