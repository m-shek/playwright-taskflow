<a id="en"></a>
**English** · [Русский](#ru)

# TaskFlow 3.1 — backlog candidates: requirements

| | |
| --- | --- |
| Version | 3.1 (approved by the owner on 2026-12-28; implemented in stages B1–B4 on 2026-12-28, see section 6) |
| Based on | [Specification 1.0](requirements.md), [specification 2.0](requirements-v2.md), [specification 3.0](requirements-v3.md), [backlog section 1](backlog.md), [bug catalogue](bug-catalog.md) |
| Date | 2026-12-28 |
| Scope | Five backlog candidates the owner chose on 2026-12-28: IDEA-FN-01…04, IDEA-SEC-20, IDEA-SEC-06b |

## 1. Why these five

Each candidate is a bug class the project does not show yet: a UI that shows a state the server does not have, date logic that depends on the time of day or the language, a link poisoned through the `Host` header, and personal data leaking through a shared object. Each needs a small feature or an explicit rule first; the defect is then planted against that rule.

One detail was settled while building: the first FN-32 variant (days counted from this moment) made the FN-14 detector fail with only FN-32 on, so FN-32 was narrowed to the last 24 hours before the due day.

Two backlog IDs are taken by the kanban defects, so the new defects get new numbers: IDEA-SEC-20 becomes SEC-22 and IDEA-SEC-06b becomes SEC-23.

## 2. Requirements

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-3.15 | When a change of `done` from the task list fails (network error, 409, 5xx), the checkbox, the row and the counters return to the state the server has, and a message says why. A task never looks done in the list while the server has it open, or the other way round. | FN-30 |
| FR-14.5 | Responses about a shared task describe the owner and the other participants by `id` and `username` only. Email, account role, password hash and other profile fields of one user never reach another user, in any response (as SEC-06 for one's own profile). | SEC-23 |
| FR-17.6 | A done task is never overdue: no "Overdue" mark in the list, on the task page or on the board, and it is not counted in `overdue` of `GET /api/stats`. Unticking `done` brings the mark back if the date has passed. | FN-31 |
| FR-17.7 | An open task due today shows "· today" after the date. The number of days left (FR-17.4) depends only on today's calendar date in the user's time zone, not on the time of day: at 00:05 and at 23:55 the same task shows the same number. | FN-32 |
| FR-17.8 | Due dates in the list, on the task page and on the board are shown in the format of the browser language (`navigator.language`), with the medium date style: "Dec 30, 2026" for `en-US`, "30 дек. 2026 г." for `ru-RU`. The shown date is the same calendar date in every time zone. The API, the CSV export and the date input keep `YYYY-MM-DD`; the interface text stays English. | FN-33a, FN-33b |
| FR-19.5 | The reset e-mail holds an absolute link built from the configured site address `APP_URL`, never from the `Host`, `X-Forwarded-Host` or `Origin` headers of the request. The token stays in the fragment (FR-19.2). Without `APP_URL` the server uses `http://localhost:<PORT>` and warns at start. | SEC-22 |

## 3. Planted defect candidates

Each defect gets a switch, one detector and a manual report, as all current defects do.

| ID | Defect | Registry | Detector idea |
| --- | --- | --- | --- |
| FN-30 | A failed change of `done` is not rolled back: the checkbox stays ticked and the task looks done | Optimistic update without rollback | `page.route` aborts the `PATCH`; the checkbox is clear and the API still has `done: false` |
| FN-31 | A done task with a past date keeps the "Overdue" mark in the task list | Stale derived state | A done task with yesterday's date: no mark in the list, on the task page and on the board; `overdue` in stats is 0 |
| FN-32 | Less than 24 hours before the due day begins counts as "today": at 09:00 a task due tomorrow shows "today" | Date arithmetic on instants instead of calendar dates | `page.clock` at 09:00 and at 23:55: a task due tomorrow shows "in 1 day" both times |
| FN-33a | The date format ignores the browser language: always `en-US` | Locale ignored · i18n | Contexts with `locale: 'ru-RU'` and `'en-US'` show different, correct formats |
| FN-33b | The date is parsed as UTC midnight and shown in the local zone: west of UTC it is one day earlier | Time zone shift: a calendar date treated as an instant | Context with `timezoneId: 'America/New_York'`: a task due 2026-12-30 shows Dec 30 |
| SEC-22 | The reset link is built from the `Host` header: password reset poisoning | A07:2025 · API2:2023 · CWE-640 | `POST /api/password-reset` with `Host: evil.example`: the link in the outbox starts with `APP_URL` |
| SEC-23 | The "Shared with me" list sends the owner's email | A01:2025 · API3:2023 · CWE-200 | Walk the JSON of every response the editor and the viewer get: no email of another user anywhere |

## 4. Out of scope

- A language setting in the profile and translation of the interface: only the date format follows the browser (FR-17.8).
- Relative dates ("tomorrow", "next Monday"): only "· today" and "in N days".
- Rollback of other optimistic actions in the list: only `done` (FR-3.15); the board already has FR-26.4.

## 5. Decisions

The owner accepted every proposal below on 2026-12-28.

| ID | Question | Decision |
| --- | --- | --- |
| Q-B1 | IDEA-FN-04 holds two different bugs: the language is ignored, and the date shifts by a day in some zones. One defect or two? | Two, FN-33a and FN-33b, as FN-04a/b: the shift is the more realistic bug and catches people who only test in their own zone |
| Q-B2 | Where does the date format come from: the browser language or a new profile field? | The browser language (`navigator.language`): no new field, and Playwright sets it with `locale` per context |
| Q-B3 | Is FN-30 only about the task list, or also the board and the task page? | Only the list (FR-3.15): the board already has rollback (FR-26.4, FN-22), and the task page has no `done` checkbox |
| Q-B4 | What does a task due today show? | "· today" after the date, nothing when done; overdue stays a separate mark |
| Q-B5 | `APP_URL` is missing: refuse to start or fall back? | Fall back to `http://localhost:<PORT>` with a warning at start, as `DEV_OUTBOX` warns now; tests set it explicitly |
| Q-B6 | Where is FN-31 planted? | In the task list only; the detector still checks the list, the task page, the board and stats, so a defect in any of them is caught |

## 6. Implementation order

| Stage | Content | Defects |
| --- | --- | --- |
| B1 | Task list: rollback of `done`, done tasks are never overdue, "· today" and days left by calendar date | FN-30, FN-31, FN-32 |
| B2 | Date format by browser language in the list, task page and board; existing tests that read "Due 2026-…" move to a helper | FN-33a, FN-33b |
| B3 | `APP_URL` and absolute reset links; participant fields in shared responses | SEC-22, SEC-23 |
| B4 | Detectors, manual reports, catalogue, traceability reads this file, CI in both modes, README | all of the above |

Every stage ends with green CI in both modes. Page coverage is close to its minimum (84.58/73.32 against 84/73), so every new branch in a page comes with a UI test in the same stage.

---

<a id="ru"></a>
[English](#en) · **Русский**

# TaskFlow 3.1 — кандидаты из бэклога: требования

| | |
| --- | --- |
| Версия | 3.1 (согласована владельцем 28.12.2026; реализована в этапах B1–B4 28.12.2026, см. раздел 6) |
| Основа | [ТЗ 1.0](requirements.md#ru), [ТЗ 2.0](requirements-v2.md#ru), [ТЗ 3.0](requirements-v3.md#ru), [бэклог, раздел 1](backlog.md#ru), [каталог дефектов](bug-catalog.md#ru) |
| Дата | 2026-12-28 |
| Объём | Пять кандидатов из бэклога, выбранных владельцем 28.12.2026: IDEA-FN-01…04, IDEA-SEC-20, IDEA-SEC-06b |

## 1. Почему эти пять

Каждый кандидат — класс ошибок, которого в проекте ещё нет: интерфейс показывает состояние, которого нет на сервере; логика дат зависит от времени суток или языка; ссылка подменяется через заголовок `Host`; личные данные утекают через общий объект. Для каждого сначала нужна небольшая функция или явное правило, а дефект закладывается против этого правила.

Одна деталь уточнена при реализации: первый вариант FN-32 (дни от текущего момента) ронял детектор FN-14 при одном включённом FN-32, поэтому FN-32 сужен до последних 24 часов перед днём срока.

Два номера из бэклога заняты дефектами канбана, поэтому новые дефекты получают новые номера: IDEA-SEC-20 становится SEC-22, IDEA-SEC-06b — SEC-23.

## 2. Требования

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-3.15 | Если изменение `done` из списка задач не удалось (обрыв сети, 409, 5xx), флажок, строка и счётчики возвращаются к состоянию сервера, а сообщение объясняет причину. Задача никогда не выглядит выполненной в списке, если на сервере она открыта, и наоборот. | FN-30 |
| FR-14.5 | Ответы об общей задаче описывают владельца и других участников только полями `id` и `username`. Email, роль аккаунта, хеш пароля и другие поля профиля одного пользователя никогда не попадают к другому ни в одном ответе (как SEC-06 для собственного профиля). | SEC-23 |
| FR-17.6 | Выполненная задача никогда не просрочена: нет отметки «Overdue» ни в списке, ни на странице задачи, ни на доске, и она не входит в `overdue` в `GET /api/stats`. Если снять `done`, а срок прошёл, отметка возвращается. | FN-31 |
| FR-17.7 | У открытой задачи со сроком сегодня после даты стоит «· today». Число оставшихся дней (FR-17.4) зависит только от сегодняшней календарной даты в часовом поясе пользователя, а не от времени суток: в 00:05 и в 23:55 одна и та же задача показывает одно и то же число. | FN-32 |
| FR-17.8 | Сроки в списке, на странице задачи и на доске показываются в формате языка браузера (`navigator.language`), средним стилем: «Dec 30, 2026» для `en-US`, «30 дек. 2026 г.» для `ru-RU`. Показанная дата — та же календарная дата в любом часовом поясе. API, выгрузка CSV и поле ввода даты остаются в `YYYY-MM-DD`; тексты интерфейса остаются английскими. | FN-33a, FN-33b |
| FR-19.5 | В письме сброса — полная ссылка, построенная из настроенного адреса сайта `APP_URL`, никогда не из заголовков запроса `Host`, `X-Forwarded-Host` или `Origin`. Токен остаётся во фрагменте (FR-19.2). Без `APP_URL` сервер берёт `http://localhost:<PORT>` и предупреждает при запуске. | SEC-22 |

## 3. Кандидаты во встроенные дефекты

Каждый дефект получает переключатель, один детектор и ручной отчёт, как все текущие дефекты.

| ID | Дефект | Реестр | Идея детектора |
| --- | --- | --- | --- |
| FN-30 | Неудачное изменение `done` не откатывается: флажок остаётся отмеченным, задача выглядит выполненной | Оптимистичное обновление без отката | `page.route` обрывает `PATCH`; флажок снят, в API по-прежнему `done: false` |
| FN-31 | Выполненная задача с прошедшим сроком сохраняет отметку «Overdue» в списке задач | Устаревшее производное состояние | Выполненная задача со вчерашним сроком: нет отметки в списке, на странице задачи и на доске; `overdue` в статистике — 0 |
| FN-32 | Меньше 24 часов до начала дня срока считается «today»: в 09:00 задача со сроком завтра показывает «today» | Арифметика моментов времени вместо календарных дат | `page.clock` на 09:00 и на 23:55: задача со сроком завтра оба раза показывает «in 1 day» |
| FN-33a | Формат даты не следует языку браузера: всегда `en-US` | Игнорирование локали · i18n | Контексты `locale: 'ru-RU'` и `'en-US'` показывают разные правильные форматы |
| FN-33b | Дата разбирается как полночь UTC и показывается в местном поясе: западнее UTC — на день раньше | Сдвиг часового пояса: календарная дата как момент времени | Контекст с `timezoneId: 'America/New_York'`: задача со сроком 2026-12-30 показывает 30 декабря |
| SEC-22 | Ссылка сброса строится из заголовка `Host`: подмена ссылки сброса пароля | A07:2025 · API2:2023 · CWE-640 | `POST /api/password-reset` с `Host: evil.example`: ссылка в outbox начинается с `APP_URL` |
| SEC-23 | Список «Shared with me» отдаёт email владельца | A01:2025 · API3:2023 · CWE-200 | Обход JSON всех ответов, которые получают редактор и читатель: нигде нет email другого пользователя |

## 4. Вне рамок

- Настройка языка в профиле и перевод интерфейса: языку браузера следует только формат даты (FR-17.8).
- Относительные даты («завтра», «в следующий понедельник»): только «· today» и «in N days».
- Откат других оптимистичных действий в списке: только `done` (FR-3.15); у доски уже есть FR-26.4.

## 5. Решения

Владелец принял все предложения ниже 28.12.2026.

| ID | Вопрос | Решение |
| --- | --- | --- |
| Q-B1 | В IDEA-FN-04 две разные ошибки: язык игнорируется, и дата сдвигается на день в некоторых поясах. Один дефект или два? | Два, FN-33a и FN-33b, как FN-04a/b: сдвиг — более жизненная ошибка, её пропускают те, кто проверяет только в своём поясе |
| Q-B2 | Откуда берётся формат даты: язык браузера или новое поле профиля? | Язык браузера (`navigator.language`): нового поля нет, а Playwright задаёт его через `locale` для каждого контекста |
| Q-B3 | FN-30 — только список задач или ещё доска и страница задачи? | Только список (FR-3.15): у доски откат уже есть (FR-26.4, FN-22), а на странице задачи нет флажка `done` |
| Q-B4 | Что показывает задача со сроком сегодня? | «· today» после даты, у выполненной — ничего; просрочка остаётся отдельной отметкой |
| Q-B5 | Нет `APP_URL`: отказаться запускаться или взять значение по умолчанию? | Взять `http://localhost:<PORT>` с предупреждением при запуске, как сейчас предупреждает `DEV_OUTBOX`; тесты задают адрес явно |
| Q-B6 | Где закладывается FN-31? | Только в списке задач; детектор всё равно проверяет список, страницу задачи, доску и статистику, так что дефект в любом из мест будет пойман |

## 6. Порядок работ

| Этап | Содержание | Дефекты |
| --- | --- | --- |
| B1 | Список задач: откат `done`, выполненные задачи не просрочены, «· today» и оставшиеся дни по календарной дате | FN-30, FN-31, FN-32 |
| B2 | Формат даты по языку браузера в списке, на странице задачи и на доске; существующие тесты, которые читают «Due 2026-…», переходят на помощник | FN-33a, FN-33b |
| B3 | `APP_URL` и полные ссылки сброса; поля участников в ответах об общих задачах | SEC-22, SEC-23 |
| B4 | Детекторы, ручные отчёты, каталог, трассировка читает этот файл, CI в обоих режимах, README | все перечисленные |

Каждый этап заканчивается зелёным CI в обоих режимах. Покрытие страниц близко к минимуму (84.58/73.32 при 84/73), поэтому каждая новая ветка кода на странице приходит с UI-тестом в том же этапе.
