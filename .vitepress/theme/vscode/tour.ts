import type { DocLink, TourCard } from '../ide/tour'

/** A view of the activity bar the tour can open. */
export type TourView = 'explorer' | 'testo' | 'testing' | 'mutations'

/** What the window of the tour shows around the card. */
export interface VsTourScene {
  view?: TourView
  /** The Testo Channels panel at the bottom, with the output of the run. */
  panel?: boolean
  /** An editor tab the step brings to front: a file by its path, or the HTML report. */
  tab?: string
  /** The mutation run the Mutations view shows. */
  mutationRun?: string
}

export type VsTourStep = TourCard & { scene: VsTourScene }

const STATUSES: [status: string, en: string, ru: string][] = [
  ['passed', 'Every assertion held.', 'Все проверки прошли.'],
  ['risky', 'The test finished but looks suspicious, for example it checked nothing.', 'Тест завершился, но вызывает подозрения: например, ничего не проверил.'],
  ['flaky', 'The test passed, but not on the first attempt.', 'Тест прошёл, но не с первой попытки.'],
  ['skipped', 'The test was not run.', 'Тест не запускался.'],
  ['cancelled', 'The run was stopped before the test finished.', 'Прогон остановили раньше, чем тест закончился.'],
  ['failed', 'An assertion or an expectation did not hold.', 'Проверка или ожидание не прошли.'],
  ['error', 'The test threw an exception it did not expect.', 'Тест выбросил исключение, которого не ожидал.'],
  ['aborted', 'Something other than the test broke it: an interceptor failed, or PHP stopped before the test ended.', 'Тест сломал не его код: упал интерцептор или PHP остановился раньше, чем тест закончился.'],
]

