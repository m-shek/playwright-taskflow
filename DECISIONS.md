**English** · [Русский](#ru)

# Backlog candidates, spec 3.1 — 2026-12-28

- **Rollback in the list reloads, as on the board.** A failed change of done no longer keeps what the browser ticked on its own: the list is fetched again, so the checkbox, the row and the summary show what the server has (FR-3.15).
- **One date formatter for every page.** `formatDue` in `dates.js` formats a due date at UTC midnight with `timeZone: 'UTC'` and the medium style of `navigator.language`, so the calendar date never moves with the zone. The API, the CSV export and the date input keep `YYYY-MM-DD`; interface text stays English. The Playwright config pins `locale: 'en-US'`, and tests compare with `dueText()`, built independently of the app.
- **FN-32 was narrowed while building.** Counting days from this moment broke the FN-14 detector with only FN-32 on: both defects then gave the same wrong count across the DST change. FN-32 now affects only the last 24 hours before the due day, which is the backlog idea ("0 days left with 23 hours to go") and leaves FN-14 alone.
- **Reset links come from `APP_URL`.** The link used to be relative, which could not be poisoned but is useless in a real e-mail client. Now it is absolute and built from the configured origin only; a bad value stops the start, and without one the server uses `http://localhost:<real port>` and warns. Tests forge `Host` through `node:http`, because a browser-like client may rewrite it.
- **Other users are described by an explicit field list.** The shared list sends `owner: { username }`; SEC-23 shows what copying a database row does.

# Kanban board, stage K3 — 2026-12-27

- **Rollback reloads, it does not reverse.** After a failed move the page asks the server for the board instead of undoing its own step: whatever happened meanwhile (another tab, a partial failure), the board shows what is saved.
- **Moves of one card are queued, moves of different cards are not.** The next move of a card is sent with the version the previous answer returned, so fast dragging produces no false conflicts; different cards still move in parallel.
- **The K3 tests use the "Move to" dialog**, not `dragTo`: the subject is the network and timing, and the dialog makes the second move deterministic in every browser.

# Kanban board, stage K2 — 2026-12-27

- **The page says which control moved a card.** A move carries `via: "drag" | "menu"`. It changes nothing on the server; it exists so that FN-25 (the limit skipped for the menu) is a believable server-side defect, and the detector proves the limit does not depend on it.
- **Touch dragging starts on a handle.** The handle has `touch-action: none`; the rest of the card still scrolls the board sideways at 375 px, so dragging and scrolling do not fight.
- **The "Move to" dialog disables full columns** instead of letting the server refuse; the server still checks (FN-26).

# Kanban board, stage K1 — 2026-12-27

- **Board logic in its own module.** `app/board.js` holds the board; `server.js` only routes to it. Every change reads, checks and writes with no await in between, inside one SQLite transaction, so parallel moves cannot interleave (FR-24.3) and a refused change leaves nothing half done.
- **Positions are renumbered, not patched.** After every move the affected columns are written as 0, 1, 2…; it costs a few updates per move on a board of at most 50 tasks and keeps the invariant obvious.
- **Existing databases are migrated in place.** `tasks.column_id` and `tasks.position` are added with `ALTER TABLE` when missing; tasks without a place are put on the board the first time it is used, done ones in Done.
- **Traceability reads spec 3.0 now.** Requirements of stages not built yet are listed in `IN_PROGRESS` and shown as planned; the check asks to remove an entry as soon as a test covers it, so the list cannot hide a finished requirement.

# Backlog after the December review — 2026-12-27

- **Avatar lookups are limited because they share a thread pool.** `dns.lookup` runs on libuv's four threads, which also serve scrypt and file access, and a lookup that outlives the 5-second request budget keeps its thread. Two lookups at most run at once; a slot is freed only when the lookup itself ends. Others wait in a queue of 20 within their own budget, so parallel tests and ordinary bursts are not refused; a request that gets no slot answers 503 with `Retry-After: 5` (FR-13.5). The limit is global, not per user: what it protects (sign-ins, uploads) is global too.
- **Slow DNS is simulated outside the app.** A private server is started with `NODE_OPTIONS=--import=playwright-utils/slow-dns.mjs`, which delays names ending in `.slow.test`. The app has no test hook; the shared server is never slowed down.
- **Security log: 90 days and 100 000 rows, as the owner chose.** The cap trims by row number on every write (a primary-key range); age is checked at most once an hour. `AUDIT_MAX_ROWS` changes the cap for a deployment and lets a test use a small one. Timestamps now come from `Date.now()`, so a test can move the server clock.
- **The draft is saved from `page-token.js`.** The blocking head script listens for edits on the document, so text typed before the page module loads is kept. Its owner mark had to be synchronous: SHA-256 through Web Crypto is asynchronous, so it is replaced by 64-bit FNV-1a. The mark only keeps one session's draft from another session in the same tab; it is not a secret, and 64 bits cannot give back a token. A side effect: drafts now also work where Web Crypto is missing (plain HTTP on another host).

# Planned defects — 2026-12-27

- **FN-11 fixed in the secure app first.** The detector, written before the switch, failed on the secure build: there was no double-submit guard at all. The fix is on the client (ignore a submit while one is in flight, disable the button), recorded as FR-3.14. A server-side idempotency key would also stop duplicates from other clients; it is left out because the API has no such client today.
- **SEC-18 as a quadratic trim, not a character rule.** FR-3.3 has no rule on tag characters, and adding one would refuse values that other detectors send on purpose (`<svg/onload=x>`, `=tag`). The defect instead swaps `trim()` for `/^\s+|\s+$/` and runs it before the length check, as in the Stack Overflow outage of July 2016. Behaviour is the same apart from time, so only the detector notices.
- **A fixed time limit in the SEC-18 detector.** 60 000 spaces fit the 100 KB body limit and take about a second with the defect on, against a few milliseconds without it; 250 ms leaves margin both ways on a slow CI runner. The run of spaces is short enough not to disturb the other detectors in a full hunt.

# Quality decisions — 2026-12-26

- **Page coverage across navigations.** Chromium drops a document's coverage counters as soon as a navigation away from it starts; holding the navigation request does not help, because the page answers no DevTools command while its navigation is pending. The `page` fixture therefore stops and restarts `page.coverage` just before every navigation the test makes (goto, reload, back, forward) and adds the parts up. Navigations a page starts itself cannot be caught in time, so the numbers stay a lower bound.
- **Requirement parts instead of a "partial" flag.** A requirement that names several cases (FR-17.5: owner and editor) lists its parts in `scripts/traceability.mjs`, and a test names its part in the tag. A flag set by hand would go stale; a part without a test fails the check.
- **Firefox and WebKit as an extra run, not the default.** The everyday run stays one browser and one install; `CROSS_BROWSER=1` runs the UI suite in the other two, in CI as its own job. NFR-7 still names Chromium as the supported browser. The back/forward cache tests are Chromium-only by design and are skipped there; the delete dialog test now opens the dialog from the keyboard, because Safari does not focus a button on a mouse click.
- **`autocomplete="off"` on forms with typed text.** Firefox refills form fields after a reload, also when the reload happens because another user signed in, which broke UI-13. The login and registration forms keep autocomplete for password managers.
- **Storage tested on a private server.** FR-10.2 is checked by starting a server on a database file, stopping it and starting it again; the default in-memory database is checked the same way. A file from the previous run's default upload folder answers 404, not a server error.

# Coverage decisions — 2026-12-26

- **Due-date consistency pilot.** A fresh-account UI test now sets and clears a task's due date, verifies each result through an independent GET, then checks reload and the task list. Existing API tests and FN-20 did not cover this combined flow. Two temporary save-handler mutations (fake saving and fake clearing) both failed at the API assertions; the app source was restored. Details: [pilot evidence](docs/due-date-consistency-pilot.md). The author self-check was followed by an independent pre-merge review; controlled mutations are not discoveries of production defects.

- **Requirement coverage is generated, not written by hand.** `scripts/traceability.mjs` links tests to requirements by Playwright tags, by IDs in titles and through the defect catalogue (a detector checks the requirement its defect breaks). A hand-kept table goes stale on the first new test; a generated one is checked in CI.
- **Six requirements are not automated, and say why**: FR-10.1, FR-10.2, NFR-1, NFR-5, NFR-6, NFR-7 (code review or CI). An empty cell would hide the difference between "forgotten" and "checked another way".
- **Code coverage through the inspector, not through app code.** The server runs with `NODE_V8_COVERAGE` and a loopback inspector only when `COVERAGE=1`; teardown asks it for the counters. Windows kills the web server without a graceful exit, so waiting for exit would lose the data, and a coverage endpoint in the app would be a new attack surface.
- **Thresholds follow the V8 numbers** shown in the HTML report, a little below the measured values. Most uncovered server lines are planted-defect branches: measuring the hunt run as well would add noise, not confidence.
- **The report led to tests, not to chasing a number**: seven cases the secure suite never reached (simultaneous sign-ups, an unresolvable avatar host, unsupported methods on sub-resources, random ids) and two requirements without tests (labels on every form field, a revoked stored token). Each new test was checked against a deliberately broken app.


Codex reviewed the app, the MCP server and CI (read-only); Claude reviewed the tests, utilities and documents, checked every Codex finding against the code and made the changes.

- **Time zone (owner's decision).** `/api/stats` takes the profile zone first, then the browser's `timeZone` parameter, then UTC, as FR-17.2 says. The task list already did so; the server now agrees with it.
- **IPv6 transition ranges are refused outright** (`::/96`, 6to4 `2002::/16`, Teredo `2001::/32`, local NAT64 `64:ff9b:1::/48`), instead of decoding the IPv4 address inside. An avatar host has no reason to use them.
- **One five-second budget per avatar fetch**, DNS included. A refused answer (redirect, non-200) is cut off instead of drained, because its body has no size limit.
- **At most three live reset links per account (FR-19.4).** Over the cap the answer is still 202 and no e-mail is sent, so the cap reveals nothing about accounts. Used and expired rows are deleted, except under SEC-10c, whose detector needs old links to stay.
- **Names refuse C0/C1 controls and bidi embeddings, overrides and isolates**; LRM/RLM and ordinary right-to-left text stay allowed. Task titles and comments are not restricted: there they are content, not identity.
- **`Cache-Control: private, no-store`** on attachment downloads and the CSV export. **If-Match** compares the tag exactly: `"01"` is 400.
- **The task page is bound to the session it was opened with**, as the task list already was: requests carry that token, a token change reloads the page, and a form submitted after a change is not sent.
- **MCP processes.** Hunts and the manual app are stopped as a tree (`taskkill /T`; on POSIX the process group, SIGTERM then SIGKILL), and every wait is bounded, so a process that will not stop cannot hang a timeout or a shutdown. A closed stdin shuts the server down. Measured on Windows: Node already puts non-detached children in a kill-on-close job, so the orphan risk there is smaller than reported; the gain is on Linux and macOS and for clients that just close stdin. On POSIX, servers and browsers Playwright starts in their own groups rely on Playwright's SIGTERM handling. Codex's review of the first version found unbounded waits and a test that passed after 60 s without killing anything; both were fixed, and the tests now fail on the unfixed code.
- **CI actions are pinned to commit SHAs** with the version in a comment; Dependabot keeps updating them.
- **Not changed:** an intermittent FN-12 failure under load was the detector typing before the page had attached its draft handlers; the detector now waits for the page to be ready. A user who leaves within that first moment still loses the draft — recorded in the backlog, not fixed here.

# Maintenance decisions — 2026-12-14

- Integrate the two prepared bilingual documentation branches into one local maintenance branch. The existing public PR and remote branches stay unchanged until publication is approved.
- Keep the R-13 regression test, but omit the old counter patch: current `restoreDraft()` already recounts early input. This was verified by running the imported test with the old patch removed.
- Apply R-14 newline normalization in `pagePolicy()`, retaining LF in `.gitattributes` as additional protection. Without normalization the CRLF and CR checks fail; LF passes.
- Build defect evidence from actual Playwright results and the executable `CATALOG`, rather than counts copied into Markdown. A hunt is incomplete if an enabled detector is missing, skipped, duplicated, retried, or fails before its `detects` annotation.
- Keep generated HTML/JSON out of Git. CI publishes the hunt evidence beside the secure Playwright report only after both jobs pass. Test traces and session data do not enter the evidence JSON.
- Use `IDEA-*` identifiers for unimplemented backlog candidates so they do not reuse executable defect IDs. SEC-18 and FN-11 remain planned catalogue items, outside the implemented coverage count.
- Preserve the recorded independent-review gaps. Verification of this maintenance work is an author self-check; it does not replace independent review of stages 2, 3 and 6.
- Keep kanban (F-01) as the proposed next feature. Its product requirements and implementation are a separate step, after this maintenance work is accepted.

---

<a id="ru"></a>
[English](#quality-decisions--2026-12-26) · **Русский**

# Кандидаты из бэклога, ТЗ 3.1 — 28.12.2026

- **Откат в списке — перезагрузка, как на доске.** Неудачное изменение done больше не оставляет то, что браузер отметил сам: список запрашивается заново, и флажок, строка и сводка показывают то, что есть на сервере (FR-3.15).
- **Один форматтер дат для всех страниц.** `formatDue` в `dates.js` форматирует срок в полночь UTC с `timeZone: 'UTC'` средним стилем `navigator.language`, поэтому календарная дата не сдвигается с поясом. API, выгрузка CSV и поле ввода остаются в `YYYY-MM-DD`; тексты интерфейса остаются английскими. В конфиге Playwright закреплён `locale: 'en-US'`, а тесты сравнивают с `dueText()`, который построен независимо от приложения.
- **FN-32 сужен при реализации.** Счёт дней от текущего момента ронял детектор FN-14 при одном включённом FN-32: оба дефекта давали один и тот же неверный счёт через переход на летнее время. Теперь FN-32 действует только в последние 24 часа перед днём срока — это и есть идея из бэклога («осталось 0 дней, когда до срока 23 часа») — и не трогает FN-14.
- **Ссылки сброса строятся из `APP_URL`.** Раньше ссылка была относительной: подменить её нельзя, но в настоящем почтовом клиенте она бесполезна. Теперь она полная и строится только из настроенного origin; неверное значение останавливает запуск, а без него сервер берёт `http://localhost:<реальный порт>` и предупреждает. Тесты подменяют `Host` через `node:http`, потому что клиент, похожий на браузер, может его переписать.
- **Другие пользователи описываются явным списком полей.** Общий список отдаёт `owner: { username }`; SEC-23 показывает, к чему приводит копирование строки базы.

# Канбан-доска, этап K3 — 27.12.2026

- **Откат перезагружает, а не отменяет.** После неудачного переноса страница запрашивает доску у сервера, а не отменяет свой шаг: что бы ни случилось за это время (другая вкладка, частичный сбой), доска показывает сохранённое.
- **Переносы одной карточки идут в очереди, разных — нет.** Следующий перенос карточки отправляется с версией из ответа на предыдущий, поэтому быстрое перетаскивание не даёт ложных конфликтов; разные карточки по-прежнему переносятся параллельно.
- **Тесты K3 используют диалог «Move to»**, а не `dragTo`: предмет проверки — сеть и время, а диалог делает второй перенос детерминированным во всех браузерах.

# Канбан-доска, этап K2 — 27.12.2026

- **Страница сообщает, каким элементом перенесена карточка.** Перенос передаёт `via: "drag" | "menu"`. На сервере это ничего не меняет; поле нужно, чтобы FN-25 (лимит не проверяется для меню) был правдоподобным серверным дефектом, а детектор доказывал, что лимит от него не зависит.
- **Перетаскивание касанием начинается с ручки.** У ручки `touch-action: none`; остальная часть карточки по-прежнему прокручивает доску вбок на 375 px, поэтому перетаскивание и прокрутка не мешают друг другу.
- **Диалог «Move to» делает заполненные колонки недоступными**, а не ждёт отказа сервера; сервер всё равно проверяет (FN-26).

# Канбан-доска, этап K1 — 27.12.2026

- **Логика доски в отдельном модуле.** `app/board.js` содержит доску; `server.js` только направляет к нему запросы. Каждое изменение читает, проверяет и записывает без await между этими шагами, в одной транзакции SQLite, поэтому параллельные переносы не перемешиваются (FR-24.3), а отклонённое изменение не оставляет ничего недоделанного.
- **Позиции перенумеровываются, а не правятся точечно.** После каждого переноса затронутые колонки записываются как 0, 1, 2…; это несколько обновлений на перенос при доске не больше 50 задач, зато инвариант очевиден.
- **Существующие базы переводятся на месте.** `tasks.column_id` и `tasks.position` добавляются через `ALTER TABLE`, если их нет; задачи без места ставятся на доску при первом обращении, выполненные — в Done.
- **Трассировка теперь читает ТЗ 3.0.** Требования ещё не сделанных этапов перечислены в `IN_PROGRESS` и показаны как запланированные; проверка просит убрать запись, как только тест её покрывает, поэтому список не может спрятать готовое требование.

# Бэклог после декабрьского ревью — 27.12.2026

- **Поиск адресов для аватаров ограничен, потому что делит пул потоков.** `dns.lookup` выполняется в четырёх потоках libuv, которые обслуживают и scrypt, и работу с файлами, а поиск, переживший 5 секунд запроса, держит свой поток. Одновременно идут не больше двух поисков; место освобождается только по окончании самого поиска. Остальные ждут в очереди из 20 в пределах своего времени, поэтому параллельные тесты и обычные всплески не отклоняются; запрос без места получает 503 с `Retry-After: 5` (FR-13.5). Предел общий, а не на пользователя: то, что он защищает (входы, загрузки), тоже общее.
- **Медленный DNS имитируется вне приложения.** Отдельный сервер запускается с `NODE_OPTIONS=--import=playwright-utils/slow-dns.mjs`, который задерживает имена на `.slow.test`. В приложении нет тестового крючка; общий сервер не замедляется.
- **Журнал безопасности: 90 дней и 100 000 строк, как решил владелец.** Предел обрезает по номеру строки при каждой записи (диапазон первичного ключа); возраст проверяется не чаще раза в час. `AUDIT_MAX_ROWS` меняет предел для установки и позволяет тесту взять маленький. Время записи теперь берётся из `Date.now()`, поэтому тест может сдвигать часы сервера.
- **Черновик сохраняет `page-token.js`.** Блокирующий скрипт в `<head>` слушает правки на документе, поэтому текст, набранный до загрузки модуля страницы, сохраняется. Отметка владельца должна была стать синхронной: SHA-256 через Web Crypto асинхронен, поэтому он заменён на 64-битный FNV-1a. Отметка лишь не даёт черновику одной сессии попасть в другую в той же вкладке; это не секрет, и 64 бита не позволяют восстановить токен. Побочный эффект: черновики работают и там, где Web Crypto нет (обычный HTTP на другом хосте).

# Запланированные дефекты — 27.12.2026

- **FN-11 сначала исправлен в безопасной версии.** Детектор, написанный до переключателя, упал на безопасной сборке: защиты от повторной отправки не было вовсе. Исправление на клиенте (игнорировать отправку, пока предыдущая идёт, и отключать кнопку), записано как FR-3.14. Ключ идемпотентности на сервере остановил бы копии и от других клиентов; он не добавлен, потому что других клиентов у API сейчас нет.
- **SEC-18 — квадратичная обрезка, а не правило на символы.** В FR-3.3 нет правила о символах тега, а новое правило отклоняло бы значения, которые другие детекторы отправляют намеренно (`<svg/onload=x>`, `=tag`). Вместо этого дефект заменяет `trim()` на `/^\s+|\s+$/` и выполняет его до проверки длины, как при сбое Stack Overflow в июле 2016 года. Поведение отличается только временем, поэтому замечает его только детектор.
- **Фиксированный предел времени в детекторе SEC-18.** 60 000 пробелов укладываются в лимит тела 100 КБ и занимают около секунды с дефектом против нескольких миллисекунд без него; 250 мс дают запас в обе стороны на медленной машине CI. Серия пробелов достаточно короткая, чтобы не мешать другим детекторам в общей охоте.

# Решения по качеству — 26.12.2026

- **Покрытие страниц через переходы.** Chromium сбрасывает счётчики покрытия документа, как только начинается переход с него; задержать запрос перехода не помогает: пока переход ждёт, страница не отвечает ни на одну команду DevTools. Поэтому фикстура `page` останавливает и снова запускает `page.coverage` прямо перед каждым переходом, который делает тест (goto, reload, назад, вперёд), и складывает части. Переходы, которые страница начинает сама, вовремя поймать нельзя, поэтому числа остаются нижней границей.
- **Части требования вместо пометки «частично».** Требование, где названо несколько случаев (FR-17.5: владелец и редактор), перечисляет свои части в `scripts/traceability.mjs`, а тест называет свою часть в теге. Ручная пометка устарела бы; часть без теста валит проверку.
- **Firefox и WebKit — дополнительный прогон, не основной.** Обычный прогон остаётся в одном браузере с одной установкой; `CROSS_BROWSER=1` прогоняет набор UI в двух других, в CI — отдельным заданием. NFR-7 по-прежнему называет поддерживаемым браузером Chromium. Тесты кэша страниц по замыслу только для Chromium и там пропускаются; тест диалога удаления теперь открывает диалог с клавиатуры, потому что Safari не ставит фокус на кнопку при щелчке мышью.
- **`autocomplete="off"` у форм с вводимым текстом.** Firefox заполняет поля заново после перезагрузки, в том числе когда перезагрузка вызвана входом другого пользователя; это нарушало UI-13. Формы входа и регистрации сохраняют автозаполнение для менеджеров паролей.
- **Хранение проверяется на отдельном сервере.** FR-10.2 проверяется так: сервер запускается с файлом базы, останавливается и запускается снова; база в памяти по умолчанию проверяется так же. Файл из папки загрузок прошлого запуска по умолчанию отвечает 404, а не ошибкой сервера.

# Решения по покрытию — 26.12.2026

- **Пилот согласованности срока.** UI-тест на отдельном аккаунте задаёт и очищает срок задачи, проверяет каждый результат независимым GET, затем перезагрузку и список задач. Существующие API-тесты и FN-20 не покрывали этот полный путь. Две временные мутации обработчика — имитация записи и имитация очистки — пойманы API-проверками; исходник восстановлен. Подробности: [доказательства пилота](docs/due-date-consistency-pilot.md#ru). После самопроверки автором проведено независимое ревью перед слиянием; контролируемые мутации не являются находками реальных дефектов.

- **Покрытие требований собирается скриптом, а не пишется вручную.** `scripts/traceability.mjs` связывает тесты с требованиями по тегам Playwright, по номерам в названиях и через каталог дефектов (детектор проверяет требование, которое нарушает его дефект). Ручная таблица устаревает с первым новым тестом, а собранную проверяет CI.
- **Шесть требований не автоматизированы, и это объяснено**: FR-10.1, FR-10.2, NFR-1, NFR-5, NFR-6, NFR-7 (ревью кода или CI). Пустая ячейка скрыла бы разницу между «забыли» и «проверяется иначе».
- **Покрытие кода — через инспектор, а не через код приложения.** Сервер запускается с `NODE_V8_COVERAGE` и инспектором на 127.0.0.1 только при `COVERAGE=1`; в конце прогона у него запрашиваются счётчики. Windows завершает веб-сервер без штатного выхода, поэтому ожидание выхода теряло бы данные, а отдельный адрес в приложении стал бы новой поверхностью атаки.
- **Пороги — по цифрам V8** из HTML-отчёта, чуть ниже замеренных. Большая часть непокрытых строк сервера — ветки встроенных дефектов: замер ещё и режима охоты добавил бы шум, а не уверенность.
- **Отчёт привёл к тестам, а не к погоне за процентом**: семь случаев, до которых защищённый набор не доходил (одновременная регистрация, неразрешимое имя хоста аватара, неподдерживаемые методы, случайные id), и два требования без тестов (подписи у полей форм, отозванный сохранённый токен). Каждый новый тест проверен на намеренно сломанном приложении.


Codex проверил приложение, MCP-сервер и CI (только чтение); Claude проверил тесты, утилиты и документы, сверил каждую находку Codex с кодом и внёс правки.

- **Часовой пояс (решение владельца).** `/api/stats` берёт сначала пояс из профиля, затем параметр браузера `timeZone`, затем UTC, как сказано в FR-17.2. Список задач уже работал так; теперь сервер с ним согласован.
- **Переходные диапазоны IPv6 отклоняются целиком** (`::/96`, 6to4 `2002::/16`, Teredo `2001::/32`, локальный NAT64 `64:ff9b:1::/48`), без разбора вложенного IPv4. Хостингу аватаров они не нужны.
- **Один бюджет в пять секунд на скачивание аватара**, включая DNS. Отклонённый ответ (редирект, не 200) обрывается, а не дочитывается: у его тела нет ограничения размера.
- **Не больше трёх действующих ссылок сброса на аккаунт (FR-19.4).** Сверх лимита ответ всё равно 202 и письмо не отправляется, поэтому лимит ничего не говорит о существовании аккаунта. Использованные и просроченные записи удаляются, кроме режима SEC-10c: его детектору нужны старые ссылки.
- **Имена не принимают управляющие символы C0/C1 и символы встраивания, переопределения и изоляции направления**; LRM/RLM и обычный текст справа налево разрешены. Заголовки задач и комментарии не ограничиваются: там это содержание, а не личность.
- **`Cache-Control: private, no-store`** при скачивании вложений и экспорте CSV. **If-Match** сравнивает тег точно: `"01"` — 400.
- **Страница задачи привязана к сессии, с которой открыта**, как уже был список задач: запросы идут с этим токеном, смена токена перезагружает страницу, форма после смены не отправляется.
- **Процессы MCP.** Охота и приложение для ручной проверки останавливаются вместе с деревом процессов (`taskkill /T`; в POSIX — группа процессов, SIGTERM, затем SIGKILL), и каждое ожидание ограничено по времени, поэтому процесс, который не останавливается, не может подвесить таймаут или завершение. Закрытый stdin завершает сервер. Проверено в Windows: Node уже помещает дочерние процессы без `detached` в job-объект с завершением при закрытии, поэтому риск «сирот» там меньше, чем в находке; польза — в Linux и macOS и для клиентов, которые просто закрывают stdin. В POSIX серверы и браузеры, которые Playwright запускает в своих группах, останавливает сам Playwright по SIGTERM. Ревью Codex первой версии нашло неограниченные ожидания и тест, который проходил через 60 с, ничего не убив; оба недочёта исправлены, тесты теперь падают на неисправленном коде.
- **Actions в CI закреплены на SHA коммитов** с версией в комментарии; Dependabot продолжает их обновлять.
- **Не исправлено:** плавающее падение FN-12 под нагрузкой было из-за того, что детектор вводил текст до того, как страница подключила обработчики черновика; теперь детектор ждёт готовности страницы. Пользователь, ушедший в этот первый момент, всё ещё теряет черновик — записано в бэклог, здесь не исправлено.

# Решения по доработкам — 14.12.2026

- Обе подготовленные части двуязычной документации объединяются в локальной рабочей ветке. Существующий публичный PR и удалённые ветки остаются без изменений до согласования публикации.
- Регрессионный тест R-13 сохранён, старая правка счётчиков не переносится: текущая `restoreDraft()` уже пересчитывает ранний ввод. Проверено запуском перенесённого теста без старой правки.
- Для R-14 добавлена нормализация переводов строк в `pagePolicy()`; LF в `.gitattributes` остаётся дополнительной защитой. Без нормализации проверки CRLF и CR падают, LF проходит.
- Витрина строится по фактическим результатам Playwright и исполняемому `CATALOG`, а не числам из Markdown. Охота не считается завершённой, если включённый детектор отсутствует, пропущен, дублируется, повторяется или падает до отметки `detects`.
- Сформированные HTML/JSON не хранятся в Git. CI публикует результаты охоты рядом с безопасным отчётом Playwright только после успеха обоих заданий. Трассировки и данные сессий в JSON витрины не включаются.
- Кандидаты в бэклоге получают идентификаторы `IDEA-*`, чтобы не занимать номера исполняемых дефектов. SEC-18 и FN-11 остаются планами каталога и не входят в число реализованных дефектов.
- Пробелы независимого ревью сохранены. Проверка этих доработок автором не заменяет независимое ревью этапов 2, 3 и 6.
- Канбан F-01 остаётся предложением следующей функции. Требования и реализация — отдельный шаг после принятия этих доработок.
