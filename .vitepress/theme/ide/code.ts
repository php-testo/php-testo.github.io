import type { Line } from './run'

/** Splits code into the lines of a card: every match gets the style `styleOf` finds for it, the rest stays plain. */
const highlight = (code: string, token: RegExp, styleOf: (match: RegExpMatchArray, next: string) => string | undefined): Line[] =>
  code.replace(/^\n+|\s+$/g, '').split('\n').map(line => {
    const parts: [string, string?][] = []
    let end = 0
    for (const match of line.matchAll(token)) {
      if (match.index > end) parts.push([line.slice(end, match.index)])
      end = match.index + match[0].length
      parts.push([match[0], styleOf(match, line[end])])
    }
    if (end < line.length) parts.push([line.slice(end)])
    return parts
  })

const KEYWORDS = new Set(`
  add all alter and as asc begin by cascade commit count create default delete desc drop exists foreign from if in index
  insert integer into key name not null on or order pragma primary real references rename returning select set table text to
  transaction type union update values where
`.trim().split(/\s+/))

export const highlightSql = (sql: string) => highlight(sql, /'[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b|[a-z_]\w*/gi, ([token], next) => {
  const word = token.toLowerCase()
  if (token[0] === "'") return 'is-string'
  if (/\d/.test(token[0])) return 'is-number'
  if (next === '(' && word !== 'in') return 'is-function'
  return KEYWORDS.has(word) ? 'is-keyword' : undefined
})

// The grammar the IDE has for `.log` files, down to what the log below needs. The order of the groups decides between
// two that match at the same place.
const LOG = /(\bDEBUG\b)|(\bINFO\b)|(\bWARN\b)|(\b\d{4}-\d\d-\d\d(?=T)|T\d\d:\d\d:\d\d\b)|(\b\d+\b)|("[^"]*")/g
const LOG_STYLES = ['is-debug', 'is-info', 'is-warning', 'is-comment', 'is-constant', 'is-string']

export const highlightLog = (log: string) => highlight(log, LOG, ([, ...groups]) => LOG_STYLES[groups.findIndex(group => group !== undefined)])

const PHP_KEYWORDS = new Set('array as bool case catch class declare enum final function if int interface mixed namespace new private public readonly return self static string throw try use void while'.split(' '))
// The groups: an opening tag, comments, a string, a variable, a number, a name.
const PHP = /(<\?php)|(\/\/.*|\/\*\*.*|^ +\*.*)|('[^']*')|(\$\w+)|(\b\d+\b)|([a-z_]\w*)/gi

export const highlightPhp = (code: string) => highlight(code, PHP, ([, tag, comment, string, variable, number, name], next) => {
  if (tag) return 'is-tag'
  if (comment) return 'is-comment'
  if (string) return 'is-string'
  if (variable) return variable === '$this' ? 'is-keyword' : 'is-variable'
  if (number) return 'is-number'
  if (PHP_KEYWORDS.has(name)) return 'is-keyword'
  if (/^[A-Z]/.test(name)) return 'is-class'
  return next === '(' ? 'is-function' : undefined
})

