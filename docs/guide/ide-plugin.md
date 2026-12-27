---
outline: [2, 3]
faqLevel: false
llms: false
---

# IDE Plugin

Testo has an official plugin for PhpStorm, IntelliJ IDEA Ultimate, and OpenIDE. It runs your tests right from the editor and shows everything Testo knows about them: results, coverage, benchmarks, and mutants. VS Code has a [separate extension](./vscode-plugin.md); this page is about the plugin for PhpStorm, IntelliJ IDEA, and OpenIDE.

<JetBrainsPlugin />
<OpenIdePlugin />
<VsCodePlugin />

The pictures on this page are live: hover over a button to see what it does. If you would rather try the plugin in action, take the interactive tour. It opens a whole IDE window and leads you from the first run to mutation testing.

<IdeTourCard />

## Running Tests {#running-tests}

There are several ways to run the tests:

- **From the project tree.** Choose **Run 'testo.php'** in the context menu of `testo.php`, and all the tests of its configuration run.
- **From the run widget.** The <IdeButton icon="run" /> button at the top right of the IDE runs the selected configuration.
- **From the configuration.** In `testo.php`, the <IdeButton icon="run" /> icon in the gutter stands by `<?php`, `ApplicationConfig`, and `SuiteConfig`.
- **From a test.** The <IdeButton icon="run" /> icon in the gutter next to a test class or a single test runs only that class or test. A folder with tests runs the same way with **Run** in its context menu.

The results open in the **Run** panel, laid out the way you are used to: the tree of tests on the left, and on the right the output of whatever you select in it, be it a single test, a class, or the whole run.

<IdeRun />

The first item above the tree is the result of the whole run, and the last one is its time. Hover over them to see how many assertions the tests made and where the time went.

::: question What do the colors of the result mean, and what is the time made of?
A green check <IdeButton icon="success" /> means that no test failed, and a red cross <IdeButton icon="failure" /> means that some did. If you stop the run with <IdeButton icon="stop" />, the icon turns grey: it is a check <IdeButton icon="successCancelled" /> when the tests that finished have passed, and a cross <IdeButton icon="failureCancelled" /> when one of them had already failed.

The time of the run <IdeButton icon="history">0.91 sec</IdeButton> is split into the preparation before the first test (**Startup**), the tests themselves (**Tests**), and the final work such as building reports (**Post-processing**). The **Tests, summed** line adds up the durations of the individual tests. When tests run concurrently, this sum is larger than **Tests**, and the plugin shows the gain in the **Concurrency boost** line.
:::

## Statuses {#statuses}

In old frameworks a test ends in one of three ways: it passes, fails, or is skipped. Testo tells apart more. For example, it tells a broken assertion <IdeButton icon="failed">failed</IdeButton> from an unexpected exception <IdeButton icon="error">error</IdeButton>, and it marks a test that checked nothing as <IdeButton icon="risky">risky</IdeButton>.

Each status the run has gets a counter above the tree. The counter works as a filter: click <IdeButton icon="flaky">1 flaky</IdeButton>, and only the test that passed on its second attempt stays in the tree and in the output. The picture below has two runs open, one that succeeded and one that did not. Click a counter to see what a test with that status looks like.

<IdeStatuses />

::: question What statuses can a test have?
The **Verdict** column shows how a status affects the result of the run: it either fails the run <IdeButton icon="failure" plain /> or does not <IdeButton icon="success" plain />.

| Status | Verdict | Meaning |
|---|:---:|---|
| <IdeButton icon="passed">passed</IdeButton> | <IdeButton icon="success" plain /> | Every assertion held. |
| <IdeButton icon="risky">risky</IdeButton> | <IdeButton icon="success" plain /> | The test finished but looks suspicious, for example it checked nothing. |
| <IdeButton icon="flaky">flaky</IdeButton> | <IdeButton icon="success" plain /> | The test passed, but not on the first attempt. A test gets this status through the repeats of the <plugin>Retry</plugin> plugin. |
| <IdeButton icon="skipped">skipped</IdeButton> | <IdeButton icon="success" plain /> | The test was not run. The <plugin>Skip</plugin> plugin skips tests. |
| <IdeButton icon="cancelled">cancelled</IdeButton> | <IdeButton icon="success" plain /> | The test was stopped before it finished. |
| <IdeButton icon="failed">failed</IdeButton> | <IdeButton icon="failure" plain /> | An assertion or an expectation did not hold. |
| <IdeButton icon="error">error</IdeButton> | <IdeButton icon="failure" plain /> | The test threw an exception it did not expect. |
| <IdeButton icon="aborted">aborted</IdeButton> | <IdeButton icon="failure" plain /> | The test was broken not by its own code but by its infrastructure. |
:::

