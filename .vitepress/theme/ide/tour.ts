/** What the IDE of the tour shows around its editor. */
export interface TourScene {
  run?: boolean
  right?: 'coverage' | 'mutations'
  tab?: 'html' | 'infection'
}

export interface TourStep {
  id: string
  title: string
  /** HTML. */
  text: string
  /** What the reader may try on this step. HTML. */
  task?: string
  /** Name in `data-tour` of what the step is about; without one it is the whole IDE. */
  target?: string
  /** Every match is lit on its own instead of all together. */
  apart?: boolean
  /** Where the card goes if there is room for it. */
  side?: 'above' | 'left' | 'corner'
  scene: TourScene
  /** The label of the button, when going on does more than that. */
  next?: string
}

/** Only what Testo adds: the reader knows the tree, the filters and the console from the runners the IDE has itself. */
export const stepsOf = (tr: (en: string, ru: string) => string): TourStep[] => [
  {
    id: 'launch',
    title: tr('Run the tests', 'Запустите тесты'),
    text: tr(
      'A project with Testo is open in the IDE. You can run its tests from many places, and three of them are lit here: the context menu of <code>testo.php</code>, the run widget at the top, and the icons next to the code. A folder, a file, a class, and a single method run the same way.',
      'В IDE открыт проект с Testo. Запустить тесты можно из многих мест, и три из них сейчас подсвечены: контекстное меню файла <code>testo.php</code>, панель запуска вверху и значки рядом с кодом. Точно так же запускаются папка, файл, класс и отдельный метод.',
    ),
    task: tr('Click any of the lit buttons.', 'Нажмите на любую подсвеченную кнопку.'),
    target: 'launch',
    apart: true,
    side: 'corner',
    scene: {},
    next: tr('Run', 'Запустить'),
  },
  {
    id: 'counters',
    title: tr('Counters', 'Счётчики'),
    text: tr(
      'Testo has more statuses than passed and failed, and each gets a counter here while the tests run. A click leaves only the tests with this status in the tree and in the output.',
      'В Testo есть не только пройденные и упавшие тесты, и у каждого статуса появляется свой счётчик прямо по ходу запуска. Если нажать на него, в дереве и в выводе останутся только тесты с этим статусом.',
    ),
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
      'The output of a test is split into channels, a tab for each. <b>Output</b> holds what belongs to no channel, first of all the failures, and <b>All</b> puts the messages of every channel together. A channel has a tab only if something was written to it.',
      'Вывод теста разделён на каналы, у каждого своя вкладка. В <b>Output</b> попадает то, что не относится ни к одному каналу, прежде всего ошибки, а <b>All</b> показывает сообщения всех каналов вместе. Вкладка канала появляется, только если в него что-то записали.',
    ),
    task: tr(
      'Open <b>Assert history</b>: it lists every assertion of the selected tests.',
      'Откройте <b>Assert history</b>: там перечислены все проверки выделенных тестов.',
    ),
    target: 'channels',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'history',
    title: tr('Run history', 'История запусков'),
    text: tr(
      'Testo keeps the latest runs in full. The first button opens an earlier one in a new tab, as if it had just finished. The second one is about the current run: you can protect it from deletion or save it to a file for a colleague.',
      'Testo хранит последние запуски целиком. Первая кнопка открывает любой из них в новой вкладке, будто он только что завершился. Вторая относится к текущему запуску: его можно защитить от удаления или выгрузить в файл для коллеги.',
    ),
    task: tr(
      'Open the history and choose the run at 13:31, the one with a failed test.',
      'Откройте историю и выберите запуск 13:31, в котором есть упавший тест.',
    ),
    target: 'history',
    side: 'above',
    scene: { run: true },
  },
  {
    id: 'html-button',
    title: tr('The HTML report', 'HTML-отчёт'),
    text: tr(
      'Testo puts everything it knows about the run into one HTML file. You can read it without the IDE, so it is easy to send to someone. The arrow lets you choose where to open it and whether to do that after every run.',
      'Всё, что известно о запуске, Testo складывает в один HTML-файл. Он открывается и без IDE, поэтому его удобно кому-нибудь отправить. По стрелке можно выбрать, где открывать отчёт и делать ли это после каждого запуска.',
    ),
    task: tr('Click <b>HTML report</b>.', 'Нажмите <b>HTML report</b>.'),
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
    task: tr('Open the menu and choose <b>Rerun with Coverage</b>.', 'Откройте меню и выберите <b>Rerun with Coverage</b>.'),
    target: 'modes',
    side: 'above',
    scene: { run: true },
    next: tr('Run with coverage', 'Запустить с покрытием'),
  },
  {
    id: 'coverage',
    title: tr('The Coverage panel', 'Панель Coverage'),
    text: tr(
      'It fills in when the tests are over. Besides the lines, it shows the branches and how many tests reach each file. The badges name the reports this comes from. After mutation testing one more column appears here, <b>MSI</b>.',
      'Она заполнится, когда тесты закончатся. Кроме строк здесь видны ветки и количество тестов, которые доходят до каждого файла. Бейджи называют отчёты, из которых взяты эти данные. После мутационного тестирования появится ещё один столбец, <b>MSI</b>.',
    ),
    target: 'coverage-panel',
    side: 'left',
    scene: { run: true, right: 'coverage' },
  },
  {
    id: 'coverage-tools',
    title: tr('Coverage buttons', 'Кнопки панели Coverage'),
    text: tr(
      'From here you can work with one file or folder instead of the whole project. <b>Run Covering Tests</b> runs only the tests that reach the selected code, and <b>Mutate</b> checks only it with mutations.',
      'Отсюда можно работать с одним файлом или папкой, а не со всем проектом. <b>Run Covering Tests</b> запускает только те тесты, которые доходят до выделенного кода, а <b>Mutate</b> проверяет мутациями только его.',
    ),
    task: tr('Select a file in the table, and these two buttons become available.', 'Выделите файл в таблице, и эти две кнопки станут доступны.'),
    target: 'coverage-toolbar',
    side: 'left',
    scene: { run: true, right: 'coverage' },
  },
  {
    id: 'coverage-report',
    title: tr('Coverage of a run', 'Покрытие запуска'),
    text: tr(
      'The coverage belongs to its run. If you have closed it or looked at another one, this button brings it back. The arrow lists the reports the table is built from.',
      'Покрытие относится к своему запуску. Если вы закрыли его или смотрели другое, эта кнопка вернёт его на место. По стрелке открывается список отчётов, из которых собрана таблица.',
    ),
    target: 'coverage-report',
    side: 'above',
    scene: { run: true, right: 'coverage' },
  },
  {
    id: 'mutation',
    title: tr('Mutation testing', 'Мутационное тестирование'),
    text: tr(
      'Coverage tells which code the tests execute, but not whether they check it. Infection finds that out: it makes small changes to the code and looks whether the tests notice. It takes the reports of this run, so the tests do not have to be repeated. The arrow opens its options.',
      'Покрытие показывает, какой код выполняют тесты, но не говорит, проверяют ли они его. Это выясняет Infection: она вносит в код небольшие изменения и смотрит, заметят ли их тесты. Нужные отчёты у запуска уже есть, поэтому повторять его не придётся. По стрелке открываются настройки.',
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
      'The mutants appear while Infection works, a few at a time. <b>Killed</b> means the tests noticed the change. <b>Escaped</b> means they passed as if nothing had happened: this code needs a stricter check.',
      'Мутанты появляются по ходу работы Infection, по нескольку сразу. <b>Killed</b> означает, что тесты заметили изменение. <b>Escaped</b> означает, что тесты прошли как ни в чём не бывало: здесь не хватает проверки.',
    ),
    task: tr(
      'Hover over a mutant to see what was changed. A right click opens its menu.',
      'Наведите курсор на мутанта, чтобы узнать, что изменилось. Правый клик открывает его меню.',
    ),
    target: 'mutations-panel',
    side: 'left',
    scene: { run: true, right: 'mutations' },
  },
  {
    id: 'mutants-tools',
    title: tr('Mutations buttons', 'Кнопки панели Mutations'),
    text: tr(
      'The first three run Infection again, rerun only the escaped mutants, and stop it. Next to them you choose what to show: only the escaped ones, how to group them, which mutators to keep, and whether to mark the mutants in the editor.',
      'Первые три кнопки запускают Infection заново, перезапускают только выживших мутантов и останавливают проверку. Дальше вы выбираете, что показывать: только ли выживших, с какой группировкой, каких мутаторов и отмечать ли мутантов в редакторе.',
    ),
    target: 'mutations-toolbar',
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
    id: 'end',
    title: tr('That is it', 'На этом всё'),
    text: tr(
      'You have seen what Testo adds to the IDE: the statuses and channels, the history, the reports, coverage, and mutation testing.',
      'Вы посмотрели, что Testo добавляет в IDE: статусы и каналы, историю, отчёты, покрытие и мутационное тестирование.',
    ),
    task: tr(
      'The IDE stays open for you. Hover over any button to read what it does, and click whatever you like. The buttons at the top start the tour over or take you to the page about the plugin.',
      'Окно IDE остаётся в вашем распоряжении. Наведите курсор на любую кнопку, чтобы прочитать, что она делает, и нажимайте на что хотите. Кнопки вверху запустят тур заново или вернут вас на страницу о плагине.',
    ),
    scene: { run: true, right: 'mutations' },
  },
]
