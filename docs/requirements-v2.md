<a id="en"></a>
**English** · [Русский](#ru)

# TaskFlow 2.0 — requirements

| | |
| --- | --- |
| Version | 2.0 (draft for approval) |
| Based on | [Specification 1.0](requirements.md), [bug catalogue](bug-catalog.md) |
| Date | 2026-11-29 |
| Implementation status | Stages 1–6 implemented; stage 7 implemented in the maintenance branch (merge and Pages release pending). Recorded independent review: stages 1, 4, 5 complete; stage 3 partial; stages 2, 6 pending. Current checks: [STATUS.md](../STATUS.md) |

## 1. Why version 2.0

Version 1.0 proves that the tests pass on a correct application. Version 2.0 proves more: **the tests find defects**. For this the product gets features where bugs most often live in real systems, and each of them has switchable defects planted from public registries (OWASP Top 10:2025, OWASP API Security Top 10:2023, CWE) and from functional testing practice.

The portfolio shows the full cycle: **registry → planted defect → reproduction → an autotest that catches it → fix → regression test**.

### 1.1. What the choice of features is based on

| Project | What was taken |
| --- | --- |
| [OWASP crAPI](https://owasp.org/projects/crapi) | Coverage of the whole OWASP API Top 10 in one realistic application |
| [VAmPI](https://github.com/erev0s/VAmPI) | A "vulnerable / secure mode" switch (variable `vulnerable=1/0`); the set: SQL injection, BOLA, mass assignment, user enumeration, ReDoS, missing limits, a weak JWT key |
| [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) | Linking every vulnerability to a category and difficulty level, progress by "challenges" |
| [Basic Calculator](https://testsheepnz.github.io/BasicCalculator.html), [Quackulator](https://www.spaceducking.com/apps/quackulator) | Several builds of one application with different functional bugs: calculations, validation, accessibility |
| [Academy Bugs](https://academybugs.com/find-bugs/), [BughuntLab](https://www.bughuntlab.com/) | A catalogue of planted functional defects as a learning target |

**How TaskFlow 2.0 differs.** VAmPI switches all vulnerabilities at once, while in TaskFlow **each defect is switched on separately**. This makes it possible to prove that a specific test catches a specific defect and does not fail by chance. Besides, every defect has a ready Playwright autotest, not just a description.

## 2. Defect mode

| ID | Requirement |
| --- | --- |
| BUG-MODE-1 | Defects are switched on with the `BUGS` environment variable: a comma-separated list of IDs (`BUGS=SEC-01,FN-03`) or `BUGS=all`. |
| BUG-MODE-2 | Defects are off by default. Without `BUGS` the application meets every requirement. |
| BUG-MODE-3 | If at least one defect is on, the server listens only on `127.0.0.1`, prints a warning to the console and shows a "Bug mode: …" strip on every page. |
| BUG-MODE-4 | `GET /api/health` returns the list of enabled defects so the tests know the run mode. |
| BUG-MODE-5 | Defect code is isolated: one switch function per defect, with a comment giving the ID and a registry link. |
| BUG-MODE-6 | An unknown ID in `BUGS` stops start-up with an error so a typo cannot give a false "all clean". |

## 3. New features

Every feature is useful to the product on its own. The "Defects" column shows which errors from the [catalogue](bug-catalog.md) it hosts.

### 3.1. SQLite storage

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-10.1 | Data is stored in the built-in `node:sqlite` (Node.js 22.5+). No external dependencies. | — |
| FR-10.2 | The database file is set by `DB_PATH`, default `:memory:`. | — |
| FR-10.3 | All queries are parameterized. | SEC-01 |

*Why the product needs it:* data survives a restart. *Why the portfolio needs it:* SQL injection becomes real, not an imitation.

### 3.2. Search, sorting and pagination

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-11.1 | `GET /api/tasks?q=` searches titles and tags case-insensitively. Title, tags and query are normalized to Unicode NFC: "é" as one character and `e` + U+0301 match; records saved before normalization are found too. | SEC-01, SEC-05, FN-10, FN-21 |
| FR-11.2 | `sort=created\|due\|priority`, `order=asc\|desc`. Priority is sorted by meaning (high > medium > low), not alphabetically. With `sort=due`, tasks without a due date go last in both directions. | FN-02, FN-13 |
| FR-11.3 | `page` and `pageSize` (1–50, default 20). The response contains `total` and `pages`. | FN-01, SEC-19 |
| FR-11.4 | The search string is shown in the UI as text ("Results for …"). | SEC-05 |
| FR-11.5 | `dueTo=YYYY-MM-DD` keeps tasks due no later than that date; the date itself is inside the range. An invalid date is 422. | FN-17 |

### 3.3. Roles and administration

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-12.1 | Roles: `user` and `admin`. The role is set only when the first administrator is created through `ADMIN_EMAIL`. | SEC-04 |
| FR-12.2 | `GET /api/admin/users`: the list of users (id, name, email, role, number of tasks). Only for `admin`, otherwise 403. | SEC-03, SEC-06 |
| FR-12.3 | `POST /api/admin/users/:id/block`: blocking. A blocked user cannot sign in, their tokens are invalidated. | FN-06 |
| FR-12.4 | API responses never contain the password hash, salt or internal fields. | SEC-06 |

*Why the product needs it:* account management. *Why the portfolio needs it:* checking function-level access (BFLA) and excessive data in responses.

### 3.4. Profile

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-13.1 | `PATCH /api/me` changes only `username` and `displayName`. Other fields are ignored. Usernames, display names and file names refuse control characters (C0, C1) and text-direction overrides (U+202A–U+202E, U+2066–U+2069, U+061C). | SEC-04 |
| FR-13.2 | Changing the password requires the current password and invalidates the other sessions. | SEC-10 |
| FR-13.3 | The avatar is loaded by URL: the server downloads the image (up to 1 MB, `image/png` or `image/jpeg`). Only public `http(s)` addresses are allowed. | SEC-07 |
| FR-13.4 | The avatar image is stored byte for byte: a phone photo keeps its EXIF orientation and is shown upright. | FN-15 |
| FR-13.5 | At most two avatar host lookups run at once; a lookup keeps its place until the name server answers, even after the request has given up. Other requests wait within their 5-second budget; one that gets no place in time, or finds 20 already waiting, gets 503 with `Retry-After: 5`. | — |

### 3.5. Sharing tasks

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-14.1 | The owner shares a task with another user by name: role `viewer` (read) or `editor` (read and change). | SEC-02 |
| FR-14.2 | Only the owner can delete a task and manage access. | SEC-02 |
| FR-14.3 | Revoking access takes effect immediately. | SEC-02 |
| FR-14.4 | Shared tasks are shown in a separate "Shared with me" section. | — |

*Why the product needs it:* working in pairs. *Why the portfolio needs it:* access control more complex than "mine / not mine", and this is exactly where real systems have IDOR.

### 3.6. Comments

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-15.1 | Comments (1–1000 characters) can be left on a task. Everyone with access to the task sees them. | SEC-02 |
| FR-15.2 | Simplified markup is supported: `**bold**`, `` `code` ``, `http(s)` links. Any HTML is shown as text. | SEC-05 |
| FR-15.3 | The author can delete their own comment, the task owner any comment. | SEC-03 |

### 3.7. Attachments

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-16.1 | A file up to 2 MB can be attached to a task: `png`, `jpg`, `pdf`, `txt`. The type is checked by content, not only by extension. | SEC-08 |
| FR-16.2 | The file is stored under a generated name. The original name is used only for display. | SEC-09 |
| FR-16.3 | Download sends `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store` (the CSV export too). | SEC-08 |

### 3.8. Due dates and statistics

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-17.1 | A task may have a due date `due` (a date without time). | FN-03 |
| FR-17.2 | A task is overdue if `due` is earlier than today's date **in the user's time zone** (a profile setting, by default from the browser). A task due "today" is not overdue. | FN-03 |
| FR-17.3 | Summary: total, done, overdue, completion percentage rounded to an integer. For zero tasks the percentage is 0. | FN-04 |
| FR-17.4 | For an open task with a future due date the list shows "in N days" — the number of calendar days in the user's zone, with no shift at the switch to summer time. | FN-14 |
| FR-17.5 | The owner and an editor change the due date on the task page; the "Overdue" mark is recomputed at once, without a reload. | FN-20 |

### 3.9. Plan and limits

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-18.1 | The free plan allows no more than 50 tasks. The 51st gets 403 with a clear message. | FN-05 |
| FR-18.2 | The limit holds for simultaneous requests too. | FN-05 |
| FR-18.3 | A task change accepts an `If-Match` header with the version. An outdated version is 409, with no silent overwrite. The tag is compared exactly: `"01"` is not version `1` and is refused with 400. | FN-07 |

*Why the product needs it:* the monetization model. *Why the portfolio needs it:* business logic and races — defects no scanner finds, only test design.

### 3.10. Password recovery

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-19.1 | `POST /api/password-reset` always answers 202, even for an unknown email. | SEC-11 |
| FR-19.2 | A link with a random single-use token lives 30 minutes. In the training version emails are written to `GET /api/dev/outbox` (development mode only). | SEC-10 |
| FR-19.3 | A used or expired token is 400. | SEC-10 |
| FR-19.4 | An account has at most 3 live reset links. Over the limit no e-mail is sent and the answer is still 202; used and expired links are deleted. | — |

### 3.11. Export

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-20.1 | `GET /api/tasks/export.csv` exports the user's tasks. | SEC-12 |
| FR-20.2 | Values starting with `=`, `+`, `-`, `@` are escaped so Excel does not run them as a formula. | SEC-12 |
| FR-20.3 | The `due` column: a date, or an empty cell if there is no due date. | FN-16 |

### 3.12. Sign-in and session protection

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-21.1 | After 5 failed sign-in attempts for an "email + IP" pair, sign-in is locked for 15 minutes (429). | SEC-11 |
| FR-21.2 | The token is a JWT (HS256) valid for 8 hours. The key comes from `JWT_SECRET`; without it the app generates a random key at start-up. | SEC-10 |
| FR-21.3 | Tokens with `alg: none`, a foreign signature or expired are rejected (401). | SEC-10 |
| FR-21.4 | After sign-in only internal addresses are allowed as the target (`?next=/tasks.html`). | SEC-13 |

### 3.13. Log and error handling

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-22.1 | Security log (`GET /api/admin/audit`): sign-ins, failed attempts, role changes, blocks, password changes. A role changes only when an administrator is assigned through `ADMIN_EMAIL` (FR-12.1), so the role event is `role_granted`. Filters `type`, `userId`, `email`, `limit` (1–200). | SEC-14 |
| FR-22.2 | Passwords and tokens are never written to the log. | SEC-14 |
| FR-22.3 | 500 errors do not disclose the stack trace, SQL or file paths. | SEC-15 |
| FR-22.4 | The server sends `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy` headers; CORS is allowed only for its own domain. | SEC-16 |
| FR-22.5 | The security log keeps events for 90 days and at most 100 000 rows (`AUDIT_MAX_ROWS`); older rows, and the oldest beyond the cap, are deleted. Age is checked on a write, at most once an hour. | — |

### 3.14. Deprecated API version

| ID | Requirement | Defects |
| --- | --- | --- |
| FR-23.1 | The old address `/api/v0/tasks` is switched off and answers 410 Gone. | SEC-17 |

### 3.15. UI accessibility

| ID | Requirement | Defects |
| --- | --- | --- |
| UI-10 | All new forms meet UI-1…UI-5 from specification 1.0. | FN-08 |
| UI-11 | Modal dialogs (sharing, attachments) trap focus and close on `Esc`. | FN-08 |
| UI-12 | The UI is usable at 375 px wide without horizontal scrolling. | FN-09 |
| UI-13 | An unfinished new task is kept if you leave the page and come back with "Back". The draft belongs to one sign-in token: after sign-out or another user's sign-in (in this or another tab, including on return with "Back") it is not shown, and the tab with the old page reloads. A new sign-in, even of the same user, starts with an empty form. The form is submitted only with the token the page was opened for. Text typed from the first moment, before the page script has loaded, is kept too. | FN-12 |
| UI-14 | A long title in the tab title is cut to 30 visible characters with "…"; emoji and accented letters are not cut apart. | FN-19 |

## 4. Defect testing requirements

| ID | Requirement |
| --- | --- |
| QA-10 | Every defect has a **detector test** in `tests/bugs/<ID>.spec.ts` with the defect ID and a registry link in its title. |
| QA-11 | In normal mode the detector passes (there is no defect). |
| QA-12 | With `BUGS=<ID>` the same detector **fails**. In defect mode it is marked `test.fail()`, so the run is green only if the test really failed. |
| QA-13 | CI runs two jobs: "secure" (no defects, all tests green) and "bug hunt" (`BUGS=all`, every detector must fail). |
| QA-14 | The HTML page `bug-report/bug-report.html` is built from the results: defect → registry → test → "caught / not caught". |
| QA-15 | A detector checks the **consequence** of the defect (other people's data read, a script ran, a limit exceeded), not the presence of a line of code. |
| QA-16 | For every defect the catalogue has manual reproduction steps. This is practice for a bug bounty report. |

## 5. Security of the project itself

- The application with defects on is meant only for local runs. In this mode the server does not accept external connections (BUG-MODE-3).
- The README and the start page warn: do not deploy with `BUGS` on an open network.
- Public demos and GitHub Pages show only reports, not a running vulnerable application.
- The SSRF defect (SEC-07) is checked only on local addresses of the test stand. The tests do not contact external services.

## 6. Implementation order

| Stage | Content | Result for the portfolio |
| --- | --- | --- |
| 1 | Defect mode, SQLite, search and pagination, roles and profile | SEC-01, 03, 04, 06; FN-01, 02 |
| 2 | Sharing, comments, export | SEC-02, 05, 12 |
| 3 | JWT, sign-in protection, password recovery, redirect | SEC-10, 11, 13 |
| 4 | Attachments, avatar by URL | SEC-07, 08, 09 |
| 5 | Due dates, statistics, plan, versions | FN-03…07 |
| 6 | Log, headers, errors, v0, accessibility | SEC-14…17; FN-08, 09 |
| 7 | CI with two modes, `bug-report.html` report | Showcase "N defects from registries — all caught" |

Every stage ends with green CI in both modes and an updated README.

The custom reporter generates `bug-report/bug-report.html` and `results.json` after each run. In hunt mode an enabled detector must fail as expected exactly once and carry its `detects` annotation; missing, skipped, duplicated or retried detectors fail the evidence check. CI publishes the hunt evidence at `/bug-report.html` beside the secure report after both jobs pass. Generated files are ignored by Git.

## 7. Out of scope

- Remote code execution, deserialization, XXE: they need dangerous libraries and are not needed for the demo.
- Real email sending, payments, OAuth.
- Supply chain (A03:2025) as a planted defect. Instead CI checks `npm audit` and the integrity of `package-lock.json` (section 4 of the catalogue).

---

<a id="ru"></a>
[English](#en) · **Русский**

# TaskFlow 2.0 — требования

| | |
| --- | --- |
| Версия | 2.0 (черновик для согласования) |
| Основа | [ТЗ 1.0](requirements.md), [каталог багов](bug-catalog.md) |
| Дата | 2026-11-29 |
| Статус реализации | Этапы 1–6 реализованы; этап 7 реализован в рабочей ветке (слияние и выпуск Pages ожидаются). Зафиксированное независимое ревью: этапы 1, 4, 5 завершены; этап 3 частично; этапы 2, 6 ожидают. Текущие проверки: [STATUS.md](../STATUS.md) |

## 1. Зачем версия 2.0

Версия 1.0 доказывает, что тесты проходят на правильном приложении. Версия 2.0 доказывает больше: **тесты находят дефекты**. Для этого в продукт добавляются функции, в которых в реальных системах чаще всего живут баги, и в каждую встроены отключаемые дефекты из публичных реестров (OWASP Top 10:2025, OWASP API Security Top 10:2023, CWE) и из практики функционального тестирования.

Портфолио показывает полный цикл: **реестр → встроенный дефект → воспроизведение → автотест, который его ловит → исправление → регрессионный тест**.

### 1.1. На чём основан выбор функций

| Проект | Что взято |
| --- | --- |
| [OWASP crAPI](https://owasp.org/projects/crapi) | Покрытие всего OWASP API Top 10 в одном реалистичном приложении |
| [VAmPI](https://github.com/erev0s/VAmPI) | Переключатель «уязвимый / безопасный режим» (переменная `vulnerable=1/0`); набор: SQL-инъекция, BOLA, mass assignment, перебор пользователей, ReDoS, отсутствие лимитов, слабый ключ JWT |
| [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) | Привязка каждой уязвимости к категории и уровню сложности, прогресс по «челленджам» |
| [Basic Calculator](https://testsheepnz.github.io/BasicCalculator.html), [Quackulator](https://www.spaceducking.com/apps/quackulator) | Несколько сборок одного приложения с разными функциональными багами: вычисления, валидация, доступность |
| [Academy Bugs](https://academybugs.com/find-bugs/), [BughuntLab](https://www.bughuntlab.com/) | Каталог заранее заложенных функциональных дефектов как учебная цель |

**Чем TaskFlow 2.0 отличается.** VAmPI переключает все уязвимости разом, а в TaskFlow **каждый дефект включается отдельно**. Это позволяет доказать, что конкретный тест ловит конкретный дефект, а не падает случайно. Кроме того, у каждого дефекта есть готовый автотест на Playwright, а не только описание.

## 2. Режим дефектов

| ID | Требование |
| --- | --- |
| BUG-MODE-1 | Дефекты включаются переменной окружения `BUGS`: список ID через запятую (`BUGS=SEC-01,FN-03`) или `BUGS=all`. |
| BUG-MODE-2 | По умолчанию дефекты выключены. Без `BUGS` приложение соответствует всем требованиям. |
| BUG-MODE-3 | Если включён хотя бы один дефект, сервер слушает только `127.0.0.1`, пишет предупреждение в консоль и показывает на каждой странице полосу «Bug mode: …». |
| BUG-MODE-4 | `GET /api/health` возвращает список включённых дефектов, чтобы тесты знали режим запуска. |
| BUG-MODE-5 | Код дефекта изолирован: одна функция-переключатель на дефект, рядом комментарий с ID и ссылкой на реестр. |
| BUG-MODE-6 | Неизвестный ID в `BUGS` останавливает запуск с ошибкой, чтобы опечатка не давала ложное «всё чисто». |

## 3. Новые функции

Каждая функция нужна продукту сама по себе. Колонка «Дефекты» показывает, какие ошибки из [каталога](bug-catalog.md) она принимает.

### 3.1. Хранилище на SQLite

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-10.1 | Данные хранятся во встроенном `node:sqlite` (Node.js 22.5+). Без внешних зависимостей. | — |
| FR-10.2 | Файл базы задаётся `DB_PATH`, по умолчанию `:memory:`. | — |
| FR-10.3 | Все запросы параметризованы. | SEC-01 |

*Зачем продукту:* данные переживают перезапуск. *Зачем портфолио:* SQL-инъекция становится настоящей, а не имитацией.

### 3.2. Поиск, сортировка и постраничный вывод

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-11.1 | `GET /api/tasks?q=` ищет по названию и тегам без учёта регистра. Название, теги и запрос приводятся к Unicode NFC: «é» одним символом и `e` + U+0301 совпадают; записи, сохранённые до нормализации, тоже находятся. | SEC-01, SEC-05, FN-10, FN-21 |
| FR-11.2 | `sort=created\|due\|priority`, `order=asc\|desc`. Приоритет сортируется по смыслу (high > medium > low), а не по алфавиту. Задачи без срока при `sort=due` идут последними в обоих направлениях. | FN-02, FN-13 |
| FR-11.3 | `page` и `pageSize` (1–50, по умолчанию 20). Ответ содержит `total` и `pages`. | FN-01, SEC-19 |
| FR-11.4 | Строка поиска отображается в интерфейсе как текст («Results for …»). | SEC-05 |
| FR-11.5 | `dueTo=YYYY-MM-DD` оставляет задачи со сроком не позже этой даты; сама дата входит в диапазон. Неверная дата — 422. | FN-17 |

### 3.3. Роли и администрирование

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-12.1 | Роли: `user` и `admin`. Роль задаётся только при создании первого администратора через `ADMIN_EMAIL`. | SEC-04 |
| FR-12.2 | `GET /api/admin/users`: список пользователей (id, имя, email, роль, число задач). Только для `admin`, иначе 403. | SEC-03, SEC-06 |
| FR-12.3 | `POST /api/admin/users/:id/block`: блокировка. Заблокированный не может войти, его токены аннулируются. | FN-06 |
| FR-12.4 | Ответы API никогда не содержат хеш пароля, соль и служебные поля. | SEC-06 |

*Зачем продукту:* управление аккаунтами. *Зачем портфолио:* проверка доступа к функциям (BFLA) и избыточных данных в ответах.

### 3.4. Профиль

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-13.1 | `PATCH /api/me` меняет только `username` и `displayName`. Остальные поля игнорируются. Имена пользователей, отображаемые имена и имена файлов не принимают управляющие символы (C0, C1) и символы смены направления текста (U+202A–U+202E, U+2066–U+2069, U+061C). | SEC-04 |
| FR-13.2 | Смена пароля требует текущий пароль и аннулирует остальные сессии. | SEC-10 |
| FR-13.3 | Аватар загружается по URL: сервер скачивает картинку (до 1 МБ, `image/png` или `image/jpeg`). Разрешены только публичные адреса `http(s)`. | SEC-07 |
| FR-13.4 | Картинка аватара хранится байт в байт: фото с телефона сохраняет EXIF-ориентацию и показывается вертикально. | FN-15 |
| FR-13.5 | Одновременно выполняются не больше двух поисков адреса для аватара; поиск занимает место, пока DNS-сервер не ответит, даже если запрос уже прекращён. Остальные запросы ждут в пределах своих 5 секунд; запрос, не получивший места вовремя или заставший 20 ожидающих, получает 503 с `Retry-After: 5`. | — |

### 3.5. Совместный доступ к задачам

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-14.1 | Владелец делится задачей с другим пользователем по имени: роль `viewer` (читать) или `editor` (читать и менять). | SEC-02 |
| FR-14.2 | Удалить задачу и управлять доступом может только владелец. | SEC-02 |
| FR-14.3 | Отзыв доступа действует немедленно. | SEC-02 |
| FR-14.4 | Общие задачи показываются в отдельном разделе «Shared with me». | — |

*Зачем продукту:* работа вдвоём. *Зачем портфолио:* разграничение доступа сложнее «своё / чужое», и именно здесь в реальных системах находят IDOR.

### 3.6. Комментарии

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-15.1 | К задаче можно оставлять комментарии (1–1000 символов). Видят все, у кого есть доступ к задаче. | SEC-02 |
| FR-15.2 | Поддерживается упрощённая разметка: `**жирный**`, `` `код` ``, ссылки `http(s)`. Любой HTML выводится как текст. | SEC-05 |
| FR-15.3 | Автор может удалить свой комментарий, владелец задачи — любой. | SEC-03 |

### 3.7. Вложения

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-16.1 | К задаче можно прикрепить файл до 2 МБ: `png`, `jpg`, `pdf`, `txt`. Тип проверяется по содержимому, а не только по расширению. | SEC-08 |
| FR-16.2 | Файл хранится под сгенерированным именем. Исходное имя используется только для отображения. | SEC-09 |
| FR-16.3 | Скачивание отдаёт `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` и `Cache-Control: private, no-store` (экспорт CSV тоже). | SEC-08 |

### 3.8. Сроки и статистика

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-17.1 | У задачи может быть срок `due` (дата без времени). | FN-03 |
| FR-17.2 | Задача просрочена, если `due` раньше сегодняшней даты **в часовом поясе пользователя** (настройка профиля, по умолчанию из браузера). Задача со сроком «сегодня» не просрочена. | FN-03 |
| FR-17.3 | Сводка: всего, выполнено, просрочено, процент выполнения с округлением до целого. Для нуля задач процент равен 0. | FN-04 |
| FR-17.4 | У открытой задачи с будущим сроком список показывает «in N days» — число календарных дней в поясе пользователя, без сдвига при переходе на летнее время. | FN-14 |
| FR-17.5 | Владелец и редактор меняют срок на странице задачи; отметка «Overdue» пересчитывается сразу, без перезагрузки. | FN-20 |

### 3.9. Тариф и лимиты

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-18.1 | На бесплатном тарифе не больше 50 задач. 51-я получает 403 с понятным сообщением. | FN-05 |
| FR-18.2 | Лимит соблюдается и при одновременных запросах. | FN-05 |
| FR-18.3 | Изменение задачи принимает заголовок `If-Match` с версией. Устаревшая версия — 409, без молчаливой перезаписи. Тег сравнивается точно: `"01"` не равно версии `1` и отклоняется с 400. | FN-07 |

*Зачем продукту:* модель монетизации. *Зачем портфолио:* бизнес-логика и гонки — дефекты, которые не находит ни один сканер, только тест-дизайн.

### 3.10. Восстановление пароля

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-19.1 | `POST /api/password-reset` всегда отвечает 202, даже для неизвестного email. | SEC-11 |
| FR-19.2 | Ссылка со случайным одноразовым токеном живёт 30 минут. Письма в учебной версии пишутся в `GET /api/dev/outbox` (только в режиме разработки). | SEC-10 |
| FR-19.3 | Использованный или просроченный токен — 400. | SEC-10 |
| FR-19.4 | У аккаунта не больше 3 действующих ссылок сброса. Сверх лимита письмо не отправляется, ответ всё равно 202; использованные и просроченные ссылки удаляются. | — |

### 3.11. Экспорт

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-20.1 | `GET /api/tasks/export.csv` выгружает задачи пользователя. | SEC-12 |
| FR-20.2 | Значения, начинающиеся с `=`, `+`, `-`, `@`, экранируются, чтобы Excel не выполнил их как формулу. | SEC-12 |
| FR-20.3 | Колонка `due`: дата или пустая ячейка, если срока нет. | FN-16 |

### 3.12. Защита входа и сессии

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-21.1 | После 5 неудачных попыток входа для пары «email + IP» вход блокируется на 15 минут (429). | SEC-11 |
| FR-21.2 | Токен — JWT (HS256) со сроком 8 часов. Ключ берётся из `JWT_SECRET`; без него приложение генерирует случайный ключ при запуске. | SEC-10 |
| FR-21.3 | Токены с `alg: none`, с чужой подписью или истёкшие отклоняются (401). | SEC-10 |
| FR-21.4 | После входа разрешён переход только на внутренние адреса (`?next=/tasks.html`). | SEC-13 |

### 3.13. Журнал и обработка ошибок

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-22.1 | Журнал безопасности (`GET /api/admin/audit`): входы, неудачные попытки, смена роли, блокировки, смена пароля. Роль меняется только назначением администратора через `ADMIN_EMAIL` (FR-12.1), поэтому событие роли — `role_granted`. Фильтры `type`, `userId`, `email`, `limit` (1–200). | SEC-14 |
| FR-22.2 | В журнал никогда не пишутся пароли и токены. | SEC-14 |
| FR-22.3 | Ошибки 500 не раскрывают стек, SQL и пути к файлам. | SEC-15 |
| FR-22.4 | Сервер отдаёт заголовки `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy`; CORS разрешён только для своего домена. | SEC-16 |
| FR-22.5 | Журнал безопасности хранит события 90 дней и не больше 100 000 строк (`AUDIT_MAX_ROWS`); более старые строки и самые старые сверх предела удаляются. Возраст проверяется при записи, не чаще раза в час. | — |

### 3.14. Устаревшая версия API

| ID | Требование | Дефекты |
| --- | --- | --- |
| FR-23.1 | Старый адрес `/api/v0/tasks` отключён и отвечает 410 Gone. | SEC-17 |

### 3.15. Доступность интерфейса

| ID | Требование | Дефекты |
| --- | --- | --- |
| UI-10 | Все новые формы соответствуют UI-1…UI-5 из ТЗ 1.0. | FN-08 |
| UI-11 | Модальные окна (доступ, вложения) удерживают фокус и закрываются по `Esc`. | FN-08 |
| UI-12 | Интерфейс пригоден для ширины 375 px без горизонтальной прокрутки. | FN-09 |
| UI-13 | Недописанная новая задача сохраняется, если уйти со страницы и вернуться кнопкой «Назад». Черновик принадлежит одному токену входа: после выхода или входа другого пользователя (в этой или другой вкладке, в том числе при возврате «Назад») он не показывается, а вкладка со старой страницей перезагружается. Новый вход, даже того же пользователя, начинается с пустой формы. Форма отправляется только с токеном, для которого открыта страница. Текст, набранный с первого момента, ещё до загрузки скрипта страницы, тоже сохраняется. | FN-12 |
| UI-14 | Длинное название в заголовке вкладки обрезается до 30 видимых символов с «…»; эмодзи и буквы с акцентом не разрезаются. | FN-19 |

## 4. Требования к тестированию дефектов

| ID | Требование |
| --- | --- |
| QA-10 | У каждого дефекта есть **тест-детектор** в `tests/bugs/<ID>.spec.ts` с ID дефекта и ссылкой на реестр в названии. |
| QA-11 | В обычном режиме детектор проходит (дефекта нет). |
| QA-12 | С `BUGS=<ID>` тот же детектор **падает**. В режиме дефектов он помечается `test.fail()`, поэтому прогон зелёный, только если тест действительно упал. |
| QA-13 | CI запускает две задачи: «secure» (без дефектов, все тесты зелёные) и «bug hunt» (`BUGS=all`, все детекторы обязаны упасть). |
| QA-14 | HTML-страница `bug-report/bug-report.html` строится из результатов: дефект → реестр → тест → «пойман / не пойман». |
| QA-15 | Детектор проверяет **последствие** дефекта (чужие данные прочитаны, скрипт выполнился, лимит превышен), а не наличие строки кода. |
| QA-16 | Для каждого дефекта в каталоге есть шаги воспроизведения вручную. Это тренировка отчёта в формате bug bounty. |

## 5. Безопасность самого проекта

- Приложение с включёнными дефектами предназначено только для локального запуска. Сервер в этом режиме не принимает внешние подключения (BUG-MODE-3).
- README и стартовая страница предупреждают: не разворачивать с `BUGS` в открытой сети.
- Публичные демо и GitHub Pages показывают только отчёты, а не работающее уязвимое приложение.
- SSRF-дефект (SEC-07) проверяется только на локальных адресах тестового стенда. Тесты не обращаются к внешним сервисам.

## 6. Порядок реализации

| Этап | Содержание | Результат для портфолио |
| --- | --- | --- |
| 1 | Режим дефектов, SQLite, поиск и пагинация, роли и профиль | SEC-01, 03, 04, 06; FN-01, 02 |
| 2 | Совместный доступ, комментарии, экспорт | SEC-02, 05, 12 |
| 3 | JWT, защита входа, восстановление пароля, редирект | SEC-10, 11, 13 |
| 4 | Вложения, аватар по URL | SEC-07, 08, 09 |
| 5 | Сроки, статистика, тариф, версии | FN-03…07 |
| 6 | Журнал, заголовки, ошибки, v0, доступность | SEC-14…17; FN-08, 09 |
| 7 | CI с двумя режимами, отчёт `bug-report.html` | Витрина «N дефектов из реестров — все пойманы» |

Каждый этап заканчивается зелёным CI в обоих режимах и обновлением README.

После каждого прогона репортёр создаёт `bug-report/bug-report.html` и `results.json`. При охоте включённый детектор должен ожидаемо упасть ровно один раз и иметь отметку `detects`; отсутствующие, пропущенные, дублированные и повторённые детекторы делают проверку неуспешной. CI публикует охоту по адресу `/bug-report.html` рядом с безопасным отчётом после успеха обоих заданий. Сформированные файлы исключены из Git.

## 7. Вне рамок

- Удалённое выполнение кода, десериализация, XXE: требуют опасных библиотек и не нужны для демонстрации.
- Настоящая отправка писем, платежи, OAuth.
- Цепочка поставок (A03:2025) как встроенный дефект. Вместо этого в CI проверяются `npm audit` и целостность `package-lock.json` (раздел 4 каталога).
