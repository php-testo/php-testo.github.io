import { STATUSES, type Status } from './run'

/** What the IDE of the tour shows around its editor. */
export interface TourScene {
  run?: boolean
  right?: 'coverage' | 'mutations'
  tab?: 'html' | 'infection'
  /** A file under `src` to show in the editor, unless the reader has one of their own in front. */
  file?: string
  /** The line of `file` to put the caret on, in the middle of the editor. */
  line?: number
  /** Turns on the marks of the mutants in the editor, should the reader have turned them off. */
  mutantMarks?: true
  /** Opens the dialog of the run configuration, scrolled to the section. */
  config?: 'filter' | 'reports' | 'share'
}

export interface TourStep {
  id: string
  title: string
  /** HTML; `[[Query.sql]]` stands for the tab of that channel, see `TourText`. */
  text?: string
  /** Ways to do what the step asks, each with the button it takes, or with the group of buttons. */
  ways?: { icon: string | string[], label?: string, text: string }[]
  /** HTML, after the ways. */
  after?: string
  /** Shows the buttons of the plugin's marketplaces under the text. */
  plugins?: true
  /** What the reader may try on this step. HTML. */
  task?: string
  /** Names in `data-tour` of what the step is about, apart by spaces and each lit on its own; without one it is the whole IDE. */
  target?: string
  /** Name in `data-tour` of the button the step is about, inside what is lit: it gets a ring of its own. */
  point?: string
  /** A menu of the Run panel or of its coverage button the step opens, as if the reader had pressed its button. */
  opens?: 'rerun' | 'history' | 'replay' | 'coverage'
  /** Every match is lit on its own instead of all together. */
  apart?: boolean
  /** A card for a long list. */
  wide?: boolean
  /** Where the card goes if there is room for it. */
  side?: 'above' | 'left' | 'below' | 'corner' | 'middle' | 'still'
  scene: TourScene
  /** The label of the button, when going on does more than that. */
  next?: string
}

/** What the card of a tour reads from a step: the IDE of each tour sets its own scene around it. */
export type TourCard = Omit<TourStep, 'scene' | 'opens'>

/** A link to a page of the docs in the language of the tour, by its path under `docs/`. */
export type DocLink = (text: string, page: string, anchor?: string) => string