/** What Cycle ORM sends to SQLite for a test that creates two tables, saves a user with comments and reads them back. */
export const QUERIES = `
SELECT COUNT('sql') FROM 'sqlite_master' WHERE type = 'table' and name = 'user'
CREATE TABLE "user" (
    "id" text (36) NOT NULL,
    "email" text (255) NOT NULL DEFAULT '',
    "balance" real NOT NULL DEFAULT 0.000000,
    PRIMARY KEY ("id")
)
SELECT COUNT('sql') FROM 'sqlite_master' WHERE type = 'table' and name = 'comment'
CREATE TABLE "comment" (
    "id" text (36) NOT NULL,
    "user_id" text (36) NOT NULL DEFAULT '',
    "message" text (255) NOT NULL DEFAULT '',
    PRIMARY KEY ("id")
)
SELECT COUNT('sql') FROM 'sqlite_master' WHERE type = 'table' and name = 'comment'
SELECT sql FROM sqlite_master WHERE type = 'table' and name = 'comment'
PRAGMA TABLE_INFO('comment')
PRAGMA index_list('comment')
PRAGMA INDEX_XINFO('sqlite_autoindex_comment_1')
PRAGMA INDEX_INFO('sqlite_autoindex_comment_1')
PRAGMA foreign_key_list('comment')
CREATE TABLE "spiral_temp_comment_6b22955d3323e" (
    "id" text (36) NOT NULL,
    "user_id" text (36) NOT NULL DEFAULT '',
    "message" text (255) NOT NULL DEFAULT '',
    PRIMARY KEY ("id"),
    FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)
INSERT INTO "spiral_temp_comment_6b22955d3323e" ("id", "user_id", "message") SELECT "id", "user_id", "message" FROM "comment"
DROP TABLE "comment"
ALTER TABLE "spiral_temp_comment_6b22955d3323e" RENAME TO "comment"
CREATE INDEX IF NOT EXISTS "comment_index_user_id_6b22955d331c4" ON "comment" ("user_id")
INSERT INTO "user" ("id", "email", "balance")
SELECT '1f6fa484-eea0-40ef-bae2-faa8f8ead297' AS "id", 'hello@world.com' AS "email", 100 AS "balance"
UNION ALL SELECT 'c52a1e22-de02-4817-ab03-9d1567fbb9d6', 'another@world.com', 200
INSERT INTO "comment" ("id", "user_id", "message")
SELECT '2b0c06c5-b397-4f24-8d24-dac4cea7ec9a' AS "id", '1f6fa484-eea0-40ef-bae2-faa8f8ead297' AS "user_id", 'msg 1' AS "message"
UNION ALL SELECT 'd88acc77-c699-4e13-b1a4-41f97e7aa0b5', '1f6fa484-eea0-40ef-bae2-faa8f8ead297', 'msg 2'
UNION ALL SELECT '0f48b2a7-104f-4c8d-af25-4586e93447b9', '1f6fa484-eea0-40ef-bae2-faa8f8ead297', 'msg 3'
Begin transaction
INSERT INTO "user" ("id", "email", "balance") VALUES ('ec973d66-38c7-4353-b658-f574b90751fa', 'test@email.com', 300) RETURNING "id"
INSERT INTO "comment" ("id", "message", "user_id") VALUES ('5bf3152b-248e-4a29-9afe-726c03e9b0cc', 'msg A', 'ec973d66-38c7-4353-b658-f574b90751fa') RETURNING "id"
INSERT INTO "comment" ("id", "message", "user_id") VALUES ('96e9b63e-46aa-4244-be27-d0bbc6a6ead2', 'msg B', 'ec973d66-38c7-4353-b658-f574b90751fa') RETURNING "id"
Commit transaction
SELECT "user"."id" AS "c0", "user"."email" AS "c1", "user"."balance" AS "c2"
FROM "user" AS "user"
WHERE "user"."id" = 'ec973d66-38c7-4353-b658-f574b90751fa'
SELECT "user_comments"."id" AS "c0", "user_comments"."user_id" AS "c1", "user_comments"."message" AS "c2"
FROM "comment" AS "user_comments"
WHERE "user_comments"."user_id" IN('ec973d66-38c7-4353-b658-f574b90751fa')
ORDER BY "user_comments"."message" ASC
`

/** What RoadRunner logs while a test waits for its worker. */
export const SERVER_LOG = `
2026-12-16T13:57:02+0000    INFO    server    [php warning] Installed RoadRunner version \`2025.1.2\` not supported. Requires version \`2025.1.3\` or higher. []
2026-12-16T13:57:02+0000    DEBUG   server    worker is allocated     {"pid": 28580, "max_execs": 0, "internal_event_name": "EventWorkerConstruct"}
2026-12-16T13:57:02+0000    INFO    server    [php warning] Installed RoadRunner version \`2025.1.2\` not supported. Requires version \`2025.1.3\` or higher. []
2026-12-16T13:57:02+0000    DEBUG   server    worker is allocated     {"pid": 21924, "max_execs": 0, "internal_event_name": "EventWorkerConstruct"}
2026-12-16T13:57:02+0000    INFO    server    [php warning] Installed RoadRunner version \`2025.1.2\` not supported. Requires version \`2025.1.3\` or higher. []
2026-12-16T13:57:02+0000    DEBUG   server    worker is allocated     {"pid": 11432, "max_execs": 0, "internal_event_name": "EventWorkerConstruct"}
2026-12-16T13:57:02+0000    INFO    server    [php warning] Installed RoadRunner version \`2025.1.2\` not supported. Requires version \`2025.1.3\` or higher. []
2026-12-16T13:57:02+0000    DEBUG   server    worker is allocated     {"pid": 24480, "max_execs": 0, "internal_event_name": "EventWorkerConstruct"}
2026-12-16T13:57:02+0000    INFO    server    [php warning] Installed RoadRunner version \`2025.1.2\` not supported. Requires version \`2025.1.3\` or higher. []
2026-12-16T13:57:02+0000    DEBUG   server    worker is allocated     {"pid": 7180, "max_execs": 0, "internal_event_name": "EventWorkerConstruct"}
2026-12-16T13:57:02+0000    DEBUG   temporal  outgoing message        {"id": 0, "data": "", "context": ""}
2026-12-16T13:57:02+0000    DEBUG   server    req-resp mode   {"pid": 7180}
2026-12-16T13:57:02+0000    WARN    server    Deadline exceeded
`