/** Only what Testo adds: the reader knows the editor, the Explorer and the Testing view of VS Code. */
export const stepsOf = (tr: (en: string, ru: string) => string, link: DocLink): VsTourStep[] => [
  {
    id: 'welcome',
    title: tr('Welcome to the tour of the Testo extension', 'Добро пожаловать в тур по расширению Testo'),
    text: tr(
      'This is an emulator of VS Code with the Testo PHP extension installed. It is not a screenshot: the buttons work, and hovering over them tells what they do. In a few steps you will run the tests, look through their results, see the coverage, and check the tests with mutations.',
      'Перед вами эмулятор VS Code с установленным расширением Testo PHP. Это не скриншот: кнопки нажимаются, а если навести на них курсор, появится подсказка. За несколько шагов вы запустите тесты, разберёте их результаты, посмотрите покрытие и проверите тесты мутациями.',
    ),
    scene: { view: 'explorer', tab: 'tests/CalculatorTest.php' },
    next: tr('Start', 'Начать'),
  },
  {
    id: 'launch',
    title: tr("Let's run the tests", 'Запустим тесты'),
    text: tr('There are several ways to do it. Choose any:', 'Сделать это можно несколькими способами, выберите любой:'),
    ways: [
      { icon: 'play', text: tr('The icon in the gutter of the editor, next to the class or a test.', 'Значок на полях редактора, рядом с классом или тестом.') },
      { icon: 'files', text: tr('<b>Run Testo Tests</b> in the context menu of the <code>tests</code> folder in the Explorer.', 'Пункт <b>Run Testo Tests</b> в контекстном меню папки <code>tests</code> в проводнике.') },
      { icon: 'testo:activity', text: tr('<b>Run All Tests</b> in the Testo sidebar.', 'Кнопка <b>Run All Tests</b> в боковой панели Testo.') },
    ],
    after: tr(
      'The Testing view of VS Code and the code lenses above the config run them too.',
      'Ещё тесты запускаются из панели Testing самого VS Code и через code lens над конфигом.',
    ),
    target: 'launch',
    apart: true,
    side: 'middle',
    scene: { view: 'explorer', tab: 'tests/CalculatorTest.php' },
    next: tr('Run', 'Запустить'),
  },
  {
    id: 'tests',
    title: tr('The Testo sidebar', 'Боковая панель Testo'),
    text: tr(
      'The Testing view of VS Code knows only four outcomes of a test. Testo tells apart more, so the extension adds a sidebar of its own. Its <b>Tests</b> view shows the latest run: a toolbar, a counter for each status, and the tree of tests with their durations.',
      'Панель Testing в VS Code знает только четыре исхода теста. Testo различает больше, поэтому у расширения есть своя боковая панель. Её вкладка <b>Tests</b> показывает последний прогон: панель инструментов, счётчик для каждого статуса и дерево тестов с длительностью каждого.',
    ),
    target: 'tests-view',
    scene: { view: 'testo', panel: true },
  },
  {
    id: 'statuses',
    title: tr('Statuses', 'Статусы'),
    text: tr(
      'In old frameworks a test ends in one of three ways: it passes, fails, or is skipped. Testo tells apart more:',
      'В старых фреймворках у теста всего три исхода: он проходит, падает или пропускается. Testo различает больше:',
    ),
    ways: STATUSES.map(([status, en, ru]) => ({ icon: `testo:${status}`, label: status, text: tr(en, ru) })),
    after: tr(
      `Each status the run has gets a counter. A click on it leaves only the tests with this status in the tree. A test becomes flaky through the repeats of the ${link('Retry', 'plugins/retry')} plugin.`,
      `У каждого статуса, который есть в прогоне, появляется счётчик. Если нажать на него, в дереве останутся только тесты с этим статусом. Статус flaky ставит плагин ${link('Retry', 'plugins/retry')}, когда повторяет тест.`,
    ),
    wide: true,
    task: tr('Click <b>1 flaky</b>, then the total to see the whole tree again.', 'Нажмите <b>1 flaky</b>, а затем на общий счётчик, чтобы снова увидеть всё дерево.'),
    target: 'counters',
    scene: { view: 'testo', panel: true },
  },
  {
    id: 'output',
    title: tr('Test output', 'Вывод тестов'),
    text: tr(
      `The <b>Testo Channels</b> panel at the bottom shows the output of what is selected in the tree. <b>Output</b> holds the reason a test failed, and the other tabs are ${link('channels', 'guide/messages')}: a test and your code write to them as to a PSR-3 logger. <b>All</b> puts every tab together.`,
      `Панель <b>Testo Channels</b> внизу показывает вывод того, что выделено в дереве. Во вкладке <b>Output</b> видна причина падения теста, а остальные вкладки — это ${link('каналы', 'guide/messages')}: тест и ваш код пишут в них, как в логгер PSR-3. <b>All</b> собирает все вкладки вместе.`,
    ),
    after: tr(
      'Messages below <code>info</code> are hidden, and the list on the right changes the level.',
      'Сообщения ниже уровня <code>info</code> скрыты, а список справа меняет уровень.',
    ),
    task: tr(
      'Select <b>failsOnPurpose</b> in the tree, then <b>standaloneFunction</b>: what it prints with <code>echo</code> gets the <b>stdout</b> tab.',
      'Выделите в дереве <b>failsOnPurpose</b>, а затем <b>standaloneFunction</b>: то, что функция печатает через <code>echo</code>, попадает во вкладку <b>stdout</b>.',
    ),
    target: 'tests-tree panel',
    scene: { view: 'testo', panel: true },
  },
  {
    id: 'html-button',
    title: tr('The HTML report', 'HTML-отчёт'),
    text: tr(
      `Every run also writes the ${link('HTML report of Testo', 'guide/vscode-plugin', 'html-report')}: one file with everything Testo knows about the run. It needs neither VS Code nor the project to open, so it is easy to send to a colleague or keep in CI.`,
      `Каждый прогон ещё и создаёт ${link('HTML-отчёт Testo', 'guide/vscode-plugin', 'html-report')}: один файл со всем, что Testo знает о прогоне. Чтобы его открыть, не нужны ни VS Code, ни проект, поэтому его легко отправить коллеге или сохранить в CI.`,
    ),
    task: tr('Click <b>HTML report</b> at the end of the summary row.', 'Нажмите <b>HTML report</b> в конце строки итогов.'),
    target: 'html-report',
    scene: { view: 'testo', panel: true },
    next: tr('Open the report', 'Открыть отчёт'),
  },
  {
    id: 'html',
    title: tr('Inside the report', 'Что внутри отчёта'),
    text: tr(
      'This is the report of another project, the sandbox of Testo, which has tests with every status. <b>Tests</b> opens the details of each test, <b>Channels</b> collects the output, and <b>Timeline</b> shows which tests ran at the same time.',
      'Это отчёт другого проекта, песочницы Testo, в которой есть тесты со всеми статусами. <b>Tests</b> открывает подробности каждого теста, <b>Channels</b> собирает вывод, а <b>Timeline</b> показывает, какие тесты шли одновременно.',
    ),
    task: tr('Switch the tabs and click the tests.', 'Переключайте вкладки и нажимайте на тесты.'),
    target: 'editor',
    side: 'corner',
    scene: { view: 'testo', tab: 'html' },
  },
  {
    id: 'modes',
    title: tr('Run modes', 'Режимы запуска'),
    text: tr(
      'The arrows next to <b>Run All Tests</b> and <b>Rerun</b> start the same tests in another mode: with the debugger, with coverage, or with mutation testing. A right click on a test, a class, or a file in the tree reruns just that part in any of these modes.',
      'Стрелки рядом с <b>Run All Tests</b> и <b>Rerun</b> запускают те же тесты в другом режиме: под отладчиком, с покрытием или с мутационным тестированием. Правый клик по тесту, классу или файлу в дереве перезапускает только эту часть в любом из режимов.',
    ),
    task: tr('Open the arrow next to <b>Run All Tests</b> and choose <b>Run All Tests with Coverage</b>.', 'Откройте стрелку рядом с <b>Run All Tests</b> и выберите <b>Run All Tests with Coverage</b>.'),
    target: 'modes',
    point: 'run-all-arrow',
    scene: { view: 'testo', panel: true },
    next: tr('Run with coverage', 'Запустить с покрытием'),
  },
  {
    id: 'coverage',
    title: tr('Coverage', 'Покрытие'),
    text: tr(
      `A run with coverage fills the <b>Test Coverage</b> view of VS Code and marks the lines in the gutter: green ones ran in the tests, red ones did not. Above each covered method, a lens counts the tests that reach it. The ${link('engine and the level', 'guide/vscode-plugin', 'coverage')} of coverage are set in the settings.`,
      `Прогон с покрытием заполняет панель <b>Test Coverage</b> самого VS Code и отмечает строки на полях: зелёные выполнялись в тестах, красные нет. Над каждым покрытым методом lens показывает, сколько тестов до него доходят. ${link('Движок и уровень покрытия', 'guide/vscode-plugin', 'coverage')} задаются в настройках.`,
    ),
    task: tr('Open <b>Pricing.php</b> in the Test Coverage view: one of its lines is red.', 'Откройте <b>Pricing.php</b> в панели Test Coverage: одна из его строк красная.'),
    target: 'coverage-view editor',
    scene: { view: 'testing', tab: 'src/Grader.php' },
  },
  {
    id: 'mutation-setup',
    title: tr('Mutation testing', 'Мутационное тестирование'),
    text: tr(
      `Coverage tells which code the tests execute, but not whether they check it. ${link('Infection', 'bridge/infection')} finds that out: it makes ${link('small changes to the code', 'theory/mutation-testing')} and looks whether the tests notice. It has to be installed together with its Testo adapter and given a config, and the <b>Mutations</b> view does it for you: it checks the project and puts a fix next to each red check.`,
      `Покрытие показывает, какой код выполняют тесты, но не говорит, проверяют ли они его. Это выясняет ${link('Infection', 'bridge/infection')}: он вносит в код ${link('небольшие изменения', 'theory/mutation-testing')} и смотрит, заметят ли их тесты. Infection нужно установить вместе с адаптером для Testo и создать для него конфиг. Панель <b>Mutations</b> сделает это за вас: она проверяет проект и рядом с каждой красной проверкой ставит кнопку, которая её исправит.`,
    ),
    after: tr(
      'The last check stays red: the run with coverage has a failed test. The next step deals with it.',
      'Последняя проверка останется красной: в прогоне с покрытием есть упавший тест. С этим разберёмся на следующем шаге.',
    ),
    task: tr('Click <b>Install Infection</b>, then <b>Create infection.json5</b>.', 'Нажмите <b>Install Infection</b>, а затем <b>Create infection.json5</b>.'),
    target: 'setup',
    side: 'below',
    scene: { view: 'mutations' },
    next: tr('Set it up', 'Настроить'),
  },
  {
    id: 'mutation',
    title: tr('The first mutation run', 'Первый мутационный прогон'),
    text: tr(
      'Infection is set up. A run with mutation runs the tests with coverage and starts Infection once all of them pass. <b>failsOnPurpose</b> fails here on purpose, so take a class whose tests pass.',
      'Infection настроен. Мутационный прогон выполняет тесты с покрытием и запускает Infection, только когда все они прошли. Здесь <b>failsOnPurpose</b> падает нарочно, поэтому возьмём класс, тесты которого проходят.',
    ),
    task: tr('Right-click <b>GreeterTest</b> in the tree and choose <b>Run with Mutation</b>.', 'Щёлкните правой кнопкой по <b>GreeterTest</b> в дереве и выберите <b>Run with Mutation</b>.'),
    target: 'tests-tree',
    point: 'case-GreeterTest',
    scene: { view: 'testo', panel: true },
    next: tr('Run with mutation', 'Запустить с мутациями'),
  },
  {
    id: 'mutations',
    title: tr('The Mutations view', 'Панель Mutations'),
    text: tr(
      'As soon as Infection starts, the <b>Mutations</b> view comes up with the run. Once Infection is done, the view shows the MSI, the share of mutants the tests caught, and groups the mutants by file, mutator, or status. A killed mutant was noticed by the tests, an escaped one was not.',
      'Как только Infection запустится, откроется панель <b>Mutations</b> с этим прогоном. Когда Infection закончит, на ней будет виден MSI, то есть доля мутантов, которых поймали тесты, а сами мутанты будут сгруппированы по файлам, мутаторам или статусам. Убитого мутанта (Killed) тесты заметили, выжившего (Escaped) нет.',
    ),
    after: tr(
      'Select a mutant, and the <b>Mutant Diff</b> below shows what it changed, as a unified diff or side by side.',
      'Если выбрать мутанта, панель <b>Mutant Diff</b> ниже покажет, что он изменил: одним диффом или две версии рядом.',
    ),
    task: tr('Click a mutant, then <b>Side by Side</b> in the Mutant Diff.', 'Нажмите на мутанта, а затем на <b>Side by Side</b> в Mutant Diff.'),
    target: 'mutations-view',
    scene: { view: 'mutations', mutationRun: 'greeter', tab: 'src/Greeter.php' },
  },
  {
    id: 'mutation-runs',
    title: tr('Mutation runs', 'Мутационные прогоны'),
    text: tr(
      'All the mutants of GreeterTest were killed. The <b>Mutation Runs</b> view keeps the earlier runs as well, and a click shows one of them. A right click pins a run, opens its report, or runs Infection on it again.',
      'Тесты GreeterTest убили всех мутантов. Вкладка <b>Mutation Runs</b> хранит и прошлые прогоны, а клик показывает один из них. Правый клик закрепляет прогон, открывает его отчёт или снова запускает на нём Infection.',
    ),
    after: tr(
      'The <b>Infection Options</b> section at the top sets what the next run mutates: the files the run covers, the lines changed in git, or everything <code>infection.json5</code> names.',
      'Раздел <b>Infection Options</b> вверху задаёт, что мутирует следующий прогон: файлы, покрытые прогоном, строки, изменённые в git, или всё, что указано в <code>infection.json5</code>.',
    ),
    task: tr('Click the run of <b>All tests</b>: one of its mutants escaped.', 'Нажмите на прогон <b>All tests</b>: один из его мутантов выжил.'),
    target: 'mutation-runs',
    scene: { view: 'mutations' },
  },
  {
    id: 'mutant-code',
    title: tr('A mutant in the code', 'Мутант в коде'),
    text: tr(
      'Each line with a mutant gets a status in the gutter, and the escaped code is underlined. Here Infection replaced <code>&gt;</code> with <code>&gt;=</code>, and no test noticed: no test checks exactly 10 orders.',
      'У каждой строки с мутантом на полях стоит его статус, а код выжившего мутанта подчёркнут. Здесь Infection заменил <code>&gt;</code> на <code>&gt;=</code>, и ни один тест этого не заметил: ровно 10 заказов не проверяет никто.',
    ),
    after: tr(
      'From the list of the line\'s mutants you can rerun one, write it into the file to look at it closely, or leave the statement out of mutation testing.',
      'В списке мутантов этой строки можно перезапустить мутанта, записать его в файл, чтобы рассмотреть поближе, или исключить инструкцию из мутационного тестирования.',
    ),
    task: tr('Right-click the number of line 11 and choose <b>Mutants on This Line…</b>', 'Щёлкните правой кнопкой по номеру строки 11 и выберите <b>Mutants on This Line…</b>'),
    target: 'editor',
    side: 'corner',
    scene: { view: 'mutations', mutationRun: 'all', tab: 'src/Discount.php' },
  },
  {
    id: 'history',
    title: tr('Run history', 'История запусков'),
    text: tr(
      'The <b>History</b> view keeps your latest runs. A click replays one in the <b>Tests</b> view just as it was, with its statuses and output, without running anything. The runs you have just made are in the list too.',
      'Вкладка <b>History</b> хранит последние прогоны. Клик открывает прогон во вкладке <b>Tests</b> таким, каким он был, со статусами и выводом, и ничего не запускает заново. Прогоны, которые вы только что сделали, тоже есть в списке.',
    ),
    after: tr(
      'A right click repeats a run in any mode, locks it so that it is never deleted, or exports it to a file for a colleague.',
      'Правый клик повторяет прогон в любом режиме, закрепляет его, чтобы он не удалился, или сохраняет в файл для коллеги.',
    ),
    task: tr('Click the run of <b>tests/GreeterTest.php</b>.', 'Нажмите на прогон <b>tests/GreeterTest.php</b>.'),
    target: 'history',
    side: 'middle',
    scene: { view: 'testo', panel: true },
  },
  {
    id: 'end',
    title: tr('That is it', 'На этом всё'),
    text: tr(
      `The tour has shown the main features of the Testo extension, but far from all of them. Install it and try it on your own tests, and look for the details on the ${link('extension page', 'guide/vscode-plugin')}.`,
      `Тур показал основные возможности расширения Testo, но далеко не все. Установите его и попробуйте на своих тестах, а подробности ищите на ${link('странице о расширении', 'guide/vscode-plugin')}.`,
    ),
    plugins: true,
    task: tr(
      'The window stays open for you: click whatever you like. The buttons at the top start the tour over or take you to the page about the extension.',
      'Окно остаётся в вашем распоряжении, нажимайте на что хотите. Кнопки вверху запустят тур заново или вернут вас на страницу о расширении.',
    ),
    scene: { view: 'testo', panel: true },
  },
]
