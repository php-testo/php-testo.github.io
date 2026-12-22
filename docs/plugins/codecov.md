---
outline: [2, 4]
faqLevel: 2
llms: true
llms_description: "Code coverage collection during tests. CodecovPlugin configuration with CoverageLevel (Line/Branch/Path), CoverageMode (IfAvailable/Always/Never), CLI flags --coverage/--no-coverage. Clover, Cobertura, and PHPUnit Coverage XML reports (the latter consumed by Infection for mutation testing). #[Covers] and #[CoversNothing] attributes for per-test coverage control. Source filtering via FinderConfig. @codeCoverageIgnore annotations leave code out of the reports."
---

# Code Coverage

The plugin collects code coverage data during test execution and generates reports in standard formats. Reports can be used in CI services (Codecov.io, SonarQube, GitHub Actions) and in IDEs — for example, PhpStorm can display coverage directly in your code from a Clover report.

<plugin-info name="Codecov" class="\Testo\Codecov\CodecovPlugin" />

## Requirements

One of the following PHP extensions is required:

- **[turbocov](https://github.com/shipmonk-rnd/turbocov)** — the fastest. Collects line coverage, and in branch mode also branches, counted as blocks of code. Runs on PHP 8.2+ on Linux and macOS.
- **[PCOV](https://github.com/krakjoe/pcov)** — lightweight, fast, line coverage only.
- **[XDebug](https://xdebug.org/)** ≥ 3.1 in `coverage` mode. You can enable the mode any standard way — `xdebug.mode=coverage` in the ini file, the `-d xdebug.mode=coverage` flag, or the `XDEBUG_MODE=coverage` environment variable: Testo detects the active mode via `xdebug_info('mode')`, so the env override (used by `composer infect` and IDEs) is honored correctly.

Testo picks the first available extension in that order: turbocov, then PCOV, then XDebug. If none is installed, behavior depends on the plugin's activation mode (<enum>\Testo\Codecov\Config\CoverageMode</enum>).

| | turbocov | PCOV | XDebug |
|---|---|---|---|
| Line coverage | ✅ | ✅ | ✅ |
| Branch coverage | ✅ as blocks, with `turbocov.branches=1` | ❌ | ✅ as edges |
| Path coverage | ❌ | ❌ | ✅ |
| Runs on Windows | ❌ | ✅ | ✅ |
| Overhead | minimal | low | high |

::: question Which extension is better?
For <enum>\Testo\Codecov\Config\CoverageLevel::Line</enum>, use turbocov, and fall back to PCOV where turbocov doesn't run (Windows). turbocov collects branches too, but as blocks, which is more lenient than XDebug. When you need an exact view of branches, or path analysis, use XDebug.
:::

::: question Why is `count` in a Clover report always 0 or 1?
None of the extensions counts how many times a line ran: all three only record that it did.
:::

### turbocov

PCOV and XDebug do work on every PHP instruction. turbocov puts a marker on the first instruction of each line and removes it once the line runs, so it only pays for the first time a line executes in a test. On Testo's own suite it adds 2–3 times less to the run than PCOV and about 8 times less than XDebug.

::: question Does turbocov count a line in more than one test?
Yes. Testo collects coverage for each test separately, and turbocov puts its markers back before every test. A line that five tests ran is credited to all five, so the list of covering tests that [Infection](/docs/bridge/infection.md) needs comes out the same as with PCOV or XDebug.
:::

The markers go in when PHP compiles a file, so turbocov has to know up front which files to measure. That is the `turbocov.collect_paths` setting: set it in `php.ini` or with `-d`; `ini_set()` has no effect. The `src` paths of your Testo config can only narrow that set, never widen it.

```bash
php -d turbocov.collect_paths=src vendor/bin/testo --coverage
```

`collect_paths` may be narrower than `src`. For coverage of just the files your branch changed, pass their list: `-d turbocov.collect_paths=@changed.txt`. If `collect_paths` shares no path with `src` at all, the report would come out empty, so Testo doesn't use turbocov in that case.

::: question What if turbocov is loaded but cannot collect?
That happens when `collect_paths` is not set, XDebug is loaded next to it, or the OPcache settings don't fit. Testo then moves on to PCOV or XDebug. If neither is there and coverage is mandatory, <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> tells you why, for example `turbocov.collect_paths is not set`.
:::

#### Branch coverage

turbocov also collects <enum>\Testo\Codecov\Config\CoverageLevel::Branch</enum> when PHP starts with `turbocov.branches=1`. Like `collect_paths`, the setting is only read at startup. Without it, turbocov collects lines alone at any level.

```bash
php -d turbocov.collect_paths=src -d turbocov.branches=1 vendor/bin/testo --coverage --coverage-level=branch
```

A turbocov branch is a block of code: it counts once and is covered when it ran. XDebug counts every way out of a condition instead. That makes turbocov the more lenient one: an `if` without `else` whose condition was never false is fully covered by blocks, while XDebug shows the branch that was never taken. Blocks go into the branch totals (`conditionals` metrics in Clover, `branch-rate` in Cobertura), but get no per-line condition marks. turbocov has no notion of paths, so <enum>\Testo\Codecov\Config\CoverageLevel::Path</enum> works as `Branch` with it.

::: question How do blocks differ from edges?
A block is a piece of code that always runs as a whole, with no branching inside. An edge is a jump from one block to another, the decision of where to go next.

```php
function magnitude(int $a): int
{
    if ($a < 0) {   // block A
        $a = -$a;   // block B
    }
    return $a;      // block C
}
```

There are three blocks and three edges here: A→B, B→C and A→C. The last edge is the "condition is false, skip the `if` body" case. A test that only calls `magnitude(-1)` goes A→B→C. By blocks that is 3 of 3, or 100%. By edges it is 2 of 3: nobody took A→C, and only this metric shows that a positive number was never tested.

turbocov only knows whether a block ran, not where execution came from, so edges can't be rebuilt from its data. XDebug reports both blocks and edges, and Testo counts edges for it.
:::

## Setup

::: tip
Registering the plugin in `testo.php` is optional — you can enable coverage with CLI flags alone, without touching the config. See the [CLI activation](#cli-activation) section for how.
:::

Register <class>\Testo\Codecov\CodecovPlugin</class> in the `plugins` section of your configuration:

::: code-group
```php [Application level]
return new ApplicationConfig(
    src: ['src'],
    //...
    plugins: [
        new CodecovPlugin(
            level: CoverageLevel::Line,
            reports: [
                new CloverReport(__DIR__ . '/clover.xml', 'MyProject'),
                new CoberturaReport(__DIR__ . '/cobertura.xml'),
            ],
        ),
    ],
);
```
```php [Test Suite level]
return new ApplicationConfig(
    src: ['src'],
    suites: [
        new SuiteConfig(
            // ...
            plugins: [
                new CodecovPlugin(
                    reports: [
                        new CloverReport(__DIR__ . '/clover.xml', 'MyProject'),
                    ],
                ),
            ],
        ),
    ],
);
```
:::

At the application level, coverage is collected across all test suites. At the test suite level — only for that specific suite. Reports are generated after tests complete. Coverage is filtered to files matching the `src` parameter from <class>\Testo\Application\Config\ApplicationConfig</class>.

<signature h="3" name="new \Testo\Codecov\CodecovPlugin(CoverageLevel $level = CoverageLevel::Line, CoverageMode $collect = CoverageMode::IfAvailable, array $testTypes = [TestType::Test, TestType::TestInline], array $reports = [])">
<short>Configures code coverage collection: analysis depth, activation mode, and report formats.</short>
<param name="$level">Coverage analysis depth. Defaults to <enum>\Testo\Codecov\Config\CoverageLevel::Line</enum>.</param>
<param name="$collect">Default activation mode. CLI flags (`--coverage`, `--no-coverage`) take priority over this value.</param>
<param name="$testTypes">Test types to collect coverage for. Coverage collection adds overhead to each run, so benchmarks are excluded by default — otherwise performance measurements would be skewed. By default, coverage is collected only for regular tests and inline tests (<enum>\Testo\Core\Value\TestType::Test</enum>, <enum>\Testo\Core\Value\TestType::TestInline</enum>). An empty array means all types. Accepts <enum>\Testo\Core\Value\TestType</enum> cases or custom string identifiers.</param>
<param name="$reports">Report generators to run after all tests complete. Each element must implement the <class>\Testo\Codecov\Report\CoverageReport</class> interface.</param>
</signature>

<signature h="3" name="enum \Testo\Codecov\Config\CoverageLevel">
<short>Defines the depth of coverage analysis. Each successive level includes all data from the previous one.</short>
<description>
Each successive level increases analysis overhead. PCOV only supports `Line`; turbocov also supports `Branch` when its branch mode is on. When a deeper level is requested, the extension silently falls back to the deepest one it supports.

**Example.** Consider the following code:

```php
function greet(bool $loud, bool $formal): string
{
    $greeting = $formal ? 'Good day' : 'Hi';         // 2 branches
    return $loud ? strtoupper($greeting) : $greeting; // 2 branches
}
```

A test calling `greet(true, true)`:

- **Line** — 100%: both lines executed.
- **Branch** — 50%: 2 of 4 branches taken.
- **Path** — 25%: 1 of 4 paths followed (true+true, true+false, false+true, false+false).
</description>
<case name="Line">Which source lines were executed. Supported by every extension.</case>
<case name="Branch">Line + which branches (`if/else`, `switch`, `?:`, `??`) were taken. XDebug, and turbocov in branch mode (as blocks of code).</case>
<case name="Path">Branch + which complete execution paths through each function were followed. XDebug only.</case>
</signature>

<signature h="3" name="enum \Testo\Codecov\Config\CoverageMode">
<short>Controls whether coverage is collected.</short>
<description>
The default behavior is set by the `collect` parameter of the <class>\Testo\Codecov\CodecovPlugin</class> constructor, and CLI flags can override it at runtime. This means the plugin can safely remain in `testo.php` across all environments — on CI without a coverage extension, tests will run normally, just without reports.
</description>
<case name="IfAvailable">**Default.** Coverage is collected if an extension is available and configured, otherwise silently skipped.</case>
<case name="Always">Coverage is mandatory. If no extension is installed, tests will fail with a <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> exception. Set by the `--coverage` CLI flag.</case>
<case name="Never">Coverage is fully disabled, zero overhead. Set by the `--no-coverage` CLI flag.</case>
</signature>

::: question What happens if no coverage extension is installed?
It depends on the activation mode. By default, <enum>\Testo\Codecov\Config\CoverageMode::IfAvailable</enum> is used — the plugin silently skips coverage collection and tests run without it. If you run with the `--coverage` flag, the mode switches to <enum>\Testo\Codecov\Config\CoverageMode::Always</enum>, and tests will fail with a <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> exception.
:::

### Reports

All built-in report generators implement the <class>\Testo\Codecov\Report\CoverageReport</class> interface. You can implement it to add your own output format.

<signature h="4" name="new \Testo\Codecov\Report\CloverReport(string $outputPath, string $projectName = '')">
<short>Generates a Clover XML report.</short>
<description>
The format contains `<file>`, `<line>`, and `<metrics>` elements. With branch data, the `conditionals` and `coveredconditionals` metrics count branches, and lines with branch points get `type="cond"` with `truecount` and `falsecount`. The format has no place for paths.

Compatible with: Codecov.io, SonarQube, Atlassian Clover.
</description>
<param name="$outputPath">Absolute path to the output XML file.</param>
<param name="$projectName">Project name in the `<project>` element. Defaults to an empty string.</param>
<example>
```php
new CloverReport(__DIR__ . '/clover.xml', 'MyProject')
```
</example>
</signature>

<signature h="4" name="new \Testo\Codecov\Report\CoberturaReport(string $outputPath, string $sourceRoot = '')">
<short>Generates a Cobertura XML report.</short>
<description>
Files are grouped into `<package>` elements by directory, with relative paths from `sourceRoot`.

When branch data is available (<enum>\Testo\Codecov\Config\CoverageLevel::Branch</enum> or higher):

- `branch-rate`, `branches-covered`, `branches-valid` are populated at all levels (coverage, package, class).
- Lines with branch points get `branch="true"` and `condition-coverage="50% (1/2)"` attributes.

Without branch data, all branch attributes are `0`.

Compatible with: GitHub Actions, GitLab CI, Jenkins.
</description>
<param name="$outputPath">Absolute path to the output XML file.</param>
<param name="$sourceRoot">Source root for relative file paths. Defaults to `getcwd()`.</param>
<example>
```php
new CoberturaReport(__DIR__ . '/cobertura.xml')
```
</example>
</signature>

<signature h="4" name="new \Testo\Codecov\Report\PhpUnitXmlReport(string $outputDir)">
<short>Generates a PHPUnit Coverage XML report — a directory with an index and one file per source.</short>
<description>
The format matches the output of `phpunit --coverage-xml`. Its main use case is mutation testing: [Infection](https://infection.github.io/) reads this exact format to determine which tests cover each line, so it can run only the relevant subset for every mutation.

Output directory layout:

- `<outputDir>/index.xml` — overview with `<file href="...">` links to each source file.
- `<outputDir>/<relative path>/<basename>.xml` — per-source-file coverage with `<covered by="...">` elements, where `by` is the test method that executed the line.

Only line coverage is recorded; the format does not support branch or path data. The directory is created automatically if it does not exist.

Compatible with: Infection.
</description>
<param name="$outputDir">Absolute path to the directory where the report files will be written. Created automatically if missing.</param>
<example>
```php
new PhpUnitXmlReport(__DIR__ . '/coverage-xml')
```
</example>
</signature>

## CLI activation

The <plugin>Codecov</plugin> plugin is part of the default application plugin set in a "shadow" (inert) mode. Because of that, coverage can be enabled and its reports pointed at chosen paths **straight from the command line, without touching `testo.php`**. This is handy for CI, IDE plugins, and tools like [Infection](/docs/bridge/infection.md) that need a report at a known path.

### Flags

| Flag | Effect |
|------|--------|
| `--coverage` | Forces coverage collection (mode <enum>\Testo\Codecov\Config\CoverageMode::Always</enum>); fails with <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> (non-zero exit code) if no driver is available — even when no reports are requested. This makes a bare `vendor/bin/testo run --coverage` a handy CI check that a driver is available at all. |
| `--no-coverage` | Disables coverage entirely (mode <enum>\Testo\Codecov\Config\CoverageMode::Never</enum>). Highest priority. |
| `--coverage-clover=<file>` | Writes a Clover report (<class>\Testo\Codecov\Report\CloverReport</class>) to the given file. |
| `--coverage-cobertura=<file>` | Writes a Cobertura report (<class>\Testo\Codecov\Report\CoberturaReport</class>) to the given file. |
| `--coverage-xml=<dir>` | Writes a PHPUnit Coverage XML report (<class>\Testo\Codecov\Report\PhpUnitXmlReport</class>) to the given directory — the format Infection consumes. |

```bash
# Enable coverage and produce a Clover report — without a single line in testo.php
vendor/bin/testo run --coverage-clover=runtime/clover.xml

# Several reports at once
vendor/bin/testo run \
    --coverage-clover=runtime/clover.xml \
    --coverage-cobertura=runtime/cobertura.xml \
    --coverage-xml=runtime/coverage-xml
```

### Soft activation

Specifying a report path (`--coverage-clover`, `--coverage-cobertura`, `--coverage-xml`) by itself enables coverage in <enum>\Testo\Codecov\Config\CoverageMode::IfAvailable</enum> mode: if a driver (turbocov, PCOV or XDebug) is present, the report is written; if not, the run silently proceeds without it. `--no-coverage` always wins and disables coverage, ignoring any report paths.

### Working alongside a plugin from `testo.php`

If `testo.php` already registers its own <class>\Testo\Codecov\CodecovPlugin</class>, the flag-driven reports do not conflict with it — they are **merged** into a single coverage collection:

- coverage is collected **once** — no double overhead, no repeated driver-filter initialization;
- the resulting analysis level is the deepest one requested, and test types are unioned;
- **all** reports are generated — both those declared in `testo.php` and those passed via flags.

So an IDE plugin or Infection can run Testo with their own paths in parallel with whatever the user configured, without breaking anything.

## Coverage Control

The `src` parameter in the <class>\Testo\Application\Config\ApplicationConfig</class> configuration defines the global set of files included in coverage. The <attr>\Testo\Codecov\Covers</attr> and <attr>\Testo\Codecov\CoversNothing</attr> attributes allow fine-grained control over coverage for individual tests.

### Global Filter

Includes and excludes are supported via <class>\Testo\Application\Config\FinderConfig</class>:

```php
return new ApplicationConfig(
    src: new FinderConfig(
        include: ['src'],
        exclude: ['src/Generated'],
    ),
    // ...
);
```

::: tip
Include only the directories you need in `src` to filter out unnecessary files before they are even loaded. This gives the best performance.
:::

<signature h="3" name="#[\Testo\Codecov\Covers(string $classOrFunction, ?string $method = null)]">
<short>Restricts which source code this test is credited with.</short>
<description>
The test is credited only with lines belonging to the specified classes, traits, enums, methods, or functions. Whatever else it executed stays in the report as uncovered, unless another test covers it — a narrow <attr>\Testo\Codecov\Covers</attr> never hides code from the total. The attribute is repeatable: multiple <attr>\Testo\Codecov\Covers</attr> on the same test are combined.

When placed on a class, applies to all tests within it.
</description>
<param name="$classOrFunction">Fully qualified class, trait, enum (`UserService::class`, `Cacheable::class`, `OrderStatus::class`), or function name (`'App\Helpers\format_name'`).</param>
<param name="$method">Method name within the class, trait, or enum. When specified, the test is credited only with lines of that method, not the entire entity.</param>
<example>
Coverage for a class, trait, or enum — all executable lines:

```php
#[Covers(UserService::class)]
public function testCreateUser(): void { ... }

#[Covers(Cacheable::class)]
public function testCacheableBehavior(): void { ... }

#[Covers(OrderStatus::class)]
public function testOrderStatusTransitions(): void { ... }
```
</example>
<example>
Coverage for a specific method — works with classes, traits, and enums:

```php
#[Covers(UserService::class, 'create')]
public function testCreateUser(): void { ... }

#[Covers(Cacheable::class, 'invalidate')]
public function testCacheInvalidation(): void { ... }

#[Covers(OrderStatus::class, 'canTransitionTo')]
public function testStatusTransition(): void { ... }
```
</example>
<example>
Multiple targets — coverage is combined:

```php
#[Covers(UserService::class)]
#[Covers(UserRepository::class, 'findById')]
public function testCreateUser(): void { ... }
```
</example>
</signature>

<signature h="3" name="#[\Testo\Codecov\CoversNothing]">
<short>Excludes a test from coverage statistics.</short>
<description>
The test runs as usual, but the coverage driver is not started — zero overhead, no data is collected or included in reports. Useful for smoke tests and integration checks that touch a lot of code but shouldn't skew your coverage picture.

When placed on a class, applies to all tests within it.
</description>
<example>
```php
#[CoversNothing]
public function smokeTest(): void
{
    // Test runs, but coverage is not collected
    $response = $this->app->get('/health');
    Assert::same($response->statusCode, 200);
}
```
</example>
</signature>

### Attribute Priority

Coverage attributes are resolved layer by layer: the method is checked first, then the class. If the method has any coverage attribute, class-level attributes are ignored entirely. This allows overriding behavior in subclasses:

```php
#[CoversNothing]
abstract class BaseIntegrationTest
{
    // By default, all tests in subclasses skip coverage
}

#[Covers(PaymentService::class)]
final class PaymentServiceTest extends BaseIntegrationTest
{
    // This subclass overrides the behavior — coverage is collected
    public function testCharge(): void { ... }
}
```

::: warning
Using <attr>\Testo\Codecov\Covers</attr> and <attr>\Testo\Codecov\CoversNothing</attr> on the **same level** is an error. Testo will throw an exception identifying the conflicting test. Different levels (e.g., <attr>\Testo\Codecov\CoversNothing</attr> on the parent class and <attr>\Testo\Codecov\Covers</attr> on the child) are valid.
:::

### Excluding Code

Some code is unreachable from tests on purpose: a defensive guard, a branch for another platform, a debug helper. Mark it with the `@codeCoverageIgnore` annotation, and it leaves the reports altogether instead of counting as uncovered:

- `// @codeCoverageIgnore` excludes the line it sits on. The comment must hold nothing else — `// @codeCoverageIgnore because…` excludes nothing.
- `// @codeCoverageIgnoreStart` and `// @codeCoverageIgnoreEnd` exclude every line between them, inclusive. A `Start` without a matching `End` excludes nothing.
- `@codeCoverageIgnore` anywhere in the docblock of a class, trait, enum, function, or method excludes the whole declaration.

```php
if ($handle === false) {
    exit(1); // @codeCoverageIgnore
}

// @codeCoverageIgnoreStart
if (\PHP_OS_FAMILY === 'Windows') {
    $path = \strtolower($path);
}
// @codeCoverageIgnoreEnd

/**
 * @codeCoverageIgnore
 */
public function debugDump(): void { ... }
```

The annotations apply to files no test loaded as well.

### Metadata

Coverage data for each test is attached to the <class>\Testo\Core\Context\TestResult</class> metadata under the <class>\Testo\Codecov\Result\CoverageResult</class> key:

```php
use Testo\Codecov\Result\CoverageResult;

$coverage = $testResult->getAttribute(CoverageResult::class);
// CoverageResult|null
```

This allows you to implement custom logic based on coverage data before results are reflected in the reports.