## Test Output {#test-output}

The output to the right of the tree is laid out in tabs. The main one, <IdeButton icon="console">Output</IdeButton>, shows what matters most: the reason a test failed and other messages you should not miss. If a test has metadata, a **Metadata** tab appears next to it. And if a test prints something with `echo` or `print`, that text goes to the <IdeButton channel="Stdout" /> tab.

The other tabs show [channels](./messages.md). A test, your code, and the plugins of Testo write to a channel the same way they write to a PSR-3 logger. For example, the <plugin>Retry</plugin> plugin explains in the <IdeButton channel="Retry" /> channel why each new attempt was needed, and in the example above a logger connected to Cycle ORM writes the queries to <IdeButton channel="Query.sql" />. A channel gets its tab only when something was written to it, and the <IdeButton icon="show">All</IdeButton> tab gathers the messages of all tabs in the order they appeared.

While all tests are selected, the tabs hold the output of the whole run. Select a test in the tree or a status in the counters, and only the output of those tests remains.

Messages in channels have the PSR-3 levels, from `emergency` to `debug`. Messages below the `info` level are hidden by default. To see them, change the level in the <IdeButton menu>info +</IdeButton> list on the right.

::: question What goes to the Stdout tab?
Everything a test writes to the PHP output buffer: `echo`, `print`, `printf`, `var_dump`, and `print_r` or `var_export` without returning the value. Testo captures this text and shows which test printed it.

Writing straight to a stream, such as `fwrite(STDOUT, …)` or `fwrite(STDERR, …)`, bypasses the buffer, and that text does not reach the tab. If you need it in the report, write it to a channel.
:::

::: question What else can the tabs do?
- In the **Output** tab, the output of each test starts with the Testo icon and the name of the test. Click the name, and the test gets selected in the tree.
- The extension in the name of a channel turns on the same highlighting as in the editor. This is why <IdeButton channel="Query.sql" /> is highlighted as SQL, and the <IdeButton channel="Server.log" /> channel in the **Failed** tab has its dates, levels, and values highlighted, so the `WARN` with the cause of the error is easy to spot among the records of the server.
- If a test was retried, the tabs keep the output of only the attempt whose result counts. The other attempts don't clutter the output, and the **Retry** channel tells why they were needed.
:::

## The HTML Report of Testo {#html-report}

By default Testo puts everything it knows about each run into a single HTML file. You need neither the IDE nor the project to view it, so it is easy to send to a colleague or keep in CI. The <IdeButton icon="report" menu>HTML report</IdeButton> button in the **Run** panel opens it, next to the coverage button.

<IdeReports part="reports" />

Below is the report of the Testo sandbox: its tests cover every status, data sets, retries, and concurrent runs. Switch the tabs and click the tests to see what is inside.

<IdeHtmlReport />

Without the IDE, the `--log-html=report.html` option creates the same report.

::: question What do the tabs of the report show?
- **Overview** sums up the run: how many tests got each status, where the time went, and which tests are the slowest.
- **Tests** opens every test with its error, stack trace, compared values, and output. The data sets of a test are listed here too, as well as all its attempts if it ran several times.
- **Channels** gathers the output of all tests by channel. Every message names the test that wrote it.
- **Timeline** shows when each test ran. Where the bars overlap, the tests ran at the same time, like the five tests of `AsyncTest` in this example.
- **Benches** gathers all the benchmarks of the run in one place. Each has a table of its cases: the mean and median time, the spread, and how far behind the fastest case it is. If something is off with the measurements, a warning is shown next to it.
- **Environment** tells where and how the tests ran: the versions of PHP and Testo, the OS, the CPU, the working directory, and the PHP extensions with their versions, such as Xdebug. It also lists the config file, the suites, and the options of the run. Environment variables never get into the report, so you can send it to a colleague without leaking tokens.
:::

::: question When does the report open?
The icon of the button turns blue <IdeButton icon="report" tint="icon-accent" /> once the report is ready. You don't have to wait for that: click the button while the tests are running, the icon turns green <IdeButton icon="report" tint="passed" />, and the report opens by itself when the run finishes.

The arrow next to the button lets you open the report in a tab of the IDE or in the browser. You can also make it open by itself: after this run, always in this project, or in every project.
:::

