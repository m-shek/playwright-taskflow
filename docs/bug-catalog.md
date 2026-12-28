**English** · [Русский](#ru)

# TaskFlow 2.0 — defect catalogue

Each defect is planted in the application on purpose, is off by default and is switched on separately (`BUGS=SEC-01`). A letter suffix (`SEC-10a`) marks a variant within a group: the requirements name the group, and each variant is switched separately. Each one has a detector test and manual reproduction steps. Requirements for the mode are in [requirements-v2.md](requirements-v2.md), sections 2 and 4.

**Implementation status (2026-12-28):** 66 executable defects; every catalogue row has a switch and a detector. The kanban board (spec 3.0) added ten: SEC-20, SEC-21 and FN-22…FN-29 ([requirements-v3.md](requirements-v3.md), section 6). Spec 3.1 added seven from the backlog: SEC-22, SEC-23, FN-30…FN-32, FN-33a/b ([requirements-v3-1.md](requirements-v3-1.md), section 3).

**Registries**
- [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction): A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging & Alerting Failures, A10 Mishandling of Exceptional Conditions.
- [OWASP API Security Top 10:2023](https://api-security.owasp.org/editions/2023/en/0x11-t10): API1 BOLA, API2 Broken Authentication, API3 BOPLA, API4 Unrestricted Resource Consumption, API5 BFLA, API6 Unrestricted Access to Sensitive Business Flows, API7 SSRF, API8 Security Misconfiguration, API9 Improper Inventory Management, API10 Unsafe Consumption of APIs.
- [CWE](https://cwe.mitre.org/): weakness identifier.

> The mapping of a defect to an OWASP category is ours, by the meaning of the category. Official CWE-to-category mapping tables may place individual CWEs differently.

## 1. Vulnerabilities (SEC)

| ID | Defect when on | Feature | OWASP 2025 | API 2023 | CWE | How the detector catches it |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | Search pastes `q` into the SQL string | Search FR-11.1 | A05 | — | 89 | `q=' OR 1=1 --` returns another user's tasks |
| SEC-02a | A `viewer` can modify a task | Sharing FR-14.1 | A01 | API1 | 285 | PATCH from a `viewer` must give 403, the task does not change |
| SEC-02b | Revoked sharing keeps working | Sharing FR-14.3 | A01 | API1 | 639 | After revocation, GET of the shared task must give 404 |
| SEC-03 | `/api/admin/users` checks only sign-in, not the role | Admin FR-12.2 | A01 | API5 | 862 | A regular user gets 403, not the list |
| SEC-04 | `PATCH /api/me` accepts the `role` field | Profile FR-13.1 | A01 | API3 | 915 | After `{"role":"admin"}` the admin area stays closed |
| SEC-05a | A comment is rendered via `innerHTML` | Comments FR-15.2 | A05 | — | 79 | `<img src=x onerror=…>` does not run: the page gets no mark from the script, the text is shown literally |
| SEC-05b | The search string is inserted into "Results for …" as HTML | Search FR-11.4 | A05 | — | 79 | The same for `?q=` in the address |
| SEC-06 | The user list and `/api/me` return `hash` and `salt` | Admin FR-12.4 | A01 | API3 | 200 | The response has no `hash`, `salt` or `password` keys at any depth |
| SEC-07a | The avatar is fetched from any address, including `127.0.0.1` | Avatar FR-13.3 | A01 | API7 | 918 | The URL `http://localhost:<stand port>/probe/…` is refused with 422, and the stand's local service gets no request |
| SEC-07b | The avatar type is taken from the remote server's response without a check | Avatar FR-13.3 | A08 | API10 | 345 | The test server returns HTML with `Content-Type: image/png`; the avatar is refused |
| SEC-08 | Upload accepts `.html` and `.svg` and serves them inline | Attachments FR-16.1 | A06 | — | 434 | The HTML file is refused; otherwise the response has `attachment` and `nosniff` |
| SEC-09 | Download builds the path from the original file name | Attachments FR-16.2 | A01 | — | 22 | An attachment named `../<another task>/secret.txt` returns its own bytes on download, not the other file |
| SEC-10a | A JWT with `alg: none` is accepted | Session FR-21.3 | A04 | API2 | 347 | A forged unsigned token gives 401 |
| SEC-10b | The JWT key is hard-coded (`secret`) | Session FR-21.2 | A04 | API2 | 321 | A token signed with the key `secret` gives 401 |
| SEC-10c | The password reset token is reusable and never expires | Reset FR-19.2 | A07 | API2 | 640 | Reusing the token gives 400 |
| SEC-10d | A password change does not invalidate other sessions | Profile FR-13.2 | A07 | API2 | 613 | The old token of the second session gives 401 |
| SEC-11a | No limit on sign-in attempts | Sign-in FR-21.1 | A07 | API4 | 307 | The 6th wrong attempt gives 429 |
| SEC-11b | Password reset answers 404 for an unknown e-mail | Reset FR-19.1 | A07 | API2 | 204 | Responses for a known and an unknown e-mail are the same |
| SEC-12 | Export does not escape `=`, `+`, `-`, `@` | Export FR-20.2 | A05 | — | 1236 | A task `=HYPERLINK(…)` starts with `'` in the CSV |
| SEC-13 | `?next=` after sign-in accepts an external address | Sign-in FR-21.4 | A01 | — | 601 | `?next=https://evil.example` leads to `/tasks.html`. The external address is not opened: the request is intercepted with `page.route` |
| SEC-14a | Failed sign-ins are not logged | Log FR-22.1 | A09 | — | 778 | After a wrong password the log has a `login_failed` event |
| SEC-14b | The log stores the sign-in request body with the password | Log FR-22.2 | A09 | — | 532 | The log does not contain the test's password |
| SEC-15 | A 500 error returns the stack and SQL | Errors FR-22.3 | A10 | API8 | 209 | The response of `GET /api/dev/fail` (the route exists only with `DEV_FAULTS=1`) has no `at `, `SELECT`, table name or file paths |
| SEC-16 | CORS echoes any `Origin` with `credentials`; no `X-Frame-Options` and CSP | Headers FR-22.4 | A02 | API8 | 942, 1021 | A script on a page of another origin (a stand on another port) cannot read the API response, and the app is not shown in its frame |
| SEC-17 | The old `/api/v0/tasks/:id` works without an owner check | Versions FR-23.1 | A01 | API9 | 862 | `/api/v0/...` answers 410 |
| SEC-18 | Tag spaces are trimmed with the pattern `\s+$` before the length check: quadratic backtracking (ReDoS) | Tags FR-3.3 | A06 | API4 | 1333 | A tag of `a`, 60 000 spaces and `a` gets 422 in under 250 ms |
| SEC-19 | `pageSize` is not limited | Pagination FR-11.3 | A06 | API4 | 770 | `pageSize=100000` gives 422 |
| SEC-20 | A card can be moved into a column of another user's board: the column is not checked against the task owner | Board FR-26.2 | A01 | API1 | 639 | A move with a foreign `columnId` gets 404; the other board stays empty |
| SEC-21 | An editor of a shared task can move its card on the owner's board | Board FR-26.2 | A01 | API5 | 285 | The editor's move gets 403; the owner's order is unchanged |
| SEC-22 | The password reset link is built from the Host header: reset poisoning | Reset FR-19.5 | A07 | API2 | 640 | A reset requested with `Host: evil.example`: the link in the outbox still points at APP_URL |
| SEC-23 | The "Shared with me" list sends the owner's email | Sharing FR-14.5 | A01 | API3 | 200 | The viewer's shared list, task and comments contain no email of the owner |

## 2. Functional defects (FN)

Source of the types: training apps with planted bugs (Basic Calculator, Quackulator, Academy Bugs) and common defect classes from test design.

| ID | Defect when on | Feature | Defect class | Registry | How the detector catches it |
| --- | --- | --- | --- | --- | --- |
| FN-01 | Off by one: the last task is on no page | Pagination FR-11.3 | Boundary values | — | 21 tasks with `pageSize=10`: the pages together hold all 21, no repeats |
| FN-02 | Priority sorted alphabetically (high, low, medium) | Sorting FR-11.2 | Comparison logic | — | Order `high, medium, low` |
| FN-03 | Overdue is decided in UTC, not in the user's time zone | Due dates FR-17.2 | Dates and time zones | — | `timezoneId: 'America/Los_Angeles'`, clock set via `page.clock` to 22:30 local time (already the next day in UTC): a task due "today" is not marked overdue, "yesterday" is |
| FN-04a | Completion percent for zero tasks is `NaN` (`null` in JSON, "null%" on the page) | Summary FR-17.3 | Division by zero | CWE-369 | A new account sees `0%` |
| FN-04b | The percent is rounded down (2 of 3 → 66%) | Summary FR-17.3 | Rounding | CWE-682 | 2 of 3 shows `67%` |
| FN-05 | The 50-task limit is bypassed with parallel requests | Plan FR-18.2 | Race, business logic | API6, CWE-362 | 49 tasks + 10 simultaneous POSTs: exactly 50 tasks |
| FN-06 | Blocking does not invalidate tokens already issued | Admin FR-12.3 | Session state | A07, CWE-613 | After blocking the old token gives 401 |
| FN-07 | `If-Match` is ignored, the last request silently overwrites | Versions FR-18.3 | Lost update | CWE-362 | A second PATCH with the old version gives 409 |
| FN-08 | The share dialog does not keep focus and does not close on `Esc` | Accessibility UI-11 | Accessibility | WCAG 2.1.2, 2.4.3 | Tab cycles inside the dialog; `Esc` closes it and returns focus to the button |
| FN-09 | The task table scrolls sideways at 375 px | Layout UI-12 | Responsiveness | — | Viewport 375×812: `scrollWidth <= clientWidth` |
| FN-10 | Search is case-sensitive and does not search tags | Search FR-11.1 | Partly met requirement | — | `q=RELEASE` finds the task `release notes` and the task tagged `release` |
| FN-11 | A double click on "Add task" creates two tasks | Task form FR-3.14 | Double submit | — | `dblclick` on the button while the request is slowed down: exactly one task with that title in the API |

### 2.1. Defects from real cases (FN-12…FN-21)

Selected from research into common bugs that reached production (50 items, a DeepSeek answer with search, links checked by hand): the feature exists in the app, and the root cause does not repeat the catalogue above. The "Real case" column has only links opened and checked on 02.12.2026; where there is no public case, it says so.

| ID | Defect when on | Feature | Defect class | Real case | How the detector catches it |
| --- | --- | --- | --- | --- | --- |
| FN-12 | Back resets a half-filled new task | Task form UI-13 | Lost input | [htmx #2462](https://github.com/bigskysoftware/htmx/issues/2462), 2024: checkboxes reset after Back | Fill in the form → open a task → `goBack()`: all four fields are in place |
| FN-13 | `sort=due` puts undated tasks first | Sorting FR-11.2 | Empty values | [naive-ui #5281](https://github.com/tusen-ai/naive-ui/issues/5281), 2023: sorting broke on `null` | `sort=due&order=asc`: the undated task is last |
| FN-14 | "in N days" is one day short across the switch to daylight saving time | Due dates FR-17.4 | Daylight saving time | [Laravel #61806](https://github.com/laravel/framework/issues/61806), 2026: a schedule when the UTC offset changes in Europe/Berlin | `timezoneId: 'Europe/Berlin'`, `page.clock` on 30.03.2030: `in 3 days` until 2 April |
| FN-15 | A JPEG avatar loses its EXIF orientation: a phone photo lies on its side | Avatar FR-13.4 | Image metadata | [Advanced User Avatar](https://wordpress.org/support/topic/error-image-rotates-when-cropping/) for WordPress, 2025 | A 32×16 JPEG with Orientation 6 from the stand: the browser decodes the saved file as 16×32 |
| FN-16 | An empty due date is written as `null` in the CSV | Export FR-20.3 | Empty values | common, no case found | The `due` cell of an undated task is empty |
| FN-17 | `dueTo` does not include the last day | Filter FR-11.5 | Boundary values | common, no case found | Due dates 4, 5, 6 May and `dueTo=2030-05-05`: 4 and 5 May found |
| FN-18 | The status filter is not kept in the address | List R-05 | State in the URL | common, no case found | Filter "Open" → the address in a new tab: "Open" is pressed, one task |
| FN-19 | The tab title cuts an emoji in half | Task page UI-14 | Unicode | common, no case found | 👍🏽 as the 30th character: title `…👍🏽… · TaskFlow` without "�" |
| FN-20 | A new due date does not clear "Overdue" until reload | Task page FR-17.5 | Stale derived state | common, no case found | Due date 2000-01-01 → 2099-12-31: no "Overdue" mark |
| FN-21 | Search without Unicode normalisation | Search FR-11.1 | Unicode | common, no case found | `café` in NFC and NFD: each query finds both tasks |

### 2.2. Kanban board (spec 3.0)

| ID | Defect when on | Feature | Defect class | Registry | How the detector catches it |
| --- | --- | --- | --- | --- | --- |
| FN-22 | A card disappears from the board when its move request fails | Board FR-26.4 | Lost update in the UI | — | The move request is aborted: the card is back in "To do" and the API still has it there |
| FN-23 | Fast repeated moves of one card are sent at once; the later one fails on a stale version | Board FR-26.5 | Double submit | — | Two menu moves with the first answer delayed: the card ends in the last column chosen, shown once |
| FN-24 | Two simultaneous moves into one column give two cards the same position | Board FR-24.3 | Race | CWE-362 | Three parallel API moves into one column: positions 0, 1, 2 |
| FN-25 | The WIP limit is checked for dragging but not for the "Move to" menu | Board UI-16 | Limit bypassed through a second path | API6 | The menu offers the full column disabled, and a move sent as from the menu gets 409 |
| FN-26 | The WIP limit is enforced only in the browser: the API accepts any move | Board FR-26.3 | Client-side enforcement | API6 | A direct API move into a full column gets 409 |
| FN-27 | Deleting a column with cards deletes the cards | Board FR-25.3 | Data loss | — | Deleting a column with a card gets 409; the task still exists |
| FN-28 | Moving a card out of Done leaves the task marked done | Board FR-24.4 | Stale derived state | — | Into Done and back out through the API: `done` is false again |
| FN-29 | No keyboard alternative to dragging: the card's "Move" control is not a button | Accessibility UI-16 | Accessibility | WCAG 2.5.7, 2.1.1 | Tab reaches the card's Move control, Enter opens the menu, the card moves with the keyboard only |

### 2.3. Backlog candidates (spec 3.1)

| ID | Defect when on | Feature | Defect class | Registry | How the detector catches it |
| --- | --- | --- | --- | --- | --- |
| FN-30 | A failed change of done in the task list is not rolled back: the task looks done | List FR-3.15 | Optimistic update without rollback | — | The `PATCH` is aborted: the checkbox is clear again and the API has `done: false` |
| FN-31 | A done task with a past date keeps the Overdue mark in the task list | Dates FR-17.6 | Stale derived state | — | A done task due in 2000: no mark in the list, on the task page and on the board; `overdue` in stats is 0 |
| FN-32 | Less than 24 hours before the due day counts as "today" | Dates FR-17.7 | Date arithmetic on instants | — | `page.clock` at 09:00 in Tokyo: a task due tomorrow shows "in 1 day" |
| FN-33a | Due dates ignore the browser language: always the US format | Dates FR-17.8 | Locale ignored | — | A `ru-RU` context sees the Russian medium date |
| FN-33b | A due date is read as UTC midnight and shown in the local zone | Dates FR-17.8 | Time zone shift | — | A context in New York sees the date on its own day |

## 3. Registry coverage

| Category | Defects | Status |
| --- | --- | --- |
| A01 Broken Access Control | SEC-02a/b, 03, 04, 06, 07a, 09, 13, 17, 20, 21, 23 | Covered |
| A02 Security Misconfiguration | SEC-16 | Covered |
| A03 Software Supply Chain Failures | — | Not planted. Process control in CI (section 4) |
| A04 Cryptographic Failures | SEC-10a, 10b | Covered |
| A05 Injection | SEC-01, 05a/b, 12 | Covered |
| A06 Insecure Design | SEC-08, 18, 19 | Covered |
| A07 Authentication Failures | SEC-10c/d, 11a/b, 22; FN-06 | Covered |
| A08 Software or Data Integrity Failures | SEC-07b | Partly |
| A09 Logging & Alerting Failures | SEC-14a/b | Covered |
| A10 Mishandling of Exceptional Conditions | SEC-15; real defects of 1.0 (section 5) | Covered |
| API1–API10 | API1: 02a/b, 20 · API2: 10a–d, 11b, 22 · API3: 04, 06, 23 · API4: 11a, 18, 19 · API5: 03, 21 · API6: FN-05, FN-25, FN-26 · API7: 07a · API8: 15, 16 · API9: 17 · API10: 07b | All 10 covered |

## 4. A03: supply chain without a planted defect

A vulnerable dependency must not be planted in a public repository. Instead, in CI:
- `npm ci` fails if `package-lock.json` does not match `package.json`;
- `npm audit --audit-level=high` blocks the build on a known vulnerability;
- GitHub Actions are pinned to versions, Dependabot is on for `npm` and `github-actions`.

## 5. Real defects found by the tests of version 1.0

These bugs were **not planted on purpose**: the tests found them. They are kept apart from the catalogue so that the demo and real findings do not mix.

| Defect | How it was found | Fix |
| --- | --- | --- |
| Valid JSON that is not an object (`"text"`, `[]`) got 422 instead of 400 | API test for a malformed body (Claude) | Body type check, 400 |
| A body over 100 KB gave 500 instead of 413 | Size boundary test (Codex) | Separate handling of the exceeded limit |
| A UTF-8 body was counted in characters, not bytes: 100,002 bytes passed with 201 | Boundary test on multi-byte text (Codex) | Count bytes |
| Tasks with the same creation time came oldest first | Task order test (Codex) | Stable reverse insertion order |

## 6. Manual report format

Each defect has a bug-bounty style report in `docs/bugs/<ID>.md`:

```
Title: [SEC-04] Privilege escalation via mass assignment in PATCH /api/me
Registry: OWASP A01:2025 · API3:2023 · CWE-915
Severity: high — any user becomes an administrator
Preconditions: BUGS=SEC-04, regular user
Steps:
  1. POST /api/login → token
  2. PATCH /api/me  {"displayName":"x","role":"admin"}
  3. GET /api/admin/users
Expected: step 2 ignores role, step 3 returns 403
Actual: step 3 returns 200 and the user list
Impact: full access to all users' data
Recommendation: an explicit list of allowed fields (FR-13.1)
Test: tests/bugs/SEC-04.spec.ts
```

---

<a id="ru"></a>
[English](#taskflow-20--defect-catalogue) · **Русский**

# TaskFlow 2.0 — каталог дефектов

Каждый дефект встроен в приложение намеренно, по умолчанию выключен и включается отдельно (`BUGS=SEC-01`). Буквенный суффикс (`SEC-10a`) обозначает вариант внутри группы: в требованиях указана группа, а переключается каждый вариант отдельно. У каждого есть тест-детектор и шаги ручного воспроизведения. Требования к режиму описаны в [requirements-v2.md](requirements-v2.md), разделы 2 и 4.

**Состояние реализации (28.12.2026):** 66 исполняемых дефектов; у каждой строки каталога есть переключатель и детектор. Канбан-доска (ТЗ 3.0) добавила десять: SEC-20, SEC-21 и FN-22…FN-29 ([requirements-v3.md](requirements-v3.md#ru), раздел 6). ТЗ 3.1 добавило семь из бэклога: SEC-22, SEC-23, FN-30…FN-32, FN-33a/b ([requirements-v3-1.md](requirements-v3-1.md#ru), раздел 3).

**Реестры**
- [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction): A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging & Alerting Failures, A10 Mishandling of Exceptional Conditions.
- [OWASP API Security Top 10:2023](https://api-security.owasp.org/editions/2023/en/0x11-t10): API1 BOLA, API2 Broken Authentication, API3 BOPLA, API4 Unrestricted Resource Consumption, API5 BFLA, API6 Unrestricted Access to Sensitive Business Flows, API7 SSRF, API8 Security Misconfiguration, API9 Improper Inventory Management, API10 Unsafe Consumption of APIs.
- [CWE](https://cwe.mitre.org/): идентификатор слабости.

> Сопоставление дефекта с категорией OWASP сделано нами по смыслу категории. Официальные таблицы соответствия CWE и категорий могут относить отдельные CWE иначе.

## 1. Уязвимости (SEC)

| ID | Дефект при включении | Функция | OWASP 2025 | API 2023 | CWE | Как ловит детектор |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | Поиск склеивает `q` в SQL-строку | Поиск FR-11.1 | A05 | — | 89 | `q=' OR 1=1 --` возвращает задачи другого пользователя |
| SEC-02a | `viewer` может изменить задачу | Доступ FR-14.1 | A01 | API1 | 285 | PATCH от `viewer` должен дать 403, задача не меняется |
| SEC-02b | Отозванный доступ продолжает работать | Доступ FR-14.3 | A01 | API1 | 639 | После отзыва GET общей задачи должен дать 404 |
| SEC-03 | `/api/admin/users` проверяет только вход, но не роль | Админка FR-12.2 | A01 | API5 | 862 | Обычный пользователь получает 403, а не список |
| SEC-04 | `PATCH /api/me` принимает поле `role` | Профиль FR-13.1 | A01 | API3 | 915 | После `{"role":"admin"}` доступ к админке остаётся закрыт |
| SEC-05a | Комментарий выводится через `innerHTML` | Комментарии FR-15.2 | A05 | — | 79 | `<img src=x onerror=…>` не выполняется: страница не получает отметку от скрипта, текст виден буквально |
| SEC-05b | Строка поиска вставляется в «Results for …» как HTML | Поиск FR-11.4 | A05 | — | 79 | То же для `?q=` в адресе |
| SEC-06 | Список пользователей и `/api/me` возвращают `hash` и `salt` | Админка FR-12.4 | A01 | API3 | 200 | Ответ не содержит ключей `hash`, `salt`, `password` на любой глубине |
| SEC-07a | Аватар скачивается с любого адреса, включая `127.0.0.1` | Аватар FR-13.3 | A01 | API7 | 918 | URL `http://localhost:<порт стенда>/probe/…` отклоняется с 422, и локальный сервис стенда не получает ни одного запроса |
| SEC-07b | Тип аватара берётся из ответа удалённого сервера без проверки | Аватар FR-13.3 | A08 | API10 | 345 | Тестовый сервер отдаёт HTML с `Content-Type: image/png`; аватар отклонён |
| SEC-08 | Загрузка принимает `.html` и `.svg` и отдаёт их inline | Вложения FR-16.1 | A06 | — | 434 | HTML-файл отклонён; иначе ответ содержит `attachment` и `nosniff` |
| SEC-09 | Скачивание строит путь из исходного имени файла | Вложения FR-16.2 | A01 | — | 22 | Вложение с именем `../<чужая задача>/secret.txt` при скачивании отдаёт свои байты, а не чужой файл |
| SEC-10a | JWT с `alg: none` принимается | Сессия FR-21.3 | A04 | API2 | 347 | Поддельный токен без подписи даёт 401 |
| SEC-10b | Ключ JWT зашит в код (`secret`) | Сессия FR-21.2 | A04 | API2 | 321 | Токен, подписанный ключом `secret`, даёт 401 |
| SEC-10c | Токен сброса пароля многоразовый и бессрочный | Сброс FR-19.2 | A07 | API2 | 640 | Повторное использование токена даёт 400 |
| SEC-10d | Смена пароля не аннулирует другие сессии | Профиль FR-13.2 | A07 | API2 | 613 | Старый токен второй сессии даёт 401 |
| SEC-11a | Нет ограничения попыток входа | Вход FR-21.1 | A07 | API4 | 307 | 6-я неверная попытка даёт 429 |
| SEC-11b | Сброс пароля отвечает 404 для неизвестного email | Сброс FR-19.1 | A07 | API2 | 204 | Ответы для известного и неизвестного email совпадают |
| SEC-12 | Экспорт не экранирует `=`, `+`, `-`, `@` | Экспорт FR-20.2 | A05 | — | 1236 | Задача `=HYPERLINK(…)` в CSV начинается с `'` |
| SEC-13 | `?next=` после входа принимает внешний адрес | Вход FR-21.4 | A01 | — | 601 | `?next=https://evil.example` приводит на `/tasks.html`. Внешний адрес не открывается: запрос перехватывается `page.route` |
| SEC-14a | Неудачные входы не попадают в журнал | Журнал FR-22.1 | A09 | — | 778 | После неверного пароля в журнале есть событие `login_failed` |
| SEC-14b | В журнал пишется тело запроса входа с паролем | Журнал FR-22.2 | A09 | — | 532 | Журнал не содержит пароль из теста |
| SEC-15 | Ошибка 500 возвращает стек и SQL | Ошибки FR-22.3 | A10 | API8 | 209 | Ответ `GET /api/dev/fail` (маршрут есть только при `DEV_FAULTS=1`) не содержит `at `, `SELECT`, имени таблицы, путей к файлам |
| SEC-16 | CORS отражает любой `Origin` с `credentials`; нет `X-Frame-Options` и CSP | Заголовки FR-22.4 | A02 | API8 | 942, 1021 | Скрипт со страницы другого origin (стенд на другом порту) не читает ответ API, а приложение не показывается в его фрейме |
| SEC-17 | Старый `/api/v0/tasks/:id` работает без проверки владельца | Версии FR-23.1 | A01 | API9 | 862 | `/api/v0/...` отвечает 410 |
| SEC-18 | Пробелы в тегах обрезаются шаблоном `\s+$` до проверки длины: квадратичный перебор (ReDoS) | Теги FR-3.3 | A06 | API4 | 1333 | Тег из `a`, 60 000 пробелов и `a` получает 422 быстрее 250 мс |
| SEC-19 | `pageSize` не ограничен | Пагинация FR-11.3 | A06 | API4 | 770 | `pageSize=100000` даёт 422 |
| SEC-20 | Карточку можно перенести в колонку чужой доски: колонка не сверяется с владельцем задачи | Доска FR-26.2 | A01 | API1 | 639 | Перенос с чужим `columnId` получает 404; чужая доска остаётся пустой |
| SEC-21 | Редактор чужой задачи может переносить её карточку на доске владельца | Доска FR-26.2 | A01 | API5 | 285 | Перенос редактором получает 403; порядок у владельца не меняется |
| SEC-22 | Ссылка сброса пароля строится из заголовка Host: подмена ссылки сброса | Сброс FR-19.5 | A07 | API2 | 640 | Сброс запрошен с `Host: evil.example`: ссылка в outbox всё равно ведёт на APP_URL |
| SEC-23 | Список «Shared with me» отдаёт email владельца | Совместный доступ FR-14.5 | A01 | API3 | 200 | В общем списке, задаче и комментариях, которые получает читатель, нет email владельца |

## 2. Функциональные дефекты (FN)

Источник типов: практика учебных приложений с заложенными багами (Basic Calculator, Quackulator, Academy Bugs) и типовые классы дефектов тест-дизайна.

| ID | Дефект при включении | Функция | Класс дефекта | Реестр | Как ловит детектор |
| --- | --- | --- | --- | --- | --- |
| FN-01 | Смещение на единицу: последняя задача не попадает ни на одну страницу | Пагинация FR-11.3 | Граничные значения | — | 21 задача при `pageSize=10`: объединение страниц содержит все 21, без повторов |
| FN-02 | Приоритет сортируется по алфавиту (high, low, medium) | Сортировка FR-11.2 | Логика сравнения | — | Порядок `high, medium, low` |
| FN-03 | Просрочка считается в UTC, а не в поясе пользователя | Сроки FR-17.2 | Даты и часовые пояса | — | `timezoneId: 'America/Los_Angeles'`, часы через `page.clock` на 22:30 местного времени (в UTC уже следующий день): задача со сроком «сегодня» не помечена просроченной, «вчера» — помечена |
| FN-04a | Процент выполнения для нуля задач — `NaN` (в JSON `null`, на странице «null%») | Статистика FR-17.3 | Деление на ноль | CWE-369 | Новый аккаунт видит `0%` |
| FN-04b | Процент округляется вниз (2 из 3 → 66%) | Статистика FR-17.3 | Округление | CWE-682 | 2 из 3 показывает `67%` |
| FN-05 | Лимит 50 задач обходится параллельными запросами | Тариф FR-18.2 | Гонка, бизнес-логика | API6, CWE-362 | 49 задач + 10 одновременных POST: задач ровно 50 |
| FN-06 | Блокировка не аннулирует уже выданные токены | Админка FR-12.3 | Состояние сессии | A07, CWE-613 | После блокировки старый токен даёт 401 |
| FN-07 | `If-Match` игнорируется, последний запрос молча перезаписывает | Версии FR-18.3 | Потерянное обновление | CWE-362 | Второй PATCH со старой версией даёт 409 |
| FN-08 | Модальное окно доступа не удерживает фокус и не закрывается по `Esc` | Доступность UI-11 | Доступность | WCAG 2.1.2, 2.4.3 | Tab по кругу внутри окна; `Esc` закрывает и возвращает фокус на кнопку |
| FN-09 | Таблица задач на 375 px даёт горизонтальную прокрутку | Вёрстка UI-12 | Адаптивность | — | Вьюпорт 375×812: `scrollWidth <= clientWidth` |
| FN-10 | Поиск чувствителен к регистру и не ищет по тегам | Поиск FR-11.1 | Требование выполнено частично | — | `q=RELEASE` находит задачу `release notes` и задачу с тегом `release` |
| FN-11 | Двойной клик «Add task» создаёт две задачи | Форма задачи FR-3.14 | Повторная отправка | — | `dblclick` по кнопке при замедленном запросе: в API ровно одна задача с этим названием |

### 2.1. Дефекты из реальных случаев (FN-12…FN-21)

Отобраны из исследования типовых багов, доходивших до продакшена (50 пунктов, ответ DeepSeek с поиском, сверка ссылок вручную): функция есть в приложении, первопричина не повторяет каталог выше. В колонке «Реальный случай» — только ссылки, открытые и сверенные 02.12.2026; где публичного случая нет, так и написано.

| ID | Дефект при включении | Функция | Класс дефекта | Реальный случай | Как ловит детектор |
| --- | --- | --- | --- | --- | --- |
| FN-12 | «Назад» сбрасывает недописанную новую задачу | Форма задачи UI-13 | Потеря введённых данных | [htmx #2462](https://github.com/bigskysoftware/htmx/issues/2462), 2024: после «Назад» сбрасывались чекбоксы | Заполнить форму → открыть задачу → `goBack()`: все четыре поля на месте |
| FN-13 | `sort=due` ставит задачи без срока первыми | Сортировка FR-11.2 | Пустые значения | [naive-ui #5281](https://github.com/tusen-ai/naive-ui/issues/5281), 2023: сортировка ломалась на `null` | `sort=due&order=asc`: задача без срока последняя |
| FN-14 | «in N days» на день меньше при переходе на летнее время | Сроки FR-17.4 | Летнее время | [Laravel #61806](https://github.com/laravel/framework/issues/61806), 2026: расписание при смене UTC-смещения в Europe/Berlin | `timezoneId: 'Europe/Berlin'`, `page.clock` на 30.03.2030: до 2 апреля `in 3 days` |
| FN-15 | Аватар JPEG теряет EXIF-ориентацию: фото с телефона на боку | Аватар FR-13.4 | Метаданные изображения | [Advanced User Avatar](https://wordpress.org/support/topic/error-image-rotates-when-cropping/) для WordPress, 2025 | JPEG 32×16 с Orientation 6 со стенда: браузер декодирует сохранённый файл как 16×32 |
| FN-16 | Пустой срок в CSV записан как `null` | Экспорт FR-20.3 | Пустые значения | типовой, случая не найдено | Ячейка `due` задачи без срока пустая |
| FN-17 | `dueTo` не включает последний день | Фильтр FR-11.5 | Граничные значения | типовой, случая не найдено | Сроки 4, 5, 6 мая и `dueTo=2030-05-05`: найдены 4 и 5 мая |
| FN-18 | Фильтр по статусу не попадает в адрес | Список R-05 | Состояние в URL | типовой, случая не найдено | Фильтр «Open» → адрес в новой вкладке: «Open» нажат, одна задача |
| FN-19 | Заголовок вкладки разрезает эмодзи пополам | Страница задачи UI-14 | Unicode | типовой, случая не найдено | 30-й символ 👍🏽: заголовок `…👍🏽… · TaskFlow` без «�» |
| FN-20 | Новый срок не снимает «Overdue» до перезагрузки | Страница задачи FR-17.5 | Устаревшее производное состояние | типовой, случая не найдено | Срок 2000-01-01 → 2099-12-31: отметки «Overdue» нет |
| FN-21 | Поиск без Unicode-нормализации | Поиск FR-11.1 | Unicode | типовой, случая не найдено | `café` в NFC и NFD: каждый запрос находит обе задачи |

### 2.2. Канбан-доска (ТЗ 3.0)

| ID | Дефект при включении | Функция | Класс дефекта | Реестр | Как ловит детектор |
| --- | --- | --- | --- | --- | --- |
| FN-22 | Карточка исчезает с доски, если запрос на перенос не удался | Доска FR-26.4 | Потерянное обновление в интерфейсе | — | Запрос на перенос обрывается: карточка снова в «To do», и API держит её там |
| FN-23 | Быстрые повторные переносы одной карточки уходят сразу; второй отклоняется из-за устаревшей версии | Доска FR-26.5 | Двойная отправка | — | Два переноса через меню с задержкой первого ответа: карточка в последней выбранной колонке и показана один раз |
| FN-24 | Два одновременных переноса в одну колонку дают двум карточкам одну позицию | Доска FR-24.3 | Гонка | CWE-362 | Три параллельных переноса через API в одну колонку: позиции 0, 1, 2 |
| FN-25 | Лимит WIP проверяется при перетаскивании, но не в меню «Move to» | Доска UI-16 | Обход лимита вторым путём | API6 | Меню показывает заполненную колонку недоступной, а перенос «из меню» получает 409 |
| FN-26 | Лимит WIP проверяется только в браузере: API принимает любой перенос | Доска FR-26.3 | Проверка на клиенте | API6 | Прямой перенос через API в заполненную колонку получает 409 |
| FN-27 | Удаление колонки с карточками удаляет карточки | Доска FR-25.3 | Потеря данных | — | Удаление колонки с карточкой получает 409; задача на месте |
| FN-28 | Перенос карточки из Done оставляет задачу выполненной | Доска FR-24.4 | Устаревшее производное состояние | — | В Done и обратно через API: `done` снова false |
| FN-29 | Нет клавиатурной замены перетаскиванию: элемент «Move» на карточке — не кнопка | Доступность UI-16 | Доступность | WCAG 2.5.7, 2.1.1 | Tab доходит до Move на карточке, Enter открывает меню, карточка переносится только клавиатурой |

### 2.3. Кандидаты из бэклога (ТЗ 3.1)

| ID | Дефект при включении | Функция | Класс дефекта | Реестр | Как ловит детектор |
| --- | --- | --- | --- | --- | --- |
| FN-30 | Неудачное изменение done в списке не откатывается: задача выглядит выполненной | Список FR-3.15 | Оптимистичное обновление без отката | — | `PATCH` обрывается: флажок снова снят, в API `done: false` |
| FN-31 | Выполненная задача с прошедшим сроком сохраняет отметку Overdue в списке | Сроки FR-17.6 | Устаревшее производное состояние | — | Выполненная задача со сроком в 2000 году: нет отметки в списке, на странице задачи и на доске; `overdue` в статистике — 0 |
| FN-32 | Меньше 24 часов до дня срока считается «today» | Сроки FR-17.7 | Арифметика моментов времени | — | `page.clock` на 09:00 в Токио: задача со сроком завтра показывает «in 1 day» |
| FN-33a | Сроки не следуют языку браузера: всегда формат США | Сроки FR-17.8 | Игнорирование локали | — | Контекст `ru-RU` видит дату в русском среднем формате |
| FN-33b | Срок читается как полночь UTC и показывается в местном поясе | Сроки FR-17.8 | Сдвиг часового пояса | — | Контекст в Нью-Йорке видит дату в её собственный день |

## 3. Покрытие реестров

| Категория | Дефекты | Статус |
| --- | --- | --- |
| A01 Broken Access Control | SEC-02a/b, 03, 04, 06, 07a, 09, 13, 17, 20, 21, 23 | Покрыто |
| A02 Security Misconfiguration | SEC-16 | Покрыто |
| A03 Software Supply Chain Failures | — | Не встраивается. Контроль процесса в CI (раздел 4) |
| A04 Cryptographic Failures | SEC-10a, 10b | Покрыто |
| A05 Injection | SEC-01, 05a/b, 12 | Покрыто |
| A06 Insecure Design | SEC-08, 18, 19 | Покрыто |
| A07 Authentication Failures | SEC-10c/d, 11a/b, 22; FN-06 | Покрыто |
| A08 Software or Data Integrity Failures | SEC-07b | Частично |
| A09 Logging & Alerting Failures | SEC-14a/b | Покрыто |
| A10 Mishandling of Exceptional Conditions | SEC-15; реальные дефекты 1.0 (раздел 5) | Покрыто |
| API1–API10 | API1: 02a/b, 20 · API2: 10a–d, 11b, 22 · API3: 04, 06, 23 · API4: 11a, 18, 19 · API5: 03, 21 · API6: FN-05, FN-25, FN-26 · API7: 07a · API8: 15, 16 · API9: 17 · API10: 07b | Все 10 покрыты |

## 4. A03: цепочка поставок без встроенного дефекта

Встраивать уязвимую зависимость в публичный репозиторий нельзя. Вместо этого в CI:
- `npm ci` падает, если `package-lock.json` не совпадает с `package.json`;
- `npm audit --audit-level=high` блокирует сборку при известной уязвимости;
- GitHub Actions закреплены на версиях, Dependabot включён для `npm` и `github-actions`.

## 5. Реальные дефекты, найденные тестами версии 1.0

Эти баги **не закладывались намеренно**: их нашли тесты. Они отделены от каталога, чтобы не смешивать демонстрацию и реальные находки.

| Дефект | Как найден | Исправление |
| --- | --- | --- |
| Корректный JSON, который не является объектом (`"text"`, `[]`), получал 422 вместо 400 | API-тест на некорректное тело (Claude) | Проверка типа тела, 400 |
| Тело больше 100 КБ давало 500 вместо 413 | Граничный тест размера (Codex) | Отдельная обработка превышения лимита |
| Тело в UTF-8 считалось в символах, а не в байтах: 100 002 байта проходили с 201 | Граничный тест на многобайтовом тексте (Codex) | Подсчёт байтов |
| Задачи с одинаковым временем создания шли старыми вперёд | Тест порядка задач (Codex) | Стабильный обратный порядок добавления |

## 6. Формат ручного отчёта

Для каждого дефекта в `docs/bugs/<ID>.md` ведётся отчёт в формате bug bounty:

```
Название: [SEC-04] Повышение привилегий через mass assignment в PATCH /api/me
Реестр: OWASP A01:2025 · API3:2023 · CWE-915
Серьёзность: высокая — любой пользователь становится администратором
Предусловия: BUGS=SEC-04, обычный пользователь
Шаги:
  1. POST /api/login → token
  2. PATCH /api/me  {"displayName":"x","role":"admin"}
  3. GET /api/admin/users
Ожидалось: шаг 2 игнорирует role, шаг 3 возвращает 403
Фактически: шаг 3 возвращает 200 и список пользователей
Влияние: полный доступ к данным всех пользователей
Рекомендация: явный список разрешённых полей (FR-13.1)
Тест: tests/bugs/SEC-04.spec.ts
```
