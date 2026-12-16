---
llms: false
---

# IDE Plugin

Testo has an official plugin for PhpStorm, IntelliJ IDEA Ultimate, and OpenIDE. It runs your tests right from the editor and shows everything Testo knows about them: results, coverage, benchmarks, and mutants.

<JetBrainsPlugin />
<OpenIdePlugin />

The pictures on this page are live: hover over a button to see what it does.

## Running Tests

The results of every run open in the **Run** panel. On the left is the tree of tests, on the right is the output of what you select in it: a single test, a class, or the whole run. The counters above the tree show how many tests ended with each status, and they work as filters: click <IdeButton icon="flaky">1 flaky</IdeButton>, and only the test that passed on its second attempt stays in the tree and in the output.

<IdeRun />

The first counter is the result of the whole run. A green check <IdeButton icon="success" /> means that no test failed, and a red cross <IdeButton icon="failure" /> means that some did. If you stop the run with <IdeButton icon="stop" />, the icon turns grey: it is a check <IdeButton icon="successCancelled" /> when the tests that finished have passed, and a cross <IdeButton icon="failureCancelled" /> when one of them had already failed. Hover over this counter to see how many assertions the tests made.

The last item is the time of the run <IdeButton icon="history">0.91 sec</IdeButton>. Its hint shows where the time went: preparation before the first test (**Startup**), the tests themselves (**Tests**), and the final work such as building reports (**Post-processing**). The **Tests, summed** line adds up the durations of the individual tests. When tests run concurrently, this sum is larger than **Tests**, and the plugin shows the gain in the **Concurrency boost** line.

### Run Modes

