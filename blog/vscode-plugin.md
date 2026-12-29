---
title: "Testo for VS Code"
date: 2026-12-27
description: "The Testo extension for VS Code runs, debugs and measures your tests in the editor: every Testo status, coverage in the gutter, and mutation testing that sets itself up."
image: /blog/vscode-plugin/preview.jpg
author: Aleksei Gagarin
---

# Testo for VS Code

Testo now has an official extension for VS Code: **Testo PHP** is on the Visual Studio Marketplace and Open VSX.

<VsCodePlugin />

Install it, open a project with `testo/testo`, and your tests are already in the **Testing** view. There is nothing to configure: the extension reads `testo.php` and finds the tests the way Testo does.

## Every status, not just four

The **Testing** view of VS Code knows only passed, failed, errored, and skipped. Testo tells apart more: a broken assertion from an unexpected exception, a test that checked nothing, a test that passed on its second attempt. So the extension brings a sidebar of its own <VsButton icon="testo:activity" plain />. Each status gets a counter, and a counter is a filter.

<VsTests />

From the arrow next to **Run All Tests** <VsButton icon="run-all" menu /> or **Rerun** <VsButton icon="debug-restart" menu />, the same run starts under the debugger, with coverage, or with mutation testing. Debugging needs no `launch.json`, and coverage works with Xdebug, PCOV, or Turbocov.

## Mutation testing that sets itself up

Mutation testing shows which changes to your code the tests miss. Getting it running used to take a few steps: install Infection and the Testo adapter, write a config, and make a run with coverage. Miss one, and Infection fails with a message that doesn't say what is wrong.

Now the **Mutations** view checks all of it for you. Each missing piece gets a button that fixes it: one installs Infection with Composer <VsButton icon="cloud-download" />, another writes `infection.json5` with your source folders <VsButton icon="new-file" />, the last one runs the tests with mutation <VsButton icon="play" />.

<VsMutationSetup />

Once the run is over, the escaped mutants are underlined right in your code, and the **Mutant Diff** view shows what each of them changed.

## Learn more

The extension also keeps a history of your runs, runs presets from `.run.xml` files, and runs PHP in Docker. The [VS Code extension](/docs/guide/vscode-plugin.md) page goes through all of it, with more live panels.

Or try it before you install: the interactive tour goes from the first run to mutation testing.

<IdeTourCard vscode />