/** Only what Testo adds: the reader knows the tree, the filters and the console from the runners the IDE has itself. */
export const stepsOf = (tr: (en: string, ru: string) => string, link: DocLink): TourStep[] => [
  {
    id: 'welcome',
    title: tr('Welcome to the tour of the Testo plugin', 'Добро пожаловать в тур по плагину Testo'),
    text: tr(
      'This is an emulator of an IDE with the Testo plugin installed. It is not a screenshot: the buttons work, and hovering over them tells what they do. In a few steps you will run the tests, look through their results, see the coverage, and check the tests with mutations.',
      'Перед вами эмулятор IDE с установленным плагином Testo. Это не скриншот: кнопки нажимаются, а если навести на них курсор, появится описание. За несколько шагов вы запустите тесты, разберёте их результаты, посмотрите покрытие и проверите тесты мутациями.',
    ),
    scene: {},
    next: tr('Start', 'Начать'),
  },
  {
    id: 'launch',
    title: tr("Let's run the tests", 'Запустим тесты'),
    text: tr('There are several ways to do it. Choose any:', 'Сделать это можно несколькими способами, выберите любой:'),
    ways: [
      { icon: 'run', text: tr('<b>Run \'testo.php\'</b> in the context menu of <code>testo.php</code> in the project tree.', 'Пункт <b>Run \'testo.php\'</b> в контекстном меню файла <code>testo.php</code> в дереве проекта.') },
      { icon: 'run', text: tr('In the run widget at the top right, next to the <code>testo.php</code> configuration.', 'На панели запуска справа вверху, рядом с конфигурацией <code>testo.php</code>.') },
      { icon: 'run', text: tr('Next to the code: by <code>&lt;?php</code>, <code>ApplicationConfig</code>, or <code>SuiteConfig</code>.', 'Рядом с кодом: у <code>&lt;?php</code>, <code>ApplicationConfig</code> или <code>SuiteConfig</code>.') },
    ],
    after: tr('A folder, a class, or a single test runs the same way.', 'Точно так же запускается папка, класс или отдельный тест.'),
    target: 'launch',
    apart: true,
    side: 'middle',
    scene: {},
    next: tr('Run', 'Запустить'),
  },
  {
    id: 'run',
    title: tr('Great, the tests are running', 'Отлично, тесты запущены'),
    text: tr(
      'Below is the Run panel the way the Testo plugin makes it. Next to the usual tree of tests it has what the stock panel lacks: more statuses, output split into channels, the history of runs, and reports.',
      'Внизу открылась панель Run в том виде, какой её делает плагин Testo. Рядом с привычным деревом тестов здесь есть то, чего нет в стандартной панели: больше статусов, вывод по каналам, история запусков и отчёты.',
    ),
    after: tr("Let's go through them one by one.", 'Разберём всё по порядку.'),
    target: 'run-panel',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'counters',
    title: tr('Statuses', 'Статусы'),
    text: tr(
      'In old frameworks a test ends in one of three ways: it passes, fails, or is skipped. Testo tells apart more:',
      'В старых фреймворках у теста всего три исхода: он прошёл, упал или пропущен. Testo различает больше:',
    ),
    ways: (Object.keys(STATUSES) as Status[]).map(status => ({ icon: status, label: status, text: tr(STATUSES[status].en, STATUSES[status].ru) })),
    after: tr(
      `Each status the run has gets a counter on the panel. A click on it leaves only the tests with this status in the tree and in the output. A test becomes flaky through the repeats of the ${link('Retry', 'plugins/retry')} plugin, and the ${link('Skip', 'plugins/skip')} plugin skips tests.`,
      `У каждого статуса, который есть в запуске, на панели появляется счётчик. Если нажать на него, в дереве и в выводе останутся только тесты с этим статусом. Статус flaky тест получает после повторов плагина ${link('Retry', 'plugins/retry')}, а пропускает тесты плагин ${link('Skip', 'plugins/skip')}.`,
    ),
    wide: true,
    task: tr(
      'When <b>1 flaky</b> appears, click it: this test passed on its second attempt. Then hover over the time to see what it was spent on.',
      'Когда появится <b>1 flaky</b>, нажмите на него: этот тест прошёл со второй попытки. Затем наведите курсор на время, чтобы увидеть, на что оно ушло.',
    ),
    target: 'counters',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'channels',
    title: tr('Channels', 'Каналы'),
    text: tr(
      `The output of a test is split into ${link('channels', 'guide/messages')}, a tab for each. [[Output]] holds what belongs to no channel, first of all the failures, and [[All]] puts the messages of every channel together. A channel has a tab only if something was written to it.`,
      `Вывод теста разделён на ${link('каналы', 'guide/messages')}, у каждого своя вкладка. В [[Output]] попадает то, что не относится ни к одному каналу, прежде всего ошибки, а [[All]] показывает сообщения всех каналов вместе. Вкладка канала появляется, только если в него что-то записали.`,
    ),
    after: tr(
      'Your own code can add channels too. Here a logger writes the queries of the tests to [[Query.sql]], and the HTTP client keeps its log in [[Http.log]]. The extension in the name of a channel turns on the same highlighting as in the editor.',
      'Каналы может добавлять и ваш код. Здесь логгер пишет запросы тестов в [[Query.sql]], а HTTP-клиент ведёт свой журнал в [[Http.log]]. Расширение в имени канала включает ту же подсветку, что и в редакторе.',
    ),
    task: tr(
      'Open [[Query.sql]] and [[Http.log]]. Then select <b>retriesOnError</b> in the tree: only its own channels stay.',
      'Откройте [[Query.sql]] и [[Http.log]]. Затем выделите в дереве <b>retriesOnError</b>: останутся только его каналы.',
    ),
    target: 'channels',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'levels',
    title: tr('Levels of messages', 'Уровни сообщений'),
    text: tr(
      'Each channel is a PSR-3 logger, so its messages have the levels you know from logs, from <code>emergency</code> to <code>debug</code>: <code>$channel-&gt;warning(…)</code>, <code>$channel-&gt;debug(…)</code>, and so on.',
      'Каждый канал работает как PSR-3-логгер, поэтому у его сообщений есть привычные по логам уровни, от <code>emergency</code> до <code>debug</code>: <code>$channel-&gt;warning(…)</code>, <code>$channel-&gt;debug(…)</code> и так далее.',
    ),
    after: tr(
      'The list on the right sets the lowest level that is shown. By default it is <b>info</b>, and the debug messages are hidden.',
      'Список справа задаёт самый низкий уровень, который показывается. По умолчанию это <b>info</b>, и отладочные сообщения скрыты.',
    ),
    task: tr(
      'Open [[Query.sql]] and choose <b>Debug</b> in the list. The queries of the setup around the tests appear: the checks and the sync of the schema before a test and the cleanup after it. In [[Http.log]] the <code>200 OK</code> answer shows up as well.',
      'Откройте [[Query.sql]] и выберите в списке <b>Debug</b>. Появятся служебные запросы, которые выполняются вокруг тестов: проверка и синхронизация схемы базы до теста и её очистка после. В [[Http.log]] заодно появится ответ сервера <code>200 OK</code>.',
    ),
    target: 'channels',
    point: 'levels',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'html-button',
    title: tr('The HTML report', 'HTML-отчёт'),
    text: tr(
      `By default every run comes with a ${link('full HTML report', 'guide/ide-plugin', 'html-report')}. It gathers the whole run on one page. You may find it handier.`,
      `По умолчанию при каждом запуске формируется ${link('полный HTML-отчёт', 'guide/ide-plugin', 'html-report')}. В нём весь запуск собран на одной странице. Возможно, так вам будет удобнее.`,
    ),
    task: tr("Let's open it and see what is inside: click <b>HTML report</b>.", 'Давайте откроем его и посмотрим, что внутри: нажмите <b>HTML report</b>.'),
    target: 'html-report',
    side: 'above',
    scene: { run: true },
    next: tr('Open the report', 'Открыть отчёт'),
  },
  {
    id: 'html',
    title: tr('Inside the report', 'Что внутри отчёта'),
    text: tr(
      'This is an example from another project, the sandbox of Testo, which has tests with every status. <b>Tests</b> opens the details of each test, <b>Channels</b> collects the output, and <b>Timeline</b> shows which tests ran at the same time.',
      'Это пример из другого проекта, песочницы Testo, в которой есть тесты со всеми статусами. <b>Tests</b> открывает подробности каждого теста, <b>Channels</b> собирает вывод, а <b>Timeline</b> показывает, какие тесты шли одновременно.',
    ),
    task: tr('Switch the tabs and click the tests.', 'Переключайте вкладки и нажимайте на тесты.'),
    target: 'editor',
    side: 'corner',
    scene: { tab: 'html' },
  },
  {
    id: 'modes',
    title: tr('Run modes', 'Режимы запуска'),
    text: tr(
      'The arrow next to the run button starts the same tests in another mode: with the debugger, with coverage, or with mutation testing.',
      'Стрелка рядом с кнопкой запуска перезапускает те же тесты в другом режиме: с отладчиком, с покрытием или с мутационным тестированием.',
    ),
    task: tr('Choose <b>Rerun with Coverage</b> in the menu.', 'Выберите в меню <b>Rerun with Coverage</b>.'),
    target: 'modes',
    opens: 'rerun',
    point: 'mode-coverage',
    side: 'above',
    scene: { run: true },
    next: tr('Run with coverage', 'Запустить с покрытием'),
  },
  {
    id: 'coverage',
    title: tr('The Coverage panel', 'Панель Coverage'),
    text: tr(
      `In this mode ${link('coverage reports', 'plugins/codecov', 'reports')} are collected along with the tests. When they are ready, the <b>Coverage</b> button becomes available, and the panel with the coverage opens on the right.`,
      `В этом режиме вместе с тестами собираются ${link('отчёты о покрытии', 'plugins/codecov', 'отчеты')}. Когда они будут готовы, станет доступна кнопка <b>Coverage</b>, а справа откроется панель с покрытием.`,
    ),
    after: tr(
      'Besides the lines, it shows the branches and how many tests reach each file.',
      'Кроме строк в ней видны ветки и количество тестов, которые доходят до каждого файла.',
    ),
    task: tr(
      'Double-click a file in the table. It opens in the editor, and the bars next to the line numbers show which lines the tests ran.',
      'Дважды щёлкните по файлу в таблице. Он откроется в редакторе, а полосы рядом с номерами строк покажут, какие строки выполнились в тестах.',
    ),
    target: 'coverage-report coverage-panel',
    side: 'still',
    scene: { run: true, right: 'coverage' },
  },
  {
    id: 'coverage-tools',
    title: tr('Coverage buttons', 'Кнопки панели Coverage'),
    ways: [
      { icon: 'show', text: tr('<b>Highlight Coverage in Editor</b> marks the covered and uncovered lines. Click a mark to see the tests that ran it.', '<b>Highlight Coverage in Editor</b> отмечает покрытые и непокрытые строки. Щелчок по отметке покажет тесты, которые её выполнили.') },
      { icon: 'gutter-coverage', text: tr('<b>Show "Run Covering Tests" in the Gutter</b> puts an icon by the methods that runs their tests.', '<b>Show "Run Covering Tests" in the Gutter</b> ставит у методов значок, который запускает их тесты.') },
      { icon: 'run-coverage', text: tr('<b>Run Covering Tests</b> runs only the tests that cover the selected file or folder.', '<b>Run Covering Tests</b> запускает только тесты, покрывающие выделенный файл или папку.') },
      { icon: 'mutation-run', text: tr('<b>Mutate</b> checks only the selected file or folder with mutations.', '<b>Mutate</b> проверяет мутациями только выделенный файл или папку.') },
    ],
    target: 'coverage-panel editor',
    point: 'coverage-toolbar',
    // Under the lit panels: a narrow card is too high to fit there.
    wide: true,
    scene: { run: true, right: 'coverage', file: 'Cart/Cart.php' },
  },
  {
    id: 'coverage-report',
    title: tr('Coverage reports', 'Отчёты о покрытии'),
    text: tr(
      'The arrow of the <b>Coverage</b> button chooses the reports the panel is built from. Any of them gives the coverage of lines, and some give more:',
      'Стрелка у кнопки <b>Coverage</b> выбирает, из каких отчётов строится панель. Покрытие строк даёт любой из них, а некоторые дают больше:',
    ),
    ways: [
      { icon: 'report', label: 'Cobertura coverage', text: tr('The branches as well: the <b>Branches</b> column.', 'Ещё и ветки: столбец <b>Branches</b>.') },
      { icon: 'report', label: 'XML coverage', text: tr('The tests of each file as well: the <b>Tests</b> column.', 'Ещё и тесты каждого файла: столбец <b>Tests</b>.') },
    ],
    after: tr(
      'Without any report the panel goes away. To bring it back, check the reports and press <b>Coverage</b>.',
      'Если снять обе галочки, панель исчезнет. Чтобы вернуть её, отметьте отчёты и нажмите <b>Coverage</b>.',
    ),
    task: tr('Uncheck <b>Cobertura coverage</b> and watch the table change.', 'Снимите галочку <b>Cobertura coverage</b> и посмотрите, как изменится таблица.'),
    target: 'coverage-report coverage-panel',
    opens: 'coverage',
    side: 'still',
    scene: { run: true, right: 'coverage' },
  },
  {
    id: 'mutation',
    title: tr('Mutation testing', 'Мутационное тестирование'),
    text: tr(
      `Coverage tells which code the tests execute, but not whether they check it. ${link('Infection', 'bridge/infection')} finds that out: it makes ${link('small changes to the code', 'theory/mutation-testing')} and looks whether the tests notice.`,
      `Покрытие показывает, какой код выполняют тесты, но не говорит, проверяют ли они его. Это выясняет ${link('Infection', 'bridge/infection')}: в код вносятся ${link('небольшие изменения', 'theory/mutation-testing')}, а затем проверяется, заметят ли их тесты.`,
    ),
    after: tr(
      'Infection needs the XML coverage and JUnit reports. This run has collected them already, so the tests do not have to be repeated. The arrow opens the options.',
      'Infection нужны отчёты XML coverage и JUnit. Этот запуск их уже собрал, поэтому повторять тесты не придётся. По стрелке открываются настройки.',
    ),
    task: tr('Click the first button in the <b>Mutation</b> group.', 'Нажмите первую кнопку в группе <b>Mutation</b>.'),
    target: 'mutation',
    side: 'above',
    scene: { run: true, right: 'coverage' },
    next: tr('Run Infection', 'Запустить Infection'),
  },
  {
    id: 'mutants',
    title: tr('The Mutations panel', 'Панель Mutations'),
    text: tr(
      'The mutants appear as soon as Infection has checked them. Each one gets a status:',
      'Мутанты появляются в панели сразу, как только Infection их проверит. У каждого свой статус:',
    ),
    ways: [
      { icon: 'passed', label: 'Killed', text: tr('The tests noticed the change.', 'Тесты заметили изменение.') },
      { icon: 'failed', label: 'Escaped', text: tr('The tests passed as if nothing had happened: this code needs a stricter check.', 'Тесты прошли как ни в чём не бывало: здесь не хватает проверки.') },
      { icon: 'risky', label: 'Timed out', text: tr('The change made the tests hang, and they were stopped. Such a mutant counts as caught.', 'Из-за изменения тесты зависли и были остановлены. Такой мутант тоже считается пойманным.') },
    ],
    task: tr(
      'Hover over a mutant to see what was changed. A right click opens its menu.',
      'Наведите курсор на мутанта, чтобы узнать, что изменилось. Правый клик открывает его меню.',
    ),
    target: 'mutations-panel',
    side: 'left',
    scene: { run: true, right: 'mutations' },
  },
  {
    id: 'mutant-code',
    title: tr('A mutant in the code', 'Мутант в коде'),
    text: tr(
      'A double click on a mutant in the panel opens its line. The code it changed is underlined, and the icon in the gutter opens its menu:',
      'Двойной щелчок по мутанту в панели открывает его строку. То, что он поменял, подчёркнуто, а значок в гуттере открывает его меню:',
    ),
    ways: [
      { icon: 'rerun', text: tr('<b>Rerun These Mutants</b> checks only this one again, for example once you have made a test stricter.', '<b>Rerun These Mutants</b> перепроверяет только этого мутанта, например после того, как вы дописали проверку в тест.') },
      { icon: 'edit', text: tr('<b>Apply Mutation</b> makes the change in the code, so that you can look at it closely.', '<b>Apply Mutation</b> вносит изменение в код, чтобы его можно было рассмотреть.') },
      { icon: 'show-ignored', text: tr('<b>Ignore This Statement</b> leaves the line out of mutation testing.', '<b>Ignore This Statement</b> исключает строку из мутационного тестирования.') },
    ],
    after: tr(
      'A right click on a mutant in the panel opens the same menu. Its <b>Tests</b> item lists the tests that killed the mutant and those that cover its line.',
      'Правый клик по мутанту в панели открывает такое же меню. В нём есть пункт <b>Tests</b>: какие тесты убили мутанта и какие покрывают его строку.',
    ),
    task: tr('Click the red icon on line 18.', 'Нажмите на красный значок на строке 18.'),
    target: 'editor',
    point: 'mutant-mark',
    side: 'corner',
    scene: { run: true, right: 'mutations', file: 'Cart/Discount.php', line: 18, mutantMarks: true },
  },
  {
    id: 'mutants-tools',
    title: tr('Mutations buttons', 'Кнопки панели Mutations'),
    ways: [
      { icon: ['rerun', 'rerun-failed', 'stop'], text: tr('Run Infection.', 'Запуск Infection.') },
      { icon: ['failed', 'show', 'filter', 'mutation'], text: tr('What to show in the tree and in the editor.', 'Что показывать в дереве и в редакторе.') },
      { icon: 'report', text: tr('The HTML report of Infection.', 'HTML-отчёт Infection.') },
    ],
    target: 'mutations-panel',
    point: 'mutations-toolbar',
    side: 'left',
    scene: { run: true, right: 'mutations' },
    next: tr('Open the report', 'Открыть отчёт'),
  },
  {
    id: 'infection',
    title: tr('The Infection report', 'Отчёт Infection'),
    text: tr(
      'Infection writes a report of its own, where the mutants are shown right in the code. The red line is the original, the green one is what it was replaced with.',
      'У Infection есть собственный отчёт, в котором мутанты показаны прямо в коде. Красная строка показывает исходный код, зелёная показывает, на что его заменили.',
    ),
    task: tr(
      'Open <b>Cart</b>, then <b>Discount.php</b>, and click a red dot.',
      'Откройте <b>Cart</b>, затем <b>Discount.php</b> и нажмите на красную точку.',
    ),
    target: 'editor',
    side: 'corner',
    scene: { tab: 'infection' },
  },
  {
    id: 'history',
    title: tr('Run history', 'История запусков'),
    text: tr(
      'Testo keeps the latest runs in full: the tree of tests, the output of every channel, the HTML report, the coverage, and every mutation testing run made on it. Any of them opens just as it was when it finished, without running anything again. The runs you have just made are in the list too.',
      'Testo хранит последние запуски целиком: дерево тестов, вывод всех каналов, HTML-отчёт, покрытие и все прогоны мутационного тестирования, сделанные по этому запуску. Любой из них открывается в том виде, в каком завершился, и ничего не нужно перезапускать. Запуски, которые вы только что сделали, тоже есть в списке.',
    ),
    after: tr(
      'The history of one test opens right from its code: open a test in the project tree and click <b>Show history</b> next to its name.',
      'Историю одного теста можно открыть прямо из его кода: откройте тест в дереве проекта и нажмите <b>Show history</b> рядом с его названием.',
    ),
    task: tr(
      'Choose the run at 13:31 in the list, the one with a failed test.',
      'Выберите в списке запуск 13:31, в котором есть упавший тест.',
    ),
    target: 'history',
    opens: 'history',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'replay',
    title: tr('The current run', 'Текущий запуск'),
    text: tr(
      'The button next to the history is about the run you are looking at. Its icon tells the mode it ran in, and its menu decides what becomes of it:',
      'Кнопка рядом с историей относится к запуску, который вы сейчас смотрите. Её иконка показывает, в каком режиме он запускался, а меню решает его судьбу:',
    ),
    ways: [
      { icon: 'pin', text: tr('<b>Keep</b>, <b>Do Not Keep</b> and <b>Lock (Never Delete)</b> decide how long the run stays in the history. Hover over an item to see what it does.', '<b>Keep</b>, <b>Do Not Keep</b> и <b>Lock (Never Delete)</b> решают, сколько запуск пробудет в истории. Наведите курсор на пункт, чтобы узнать, что он делает.') },
      { icon: 'export', text: tr('<b>Export Replay…</b> saves the run to one file, with its output and reports.', '<b>Export Replay…</b> сохраняет запуск в один файл вместе с выводом и отчётами.') },
      { icon: 'import', text: tr('<b>Import Replay…</b> opens such a file, for example one a colleague sent you. The run looks the same as in their IDE and is locked in your history at once.', '<b>Import Replay…</b> открывает такой файл, например присланный коллегой. Запуск выглядит так же, как в его IDE, и сразу закрепляется в вашей истории.') },
      { icon: 'folder', text: tr('<b>Show in Explorer</b> opens the folder of the run with its files and reports.', '<b>Show in Explorer</b> открывает папку запуска с его файлами и отчётами.') },
    ],
    wide: true,
    target: 'replay',
    opens: 'replay',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'config-open',
    title: tr('Run settings', 'Настройки запуска'),
    task: tr('Choose <b>Edit…</b>', 'Выберите <b>Edit…</b>'),
    target: 'config-more config-menu',
    point: 'config-edit',
    scene: {},
    next: tr('Open the settings', 'Открыть настройки'),
  },
  {
    id: 'config',
    title: tr('The run configuration', 'Конфигурация запуска'),
    text: tr(
      'The filter picks the tests by their types, by suites, and by the groups of the <code>#[Group]</code> attributes, and it can leave groups out as well. Each field becomes an argument of the Testo command line, and the note under it names that argument.',
      'Фильтр выбирает тесты по типам, по наборам и по группам из атрибутов <code>#[Group]</code>, а ненужные группы может исключить. Каждое поле становится аргументом командной строки Testo, и подпись под полем называет этот аргумент.',
    ),
    target: 'config',
    point: 'config-filter',
    scene: { config: 'filter' },
  },
  {
    id: 'config-reports',
    title: tr('Reports, coverage and mutations', 'Отчёты, покрытие и мутации'),
    ways: [
      { icon: 'report', text: tr('<b>Reports</b>: the HTML and JUnit reports stay in the run history along with the run.', '<b>Reports</b>: отчёты HTML и JUnit хранятся в истории вместе с запуском.') },
      { icon: 'coverage', text: tr('<b>Coverage</b>: the <b>auto</b> level collects branches by itself when Xdebug and Cobertura or Clover are on. The additional options go to coverage runs only and by default keep the benchmarks out.', '<b>Coverage</b>: уровень <b>auto</b> сам собирает ветки, если включены Xdebug и Cobertura или Clover. Дополнительные аргументы идут только в запуски с покрытием и по умолчанию не пускают туда бенчмарки.') },
      { icon: 'mutation', text: tr('<b>Mutation Testing</b>: Infection mutates the files the run covers, the lines changed in git, or everything <code>infection.json5</code> names.', '<b>Mutation Testing</b>: Infection мутирует файлы, покрытые запуском, строки, изменённые в git, или всё, что указано в <code>infection.json5</code>.') },
    ],
    after: tr('The button at the bottom starts the configuration in its mode: <b>Run</b>, <b>Cover</b> or <b>Mutate</b>.', 'Кнопка внизу запускает конфигурацию в её режиме: <b>Run</b>, <b>Cover</b> или <b>Mutate</b>.'),
    target: 'config',
    scene: { config: 'reports' },
  },
  {
    id: 'config-share',
    title: tr('The configuration in git', 'Конфигурация в git'),
    text: tr(
      'Check <b>Store as project file</b>, and the configuration becomes a file of the project. Commit it, and everyone who opens the project finds it among their runs right away. The file goes to the <code>.run</code> folder, and [[icon:settings]] picks another one.',
      'Отметьте <b>Store as project file</b>, и конфигурация станет файлом проекта. Закоммитьте его, и у всех, кто откроет проект, она сразу появится среди запусков. Файл ложится в папку <code>.run</code>, а [[icon:settings]] позволяет выбрать другую.',
    ),
    task: tr('Check the box and close the window: the file shows up in the project tree.', 'Отметьте галочку и закройте окно: файл появится в дереве проекта.'),
    target: 'config',
    point: 'config-share',
    scene: { config: 'share' },
  },
  {
    id: 'end',
    title: tr('That is it', 'На этом всё'),
    text: tr(
      `The tour has shown the main features of the Testo plugin, but far from all of them. Install it and try it on your own tests, and look for the details on the ${link('plugin page', 'guide/ide-plugin')}.`,
      `Тур показал основные возможности плагина Testo, но далеко не все. Установите его и попробуйте на своих тестах, а подробности ищите на ${link('странице о плагине', 'guide/ide-plugin')}.`,
    ),
    plugins: true,
    wide: true,
    task: tr(
      'The IDE stays open for you. Hover over any button to read what it does, and click whatever you like. The buttons at the top start the tour over or take you to the page about the plugin.',
      'Окно IDE остаётся в вашем распоряжении. Наведите курсор на любую кнопку, чтобы прочитать, что она делает, и нажимайте на что хотите. Кнопки вверху запустят тур заново или вернут вас на страницу о плагине.',
    ),
    scene: { run: true, right: 'mutations' },
  },
]
