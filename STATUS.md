**English** · [Русский](#ru)

# TaskFlow — status and next steps

Updated: **2026-12-28**. PR #12–#18 are merged into `main`; the kanban board (F-01) is in `main`. Spec 3.1 (five backlog candidates) is implemented on `docs/backlog-requirements`, stages B1–B4.

## Backlog candidates, spec 3.1, stages B1–B4 (docs/backlog-requirements)

| Area | Change |
| --- | --- |
| Requirements | [docs/requirements-v3-1.md](docs/requirements-v3-1.md): FR-3.15, FR-14.5, FR-17.6–17.8, FR-19.5; the owner accepted every proposal Q-B1…Q-B6 |
| Task list (B1) | A failed change of done reloads the list from the server; a done task is never overdue; "· today" for an open task due today, and days left by calendar date only |
| Dates (B2) | `formatDue` in `dates.js`: the medium style of the browser language at UTC midnight on the list, the task page and the board; API and CSV keep `YYYY-MM-DD`. Tests use `dueText()`; Playwright locale pinned to `en-US` |
| Reset links and shared data (B3) | Absolute reset links from `APP_URL` (never from request headers; `localhost` with a warning when unset); the shared list describes the owner by username only |
| Defects | FN-30, FN-31, FN-32, FN-33a, FN-33b, SEC-22, SEC-23 with detectors and manual reports (66 in total) |
| Tests | 14 new tests plus 7 detectors; the FN-18 detector now waits for the first load before filtering (a late first answer could redraw the unfiltered list) |

Author self-check on Windows: typecheck passed; regular suite with coverage **637 passed** (pages 84.9% lines, 73.3% branches, above the 84/73 minimum); hunt and isolation for all 66 IDs; Firefox/WebKit 285 passed, 4 skipped; MCP 26, MCP hunt e2e and report 10 tests passed; links and traceability checks passed (130 requirements, all covered).

## Kanban board, stages K1–K4 (feat/kanban-board)

| Area | Change |
| --- | --- |
| Requirements | [docs/requirements-v3.md](docs/requirements-v3.md) approved by the owner; two details settled while building: at least one column besides Done, and 403 for a user the task is shared with |
| API | `GET /api/board`, `POST/PATCH/DELETE /api/board/columns`, `PATCH /api/tasks/:id/position` with If-Match; Done tied to the done flag; WIP limits on every path (moves, ticking done, new tasks). Logic in `app/board.js`, every change synchronous or in one transaction |
| Data | `board_columns` table; `tasks.column_id` and `tasks.position` added to existing databases; tasks made before the board are placed on first use |
| Defects | SEC-20, SEC-21, FN-24, FN-26, FN-27 with detectors and manual reports (54 in total) |
| Board page (K2) | `/board.html`, linked from the task list: cards with tags, priority and the Overdue mark; mouse dragging and touch dragging by a handle; a keyboard "Move to" dialog (column and position); move announcements with focus kept on the card; card counts with the limit and a "full" mark; columns added, renamed, limited and deleted in place. Defects FN-25 and FN-29 (56 in total), 6 UI tests |
| Failures and fast moves (K3) | A failed move (network, 409, 5xx) reloads the board from the server with a message; moves of one card are queued, so the last choice wins. Defects FN-22, FN-23, FN-28 (59 in total), 4 more UI tests |
| Traceability | Reads spec 3.0; `IN_PROGRESS` in `scripts/traceability.mjs` lists requirements of stages not built yet (empty now) |

Author self-check on Windows: typecheck passed; regular suite with coverage **616 passed** (pages 84.6% lines, 73.3% branches, above the 84/73 minimum); hunt and isolation for all 59 IDs; Firefox/WebKit 247 passed, 4 skipped; MCP 26 and report 10 tests passed; links and traceability checks passed (124 requirements: 119 automated, 5 another way).

## Backlog after the December review (PR #17, merged)

| Area | Change |
| --- | --- |
| Avatar DNS | At most two host lookups at once, a queue of 20 within the 5 s budget, 503 with `Retry-After: 5` when no slot is free (FR-13.5). A lookup that outlives its request keeps its slot, so slow name servers cannot take the thread pool that sign-ins and uploads need |
| Security log | 90 days and at most 100 000 rows (`AUDIT_MAX_ROWS`), as the owner chose (FR-22.5) |
| New-task draft | Saved from `page-token.js` from the first keystroke, before the page module loads (UI-13); the owner mark is now a synchronous 64-bit hash |
| Tests | 7 new: 4 for the DNS limiter (a private server with slowed DNS), 2 for log retention (a private server with a moved clock), 1 UI test for early typing. Each fails on the code before the change; a mutation that frees the DNS slot on timeout is caught |

Author self-check on Windows: typecheck passed; regular suite with coverage **573 passed** (server 88.9% lines / 84.8% branches: the limiter is exercised on private servers, which are not measured); hunt 49 of 49; Firefox and WebKit: one run had a single WebKit failure in "going Back to the previous user's page", not repeated in two full runs and 68 targeted runs, then 235 passed, 4 skipped.


## The last two planned defects (feat/planned-defects)

| Area | Change |
| --- | --- |
| FN-11 | The secure app had no double-submit guard: a double click on "Add task" on a slow network created two tasks (found by writing the detector first). Fixed: the form ignores a submit while one is in flight and disables the button; new requirement FR-3.14. With `BUGS=FN-11` the guard is off |
| SEC-18 | ReDoS modelled on the Stack Overflow outage of July 2016: with the defect on, tag spaces are trimmed with `/^\s+\|\s+$/` before the length check, and a tag of `a`, 60 000 spaces and `a` holds the server for about a second instead of milliseconds. The detector needs a 422 in under 250 ms (NFR-6) |
| Catalogue | 49 executable defects; every catalogue row now has a switch, a detector and a manual report |

A character rule for tags was considered for SEC-18 and rejected: it would refuse the `<svg/onload=x>` and `=tag` values that the SEC-05 and SEC-12 tests rely on.

Author self-check on Windows: typecheck passed; regular suite with coverage **566 passed**; hunt 49 of 49 caught; isolation run for all 49 IDs; MCP 26 and report 10 tests passed; traceability 97 of 102 automated. Reverse check: FN-11 fails on the code before the fix (two tasks), SEC-18 is caught at 1.3 s.

## Quality improvements (PR #15)

| Area | Change |
| --- | --- |
| Page coverage | Recorded across the navigations a test makes (goto, reload, back, forward): Chromium drops a page's counters when it navigates, so before only the last page of a test was counted. Thresholds raised to 84% lines and 73% branches |
| New tests | 18: 13 UI edge cases found by the coverage report, the due date by role (editor and viewer, FR-17.5), 3 storage tests across a restart (FR-10.2). Each was checked against a deliberately broken app |
| Traceability | A requirement can be split into named parts (`@FR-17.5:editor`); the check fails while a part has no test. 96 of 101 requirements automated, 5 checked another way |
| Browsers | `npm run test:cross-browser` and a CI job run the UI suite in Firefox and WebKit. It found a real defect in Firefox: after another user signed in, the page reload put the previous user's typed comment back into the field (UI-13). Fixed with `autocomplete="off"` on the forms with typed text |
| Process | `npm run docs:links` checks every relative link and anchor in the Markdown files, also in CI; the PR template has a rule for stacked pull requests |

Author self-check on Windows: typecheck passed; regular suite with coverage **564 passed** (server 90% lines / 85% branches, pages 86% / 75%); hunt 47 of 47 caught; Firefox and WebKit 233 passed, 4 skipped; MCP 26 and report 10 tests passed; links and traceability checks passed.

## Due-date consistency pilot (PR #14, merged)

One new UI/API/reload test covers setting and clearing the due date with a fresh account. Both temporary fake-save/fake-clear mutations were caught by independent API reads; app source restored. [Scope and evidence](docs/due-date-consistency-pilot.md).

Author self-check before the review fixes: typecheck passed; full regular suite **546 passed**, two workers, no retries (1.1 minutes); traceability check passed for 101 requirements and 546 tests. After the fixes from an independent Claude Code review, the pilot test passed three repetitions locally. Linux CI on the final revision `79223af` ran the full suite with code coverage (546 passed, thresholds met) and hunt mode (58 passed).

## Coverage and checklists (feat/coverage-checklists)

| Area | Change |
| --- | --- |
| Requirements | Requirement tags on the tests; [docs/traceability.md](docs/traceability.md) is generated: 95 of 101 requirements automated, 6 checked by review or CI with the reason; CI check |
| Code | `npm run test:coverage`: V8 coverage of the server and the pages, reports published with the test report, thresholds in CI |
| Tests | 13 new: 7 edge cases found by the coverage report, 6 UI tests for UI-1/UI-10 and FR-2.6; 545 in total |
| Checklists | [docs/checklists](docs/checklists/README.md): smoke, regression linked to tests, new defect, test design; PR template |

Checks: typecheck; 545 passed with and without coverage (server lines 90%, branches 85%; pages lines 83%, branches 69%, V8 numbers); every new test fails on a deliberately broken app; traceability check passes.

## Review of 2026-12

Codex reviewed the app, the MCP server and CI; Claude reviewed the tests, utilities and documents, verified all twelve Codex findings against the code and fixed them. Decisions and reasons: [DECISIONS.md](DECISIONS.md).

| Area | Change |
| --- | --- |
| Avatar by URL | IPv6 transition ranges refused; one 5 s budget including DNS; refused answers cut off instead of drained |
| Password reset | At most three live links per account (FR-19.4); used and expired rows deleted |
| Summary | "Today" by profile zone first (FR-17.2), as the task list already did |
| Names | Control and text-direction characters refused in usernames, display names and file names |
| Downloads | `Cache-Control: private, no-store`; If-Match compares the tag exactly |
| Task page | Bound to the session it was opened with (UI-13) |
| MCP server | Process trees stopped; a closed stdin shuts the server down |
| CI and dependencies | Actions pinned to SHAs; Playwright 1.66.1, TypeScript 7.1.2, MCP SDK 2.6.0 (replaces Dependabot PRs #8–#11) |
| Tests | 25 new tests; CSS locators replaced by test ids; FN-12 detector waits for the page before typing |

## Validation

Author self-check on Windows, Node.js 26.15.0, Chromium through Playwright 1.66.1. Codex reviews the diff separately.

- TypeScript: `npm run typecheck` — passed.
- Secure suite: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 532 passed.
- Hunt: `npm run test:hunt -- all --workers=2` — 47 of 47 enabled defects caught.
- Isolation of the detectors touched by the change (SEC-05a/b, SEC-07a/b, SEC-08, SEC-09, SEC-10c, SEC-11b, FN-03, FN-07, FN-12, FN-16, FN-20) — caught, others green.
- Reverse check: every new test fails on the code from `main` (22 API, 2 UI, 2 MCP); tests that only guard normal behaviour pass there, as intended.
- MCP: `npm run test:mcp` — 26 passed; report verdicts: `npm run test:report` — 10 passed.
- `npm audit` — 0 vulnerabilities; actionlint 1.7.12 — passed; Markdown links — none broken.

Linux and macOS process-group handling in the MCP server is covered by CI only (it runs on Ubuntu), not by a local run.

## Earlier work

Stages 1–7 and the maintenance of 2026-12-14 are merged and published: [secure report](https://m-shek.github.io/playwright-taskflow/), [defect evidence](https://m-shek.github.io/playwright-taskflow/bug-report.html). Independent review gaps from that time remain for stages 2 and 6 and the end of stage 3; this review covered the current code as a whole, not those stages one by one.

## Next priorities

1. Keep the regular suite, traceability and coverage checks green as new tests are added; PR #12 and PR #13 are already merged.
2. Raise the coverage thresholds as tests grow. What remains uncovered on the server is mostly planted-defect branches; on the pages, code that runs just before a page leaves on its own, which Chromium does not let a test measure.
3. The items left after the December review are closed ([docs/backlog.md](docs/backlog.md#5-open-after-the-review-of-2026-12)).
4. SEC-18 and FN-11 are implemented (feat/planned-defects). Next candidates for new defects are in [docs/backlog.md](docs/backlog.md).
5. Kanban F-01: requirements approved ([docs/requirements-v3.md](docs/requirements-v3.md)); done (stages K1–K4); push and pull request after the owner's approval.

---

<a id="ru"></a>
[English](#taskflow--status-and-next-steps) · **Русский**

# TaskFlow — состояние и следующие шаги

Обновлено: **28.12.2026**. PR #12–#18 слиты в `main`; канбан-доска (F-01) в `main`. ТЗ 3.1 (пять кандидатов из бэклога) реализовано в ветке `docs/backlog-requirements`, этапы B1–B4.

## Кандидаты из бэклога, ТЗ 3.1, этапы B1–B4 (docs/backlog-requirements)

| Область | Изменение |
| --- | --- |
| Требования | [docs/requirements-v3-1.md](docs/requirements-v3-1.md#ru): FR-3.15, FR-14.5, FR-17.6–17.8, FR-19.5; владелец принял все предложения Q-B1…Q-B6 |
| Список задач (B1) | Неудачное изменение done перезагружает список с сервера; выполненная задача не бывает просроченной; «· today» у открытой задачи со сроком сегодня, оставшиеся дни — только по календарной дате |
| Даты (B2) | `formatDue` в `dates.js`: средний стиль языка браузера в полночь UTC в списке, на странице задачи и на доске; API и CSV остаются в `YYYY-MM-DD`. Тесты пользуются `dueText()`; язык Playwright закреплён как `en-US` |
| Ссылки сброса и общие данные (B3) | Полные ссылки сброса из `APP_URL` (никогда из заголовков запроса; без него — `localhost` с предупреждением); общий список описывает владельца только именем |
| Дефекты | FN-30, FN-31, FN-32, FN-33a, FN-33b, SEC-22, SEC-23 с детекторами и ручными отчётами (всего 66) |
| Тесты | 14 новых тестов и 7 детекторов; детектор FN-18 теперь ждёт первой загрузки перед фильтром (поздний первый ответ мог перерисовать нефильтрованный список) |

Самопроверка автором на Windows: typecheck пройден; обычный набор с покрытием **637 passed** (страницы 84,9% строк, 73,3% ветвлений, выше минимума 84/73); охота и изоляция всех 66 ID; Firefox/WebKit 285 passed, 4 skipped; MCP 26, MCP hunt e2e и витрина 10 тестов пройдены; проверки ссылок и трассировки пройдены (130 требований, все покрыты).

## Канбан-доска, этапы K1–K4 (feat/kanban-board)

| Область | Изменение |
| --- | --- |
| Требования | [docs/requirements-v3.md](docs/requirements-v3.md#ru) согласовано владельцем; две детали уточнены при реализации: хотя бы одна колонка кроме Done и 403 для пользователя с доступом к задаче |
| API | `GET /api/board`, `POST/PATCH/DELETE /api/board/columns`, `PATCH /api/tasks/:id/position` с If-Match; Done связана с флагом выполнения; лимиты WIP на всех путях (перенос, отметка выполнения, новая задача). Логика в `app/board.js`, каждое изменение синхронно или в одной транзакции |
| Данные | Таблица `board_columns`; `tasks.column_id` и `tasks.position` добавляются в существующие базы; задачи, созданные до доски, ставятся на неё при первом обращении |
| Дефекты | SEC-20, SEC-21, FN-24, FN-26, FN-27 с детекторами и ручными отчётами (всего 54) |
| Страница доски (K2) | `/board.html`, ссылка из списка задач: карточки с тегами, приоритетом и отметкой Overdue; перетаскивание мышью и касанием за ручку; клавиатурный диалог «Move to» (колонка и позиция); объявление о переносе с фокусом на карточке; число карточек с лимитом и отметкой «full»; колонки добавляются, переименовываются, ограничиваются и удаляются на месте. Дефекты FN-25 и FN-29 (всего 56), 6 UI-тестов |
| Сбои и быстрые переносы (K3) | Неудачный перенос (сеть, 409, 5xx) перезагружает доску с сервера и показывает сообщение; переносы одной карточки идут в очереди, поэтому побеждает последний выбор. Дефекты FN-22, FN-23, FN-28 (всего 59), ещё 4 UI-теста |
| Трассировка | Читает ТЗ 3.0; `IN_PROGRESS` в `scripts/traceability.mjs` перечисляет требования ещё не сделанных этапов (сейчас пуст) |

Самопроверка автором на Windows: typecheck пройден; обычный набор с покрытием — **616 прошли** (страницы: 84,6% строк, 73,3% ветвей, выше минимума 84/73); охота и изоляция по всем 59 ID; Firefox/WebKit — 247 прошли, 4 пропущены; тесты MCP (26) и витрины (10) прошли; проверки ссылок и трассировки пройдены (124 требования: 119 автотестами, 5 иначе).

## Бэклог после декабрьского ревью (PR #17, слит)

| Область | Изменение |
| --- | --- |
| DNS аватара | Не больше двух поисков адреса одновременно, очередь из 20 в пределах 5 с, 503 с `Retry-After: 5`, если места нет (FR-13.5). Поиск, переживший свой запрос, держит место, поэтому медленные DNS-серверы не займут пул потоков, нужный входу и загрузкам |
| Журнал безопасности | 90 дней и не больше 100 000 строк (`AUDIT_MAX_ROWS`), как решил владелец (FR-22.5) |
| Черновик новой задачи | Сохраняется из `page-token.js` с первого нажатия, до загрузки модуля страницы (UI-13); отметка владельца теперь синхронный 64-битный хеш |
| Тесты | 7 новых: 4 для ограничителя DNS (отдельный сервер с замедленным DNS), 2 для хранения журнала (отдельный сервер со сдвигаемыми часами), 1 UI-тест раннего ввода. Каждый падает на коде до изменения; мутация, освобождающая место DNS по таймауту, поймана |

Самопроверка автором на Windows: typecheck пройден; обычный набор с покрытием — **573 прошли** (сервер 88,9% строк / 84,8% ветвлений: ограничитель проверяется на отдельных серверах, которые не измеряются); охота — 49 из 49; Firefox и WebKit: в одном прогоне один сбой WebKit в тесте «going Back to the previous user's page», не повторился ни в двух полных прогонах, ни в 68 точечных, затем 235 прошли, 4 пропущены.


## Последние два запланированных дефекта (feat/planned-defects)

| Область | Изменение |
| --- | --- |
| FN-11 | В безопасной версии не было защиты от повторной отправки: двойной клик «Add task» на медленной сети создавал две задачи (нашлось, когда детектор написали первым). Исправлено: форма игнорирует отправку, пока предыдущая не завершилась, и отключает кнопку; новое требование FR-3.14. С `BUGS=FN-11` защита выключена |
| SEC-18 | ReDoS по образцу сбоя Stack Overflow в июле 2016 года: с включённым дефектом пробелы в тегах обрезаются через `/^\s+\|\s+$/` до проверки длины, и тег из `a`, 60 000 пробелов и `a` занимает сервер примерно на секунду вместо миллисекунд. Детектор требует 422 быстрее 250 мс (NFR-6) |
| Каталог | 49 исполняемых дефектов; у каждой строки каталога теперь есть переключатель, детектор и ручной отчёт |

Правило на символы в тегах для SEC-18 рассматривалось и отклонено: оно отклоняло бы значения `<svg/onload=x>` и `=tag`, на которые опираются тесты SEC-05 и SEC-12.

Самопроверка автором на Windows: typecheck пройден; обычный набор с покрытием — **566 прошли**; охота — пойманы 49 из 49; изоляция прогнана для всех 49 ID; тесты MCP (26) и витрины (10) прошли; трассировка — 97 из 102 автоматизированы. Проверка от обратного: FN-11 падает на коде до исправления (две задачи), SEC-18 пойман за 1,3 с.

## Улучшения качества (PR #15)

| Область | Изменение |
| --- | --- |
| Покрытие страниц | Собирается через все переходы, которые делает тест (goto, reload, назад, вперёд): Chromium сбрасывает счётчики страницы при переходе, поэтому раньше учитывалась только последняя страница теста. Пороги подняты до 84% строк и 73% ветвлений |
| Новые тесты | 18: 13 граничных случаев UI по отчёту покрытия, срок по ролям (редактор и читатель, FR-17.5), 3 теста хранения после перезапуска (FR-10.2). Каждый проверен на намеренно сломанном приложении |
| Трассировка | Требование можно разделить на названные части (`@FR-17.5:editor`); проверка падает, пока у части нет теста. Автотестами проверяются 96 из 101 требования, 5 — иначе |
| Браузеры | `npm run test:cross-browser` и задание CI прогоняют набор UI в Firefox и WebKit. Нашёлся реальный дефект в Firefox: после входа другого пользователя перезагрузка возвращала в поле комментарий, набранный предыдущим (UI-13). Исправлено через `autocomplete="off"` у форм с вводимым текстом |
| Процесс | `npm run docs:links` проверяет все относительные ссылки и якоря в файлах Markdown, в том числе в CI; в шаблоне PR есть правило для PR поверх другой ветки |

Самопроверка автором на Windows: typecheck пройден; обычный набор с покрытием — **564 прошли** (сервер 90% строк / 85% ветвлений, страницы 86% / 75%); охота — пойманы 47 из 47; Firefox и WebKit — 233 прошли, 4 пропущены; тесты MCP (26) и витрины (10) прошли; проверки ссылок и трассировки пройдены.

## Пилот согласованности срока (PR #14, слит)

Один новый UI/API/reload-тест проверяет изменение и очистку срока на отдельном аккаунте. Обе временные мутации — имитация записи и имитация очистки — пойманы независимым чтением API; исходник приложения восстановлен. [Границы и доказательства](docs/due-date-consistency-pilot.md#ru).

Самопроверка автором до правок по ревью: typecheck пройден; полный обычный набор — **546 прошли**, два worker, без повторов (1,1 минуты); трассировка — 101 требование и 546 тестов. После правок по независимому ревью Claude Code пилотный тест локально прошёл три повтора. Linux CI на итоговой ревизии `79223af` прогнал полный набор с покрытием кода (546 прошли, пороги соблюдены) и режим hunt (58 прошли).

## Покрытие и чек-листы (feat/coverage-checklists)

| Область | Изменение |
| --- | --- |
| Требования | Теги требований у тестов; [docs/traceability.md](docs/traceability.md#ru) собирается скриптом: 95 из 101 требования автоматизированы, 6 проверяются ревью или CI с объяснением; проверка в CI |
| Код | `npm run test:coverage`: замер V8 для сервера и страниц, отчёты публикуются вместе с отчётом тестов, пороги в CI |
| Тесты | 13 новых: 7 граничных случаев по отчёту покрытия, 6 UI-тестов на UI-1/UI-10 и FR-2.6; всего 545 |
| Чек-листы | [docs/checklists](docs/checklists/README.md#ru): smoke, регрессия со ссылками на тесты, новый дефект, тест-дизайн; шаблон PR |

Проверки: typecheck; 545 прошли с замером и без (сервер: строки 90%, ветвления 85%; страницы: строки 83%, ветвления 69%, по V8); каждый новый тест падает на намеренно сломанном приложении; проверка трассировки проходит.

## Ревью 12.2026

Codex проверил приложение, MCP-сервер и CI; Claude проверил тесты, утилиты и документы, сверил все двенадцать находок Codex с кодом и исправил их. Решения и причины — в [DECISIONS.md](DECISIONS.md).

| Область | Изменение |
| --- | --- |
| Аватар по ссылке | Переходные диапазоны IPv6 отклоняются; один бюджет 5 с вместе с DNS; отклонённые ответы обрываются, а не дочитываются |
| Сброс пароля | Не больше трёх действующих ссылок на аккаунт (FR-19.4); использованные и просроченные записи удаляются |
| Сводка | «Сегодня» сначала по поясу профиля (FR-17.2), как уже работал список задач |
| Имена | Управляющие символы и символы смены направления текста отклоняются в именах пользователей, отображаемых именах и именах файлов |
| Скачивание | `Cache-Control: private, no-store`; If-Match сравнивает тег точно |
| Страница задачи | Привязана к сессии, с которой открыта (UI-13) |
| MCP-сервер | Деревья процессов останавливаются; закрытый stdin завершает сервер |
| CI и зависимости | Actions закреплены на SHA; Playwright 1.66.1, TypeScript 7.1.2, MCP SDK 2.6.0 (заменяет PR Dependabot №8–№11) |
| Тесты | 25 новых тестов; CSS-локаторы заменены на test id; детектор FN-12 ждёт готовности страницы перед вводом |

## Проверки

Самопроверка автором на Windows, Node.js 26.15.0, Chromium через Playwright 1.66.1. Codex отдельно проверяет изменения.

- TypeScript: `npm run typecheck` — успешно.
- Безопасный режим: `npx playwright test --workers=2 --retries=0 --fail-on-flaky-tests` — 532 теста прошли.
- Охота: `npm run test:hunt -- all --workers=2` — пойманы все 47 включённых дефектов.
- Изоляция детекторов, затронутых изменениями (SEC-05a/b, SEC-07a/b, SEC-08, SEC-09, SEC-10c, SEC-11b, FN-03, FN-07, FN-12, FN-16, FN-20) — пойманы, остальные зелёные.
- Проверка от обратного: каждый новый тест падает на коде из `main` (22 API, 2 UI, 2 MCP); тесты, охраняющие обычное поведение, там проходят, как и должны.
- MCP: `npm run test:mcp` — 26 прошли; результаты витрины: `npm run test:report` — 10 прошли.
- `npm audit` — 0 уязвимостей; actionlint 1.7.12 — успешно; ссылки Markdown — битых нет.

Работа с группами процессов в Linux и macOS в MCP-сервере проверяется только в CI (он работает на Ubuntu), локально не запускалась.

## Прошлые работы

Этапы 1–7 и доработки 14.12.2026 слиты и опубликованы: [безопасный отчёт](https://m-shek.github.io/playwright-taskflow/), [витрина дефектов](https://m-shek.github.io/playwright-taskflow/bug-report.html). Пробелы независимого ревью тех этапов остаются для этапов 2 и 6 и конца этапа 3; это ревью охватило текущий код целиком, а не эти этапы по отдельности.

## Следующие приоритеты

1. Сохранять зелёными обычный набор, трассировку и проверки покрытия при добавлении тестов; PR #12 и PR #13 уже слиты.
2. Поднимать пороги покрытия по мере роста тестов. На сервере непокрытыми остаются в основном ветки встроенных дефектов, на страницах — код, который выполняется прямо перед уходом со страницы; такой код Chromium измерить не даёт.
3. Пункты, оставшиеся после декабрьского ревью, закрыты ([docs/backlog.md](docs/backlog.md#5-открыто-после-ревью-122026)).
4. SEC-18 и FN-11 реализованы (feat/planned-defects). Следующие кандидаты в дефекты — в [docs/backlog.md](docs/backlog.md#ru).
5. Канбан F-01: требования согласованы ([docs/requirements-v3.md](docs/requirements-v3.md#ru)); сделан (этапы K1–K4); отправка и pull request — после одобрения владельца.
