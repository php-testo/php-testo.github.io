---
llms: false
---

# IDE Plugin

Testo has an official plugin for PhpStorm, IntelliJ IDEA Ultimate, and OpenIDE. It runs your tests right from the editor and shows everything Testo knows about them: results, coverage, benchmarks, and mutants.

<JetBrainsPlugin />
<OpenIdePlugin />

The pictures on this page are live: hover over a button to see what it does.

## Running Tests

The results of every run open in the **Run** panel. On the left is the tree of tests, on the right is the output of what you select in it: a single test, a class, or the whole run. The counters above the tree show how many tests ended with each status, and they work as filters: click **1 flaky**, and only the test that passed on its second attempt stays in the tree and in the output.

<IdeRun />

The first counter is the result of the whole run. A green check means that no test failed, and a red cross means that some did. If you stop the run, the icon turns grey: it is a check when the tests that finished have passed, and a cross when one of them had already failed. Hover over this counter to see how many assertions the tests made.

The last item is the time of the run. Its hint shows where the time went: preparation before the first test (**Startup**), the tests themselves (**Tests**), and the final work such as building reports (**Post-processing**). The **Tests, summed** line adds up the durations of the individual tests. When tests run concurrently, this sum is larger than **Tests**, and the plugin shows the gain in the **Concurrency boost** line.

### Run Modes

The arrow next to the run button starts the same tests in another mode: with the debugger, with coverage, or with mutation testing. The last mode collects coverage first and starts Infection once all tests have passed.

### Run History

Testo keeps each run in full: the tree, the output, and all the reports. Open **Test History** (the clock button) and choose an earlier run. It opens in a new tab and looks exactly as it did when it finished, so you can compare it with the current one without rerunning anything. The same menu sets how many of the latest runs to keep.

The next button is about the current run. You can lock the run so that it is never deleted, or export it to a file. A colleague can import this file and see the same run in their own IDE.

## Statuses and Channels

A test can end in more ways than just passing or failing. For example, Testo tells a broken assertion (**failed**) from an unexpected exception (**error**), and it marks a test that checked nothing as **risky**. The picture has two runs open. In the **Success** tab no test spoils the overall result: **risky**, **flaky**, and **skipped** only ask for your attention. The run in the **Failed** tab did not succeed because of **failed**, **error**, and **aborted**. It also has a stopped test (**cancelled**), but just like a skipped one, it does not fail the run on its own.

Click a counter to see what a test with that status looks like.

<IdeStatuses />

The output of a test is split into channels, and each channel has its own tab. Assertions, repeated attempts, and printed text don't mix with each other, and the **All** tab shows them together. While all tests are selected, the tabs hold the messages of the whole run, and **All** lists them in the order they appeared. Choose a status, and only the channels and messages of the tests with that status remain.

Messages below the `info` level are hidden by default. To see them, change the level in the list on the right.

Your own code can add channels too. In this example, a logger connected to Cycle ORM writes the queries to the `Query.sql` channel, so next to the result of a test you see everything it sent to the database. The name of the channel ends with `.sql`, and the plugin highlights its content as SQL. Any other extension your IDE knows works the same way.

The **HTML report** button opens the report of the run. Its icon turns blue once the report is ready. You don't have to wait for that: click the button while the tests are running, the icon turns green, and the report opens by itself when the run finishes.

## Coverage

The **Coverage** panel shows how well the tests cover each file and folder: files, lines, branches, and the number of tests that reach the code. The badges on the right name the loaded reports, because each report brings its own data. For example, the **Tests** column needs `coverage-xml`.

<IdeCoverage />

To work with a single file or folder, select it in the table. The two buttons after the separator then run only the tests that cover it, or mutate only its code.

Once mutation testing is over, the table gets an **MSI** column: the share of mutants your tests caught. Compare it with **Lines**. Every line of `Discount.php` is covered, yet half of its mutants escaped. The tests execute this code but don't check its result well enough.

## Mutation Testing

The **Mutations** panel shows the progress of [Infection](../bridge/infection.md) while it is still running. The mutants are grouped by file, and each one gets its status as soon as the tests have checked it. You can look into the first escaped mutant while the rest are still being checked.

<IdeMutations />

When the run is over, leave only the escaped mutants in the tree: these are the changes in the code that your tests did not notice. Add the missing test and rerun just those mutants instead of the whole project.
