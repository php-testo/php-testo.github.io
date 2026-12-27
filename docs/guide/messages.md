---
llms_description: "How Testo collects test output as messages in named channels. Captured echo/print output in the stdout channel, the channels of plugins (retry, repeat, assert-history, bench), writing your own channel through Messenger::channel() as a PSR-3 logger, channel flags after a slash (s, b, n, c, t) that control rendering, where messages show up (terminal with -v, IDE plugin, HTML and JSON reports), and the MessageReceived event, scopes and forks for plugin authors."
---

# Messages and Channels

While a test runs, Testo collects its output as messages: what the test prints, and what plugins and your own code write explicitly. Each message belongs to a named channel, such as `stdout` or `sql`, and has a PSR-3 level, from `emergency` to `debug`. Messages are attributed to the test that wrote them, so the output of tests doesn't mix even when they run at the same time.

## Where Messages Come From {#where-messages-come-from}

**Printed output.** Everything a test writes to the PHP output buffer goes to the `stdout` channel: `echo`, `print`, `printf`, `var_dump`, and `print_r` or `var_export` without returning the value. Writing straight to a stream, such as `fwrite(STDOUT, …)` or `fwrite(STDERR, …)`, bypasses the buffer and is not captured. If you need such text in the report, write it to a channel instead.

**Plugins.** Many plugins explain what they did in channels of their own:

| Channel | Written by |
|---|---|
| `retry` | <plugin>Retry</plugin>: why each failed attempt was repeated. |
| `repeat` | <plugin>Repeat</plugin>: a status mark for every run of the test. |
| `assert-history` | <plugin>Assert</plugin>: the assertions the test made. |
| `bench-result`, `bench-iterations` | <plugin>Bench</plugin>: the results of a benchmark. |
| `sql`, `laravel` | [Laratesto](../bridge/laravel.md): database queries and Laravel log messages. |
| `rector-fixture.php` | The [Rector](../bridge/rector.md) testing toolkit: the input and output of each fixture. |

**Your code.** Any service can write to a channel as if it were a PSR-3 logger, see [Writing to a Channel](#writing-to-a-channel).

Two more channels belong to Testo itself. `output` holds its human-facing output, such as rendered stack traces. `stderr` holds the internal errors Testo suppresses instead of failing the test, for example an event listener that threw. The terminal always prints `stderr` to the real error stream, so such a fault stays visible.

## Where to See Them {#where-to-see-them}

- **Terminal.** With `-v`, messages are printed live under each test, grouped by channel with a coloured header. Without it, the output of a failed test is shown in its failure block.
- **IDE plugin.** Every channel gets its own tab next to the test tree, see [Test Output](./ide-plugin.md#test-output).
- **HTML report.** The **Channels** tab gathers the output of all tests by channel, and each test shows its own output in its details.
- **JSON report.** Each failed test lists its `output`: consecutive messages of one channel form one entry.

## Writing to a Channel {#writing-to-a-channel}

<func>\Testo\Common\Messenger::channel()</func> returns a <class>\Testo\Common\Messenger\Channel</class> bound to one channel. It implements `Psr\Log\LoggerInterface`, so you can hand it to anything that takes a PSR-3 logger: a database connection, an HTTP client, your own service. A message written during a test lands in that test's output.

The <class>\Testo\Common\Messenger</class> service lives in the suite container, so the usual place to take a channel is the configurator of a plugin:

```php
use Testo\Common\Messenger;
use Testo\Core\Log\Level;

// In the configurator of a plugin: hand the channel to any PSR-3 consumer,
// and every query a test runs shows up in its output
$sql = $container->get(Messenger::class)->channel('query.sql/c');
$container->set(new ConnectionPool(logger: $sql));

// Wherever the channel is used during a test
$sql->warning('Slow query took {ms} ms', ['ms' => 412]); // PSR-3: {placeholders} are filled in, the context is kept
$sql->write('SELECT 1', Level::Debug);                    // a raw write with an explicit level
```

The extension in the name of a channel tells viewers how to highlight it: the IDE plugin shows `query.sql` as SQL and `server.log` as a log file. The `/c` after the name is a flag, described below.

## Channel Flags {#channel-flags}

Letters after a `/` tell the terminal, the reports and the IDE how to render the messages: `query.sql/c`. They are not part of the name, so `query.sql` and `query.sql/c` are the same channel, and a channel name can't contain `/`.

| Flag | Name | Effect |
|---|---|---|
| `s` | stream | Glued to the previous message as is: progress dots, a line built piece by piece. |
| `b` | block | At least one line break before and after the message. |
| `n` | new block | A blank line before and after the message. |
| `c` | card | Rendered on its own and never merged with its neighbours: one SQL query each. |
| `t` | test-only | Hidden in views that gather several tests. |

Without flags, each message starts on a new line. Flags combine in any order (`app.log/tn`). Of `s`, `b`, and `n` the last one wins, and `c` overrides all three. Unknown letters have no effect.

Flags can be set for the whole handle, as in `channel('query.sql/c')`, or for a single message with <func>\Testo\Common\Messenger::log()</func>. Testo itself writes captured output to `stdout/s`, so a line printed with several `echo` calls stays whole.

::: warning
IDE plugin versions before `v2026.17` don't know the flags and show captured output as a separate `stdout/s` channel.
:::

## For Plugin Authors {#for-plugin-authors}

Everything above is enough to write messages. A plugin that reads them or changes how they are kept works with a few more pieces:

- <class>\Testo\Event\Message\MessageReceived</class> is dispatched once per write, in real time. It carries the <class>\Testo\Core\Log\Message</class> and the identity of the test it belongs to, so a reporter can attribute interleaved output correctly.
- After a test, its messages are in `TestResult::$messages`, a <class>\Testo\Core\Log\MessageLog</class> that filters them by channel or level. `Message::$channel` holds the bare name, and `Message::$flags` holds the flags.
- <func>\Testo\Common\Messenger::scope()</func> runs code with an isolated message buffer. Testo opens one per test.
- <func>\Testo\Common\Messenger::fork()</func> runs code in a tentative branch and passes it a `$commit` callable. Committed messages join the parent scope, the others are dropped. With `holdEvents: true` the events of a dropped branch are never dispatched either. This is how <plugin>Retry</plugin> keeps the output of only the attempt that counts.
