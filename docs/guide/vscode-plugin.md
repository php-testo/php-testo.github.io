---
outline: [2, 3]
faqLevel: false
llms_description: "How to run, debug and measure Testo tests in VS Code with the Testo PHP extension: installation, running tests from the gutter, the Testing view and code lenses, editor help while writing tests and the config (templates, group name completion, links for FinderConfig, SuiteConfig and TestRectorFixtures paths, method completion and Go to Definition in #[Covers] and #[DataProvider]), the Testo sidebar with the eight Testo statuses, status counters as filters and test output split into channel tabs, the HTML reports of Testo and Infection, Xdebug debugging, coverage with Xdebug, PCOV or Turbocov, mutation testing with Infection, its setup checks, the Mutations, Mutation Runs and Mutant Diff views and Infection Options, run history, settings, run presets and PHP in Docker"
---

# VS Code Extension

Testo has an official extension for Visual Studio Code. It runs your tests right from the editor and shows what Testo knows about them: every status, the output of each test, the coverage in the gutter, and the mutants in your code. PhpStorm, IntelliJ IDEA, and OpenIDE have a [separate plugin](./ide-plugin.md); this page is about the extension for VS Code.

<VsCodePlugin />
<IdeTourCard vscode />

The pictures on this page are live: click the buttons, counters, and rows to see what they do.

## Getting Started {#getting-started}

