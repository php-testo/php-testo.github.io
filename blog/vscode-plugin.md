---
title: "Testo for VS Code"
date: 2026-12-27
description: "The Testo extension for VS Code runs, debugs and measures your tests in the editor: every Testo status, coverage in the gutter, and mutation testing that sets itself up."
image: /blog/vscode-plugin/preview.jpg
author: Aleksei Gagarin
---

# Testo for VS Code

Until now, the full Testo experience lived in PhpStorm. Now VS Code has it too: the **Testo PHP** extension is on the Visual Studio Marketplace and Open VSX.

<VsCodePlugin />

Install it, open a project with `testo/testo`, and your tests are already in the **Testing** view. There is nothing to configure: the extension reads `testo.php` and finds the tests the way Testo does.

## Every status, not just four

The **Testing** view of VS Code knows only passed, failed, errored, and skipped. Testo tells apart more: a broken assertion from an unexpected exception, a test that checked nothing, a test that passed on its second attempt. So the extension brings a sidebar of its own, laid out like the one in PhpStorm. Each status gets a counter, and a counter is a filter. Try clicking them, then pick a test to see its output.

<VsTests />

From the arrow next to **Run All Tests** or **Rerun**, the same run starts under the debugger, with coverage, or with mutation testing. Debugging needs no `launch.json`, and coverage works with Xdebug, PCOV, or Turbocov.

## Mutation testing that sets itself up

Mutation testing shows which changes to your code the tests miss. Getting it running used to take a few steps: install Infection and the Testo adapter, write a config, and make a run with coverage. Miss one, and Infection fails with a message that doesn't say what is wrong.

Now the **Mutations** view checks all of it for you. Each missing piece gets a button that fixes it: one installs Infection with Composer, another writes `infection.json5` with your source folders, the last one runs the tests with mutation. Click through the list below until everything is green.

<VsMutationSetup />

Once the run is over, the escaped mutants are underlined right in your code, and the **Mutant Diff** view shows what each of them changed.

## Learn more

The extension also keeps a history of your runs, picks up the run configurations PhpStorm stores in `.run.xml`, and runs PHP in Docker. The [VS Code extension](/docs/guide/vscode-plugin.md) page goes through all of it, with more live panels.
