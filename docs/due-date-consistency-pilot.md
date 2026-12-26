**English** · [Русский](#ru)

# Due-date consistency pilot

## What the pilot checks

The due-date API tests cover setting and clearing `due`; the FN-20 detector checks that the Overdue mark changes immediately. Neither checked the complete owner flow through the form, an independent API read and a page reload for both setting and clearing a date.

The new test in [planning.spec.ts](../tests/ui/planning.spec.ts), `due date changes and clearing survive API reads and page reloads`, closes that specific gap. It covers FR-17.1 and the owner's part of FR-17.5; it does not claim to add editor-role coverage or database restart persistence.

| Step | Independent expected result |
| --- | --- |
| Create a task through the API | Isolated account; known title, tags, priority and past date |
| Open its link and save a future date through the UI | Exact date in the UI; GET by task ID confirms it; unrelated fields unchanged |
| Reload the task page | Stored date remains in the input and the displayed date |
| Clear the date through the UI | UI says `No due date`; GET returns `due: null`; unrelated fields unchanged |
| Reload, then return to the list | Empty input, no due date, and no Overdue mark on this task |

The API assertion reads the task again rather than trusting the PATCH response. The test uses a fresh account, unique data, semantic locators and no fixed sleeps. It is independent of other tests and list-wide counts.

## Sensitivity check — 26 December 2026

Two temporary mutations of the task-page save handler were tested separately, with retries disabled:

| Mutation | Why the UI alone could pass | Observed failure |
| --- | --- | --- |
| Return a plausible updated task without making the save request | The future date appears successfully | Independent GET still returns `2000-01-01`, not `2099-12-31` |
| Save ordinary dates normally, but fake clearing locally | The UI displays `No due date` | Independent GET still returns `2099-12-31`, not `null` |

Both mutations were caught at the corresponding `toMatchObject` assertion on the independently read task. Each run had exactly one unexpected failure, in this pilot test; setup passed. The original task page was restored byte for byte after each mutation. The application source is unchanged in the final diff.

Validation on Windows, 26 December 2026 (author self-check):

- `npm run typecheck` — passed.
- Targeted pilot with trace and retries disabled — passed (one pilot plus setup).
- Full regular suite, `--workers=2 --retries=0 --fail-on-flaky-tests` — 546 passed in 1.1 minutes.
- `npm run traceability:check` — 101 requirements, 546 tests; passed.
- Two temporary mutations — both caught by the intended independent API assertions.

The coverage-instrumented run, hunt mode, Firefox/WebKit and an independent review were not part of the initial pilot.

Before merge, an independent Claude Code review identified an assertion that could pass while the reloaded input was still initially empty. The test now waits for the loaded `No due date` text before checking that input, explicitly verifies the Overdue transition, and checks that the task row has no due-date or Overdue markers. After these changes, the pilot passed three repetitions with two workers and no retries (plus setup), and both controlled mutations were caught again. The status of the merged prerequisites and the full Russian documentation were corrected as well. Linux CI passed on the final revision `79223af` (run 51944092683): 546 tests with code coverage thresholds met, and hunt mode 58 passed.

These are controlled defects to validate the test, not newly discovered application bugs. Two caught mutations demonstrate sensitivity to these two faults, not comprehensive fault detection. JSON reports and traces are retained locally; they are not part of this repository.

Run the pilot:

```sh
npx playwright test tests/ui/planning.spec.ts --project=ui --grep "due date changes and clearing" --workers=1 --retries=0 --trace=on
```

Use a dedicated `PORT` and `STAND_PORT` when another local stand might be running. The pilot used separate ports. Do not run simultaneous suites against the same artifact directory.

---

<a id="ru"></a>
[English](#due-date-consistency-pilot) · **Русский**

# Пилот согласованности срока

## Что проверяется

API-тесты срока покрывают запись и очистку `due`; детектор FN-20 проверяет немедленное изменение отметки Overdue. Ни один из них не проверял полный путь владельца через форму, независимое чтение API и перезагрузку — отдельно для записи и очистки.

Новый тест в [planning.spec.ts](../tests/ui/planning.spec.ts), `due date changes and clearing survive API reads and page reloads`, закрывает этот конкретный пробел. Он покрывает FR-17.1 и часть FR-17.5 для владельца; права редактора и сохранение после перезапуска БД не входят в его охват.

| Шаг | Независимый ожидаемый результат |
| --- | --- |
| Создать задачу через API | Отдельный аккаунт; известные заголовок, теги, приоритет и прошлый срок |
| Открыть ссылку задачи и сохранить будущий срок через UI | Точная дата в UI; GET по ID подтверждает её; прочие поля не изменились |
| Перезагрузить страницу задачи | Сохранённая дата остаётся в поле и строке срока |
| Очистить срок через UI | UI показывает `No due date`; GET возвращает `due: null`; прочие поля не изменились |
| Перезагрузить и вернуться к списку | Пустое поле; у задачи нет даты и отметки Overdue |

API-проверка читает задачу заново вместо доверия ответу PATCH. Используются отдельный аккаунт, уникальные данные, смысловые локаторы, без фиксированных задержек. Тест не зависит от других тестов и общих счётчиков списка.

## Проверка чувствительности — 26 декабря 2026

Две временные мутации обработчика сохранения страницы задачи проверены по отдельности, без повторов:

| Мутация | Почему одного UI недостаточно | Наблюдавшееся падение |
| --- | --- | --- |
| Вернуть правдоподобную изменённую задачу без запроса сохранения | Будущая дата успешно отображается | Независимый GET возвращает `2000-01-01` вместо `2099-12-31` |
| Обычные даты сохранять, а очистку имитировать локально | UI показывает `No due date` | Независимый GET возвращает `2099-12-31` вместо `null` |

Обе мутации пойманы соответствующими `toMatchObject` по независимо прочитанной задаче. В каждом запуске ровно одно неожиданное падение — в пилотном тесте; setup прошёл. Исходник страницы восстановлен побайтно после каждой мутации. В итоговом diff код приложения не изменён.

Проверки на Windows, 26 декабря 2026 (самопроверка автором):

- `npm run typecheck` — успешно.
- Пилот с trace и без повторов — успешно (один тест и setup).
- Полный обычный набор, `--workers=2 --retries=0 --fail-on-flaky-tests` — 546 прошли за 1,1 минуты.
- `npm run traceability:check` — 101 требование, 546 тестов; успешно.
- Две временные мутации — обе пойманы нужными API-проверками.

Режим покрытия кода, hunt, Firefox/WebKit и независимое ревью не входили в этот первоначальный пилот.

Перед слиянием независимое ревью Claude Code обнаружило проверку, которая могла пройти, пока поле после перезагрузки ещё изначально пусто. Теперь тест сначала ждёт загруженный текст `No due date`, затем проверяет поле; явно проверяет изменение Overdue и отсутствие декоративных меток даты внутри нужной строки. После правок пилот прошёл три повтора с двумя worker без retries (плюс setup), а обе контролируемые мутации снова пойманы. Также исправлены статус слитых предыдущих PR и полный русский перевод документации. Linux CI на итоговой ревизии `79223af` пройден (запуск 51944092683): 546 тестов с соблюдением порогов покрытия кода и режим hunt — 58 прошли.

Это контролируемые дефекты для проверки теста, не новые найденные ошибки приложения. Две пойманные мутации доказывают чувствительность к этим двум нарушениям, а не ко всем возможным ошибкам. JSON-отчёты и trace сохранены локально и в репозиторий не входят.

Команда запуска пилота:

```sh
npx playwright test tests/ui/planning.spec.ts --project=ui --grep "due date changes and clearing" --workers=1 --retries=0 --trace=on
```

Если рядом может работать другой локальный стенд, задать отдельные `PORT` и `STAND_PORT`. В пилоте использовались отдельные порты. Не запускать параллельные наборы с одной папкой артефактов.