1. Install **Testo PHP** from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Testo.testo-vscode) or [Open VSX](https://open-vsx.org/extension/Testo/testo-vscode). The same can be done from the terminal with `code --install-extension Testo.testo-vscode`.
2. Add Testo to the project: `composer require --dev testo/testo`. Version 0.10.40 or later is recommended.
3. Open the project and trust the workspace: running tests executes the project's code.

There is nothing to configure. The extension reads `testo.php`, finds the tests in the suite locations, and lists them in the **Testing** view.

::: question A test is missing from the Testing view. Why?
Open **View › Output** and choose **Testo** in the list. The log shows which config file was read, which suite locations were searched, and which tests were found in each file. It also names the files it could not read and those that lie outside every suite.
:::

## Running Tests {#running-tests}

There are several ways to run the tests:

- **From the editor.** Each test, class, and data set gets a run icon in the gutter.
- **From the Testing view.** Run everything, a file, a class, a method, a function, or one data set. Rerun the failed tests or stop the run at any moment.
- **From the Explorer.** **Run Testo Tests** in the context menu of a file or folder runs the tests inside it.
- **From the code lenses.** **Run group** stands above each <attr>\Testo\Filter\Group</attr>, **Run suite** above each <class>\Testo\Application\Config\SuiteConfig</class>, and **Run all** above the <class>\Testo\Application\Config\ApplicationConfig</class>. Every Testo config file gets **Run suite** and **Run all**, even one that `testo.php` does not reach, and they run with that file as `--config`.
- **From the Run and Debug view.** Launch configurations of type `testo` run all tests, the current file, or the test under the cursor. F5 debugs them.

The test tree follows your edits as you type. It knows the rules of Testo: <attr>\Testo\Test</attr>, test classes, <attr>\Testo\Inline\TestInline</attr>, <attr>\Testo\Bench</attr>, naming conventions, inherited tests, and data providers.

When a test fails, the editor shows Testo's message, the diff of the expected and actual values, and the line of the failed assertion.

## Writing Tests {#writing-tests}

The extension also helps while you write tests and the config:

- **Templates.** In a test class, completion offers `test`, `data`, and `bench`: a test method, a data provider, and a benchmark. **Testo: New Test…** in the context menu of a folder creates a test file, and **Testo: New Test for Class** creates a test for a class, with a test method for each public method you pick.
- **Groups.** Inside the string of <attr>\Testo\Filter\Group</attr>, completion offers the group names your tests already use.
- **Paths in the config.** The paths in <class>\Testo\Application\Config\FinderConfig</class> and in the locations of <class>\Testo\Application\Config\SuiteConfig</class> are links to their files and folders. Completion offers the folders, and a path that does not exist gets a warning. The fixture paths of <attr>\Testo\Bridge\Rector\Testing\TestRectorFixtures</attr> work the same way.
- **Methods in attributes.** Inside the method string of <attr>\Testo\Codecov\Covers</attr>, completion offers the methods of the named class. Inside <attr>\Testo\Data\DataProvider</attr>, including the one nested in <attr>\Testo\Data\DataCross</attr>, <attr>\Testo\Data\DataZip</attr>, or <attr>\Testo\Data\DataUnion</attr>, it offers the methods of the test class, or the public static methods of the class you name. Go to Definition on a method name opens the method.

## The Testo Sidebar {#testo-sidebar}

The **Testing** view of VS Code knows only four outcomes of a test. Testo tells apart more, so the extension adds a sidebar of its own <VsButton icon="testo:activity" plain />. Its **Tests** view shows the latest run: a toolbar, a counter for each status, and the tree of tests with their durations. The **Testo Channels** panel at the bottom shows the output of the test selected in the tree. When you start a run, both come forward without taking the keyboard focus.

<VsTests />

**Run All Tests** <VsButton icon="run-all" menu /> and **Rerun** <VsButton icon="debug-restart" menu /> in the toolbar have an arrow that starts the same run in another mode: with the debugger, with coverage, or with mutation testing. A right click on a test, a data set, a class, or a file in the tree reruns just that part, in any of these modes or with a named run configuration. The same menu jumps to its source and shows its output.

The first item of the tree is the result of the whole run. Hover over the total to see how many assertions the tests made, and over the time to see where it went: the preparation before the first test, the tests themselves, and the final work such as building reports. When tests run concurrently, the tooltip also shows the gain.

### Statuses {#statuses}

In old frameworks a test passes, fails, or is skipped. Testo tells apart more. For example, it tells a broken assertion from an unexpected exception, and it marks a test that checked nothing as risky.

Each status the run has gets a counter above the tree. A counter works as a filter: click it, and only the tests with that status stay in the tree and in the output. Click it again to bring back the whole tree.

::: question What statuses can a test have?
The **Fails the run** column shows whether a status makes the run fail.

| Status | Fails the run | Meaning |
|---|:---:|---|
| <VsButton icon="testo:passed" plain>passed</VsButton> | no | Every assertion held. |
| <VsButton icon="testo:risky" plain>risky</VsButton> | no | The test finished but looks suspicious, for example it checked nothing. |
| <VsButton icon="testo:flaky" plain>flaky</VsButton> | no | The test passed, but not on the first attempt. A test gets this status through the repeats of the <plugin>Retry</plugin> plugin. |
| <VsButton icon="testo:skipped" plain>skipped</VsButton> | no | The test was not run. The <plugin>Skip</plugin> plugin skips tests. |
| <VsButton icon="testo:cancelled" plain>cancelled</VsButton> | no | The run was stopped before the test finished. |
| <VsButton icon="testo:failed" plain>failed</VsButton> | yes | An assertion or an expectation did not hold. |
| <VsButton icon="testo:error" plain>error</VsButton> | yes | The test threw an exception it did not expect. |
| <VsButton icon="testo:aborted" plain>aborted</VsButton> | yes | The test was broken not by its own code: an interceptor of Testo failed, or the run ended before the test did, for example on a fatal error of PHP or an `exit()`. |
:::

::: question How do the statuses of Testo map to the Testing view?
| Testo | Testing view |
|---|---|
| passed | passed |
| flaky, risky | passed, the status is written to the output of the test |
| skipped, cancelled | skipped |
| failed | failed |
| error, aborted | errored |
:::

### Test Output {#test-output}

The **Testo Channels** panel lays the output out in tabs. The main one, **Output**, shows what matters most: the reason a test failed and the messages you should not miss. A stack trace there is folded, and a click on a `file.php:12` reference opens that line in the editor.

The other tabs show [channels](./messages.md). A test, your code, and the plugins of Testo write to a channel the same way they write to a PSR-3 logger. A channel gets its tab once something is written to it. Text a test prints with `echo` or `print` gets a tab of its own, and the **All** tab gathers the messages of all tabs in the order they appeared.

Select the whole run, a class, or a single test in the tree, and the tabs show only its output. Messages below the `info` level are hidden by default. The **info +** list on the right changes the level, and the extension keeps your choice in the `testo.console.minLogLevel` setting.

## The HTML Report of Testo {#html-report}

With Testo 0.10.41 or later, every run also writes the HTML report of Testo: one file with everything Testo knows about the run. It needs neither the IDE nor the project to open, so it is easy to send to a colleague or keep in CI. The report has an overview of the run, every test with its error and output, the channels, a timeline of concurrent tests, the benchmarks, and the environment of the run.

The button at the end of the summary row in the **Tests** view opens it. Its arrow chooses between a tab of VS Code and the browser, and also reveals the file or copies its path. **Testo: Open Report** opens the report of the latest run from the Command Palette.

Below is the report of the Testo sandbox: its tests cover every status, data sets, retries, and concurrent runs. Switch the tabs and click the tests to see what is inside.

<IdeHtmlReport bare />

::: question Can the report open by itself?
Yes. Click the button while the tests are still running: it turns green, and the report opens as soon as the run finishes. To open it after every run, set `testo.reports.autoOpen` to `tab` or `browser`. Otherwise a notification tells you when the report is ready.
:::

## Debugging {#debugging}

**Debug** <VsButton icon="debug-alt" /> runs the same tests under Xdebug and stops at your breakpoints, both in tests and in the code under test. You don't need a `launch.json`: the extension starts its own debug session and closes it when the run ends.

It needs Xdebug 3 in the PHP that runs the tests and the [PHP Debug](https://marketplace.visualstudio.com/items?itemName=xdebug.php-debug) extension. Before the run, the extension checks both and names what is missing.

## Coverage {#coverage}

**Run with Coverage** <VsButton icon="run-coverage" /> collects the coverage along with the tests. It fills the **Test Coverage** view of VS Code and marks the covered lines in the gutter.

<VsCoverage />

The engine is chosen in the settings: Xdebug, PCOV, or Turbocov. The level is set by `testo.coverage.level`: `line`, `branch`, or `path` (Testo 0.10.41 or later). Xdebug collects branches as edges, and Turbocov as blocks of code: at the `branch` level the extension turns on the branch mode of Turbocov by itself. PCOV collects lines only, and paths need Xdebug. The default `auto` level collects branches with Xdebug or Turbocov and a Cobertura or Clover report, and otherwise leaves the level to `testo.php`. How the engines and levels differ is explained on the <plugin>Codecov</plugin> page.

Before the run, the extension checks that the engine is loaded, and if a run produces no coverage, it explains why.

After a coverage run, an **N covering tests** lens appears above each covered method. Click it to run those tests or to open one of them.

## Mutation Testing {#mutation-testing}

Coverage tells which code the tests execute, but not whether they check it. [Infection](../bridge/infection.md) finds that out: it makes [small changes to the code](../theory/mutation-testing.md) and looks whether the tests notice.

### Setup {#mutation-setup}

Mutation testing needs a few things besides Testo. As long as no mutation run is shown, the **Mutations** view checks them one by one and offers a fix for each missing piece:

- **Coverage driver.** The engine from the settings must be loaded in PHP. **How to install** opens the instructions.
- **Infection** and **the Testo adapter** `testo/bridge-infection`. **Install Infection** <VsButton icon="cloud-download" /> installs both with Composer in a terminal, after you confirm the command.
- **Infection config.** **Create infection.json5** <VsButton icon="new-file" /> writes the config with the source folders taken from the `autoload` section of `composer.json`.
- **A run ready to mutate.** Infection takes the coverage and the test results from a finished run where all tests passed. **Run All Tests with Mutation** <VsButton icon="play" /> makes one.

<VsMutationSetup />

The list checks itself again whenever a fix finishes, the files change, or a run ends.

### The Mutations View {#mutations-view}

**Run with Mutation** <VsButton icon="beaker" /> runs the tests with coverage and starts Infection once all of them pass. The **Mutations** view <VsButton icon="testo:mutation" plain /> then comes forward with that run, without taking the keyboard focus. It groups the mutants by file, mutator, or status <VsButton icon="list-tree" menu />, and shows the MSI: the share of mutants your tests caught. Select a mutant, and the **Mutant Diff** view below shows what it changed in the code, as a unified diff <VsButton icon="list-flat" /> or side by side <VsButton icon="split-horizontal" />.

<VsMutations />

**Show Only Escaped** <VsButton icon="filter" /> leaves only the changes your tests did not notice. A click on a mutant selects it, and a double click or Enter opens its source with the cursor where the mutation starts.

In the editor, each line with a mutant gets an icon in the gutter, and the escaped code is underlined. Hover over the line to see its mutants, or right-click its number and choose **Mutants on This Line…** to rerun, apply, or ignore them.

The **Mutation Runs** view below lists the kept mutation runs, and a click shows one of them. A right click pins a run <VsButton icon="pin" />, opens its report, reruns its mutation testing <VsButton icon="debug-rerun" />, or selects its Testo run in the **History** view.

The **Infection Options** section above them edits what the next mutation run uses: what to mutate, the git base, the threads, and the flags of Infection. While a run preset is active, the section shows the options of the preset read-only.

<VsInfectionOptions />

Infection also writes an HTML report of its own. **Open Mutation Report** on a coverage or mutation run in the **Tests** or **History** view opens it, in a tab or in the browser, as `testo.reports.openIn` says. The report loads its viewer from a CDN, so it stays empty without the internet.

The report is best read file by file: find a file with a low **Mutation Score**, open it, and look at the escaped mutants right in the code. Try opening `Cart`, then `Discount.php`, and click a red dot.

<IdeMutationReport bare />

::: question What can I do with a single mutant?
- **Rerun Mutants** checks it again, for example once you have made a test stricter.
- **Run Covering Tests** runs the tests that reach its line.
- **Apply Mutation** <VsButton icon="check" /> writes the change into the file, and **Revert Mutation** <VsButton icon="discard" /> takes it out again.
- **Ignore This Statement** leaves the statement out of mutation testing with an `@infection-ignore-all` comment.
:::

::: question Can I mutate a single file?
Yes. **Mutate This File** and **Mutate This Folder** in the context menu of the editor and the Explorer start Infection on the latest coverage run, narrowed to that file or folder. The items appear only where that run covered code.
:::

## Run History {#run-history}

The **History** view of the Testo sidebar keeps your latest runs. **Replay** <VsButton icon="history" /> shows an earlier run in the **Tests** view just as it was, without running anything. **Repeat Run** <VsButton icon="debug-rerun" /> starts it anew, and **Rerun** in its menu starts it with the debugger, with coverage, or with mutation testing.

<VsHistory />

A run can be locked so that it is never deleted, or exported to a file <VsButton icon="export" /> for a colleague to import <VsButton icon="desktop-download" />. A **Show history** lens above a test lists the runs that hold it.

## Settings {#settings}

The **Settings** section of the Testo sidebar edits the main options without touching JSON: the PHP interpreter, the config file, the coverage engine and level, the code lenses, and the test filters.

<VsSettings />

The **Preset** list picks a run preset of the folder. A preset is a `.run.xml` file in the project: commit it, and the whole team gets the same runs. You can edit, save, and create presets right in the sidebar. **Testo: Edit Run Configurations** opens a form with every option of a run.

The **Filter** fields pick the tests by suites, types, and included or excluded groups. The fields suggest the suites, types, and groups of your project, and a picked suggestion is added at once. On **Default**, they set the filter of the folder, which applies when the whole folder runs and no preset is active.

If PHP runs in Docker, set `testo.commandPrefix` to the command that reaches the container and `testo.pathMappings` to where the project is mounted in it. Every setting is described in the [settings reference](https://github.com/php-testo/vscode-plugin/blob/1.x/docs/settings.md) of the extension.