The arrow next to the run button <IdeButton icon="run" menu /> starts the same tests in another mode: with the debugger <IdeButton icon="debug" tint="run" />, with coverage <IdeButton icon="run-coverage" />, or with mutation testing <IdeButton icon="mutation-run" />. The last mode is described [below](#starting-mutation-testing).

### Run History

Testo keeps each run in full: the tree, the output, and all the reports. Open <IdeButton icon="history" /> **Test History** and choose an earlier run. It opens in a new tab and looks exactly as it did when it finished, so you can compare it with the current one without rerunning anything. The same menu sets how many of the latest runs to keep.

The next button, <IdeButton icon="kind-run" /> **Replay**, is about the current run. You can lock the run so that it is never deleted, or export it to a file. A colleague can import this file and see the same run in their own IDE.

## Statuses and Channels

A test can end in more ways than just passing or failing. For example, Testo tells a broken assertion <IdeButton icon="failed">failed</IdeButton> from an unexpected exception <IdeButton icon="error">error</IdeButton>, and it marks a test that checked nothing as <IdeButton icon="risky">risky</IdeButton>. The picture has two runs open. In the **Success** tab no test spoils the overall result: <IdeButton icon="risky">risky</IdeButton>, <IdeButton icon="flaky">flaky</IdeButton>, and <IdeButton icon="skipped">skipped</IdeButton> only ask for your attention. The run in the **Failed** tab did not succeed because of <IdeButton icon="failed">failed</IdeButton>, <IdeButton icon="error">error</IdeButton>, and <IdeButton icon="aborted">aborted</IdeButton>. It also has a stopped test <IdeButton icon="cancelled">cancelled</IdeButton>, but just like a skipped one, it does not fail the run on its own.

Click a counter to see what a test with that status looks like.

<IdeStatuses />

The output of a test is split into channels, and each channel has its own tab. Assertions, repeated attempts, and printed text don't mix with each other, and the <IdeButton icon="show">All</IdeButton> tab shows them together. While all tests are selected, the tabs hold the messages of the whole run, and **All** lists them in the order they appeared. Choose a status, and only the channels and messages of the tests with that status remain.

The <IdeButton icon="console">Output</IdeButton> tab holds everything that belongs to no channel, first of all the error a test failed with. In a shared console it is usually hard to tell which test wrote what, so here the output of each test starts with the Testo icon and the name of the test. Click the name, and the test gets selected in the tree.

Messages below the `info` level are hidden by default. To see them, change the level in the <IdeButton menu>info +</IdeButton> list on the right.

A channel gets its tab only when something was written to it. For example, you see <IdeButton channel="Stdout" /> when a test prints text with `echo` or `print`: Testo captures the output buffer and shows which test printed it.

Your own code can add channels too. In this example, a logger connected to Cycle ORM writes the queries to the <IdeButton channel="Query.sql" /> channel, so next to the result of a test you see everything it sent to the database. The name of the channel ends with `.sql`, and the plugin highlights its content as SQL. Any other extension your IDE knows works the same way. For example, the <IdeButton channel="Server.log" /> channel in the **Failed** tab has its dates, levels, and values highlighted, so the `WARN` with the cause of the error is easy to spot among the records of the server.

The <IdeButton icon="report" menu>HTML report</IdeButton> button opens the report of the run. Its icon turns blue <IdeButton icon="report" tint="icon-accent" /> once the report is ready. You don't have to wait for that: click the button while the tests are running, the icon turns green <IdeButton icon="report" tint="passed" />, and the report opens by itself when the run finishes.

## Coverage

The **Coverage** panel shows how well the tests cover each file and folder: files, lines, branches, and the number of tests that reach the code. The badges on the right name the loaded reports, because each report brings its own data. For example, the **Tests** column needs `coverage-xml`.

<IdeCoverage />

To work with a single file or folder, select it in the table. Then <IdeButton icon="run-coverage" /> runs only the tests that cover it, and <IdeButton icon="mutation-run" /> mutates only its code.

Once mutation testing is over, the table gets an **MSI** column: the share of mutants your tests caught. Compare it with **Lines**. Every line of `Discount.php` is covered, yet half of its mutants escaped. The tests execute this code but don't check its result well enough.

## Mutation Testing

The **Mutations** panel shows the progress of [Infection](../bridge/infection.md) while it is still running. The mutants are grouped by file, and each one gets its status as soon as the tests have checked it. You can look into the first escaped mutant while the rest are still being checked.

<IdeMutations />

When the run is over, leave only the escaped mutants in the tree with <IdeButton icon="failed" /> **Show Only Escaped**: these are the changes in the code that your tests did not notice.

If you added an assertion to an existing test, click <IdeButton icon="rerun-failed" /> **Rerun Escaped Mutants**: the plugin reruns just the escaped mutants instead of the whole project. If you wrote a new test, run the tests with coverage again. The old reports don't have this test, so Infection will not know about it.

### Starting Mutation Testing

To know which tests to check each mutant with, Infection needs a coverage report and a report with the test results. The plugin takes both from a run of Testo, so there are several ways to start:

- **Together with the tests.** Choose <IdeButton icon="mutation-run" /> **Rerun with Mutation**. The plugin runs the tests with coverage and starts Infection by itself once all of them have passed.
- **After the tests.** If you have already run the tests with coverage <IdeButton icon="run-coverage" />, you don't need to repeat them. Click <IdeButton icon="mutation" menu /> in the **Mutation** group of the **Run** panel, and Infection takes the reports of that run.
- **For a single file or folder.** Click <IdeButton icon="mutation-run" /> in the **Coverage** panel, or choose **Mutate** in the context menu of a file. This also uses the coverage you already have.

The arrow next to the button in the **Mutation** group opens the options of Infection. They let you choose what to mutate: the files this run covered, only the lines changed in git, or everything `infection.json5` names. The number of threads is set there too.

::: info When the button is disabled
All tests of the run have to pass. If a test fails even without mutations, Infection takes that for a caught mutant, and the result is wrong. The `coverage-xml` and JUnit reports are needed as well. The plugin collects them by default, so check that they are not turned off in the run configuration. Infection itself is installed separately, see the [Infection](../bridge/infection.md) page.
:::
