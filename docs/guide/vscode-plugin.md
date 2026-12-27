---
outline: [2, 3]
faqLevel: false
llms_description: "How to run, debug and measure Testo tests in VS Code with the Testo PHP extension: installation, running tests from the gutter, the Testing view and code lenses, the Testo sidebar with status counters and test output, Xdebug debugging, coverage with Xdebug, PCOV or Turbocov, mutation testing with Infection and its setup checks, run history, settings, run presets and PHP in Docker"
---

# VS Code Extension

Testo has an official extension for Visual Studio Code. It runs your tests right from the editor and shows what Testo knows about them: every status, the output of each test, the coverage in the gutter, and the mutants in your code. The extension follows the [plugin for PhpStorm](./ide-plugin.md) as closely as VS Code allows, so if you know one, you will find your way around the other.

<VsCodePlugin />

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
- **From the code lenses.** **Run group** stands above each <attr>\Testo\Filter\Group</attr>, **Run suite** above each <class>\Testo\Application\Config\SuiteConfig</class>, and **Run all** above the <class>\Testo\Application\Config\ApplicationConfig</class> of the config file.
- **From the Run and Debug view.** Launch configurations of type `testo` run all tests, the current file, or the test under the cursor. F5 debugs them.

The test tree follows your edits as you type. It knows the rules of Testo: <attr>\Testo\Test</attr>, test classes, <attr>\Testo\Inline\TestInline</attr>, <attr>\Testo\Bench</attr>, naming conventions, inherited tests, and data providers.

When a test fails, the editor shows Testo's message, the diff of the expected and actual values, and the line of the failed assertion.

## The Testo Sidebar {#testo-sidebar}

The **Testing** view of VS Code knows only four outcomes of a test. Testo tells apart more, so the extension adds a sidebar of its own. Its **Tests** view shows the latest run the way PhpStorm does: a toolbar, a counter for each status, and the tree of tests with their durations. The **Testo** panel at the bottom shows the output of the test selected in the tree.

<VsTests />

A counter works as a filter: click it, and only the tests with that status stay in the tree. The statuses themselves are described on the [IDE plugin](./ide-plugin.md#statuses) page.

**Run All Tests** and **Rerun** in the toolbar have an arrow that starts the same run in another mode: with the debugger, with coverage, or with mutation testing. A right click on a test in the tree does the same for that test alone.

::: question How do the statuses of Testo map to the Testing view?
| Testo | Testing view |
|---|---|
| passed | passed |
| flaky, risky | passed, the status is written to the output of the test |
| skipped, cancelled | skipped |
| failed | failed |
| error, aborted | errored |
:::

## Debugging {#debugging}

**Debug** runs the same tests under Xdebug and stops at your breakpoints, both in tests and in the code under test. You don't need a `launch.json`: the extension starts its own debug session and closes it when the run ends.

It needs Xdebug 3 in the PHP that runs the tests and the [PHP Debug](https://marketplace.visualstudio.com/items?itemName=xdebug.php-debug) extension. Before the run, the extension checks both and names what is missing.

## Coverage {#coverage}

**Run with Coverage** collects the coverage along with the tests. It fills the **Test Coverage** view of VS Code and marks the covered lines in the gutter. With Xdebug, the branches are marked too.

<VsCoverage />

The engine is chosen in the settings: Xdebug, PCOV, or Turbocov. Before the run, the extension checks that the engine is loaded, and if a run produces no coverage, it explains why.

After a coverage run, an **N covering tests** lens appears above each covered method. Click it to run those tests or to open one of them.

## Mutation Testing {#mutation-testing}

Coverage tells which code the tests execute, but not whether they check it. [Infection](../bridge/infection.md) finds that out: it makes [small changes to the code](../theory/mutation-testing.md) and looks whether the tests notice.

### Setup {#mutation-setup}

Mutation testing needs a few things besides Testo. As long as no mutation run is shown, the **Mutations** view checks them one by one and offers a fix for each missing piece:

- **Coverage driver.** The engine from the settings must be loaded in PHP. **How to install** opens the instructions.
- **Infection** and **the Testo adapter** `testo/bridge-infection`. **Install Infection** installs both with Composer in a terminal, after you confirm the command.
- **Infection config.** **Create infection.json5** writes the config with the source folders taken from the `autoload` section of `composer.json`.
- **A run ready to mutate.** Infection takes the coverage and the test results from a finished run where all tests passed. **Run All Tests with Mutation** makes one.

<VsMutationSetup />

The list checks itself again whenever a fix finishes, the files change, or a run ends.

### The Mutations View {#mutations-view}

**Run with Mutation** runs the tests with coverage and starts Infection once all of them pass. The **Mutations** view groups the mutants by file, mutator, or status, and shows the MSI: the share of mutants your tests caught. Select a mutant, and the **Mutant Diff** view below shows what it changed in the code, as a unified diff or side by side.

<VsMutations />

**Show Only Escaped** leaves only the changes your tests did not notice. In the editor, each line with a mutant gets an icon in the gutter, and the escaped code is underlined.

::: question What can I do with a single mutant?
- **Rerun Mutants** checks it again, for example once you have made a test stricter.
- **Run Covering Tests** runs the tests that reach its line.
- **Apply Mutation** writes the change into the file, and **Revert Mutation** takes it out again.
- **Ignore This Statement** leaves the statement out of mutation testing with an `@infection-ignore-all` comment.
:::

::: question Can I mutate a single file?
Yes. **Mutate This File** and **Mutate This Folder** in the context menu of the editor and the Explorer start Infection on the latest coverage run, narrowed to that file or folder. The items appear only where that run covered code.
:::

## Run History {#run-history}

The **History** view of the Testo sidebar keeps your latest runs. **Replay** shows an earlier run in the **Tests** view just as it was, without running anything. **Repeat Run** starts it anew.

<VsHistory />

A run can be locked so that it is never deleted, or exported to a file for a colleague to import. A **Show history** lens above a test lists the runs that hold it.

## Settings {#settings}

The **Settings** section of the Testo sidebar edits the main options without touching JSON: the PHP interpreter, the config file, the coverage engine and level, the code lenses, and the test filters.

<VsSettings />

The **Preset** list picks a run preset of the folder. These are the run configurations PhpStorm keeps in `.run.xml` files, so a team that commits them shares the same runs in both IDEs. You can edit, save, and create presets right in VS Code. **Testo: Edit Run Configurations** opens a form with every option of a run.

The settings you are most likely to touch:

| Setting | What it is for |
|---|---|
| `testo.php` | The PHP interpreter, when the detected one is not the one you need. |
| `testo.config` | A config file other than `testo.php`. |
| `testo.commandPrefix`, `testo.pathMappings` | PHP in Docker: the command that reaches the container, and where the project is mounted in it. |
| `testo.coverage.engine` | `xdebug`, `pcov`, `turbocov`, or `none`. |

The full list is in the [settings reference](https://github.com/php-testo/vscode-plugin/blob/1.x/docs/settings.md) of the extension.