## Coverage {#coverage}

To see the coverage, click the arrow next to the run button <IdeButton icon="run" menu /> and choose <IdeButton icon="run-coverage" /> **Rerun with Coverage**. Along with the tests, the coverage reports chosen in the [run configuration](#run-configuration) are collected. The report formats are described on the page of the <plugin>Codecov</plugin> plugin. The plugin loads the reports and shows the coverage in the **Coverage** panel. It tells which share of lines and branches is covered in each file and folder, and how many tests reach that code.

<IdeCoverage />

A double click on a file opens it in the editor, where the bars next to the line numbers show which lines the tests ran. If you have closed the coverage, bring it back with the <IdeButton icon="coverage" menu>Coverage</IdeButton> button in the **Run** panel.

To work with a single file or folder, select it in the table. Then <IdeButton icon="run-coverage" /> runs only the tests that cover it, and <IdeButton icon="mutation-run" /> mutates only its code.

Once mutation testing is over, the table gets an **MSI** column: the share of mutants your tests caught. Compare it with **Lines**. Every line of `Discount.php` is covered, yet half of its mutants escaped. The tests execute this code but don't check its result well enough.

::: question What do the buttons of the Coverage panel do?
- <IdeButton icon="show" /> **Highlight Coverage in Editor** marks the covered and uncovered lines. Click a mark to see the tests that ran it.
- <IdeButton icon="gutter-coverage" /> **Show "Run Covering Tests" in the Gutter** puts an icon by the methods that runs their tests.
- <IdeButton icon="run-coverage" /> **Run Covering Tests** runs only the tests that cover the selected file or folder.
- <IdeButton icon="mutation-run" /> **Mutate** checks only the selected file or folder with mutations.
:::

::: question Where do the columns of the table come from?
Each coverage report brings its own data, so the badges on the right name the loaded reports. Any of them gives the coverage of lines, and the arrow next to the <IdeButton icon="coverage" menu>Coverage</IdeButton> button lists them. Uncheck one, and the table is rebuilt without it at once. For example, it loses the **Branches** column without **Cobertura**, and the **Tests** column without **XML coverage**.
:::

## Mutation Testing {#mutation-testing}

Coverage tells which code the tests execute, but not whether they check it. [Infection](../bridge/infection.md) finds that out: it makes [small changes to the code](../theory/mutation-testing.md) and looks whether the tests notice.

Infection starts from the **Mutation** group of the **Run** panel. The same group shows the progress and the result, the earlier runs, and the report.

<IdeReports part="mutation" />

### Starting Mutation Testing {#starting-mutation-testing}

To know which tests to check each mutant with, Infection needs a coverage report and a report with the test results. The plugin takes both from a run of Testo, so there are several ways to start:

- **Together with the tests.** Choose the <IdeButton icon="mutation-run" /> **Rerun with Mutation** mode in the same menu of the run button. The plugin runs the tests with coverage and starts Infection by itself once all of them have passed.
- **After the tests.** If you have already run the tests with coverage <IdeButton icon="run-coverage" />, you don't need to repeat them. Click <IdeButton icon="mutation-run" menu /> in the **Mutation** group of the **Run** panel, and Infection takes the reports of that run.
- **For a single file or folder.** Click <IdeButton icon="mutation-run" /> in the **Coverage** panel, or choose **Mutate** in the context menu of a file. This also uses the coverage you already have.

::: question How do I set up Infection?
The arrow next to the button in the **Mutation** group opens the options of Infection. They let you choose what to mutate: the files this run covered, only the lines changed in git, or everything `infection.json5` names. The number of threads is set there too.
:::

::: question Why is the mutation testing button disabled?
All tests of the run have to pass. If a test fails even without mutations, Infection takes that for a caught mutant, and the result is wrong. The `coverage-xml` and JUnit reports are needed as well. The plugin collects them by default, so check that they are not turned off in the [run configuration](#run-configuration). Infection itself is installed separately, see the [Infection](../bridge/infection.md) page.
:::

### The Mutations Panel {#mutations-panel}

The **Mutations** panel shows the progress of Infection while it is still running. The mutants are grouped by file, and each one gets its status as soon as the tests have checked it.

<IdeMutations />

::: question What statuses can a mutant have?
- <IdeButton icon="passed">Killed</IdeButton> The tests noticed the change.
- <IdeButton icon="failed">Escaped</IdeButton> The tests passed as if nothing had happened: this code needs a stricter check.
- <IdeButton icon="risky">Timed out</IdeButton> The change made the tests hang, and they were stopped. Such a mutant counts as caught.
:::

When the run is over, leave only the escaped mutants in the tree with <IdeButton icon="failed" /> **Show Only Escaped**: these are the changes in the code that your tests did not notice. A double click on a mutant opens its line in the editor, with the changed code underlined.

If you added an assertion to an existing test, click <IdeButton icon="rerun-failed" /> **Rerun Escaped Mutants**: the plugin reruns just the escaped mutants instead of the whole project. If you wrote a new test, run the tests with coverage again. The old reports don't have this test, so Infection will not know about it.

::: question What can I do with a single mutant?
The icon of a mutant in the gutter and a right click on a mutant in the panel open the same menu:

- <IdeButton icon="rerun" /> **Rerun These Mutants** checks only this one again, for example once you have made a test stricter.
- <IdeButton icon="edit" /> **Apply Mutation** makes the change in the code, so that you can look at it closely.
- <IdeButton icon="show-ignored" /> **Ignore This Statement** leaves the line out of mutation testing.
- **Tests** lists the tests that killed the mutant and those that cover its line.
:::

### The HTML Report of Infection {#infection-report}

Infection creates a report of its own after mutation testing. To open it, click <IdeButton icon="report" tint="icon-accent" /> in the **Mutations** panel or in the **Mutation** group of the **Run** panel. It is best read file by file: find a file with a low **Mutation Score** in the table, then open it and look at the escaped mutants right in the code. Try opening `Cart`, then `Discount.php`, and click a red dot.

<IdeMutationReport />

The red line is the original code, and the green one is what Infection replaced it with. The tests did not notice the difference, so this place lacks an assertion.

::: info The report of Infection needs the internet
The page loads its viewer script from a CDN, so it stays empty without a connection. The report of Testo does not depend on the network.
:::

## Run History {#run-history}

Testo keeps the latest runs in full: the tree of tests, the output of every channel, the HTML report, the coverage, and every mutation testing run made on it. Open <IdeButton icon="history" /> **Test History** and choose an earlier run. It opens in a new tab just as it was when it finished, without running anything again.

<IdeHistory />

The history of one test opens right from its code: in the editor, the declaration of a test has a **Show history** link next to it.

The <IdeButton icon="kind-run" /> **Replay** menu next to the history is about the run you are looking at. With it you can export the run to a file, and a colleague can import this file and see the same run in their own IDE.

::: question How long is a run kept?
The **Test History** menu sets how many of the latest runs to keep. The **Replay** menu changes that for a single run:

- **Keep** leaves the run to the common rules: in time, the limit of the history or its usual cleanup removes it.
- **Do Not Keep** takes the run out of the history at once. Its files are deleted from the disk as soon as you switch to another run.
- **Lock (Never Delete)** keeps the run for good. An imported run is locked the same way.

The **Show in Explorer** item of the same menu opens the folder of the run with its files and reports.
:::

## Run Configuration {#run-configuration}

Everything a run of Testo does is set in its run configuration. To open it, click <IdeButton icon="more" /> next to the run buttons at the top of the IDE and choose **Edit…**.

<IdeConfig />

The fields of the dialog become arguments of the Testo command line, and the note under each field names its argument. The button at the bottom starts the configuration in the mode of the run you are editing: **Run**, **Cover**, or **Mutate**.

::: question What does each section set?
- **Filter** picks the tests by their types, by suites, and by the groups of the <attr>\Testo\Filter\Group</attr> attributes. The **+** next to the groups lists the ones found in the project, and **Exclude groups** leaves groups out.
- **Reports** turns the HTML and JUnit reports on. They are kept in the run history along with the run.
- **Coverage** picks the engine (Xdebug, PCOV, or Turbocov), the level, and the coverage reports. The **auto** level leaves the choice to `testo.php`, or collects branches when Xdebug and Cobertura or Clover are on. The additional options go to coverage runs only, and by default they keep the benchmarks out.
- **Mutation Testing** sets up Infection: what to mutate, the git base to compare with, the threads, the flags, the mutators, and the static analysis. Its additional options go last and take precedence over the fields above.
:::

### Configurations in Git {#configurations-in-git}

Check **Store as project file**, and the configuration becomes a file of the project. It goes to the `.run` folder by default, and <IdeButton icon="settings" /> picks another one. Commit the file, and everyone who opens the project finds the ready configurations among their runs.
