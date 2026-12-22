---
outline: [2, 4]
faqLevel: 2
---

# Покрытие кода

Плагин собирает данные о покрытии кода во время выполнения тестов и генерирует отчёты в стандартных форматах. Отчёты можно использовать в CI-сервисах (Codecov.io, SonarQube, GitHub Actions) и в IDE — например, PhpStorm умеет отображать покрытие прямо в коде по Clover-отчёту.

<plugin-info name="Codecov" class="\Testo\Codecov\CodecovPlugin" />

## Требования

Для сбора покрытия нужно одно из PHP-расширений:

- **[turbocov](https://github.com/shipmonk-rnd/turbocov)** — самое быстрое. Собирает построчное покрытие, а в режиме веток ещё и ветви, посчитанные по блокам кода. Работает на PHP 8.2+ под Linux и macOS.
- **[PCOV](https://github.com/krakjoe/pcov)** — легковесное, быстрое, только построчное покрытие.
- **[XDebug](https://xdebug.org/)** ≥ 3.1 в режиме `coverage`. Режим можно задать любым штатным способом — `xdebug.mode=coverage` в ini, флагом `-d xdebug.mode=coverage` или переменной окружения `XDEBUG_MODE=coverage`: Testo определяет активный режим через `xdebug_info('mode')`, поэтому env-override (которым пользуются `composer infect` и IDE) учитывается корректно.

Testo выбирает первое доступное расширение в этом порядке: сначала turbocov, потом PCOV, потом XDebug. Если не установлено ни одно, поведение зависит от режима активации плагина (<enum>\Testo\Codecov\Config\CoverageMode</enum>).

| | turbocov | PCOV | XDebug |
|---|---|---|---|
| Построчное покрытие | ✅ | ✅ | ✅ |
| Покрытие ветвей | ✅ по блокам, с `turbocov.branches=1` | ❌ | ✅ по рёбрам |
| Покрытие путей | ❌ | ❌ | ✅ |
| Работает под Windows | ❌ | ✅ | ✅ |
| Накладные расходы | минимальные | низкие | высокие |

::: question Какое расширение лучше?
Для <enum>\Testo\Codecov\Config\CoverageLevel::Line</enum> берите turbocov, а там, где он не работает (Windows), — PCOV. Ветви turbocov тоже собирает, но по блокам, и оценивает их мягче XDebug. Если нужна точная картина ветвей или анализ путей, нужен XDebug.
:::

::: question Почему `count` в Clover-отчёте всегда 0 или 1?
Сколько раз выполнилась строка, не считает ни одно из расширений: все три отмечают только сам факт выполнения.
:::

### turbocov

PCOV и XDebug выполняют работу на каждой инструкции PHP. turbocov ставит метку на первую инструкцию каждой строки и снимает её, как только строка выполнилась, поэтому платит только за первое выполнение строки в тесте. На тестах самого Testo он добавляет к прогону в 2–3 раза меньше времени, чем PCOV, и примерно в 8 раз меньше, чем XDebug.

::: question Учитывает ли turbocov строку в нескольких тестах?
Да. Testo собирает покрытие отдельно для каждого теста, и перед каждым тестом turbocov снова расставляет метки. Строка, которую выполнили пять тестов, будет засчитана всем пятерым, поэтому список покрывших её тестов, нужный [Infection](/ru/docs/bridge/infection.md), получается таким же, как с PCOV или XDebug.
:::

Метки ставятся в момент компиляции файла, поэтому turbocov нужно заранее сказать, какие файлы измерять. Это делает настройка `turbocov.collect_paths`: её задают в `php.ini` или флагом `-d`, через `ini_set()` она не работает. Пути из `src` конфигурации Testo только сужают этот набор, расширить его они не могут.

```bash
php -d turbocov.collect_paths=src vendor/bin/testo --coverage
```

`collect_paths` может быть уже, чем `src`. Например, для покрытия только изменённых в ветке файлов туда передают их список: `-d turbocov.collect_paths=@changed.txt`. А вот если `collect_paths` вообще не пересекается с `src`, отчёт получился бы пустым, поэтому Testo такой turbocov не использует.

::: question Что, если turbocov загружен, но собирать покрытие не может?
Так бывает, если не задан `collect_paths`, рядом загружен XDebug или не подходят настройки OPcache. Тогда Testo переходит к PCOV или XDebug. Если других расширений нет, а покрытие обязательно, исключение <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> объяснит причину, например `turbocov.collect_paths is not set`.
:::

#### Покрытие ветвей

turbocov собирает и <enum>\Testo\Codecov\Config\CoverageLevel::Branch</enum>, если PHP запущен с `turbocov.branches=1`. Как и `collect_paths`, эта настройка читается только при старте PHP. Без неё turbocov на любом уровне собирает одни строки.

```bash
php -d turbocov.collect_paths=src -d turbocov.branches=1 vendor/bin/testo --coverage --coverage-level=branch
```

Ветвь у turbocov — это блок кода: он считается один раз и покрыт, если выполнился. XDebug же считает каждый выход из условия. Поэтому turbocov оценивает мягче: `if` без `else`, условие которого ни разу не оказалось ложным, по блокам покрыт полностью, а XDebug покажет непройденную ветвь. Блоки входят в общие цифры по ветвям (метрики `conditionals` в Clover, `branch-rate` в Cobertura), но построчной разметки условий для них нет. Путей turbocov не знает, поэтому <enum>\Testo\Codecov\Config\CoverageLevel::Path</enum> у него работает как `Branch`.

::: question Чем блоки отличаются от рёбер?
Блок — кусок кода, который всегда выполняется целиком, без ветвлений внутри. Ребро — переход от одного блока к другому, то есть решение, куда идти дальше.

```php
function magnitude(int $a): int
{
    if ($a < 0) {   // блок A
        $a = -$a;   // блок B
    }
    return $a;      // блок C
}
```

Здесь три блока и три ребра: A→B, B→C и A→C. Последнее ребро — случай «условие ложно, тело `if` пропускаем». Тест, который вызывает только `magnitude(-1)`, проходит A→B→C. По блокам это 3 из 3, то есть 100%. По рёбрам — 2 из 3: ребро A→C никто не прошёл, и только эта метрика показывает, что положительное число не проверено.

turbocov знает лишь, выполнился ли блок, а откуда в него пришли, не знает, поэтому рёбра по его данным не восстановить. XDebug отдаёт и блоки, и рёбра, и Testo для него считает рёбра.
:::

## Настройка

::: tip
Прописывать плагин в `testo.php` не обязательно — покрытие можно включить прямо из командной строки, не трогая конфиг. Как это сделать, описано в разделе [«Активация через CLI»](#активация-через-cli).
:::

Зарегистрируйте <class>\Testo\Codecov\CodecovPlugin</class> в секции `plugins` конфигурации:

::: code-group
```php [Уровень приложения]
return new ApplicationConfig(
    src: ['src'],
    //...
    plugins: [
        new CodecovPlugin(
            level: CoverageLevel::Line,
            reports: [
                new CloverReport(__DIR__ . '/clover.xml', 'MyProject'),
                new CoberturaReport(__DIR__ . '/cobertura.xml'),
            ],
        ),
    ],
);
```
```php [Уровень Test Suite]
return new ApplicationConfig(
    src: ['src'],
    suites: [
        new SuiteConfig(
            // ...
            plugins: [
                new CodecovPlugin(
                    reports: [
                        new CloverReport(__DIR__ . '/clover.xml', 'MyProject'),
                    ],
                ),
            ],
        ),
    ],
);
```
:::

На уровне приложения покрытие собирается по всем Test Suite. На уровне Test Suite — только для конкретного комплекта. Отчёты генерируются после завершения тестов. Покрытие фильтруется по файлам, соответствующим параметру `src` из <class>\Testo\Application\Config\ApplicationConfig</class>.

<signature h="3" name="new \Testo\Codecov\CodecovPlugin(CoverageLevel $level = CoverageLevel::Line, CoverageMode $collect = CoverageMode::IfAvailable, array $testTypes = [TestType::Test, TestType::TestInline], array $reports = [])">
<short>Настраивает сбор покрытия кода: глубину анализа, режим активации и формат отчётов.</short>
<param name="$level">Глубина анализа покрытия. По умолчанию <enum>\Testo\Codecov\Config\CoverageLevel::Line</enum>.</param>
<param name="$collect">Режим активации по умолчанию. CLI-флаги (`--coverage`, `--no-coverage`) имеют приоритет над этим значением.</param>
<param name="$testTypes">Типы тестов, для которых собирать покрытие. Сбор покрытия добавляет накладные расходы к каждому запуску, поэтому для бенчмарков он по умолчанию отключён — иначе замеры производительности будут искажены. По умолчанию покрытие собирается только для обычных тестов и inline-тестов (<enum>\Testo\Core\Value\TestType::Test</enum>, <enum>\Testo\Core\Value\TestType::TestInline</enum>). Пустой массив означает все типы. Принимает кейсы <enum>\Testo\Core\Value\TestType</enum> или произвольные строковые идентификаторы.</param>
<param name="$reports">Генераторы отчётов, которые будут выполнены после завершения всех тестов. Каждый элемент должен реализовывать интерфейс <class>\Testo\Codecov\Report\CoverageReport</class>.</param>
</signature>

<signature h="3" name="enum \Testo\Codecov\Config\CoverageLevel">
<short>Определяет глубину анализа покрытия. Каждый следующий уровень включает данные предыдущего.</short>
<description>
Каждый следующий уровень увеличивает накладные расходы на анализ. PCOV поддерживает только `Line`, turbocov — ещё и `Branch`, если включён его режим веток. При запросе более глубокого уровня расширение молча возвращается к самому глубокому из доступных ему.

**Пример.** Допустим, есть такой код:

```php
function greet(bool $loud, bool $formal): string
{
    $greeting = $formal ? 'Good day' : 'Hi';         // 2 ветви
    return $loud ? strtoupper($greeting) : $greeting; // 2 ветви
}
```

Тест, вызывающий `greet(true, true)`:

- **Line** — 100%: обе строки выполнены.
- **Branch** — 50%: пройдены 2 из 4 ветвей.
- **Path** — 25%: пройден 1 из 4 путей (true+true, true+false, false+true, false+false).
</description>
<case name="Line">Какие строки исходного кода были выполнены. Поддерживается всеми расширениями.</case>
<case name="Branch">Line + какие ветви (`if/else`, `switch`, `?:`, `??`) были пройдены. XDebug, а также turbocov в режиме веток (по блокам кода).</case>
<case name="Path">Branch + какие полные пути выполнения через каждую функцию были пройдены. Только XDebug.</case>
</signature>

<signature h="3" name="enum \Testo\Codecov\Config\CoverageMode">
<short>Определяет, нужно ли собирать покрытие.</short>
<description>
Поведение по умолчанию задаётся параметром `collect` конструктора <class>\Testo\Codecov\CodecovPlugin</class>, а CLI-флаги при запуске могут его переопределить. Благодаря этому плагин можно безопасно оставить в `testo.php` на всех окружениях — на CI без расширения для покрытия тесты пройдут нормально, просто без отчётов.
</description>
<case name="IfAvailable">**По умолчанию.** Покрытие собирается, если расширение доступно и настроено, иначе молча пропускается.</case>
<case name="Always">Покрытие обязательно. Если расширение не установлено, тесты упадут с исключением <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class>. Устанавливается CLI-флагом `--coverage`.</case>
<case name="Never">Покрытие полностью отключено, нулевые накладные расходы. Устанавливается CLI-флагом `--no-coverage`.</case>
</signature>

::: question Что будет, если не установлено ни одно расширение для покрытия?
Зависит от режима активации. По умолчанию используется <enum>\Testo\Codecov\Config\CoverageMode::IfAvailable</enum> — плагин молча пропустит сбор покрытия, и тесты выполнятся без него. Если запустить с флагом `--coverage`, режим установится в <enum>\Testo\Codecov\Config\CoverageMode::Always</enum>, и тесты упадут с исключением <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class>.
:::

### Отчёты

Все встроенные генераторы отчётов реализуют интерфейс <class>\Testo\Codecov\Report\CoverageReport</class>. Вы можете реализовать его, чтобы добавить собственный формат вывода.

<signature h="4" name="new \Testo\Codecov\Report\CloverReport(string $outputPath, string $projectName = '')">
<short>Генерирует отчёт в формате Clover XML.</short>
<description>
Формат содержит элементы `<file>`, `<line>` и `<metrics>`. Если доступны данные о ветвях, метрики `conditionals` и `coveredconditionals` считают ветви, а строки с точками ветвления получают `type="cond"` с атрибутами `truecount` и `falsecount`. Пути формат не поддерживает.

Совместим с: Codecov.io, SonarQube, Atlassian Clover.
</description>
<param name="$outputPath">Абсолютный путь к выходному XML-файлу.</param>
<param name="$projectName">Имя проекта в элементе `<project>`. По умолчанию пустая строка.</param>
<example>
```php
new CloverReport(__DIR__ . '/clover.xml', 'MyProject')
```
</example>
</signature>

<signature h="4" name="new \Testo\Codecov\Report\CoberturaReport(string $outputPath, string $sourceRoot = '')">
<short>Генерирует отчёт в формате Cobertura XML.</short>
<description>
Файлы группируются в элементы `<package>` по директориям, с относительными путями от `sourceRoot`.

Если доступны данные о ветвях (<enum>\Testo\Codecov\Config\CoverageLevel::Branch</enum> или выше):

- `branch-rate`, `branches-covered`, `branches-valid` заполняются на всех уровнях (coverage, package, class).
- Строки с точками ветвления получают атрибуты `branch="true"` и `condition-coverage="50% (1/2)"`.

Без данных о ветвях все branch-атрибуты равны `0`.

Совместим с: GitHub Actions, GitLab CI, Jenkins.
</description>
<param name="$outputPath">Абсолютный путь к выходному XML-файлу.</param>
<param name="$sourceRoot">Корень исходников для формирования относительных путей. По умолчанию `getcwd()`.</param>
<example>
```php
new CoberturaReport(__DIR__ . '/cobertura.xml')
```
</example>
</signature>

<signature h="4" name="new \Testo\Codecov\Report\PhpUnitXmlReport(string $outputDir)">
<short>Генерирует отчёт в формате PHPUnit Coverage XML — директорию с индексом и отдельным файлом для каждого исходника.</short>
<description>
Формат соответствует тому, что выдаёт `phpunit --coverage-xml`. Главная польза — мутационное тестирование: [Infection](https://infection.github.io/) читает именно такой отчёт, чтобы понять, какие тесты покрывают каждую строку, и запускать только нужное подмножество для каждой мутации.

Структура выходной директории:

- `<outputDir>/index.xml` — общий индекс со ссылками `<file href="...">` на каждый исходный файл.
- `<outputDir>/<относительный путь>/<имя файла>.xml` — покрытие отдельного файла с элементами `<covered by="...">`, где `by` — имя тестового метода, выполнившего строку.

Записывается только построчное покрытие; данные о ветвях и путях формат не поддерживает. Директория создаётся автоматически, если её нет.

Совместим с: Infection.
</description>
<param name="$outputDir">Абсолютный путь к директории, в которую будут записаны файлы отчёта. Создаётся автоматически, если не существует.</param>
<example>
```php
new PhpUnitXmlReport(__DIR__ . '/coverage-xml')
```
</example>
</signature>

## Активация через CLI

Плагин <plugin>Codecov</plugin> входит в набор плагинов приложения по умолчанию в «теневом» (неактивном) режиме. Благодаря этому покрытие можно включить и направить отчёты в нужные пути **прямо из командной строки, не меняя `testo.php`**. Это удобно для CI, IDE-плагинов и инструментов вроде [Infection](/ru/docs/bridge/infection.md), которым важно получить отчёт по заранее известному пути.

### Флаги

| Флаг | Действие |
|------|----------|
| `--coverage` | Принудительно включает сбор покрытия (режим <enum>\Testo\Codecov\Config\CoverageMode::Always</enum>); падает с <class>\Testo\Codecov\Exception\CoverageDriverNotAvailable</class> (ненулевой код выхода), если драйвер недоступен — даже без указанных отчётов. Поэтому «голый» `vendor/bin/testo run --coverage` удобен как CI-проверка, что драйвер вообще доступен. |
| `--no-coverage` | Полностью отключает покрытие (режим <enum>\Testo\Codecov\Config\CoverageMode::Never</enum>). Наивысший приоритет. |
| `--coverage-clover=<файл>` | Записывает Clover-отчёт (<class>\Testo\Codecov\Report\CloverReport</class>) в указанный файл. |
| `--coverage-cobertura=<файл>` | Записывает Cobertura-отчёт (<class>\Testo\Codecov\Report\CoberturaReport</class>) в указанный файл. |
| `--coverage-xml=<папка>` | Записывает PHPUnit Coverage XML (<class>\Testo\Codecov\Report\PhpUnitXmlReport</class>) в указанную папку — формат для Infection. |

```bash
# Включить покрытие и собрать Clover-отчёт — без единой строчки в testo.php
vendor/bin/testo run --coverage-clover=runtime/clover.xml

# Несколько отчётов сразу
vendor/bin/testo run \
    --coverage-clover=runtime/clover.xml \
    --coverage-cobertura=runtime/cobertura.xml \
    --coverage-xml=runtime/coverage-xml
```

### Мягкая активация

Сам факт указания пути к отчёту (`--coverage-clover`, `--coverage-cobertura`, `--coverage-xml`) включает сбор покрытия в режиме <enum>\Testo\Codecov\Config\CoverageMode::IfAvailable</enum>: если драйвер (turbocov, PCOV или XDebug) доступен — отчёт будет записан, если нет — запуск молча пройдёт без него. Флаг `--no-coverage` всегда побеждает и отключает покрытие, игнорируя пути отчётов.

### Совместная работа с плагином из `testo.php`

Если в `testo.php` уже зарегистрирован свой <class>\Testo\Codecov\CodecovPlugin</class>, флаговые отчёты не конфликтуют с ним, а **сливаются** в один сбор покрытия:

- покрытие собирается **один раз** — без двойных накладных расходов и без повторной инициализации фильтра драйвера;
- итоговый уровень анализа — самый глубокий из запрошенных, типы тестов объединяются;
- генерируются **все** отчёты — и заданные в `testo.php`, и переданные флагами.

Так IDE-плагин или Infection могут запускать Testo со своими путями параллельно с тем, что настроил пользователь, ничего не ломая.

## Управление покрытием

Параметр `src` в конфигурации <class>\Testo\Application\Config\ApplicationConfig</class> определяет глобальный набор файлов, попадающих в покрытие. Атрибуты <attr>\Testo\Codecov\Covers</attr> и <attr>\Testo\Codecov\CoversNothing</attr> позволяют точечно управлять покрытием для конкретного теста.

### Глобальный фильтр

Поддерживаются включения и исключения через <class>\Testo\Application\Config\FinderConfig</class>:

```php
return new ApplicationConfig(
    src: new FinderConfig(
        include: ['src'],
        exclude: ['src/Generated'],
    ),
    // ...
);
```

::: tip
Старайтесь включать в `src` только нужные директории, чтобы отрезать ненужные файлы ещё до их загрузки. Это даёт наибольшую производительность.
:::

<signature h="3" name="#[\Testo\Codecov\Covers(string $classOrFunction, ?string $method = null)]">
<short>Ограничивает, какой исходный код засчитывается этому тесту.</short>
<description>
Тесту засчитываются только строки указанных классов, трейтов, enum-ов, методов или функций. Всё остальное, что он выполнил, остаётся в отчёте непокрытым, если его не покрыл другой тест. Атрибут можно повторять: несколько <attr>\Testo\Codecov\Covers</attr> на одном тесте объединяются.

При размещении на классе применяется ко всем тестам внутри.
</description>
<param name="$classOrFunction">Полное имя класса, трейта, enum-а (`UserService::class`, `Cacheable::class`, `OrderStatus::class`) или функции (`'App\Helpers\format_name'`).</param>
<param name="$method">Имя метода внутри класса, трейта или enum-а. Если указано, тесту засчитываются только строки этого метода, а не всей сущности.</param>
<example>
Покрытие для класса, трейта или enum-а — все исполняемые строки:

```php
#[Covers(UserService::class)]
public function testCreateUser(): void { ... }

#[Covers(Cacheable::class)]
public function testCacheableBehavior(): void { ... }

#[Covers(OrderStatus::class)]
public function testOrderStatusTransitions(): void { ... }
```
</example>
<example>
Покрытие для конкретного метода — работает с классами, трейтами и enum-ами:

```php
#[Covers(UserService::class, 'create')]
public function testCreateUser(): void { ... }

#[Covers(Cacheable::class, 'invalidate')]
public function testCacheInvalidation(): void { ... }

#[Covers(OrderStatus::class, 'canTransitionTo')]
public function testStatusTransition(): void { ... }
```
</example>
<example>
Несколько целей — покрытие объединяется:

```php
#[Covers(UserService::class)]
#[Covers(UserRepository::class, 'findById')]
public function testCreateUser(): void { ... }
```
</example>
</signature>

<signature h="3" name="#[\Testo\Codecov\CoversNothing]">
<short>Исключает тест из статистики покрытия.</short>
<description>
Тест с этим атрибутом выполняется как обычно, но драйвер покрытия не запускается — нулевые накладные расходы, данные не собираются и не попадают в отчёты. Полезно для smoke-тестов и интеграционных проверок, которые затрагивают много кода, но не должны искажать картину покрытия.

При размещении на классе применяется ко всем тестам внутри.
</description>
<example>
```php
#[CoversNothing]
public function smokeTest(): void
{
    // Тест выполнится, но покрытие не собирается
    $response = $this->app->get('/health');
    Assert::same($response->statusCode, 200);
}
```
</example>
</signature>

### Приоритет атрибутов

Атрибуты покрытия разрешаются послойно: сначала проверяется метод, затем класс. Если на методе есть любой атрибут покрытия, атрибуты класса игнорируются. Это позволяет переопределять поведение в наследниках:

```php
#[CoversNothing]
abstract class BaseIntegrationTest
{
    // По умолчанию все тесты в наследниках не собирают покрытие
}

#[Covers(PaymentService::class)]
final class PaymentServiceTest extends BaseIntegrationTest
{
    // Этот класс переопределяет поведение — покрытие собирается
    public function testCharge(): void { ... }
}
```

::: warning
Использование <attr>\Testo\Codecov\Covers</attr> и <attr>\Testo\Codecov\CoversNothing</attr> на **одном уровне** — ошибка. Testo выбросит исключение с указанием конфликтующего теста. Разные уровни (например, <attr>\Testo\Codecov\CoversNothing</attr> на родительском классе и <attr>\Testo\Codecov\Covers</attr> на дочернем) — допустимы.
:::

### Исключение кода

Бывает код, до которого тесты не доходят намеренно: защитная проверка, ветка под другую платформу, отладочный помощник. Его можно пометить аннотациями `@codeCoverageIgnore`, тогда он вовсе исчезнет из отчётов, а не будет висеть непокрытым:

- `// @codeCoverageIgnore` исключает строку, на которой стоит. Кроме аннотации, в комментарии ничего быть не должно: `// @codeCoverageIgnore потому что…` не исключает ничего.
- `// @codeCoverageIgnoreStart` и `// @codeCoverageIgnoreEnd` исключают все строки между собой, включая свои. `Start` без парного `End` не исключает ничего.
- `@codeCoverageIgnore` в любом месте докблока класса, трейта, enum-а, функции или метода исключает всё объявление целиком.

```php
if ($handle === false) {
    exit(1); // @codeCoverageIgnore
}

// @codeCoverageIgnoreStart
if (\PHP_OS_FAMILY === 'Windows') {
    $path = \strtolower($path);
}
// @codeCoverageIgnoreEnd

/**
 * @codeCoverageIgnore
 */
public function debugDump(): void { ... }
```

Аннотации действуют и в файлах, которые не загрузил ни один тест.

### Метаданные

Данные о покрытии каждого теста попадают в метаданные <class>\Testo\Core\Context\TestResult</class> под ключом <class>\Testo\Codecov\Result\CoverageResult</class>:

```php
use Testo\Codecov\Result\CoverageResult;

$coverage = $testResult->getAttribute(CoverageResult::class);
// CoverageResult|null
```

Таким образом, вы можете реализовать любую логику на основе покрытия до того, как результаты будут отражены в отчётах.
