<a id="en"></a>
**English** · [Русский](#ru)

# TaskFlow — software requirements specification

| | |
| --- | --- |
| Version | 1.0 (draft) |
| Status | Reconstructed from the implementation, needs approval |
| Date | 2026-11-29 |

> **How this document came about.** The application was written before the specification. The requirements were reconstructed from the code in `app/` and supplemented with rationale. Places where behaviour is undefined or the implementation differs from a reasonable expectation are listed in section 9 "Open questions". Tests refer to requirement numbers (`FR-…`, `NFR-…`). A test without a requirement is redundant; a requirement without a test is a coverage gap.

## 1. Product purpose

TaskFlow is a personal task tracker for someone who juggles several things at once: a freelancer, a tester, a student. A person signs up, writes down tasks, labels them with tags and priority, marks them done and sees what is left.

**Problem.** Tasks live in notes, messengers and in one's head. It is unclear what is urgent, what is already done and which project each belongs to.

**Value.** One list where in a couple of seconds you see open tasks, their priority and project (tag).

**Main promise to the user.** Tasks belong to their author only. Nobody else can see them, change them or learn that they exist.

## 2. Users and scenarios

| Role | Description |
| --- | --- |
| Guest | Not signed in. Can sign up or sign in. |
| User | Signed in. Manages only their own tasks. |

There is no administrator and no shared tasks in version 1.0 (section 8).

**User stories**

- **US-1.** As a guest, I want to create an account with one form so I can start writing tasks right away.
- **US-2.** As a user, I want to sign in with email and password and stay signed in after a page reload.
- **US-3.** As a user, I want to add a task with tags and priority quickly so I do not lose the thought.
- **US-4.** As a user, I want to mark tasks done and filter the list to see what is left.
- **US-5.** As a user, I want to delete tasks I no longer need.
- **US-6.** As a user, I want to be sure nobody else sees my tasks.
- **US-7.** As a user of a shared computer, I want to sign out so that my session cannot be continued.

## 3. Functional requirements

### 3.1. Sign-up (US-1)

| ID | Requirement | Rationale |
| --- | --- | --- |
| FR-1.1 | Sign-up requires a username, email and password. | The minimum set for sign-in and display. |
| FR-1.2 | Username: 3–20 characters after trimming spaces at the ends. | Shorter than 3 is indistinguishable, longer than 20 does not fit the "Signed in as …" header. |
| FR-1.3 | Email must match the format `name@domain.tld` and is stored in lower case. | `User@Mail.test` and `user@mail.test` are the same mailbox. |
| FR-1.4 | Password: 8–64 characters. | 8 is the lower bound of strength, 64 protects against overly heavy hashing. |
| FR-1.5 | Email and username are unique, case-insensitive. A duplicate is a 409 error naming the field. | Otherwise two accounts "Anna" and "anna" are possible: confusion and impersonation. |
| FR-1.6 | After a successful sign-up the user is signed in automatically and lands on the task list. | Removes an extra step (US-1). |
| FR-1.7 | A response never contains the password or its hash. | A leaked hash allows offline password cracking. |

### 3.2. Sign-in and sign-out (US-2, US-7)

| ID | Requirement | Rationale |
| --- | --- | --- |
| FR-2.1 | Sign-in with email and password returns a session token. Email is compared case-insensitively. | Consistent with FR-1.3. |
| FR-2.2 | A wrong password and a non-existent email give the same 401 response "Invalid email or password". | Otherwise different responses reveal who is registered (account enumeration). |
| FR-2.3 | The session is kept in the browser and survives a page reload. | US-2. |
| FR-2.4 | Sign-out invalidates the token on the server. The old token gets 401 after sign-out. | Removing the token only in the browser is not enough: a copied token would keep working (US-7). |
| FR-2.5 | A guest who opens the task list is redirected to the sign-in page. | There is no point showing an empty interface with no data. |
| FR-2.6 | If the token has become invalid, the UI removes it and sends the user to sign in. | The user does not get stuck on a page full of errors. |

### 3.3. Tasks (US-3, US-4, US-5)

| ID | Requirement | Rationale |
| --- | --- | --- |
| FR-3.1 | A task contains: title, tags, priority, done flag, creation date. | The minimum for US-3 and US-4. |
| FR-3.2 | The title is required, 1–100 characters after trimming spaces at the ends. | An empty task is meaningless; long text breaks the list. |
| FR-3.3 | No more than 5 tags, each no longer than 20 characters. Tags are lower-cased, empty ones are dropped. | A tag is a short project label, not a description. |
| FR-3.4 | Duplicate tags (after lower-casing) are a 422 error. | `qa` and `QA` are one label; silently merging them is not obvious to the user. |
| FR-3.5 | Priority: `low`, `medium` or `high`. Default `medium`. | Three levels are enough for a personal list. |
| FR-3.6 | A new task is created not done. | The obvious initial state. |
| FR-3.7 | The list shows the user's tasks, newest first. | A fresh thought matters more than an old one. |
| FR-3.8 | Filter: "All", "Open", "Done". The active filter is marked visually and programmatically (`aria-pressed`). | US-4; the programmatic mark is needed for screen readers. |
| FR-3.9 | A task can be marked done and unmarked. | US-4. |
| FR-3.10 | Title, tags and priority can be changed. A change goes through the same checks as creation. | Otherwise a change could bypass the rules of FR-3.2–FR-3.5. |
| FR-3.11 | A task can be deleted. A deleted task is unavailable (404). | US-5. |
| FR-3.12 | Title and tags are displayed as text; HTML in them is not executed. | XSS protection: the session token is kept in the browser and can be stolen by a script. |
| FR-3.13 | On a server error the UI shows a message and does not silently lose the entered data. | The user must understand that the task was not saved. |
| FR-3.14 | While a new task is being saved, a repeated submit (double click, Enter pressed twice) creates no second task; the button is unavailable until the answer arrives. | On a slow network users click again; a copy of the task is noise they have to clean up. |

### 3.4. Data access (US-6)

| ID | Requirement | Rationale |
| --- | --- | --- |
| FR-4.1 | All task operations require a valid token, otherwise 401. | Basic protection. |
| FR-4.2 | A user sees, changes and deletes only their own tasks. | The main promise of the product. |
| FR-4.3 | Someone else's task answers any request with 404, not 403. | 403 confirms that a task with this ID exists. 404 reveals nothing. |
| FR-4.4 | Task IDs and tokens are unpredictable (UUID and 24 random bytes). | Guessing IDs or tokens becomes useless. |

### 3.5. What counts as a character (decision of 2026-11-29)

| ID | Requirement | Rationale |
| --- | --- | --- |
| FR-5.1 | All length limits (username, display name, title, tag, comment) are counted in **visible characters** — Unicode graphemes. A letter with a combining accent, a flag and a composite emoji are one character each. | The user sees characters, not UTF-16 code units. Before, 60 emoji did not fit a "100 characters" limit (finding [R-02](findings/R-02.md)). |
| FR-5.2 | Each allowed character may take no more than 10 UTF-16 code units. | Otherwise one grapheme with thousands of combining marks ("Zalgo") would bypass the limit. |
| FR-5.3 | Text with nothing left after removing spaces and invisible format characters (`\p{Cf}`: U+200B, U+200D, U+2060, U+FEFF, etc.) counts as empty. Invisible characters inside visible text are kept. | Finding [R-01](findings/R-01.md): a task, a comment and a name made of a single U+200B were accepted. ZWJ is needed inside emoji like 👩‍💻. |
| FR-5.4 | The UI counts characters by the same rule as the server and shows an "n / limit" counter. Over the limit the form is not submitted. | Finding [R-08](findings/R-08.md): the UI allowed 200 characters with a limit of 100. The rule lives in the shared module `app/public/text.js`. |

The decision can be revisited. The alternative is to count code units and say in the UI "up to 100 characters (emoji count as two)".

## 4. API

All responses are JSON. An error looks like `{ "error": { "message": "...", "field": "..." } }`, where `field` names the form field if the error relates to one.

| Method and path | Auth | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/health` | no | 200 | — |
| `POST /api/users` | no | 201 `{ user }` | 400, 409, 422 |
| `POST /api/login` | no | 200 `{ token, user }` | 400, 401 |
| `POST /api/logout` | yes | 204 | 401 |
| `GET /api/me` | yes | 200 `{ user }` | 401 |
| `GET /api/tasks?status=open\|done` | yes | 200 `{ tasks }` | 401 |
| `POST /api/tasks` | yes | 201 `{ task }` | 400, 401, 422 |
| `GET /api/tasks/:id` | yes | 200 `{ task }` | 401, 404 |
| `PATCH /api/tasks/:id` | yes | 200 `{ task }` | 400, 401, 404, 422 |
| `DELETE /api/tasks/:id` | yes | 204 | 401, 404 |

**Error codes**

| Code | When |
| --- | --- |
| 400 | The request body is not JSON or not a JSON object. |
| 401 | No token, the token is wrong or invalidated; wrong sign-in data. |
| 404 | The resource is not found or belongs to another user; unknown route. |
| 409 | Email or username already taken. |
| 422 | The data failed validation (the field is given in `field`). |
| 500 | Unexpected server error. Details are not disclosed to the client. |

## 5. User interface

| Page | Purpose | Key elements |
| --- | --- | --- |
| `/` | Sign-in | Email and Password fields, "Log in" button, link to sign-up, error area |
| `/register.html` | Sign-up | Username, Email, Password fields with limit hints, "Create account" button |
| `/tasks.html` | Task list | Header with the name and a "Log out" button; new task form; filters; list with checkbox, tags, priority and delete button |

**UI requirements**

| ID | Requirement |
| --- | --- |
| UI-1 | Every form field has a visible label linked to it (`<label for>`). |
| UI-2 | Errors are shown in an area with `role="alert"` so screen readers announce them. |
| UI-3 | Buttons in a task row have an accessible name with the task title: "Delete "…"", "Mark "…" as done". |
| UI-4 | Error message text in the UI matches the text returned by the server. |
| UI-5 | An empty list shows "No tasks yet". |

## 6. Non-functional requirements

| ID | Requirement | How it is checked |
| --- | --- | --- |
| NFR-1 | Passwords are stored only as a scrypt hash with an individual salt; comparison in constant time. | Code review |
| NFR-2 | Static file serving does not go outside the `public` folder. | API test |
| NFR-3 | The request body size is limited to 100 KB. Exceeding it must not cause a 500 error. | API test (see Q-1) |
| NFR-4 | The server does not disclose stack traces or internal details in responses. | API test, code review |
| NFR-5 | The app starts with one command without external dependencies (only Node.js 20+). | CI |
| NFR-6 | An API response on a local machine takes less than 200 ms. | Not measured automatically |
| NFR-7 | Supported browser: current Chromium. The UI suite also runs in Firefox and WebKit as an extra check; defect detectors run in Chromium only. | CI |

## 7. Testing requirements

| ID | Requirement |
| --- | --- |
| QA-1 | Every FR and UI requirement is covered by at least one autotest; the link is kept in section 10. |
| QA-2 | Length limits are checked on both sides of the boundary (min−1, min, max, max+1). |
| QA-3 | Tests are independent and run in parallel and in any order. |
| QA-4 | An access-control test is proven by mutation: it fails when the owner check is removed. |
| QA-5 | The suite passes 3 runs in a row without flaky failures. |
| QA-6 | A defect found by tests is recorded in the README and closed with a test that failed before the fix. |
| QA-7 | Tests run in CI on every push and pull request; the report and traces of failed tests are available after the run. |

## 8. Out of scope for version 1.0

- Password recovery, email confirmation.
- Session lifetime: a token is valid until sign-out or server restart.
- Request rate limiting (protection from password guessing).
- Persistent storage: data is in memory and lost on restart.
- Shared tasks, teams, administrator roles.
- Due dates, reminders, attachments.
- Mobile layout and browsers other than Chromium.

Each item is a deliberate limitation of a training product, not a forgotten feature. The items on sessions and rate limiting will go into version 2.0 first if the product goes beyond a demo.

## 9. Open questions

| ID | Question | Current behaviour | Proposal |
| --- | --- | --- | --- |
| Q-1 | What is the response to a body larger than 100 KB? | By the code, a generic error and probably 500. Codex is checking it. | 413 Payload Too Large |
| Q-2 | What to answer for an unsupported method on an existing path (e.g. `PUT /api/tasks`)? | 404 "Not found" | Acceptable for 1.0; 405 with an `Allow` header is more correct |
| Q-3 | Are spaces at the ends of the email normalized at sign-in? | Yes, `trim()` and lower case | Fix in FR-2.1 after a test confirms it |
| Q-4 | Are password complexity rules needed (digits, case)? | Length only | Keep length only, as NIST SP 800-63B advises |
| Q-5 | Should the UI keep the entered data on a server error (FR-3.13)? | Fields are not cleared, but no test checks it | Add a check to a UI test |
| Q-6 | Is keeping the token in `localStorage` enough? | Yes, given FR-3.12 | For 2.0, a cookie with `HttpOnly` and `SameSite` |

## 10. Requirement and test traceability

The table is generated from the tests: [traceability.md](traceability.md) lists, for every requirement of this specification and of [2.0](requirements-v2.md), the tests that check it. Tests carry requirement tags, so `npx playwright test --grep @FR-1.2` runs the tests of one requirement. CI fails when a requirement has no test and no stated reason.

## 11. Glossary

| Term | Meaning |
| --- | --- |
| Session token | A random string the client sends in the `Authorization: Bearer …` header |
| IDOR | Insecure Direct Object Reference: access to someone else's object by a known identifier |
| Boundary values | Checking right at the edge of the allowed range and just past it |
| Mutation check | Deliberately breaking the code to make sure the test notices |

---

<a id="ru"></a>
[English](#en) · **Русский**

# TaskFlow — техническое задание

| | |
| --- | --- |
| Версия | 1.0 (черновик) |
| Статус | Восстановлено по реализации, требует согласования |
| Дата | 2026-11-29 |

> **Как появился документ.** Приложение написано раньше ТЗ. Требования восстановлены по коду `app/` и дополнены обоснованиями. Места, где поведение не определено или реализация расходится с разумным ожиданием, вынесены в раздел 9 «Открытые вопросы». Тесты ссылаются на номера требований (`FR-…`, `NFR-…`). Тест без требования — лишний, требование без теста — пробел в покрытии.

## 1. Назначение продукта

TaskFlow — личный трекер задач для специалиста, который ведёт несколько дел одновременно: фрилансера, тестировщика, студента. Человек регистрируется, записывает задачи, помечает их тегами и приоритетом, отмечает выполненные и видит, что осталось.

**Проблема.** Задачи живут в заметках, мессенджерах и в голове. Непонятно, что срочно, что уже сделано и что относится к какому проекту.

**Ценность.** Один список, где за пару секунд видно открытые задачи, их приоритет и проект (тег).

**Главное обещание пользователю.** Задачи принадлежат только их автору. Никто другой не может их увидеть, изменить или узнать об их существовании.

## 2. Пользователи и сценарии

| Роль | Описание |
| --- | --- |
| Гость | Не вошёл в систему. Может зарегистрироваться или войти. |
| Пользователь | Вошёл в систему. Управляет только своими задачами. |

Администратора и общих задач в версии 1.0 нет (раздел 8).

**Пользовательские истории**

- **US-1.** Как гость, я хочу создать аккаунт за одну форму, чтобы сразу начать записывать задачи.
- **US-2.** Как пользователь, я хочу войти по email и паролю и оставаться в системе после перезагрузки страницы.
- **US-3.** Как пользователь, я хочу быстро добавить задачу с тегами и приоритетом, чтобы не терять мысль.
- **US-4.** Как пользователь, я хочу отмечать задачи выполненными и фильтровать список, чтобы видеть, что осталось.
- **US-5.** Как пользователь, я хочу удалять ненужные задачи.
- **US-6.** Как пользователь, я хочу быть уверен, что мои задачи не видит никто другой.
- **US-7.** Как пользователь общего компьютера, я хочу выйти так, чтобы мою сессию нельзя было продолжить.

## 3. Функциональные требования

### 3.1. Регистрация (US-1)

| ID | Требование | Обоснование |
| --- | --- | --- |
| FR-1.1 | Регистрация требует имя пользователя, email и пароль. | Минимальный набор для входа и отображения. |
| FR-1.2 | Имя пользователя: 3–20 символов после удаления пробелов по краям. | Короче 3 — неразличимо, длиннее 20 — не помещается в шапку «Signed in as …». |
| FR-1.3 | Email должен соответствовать формату `имя@домен.зона` и сохраняется в нижнем регистре. | `User@Mail.test` и `user@mail.test` — один и тот же ящик. |
| FR-1.4 | Пароль: 8–64 символа. | 8 — нижняя граница надёжности, 64 — защита от слишком тяжёлого хеширования. |
| FR-1.5 | Email и имя пользователя уникальны без учёта регистра. Повтор — ошибка 409 с указанием поля. | Иначе возможны два аккаунта «Anna» и «anna», путаница и подмена. |
| FR-1.6 | После успешной регистрации пользователь автоматически входит и попадает в список задач. | Убирает лишний шаг (US-1). |
| FR-1.7 | Ответ никогда не содержит пароль или его хеш. | Утечка хеша позволяет подбирать пароль офлайн. |

### 3.2. Вход и выход (US-2, US-7)

| ID | Требование | Обоснование |
| --- | --- | --- |
| FR-2.1 | Вход по email и паролю возвращает токен сессии. Email сравнивается без учёта регистра. | Согласовано с FR-1.3. |
| FR-2.2 | Неверный пароль и несуществующий email дают одинаковый ответ 401 «Invalid email or password». | Иначе по разным ответам можно выяснить, кто зарегистрирован (перебор аккаунтов). |
| FR-2.3 | Сессия сохраняется в браузере и переживает перезагрузку страницы. | US-2. |
| FR-2.4 | Выход аннулирует токен на сервере. Старый токен после выхода получает 401. | Удаления токена только в браузере мало: скопированный токен продолжил бы работать (US-7). |
| FR-2.5 | Гость, открывший список задач, перенаправляется на страницу входа. | Нет смысла показывать пустой интерфейс без данных. |
| FR-2.6 | Если токен стал недействительным, интерфейс удаляет его и отправляет на вход. | Пользователь не застревает на странице с ошибками. |

### 3.3. Задачи (US-3, US-4, US-5)

| ID | Требование | Обоснование |
| --- | --- | --- |
| FR-3.1 | Задача содержит: название, теги, приоритет, признак выполнения, дату создания. | Минимум для US-3 и US-4. |
| FR-3.2 | Название обязательно, 1–100 символов после удаления пробелов по краям. | Пустая задача бессмысленна, длинный текст ломает список. |
| FR-3.3 | Тегов не больше 5, каждый не длиннее 20 символов. Теги приводятся к нижнему регистру, пустые отбрасываются. | Тег — короткая метка проекта, а не описание. |
| FR-3.4 | Повторяющиеся теги (с учётом приведения регистра) — ошибка 422. | `qa` и `QA` — одна метка; молча склеивать их неочевидно для пользователя. |
| FR-3.5 | Приоритет: `low`, `medium` или `high`. По умолчанию `medium`. | Трёх уровней достаточно для личного списка. |
| FR-3.6 | Новая задача создаётся невыполненной. | Очевидное начальное состояние. |
| FR-3.7 | Список показывает задачи пользователя, новые сверху. | Свежая мысль важнее старой. |
| FR-3.8 | Фильтр: «Все», «Открытые», «Выполненные». Активный фильтр визуально и программно отмечен (`aria-pressed`). | US-4; программная отметка нужна для экранных читалок. |
| FR-3.9 | Задачу можно отметить выполненной и снять отметку. | US-4. |
| FR-3.10 | Название, теги и приоритет можно изменить. Изменение проходит те же проверки, что и создание. | Иначе через изменение можно обойти правила FR-3.2–FR-3.5. |
| FR-3.11 | Задачу можно удалить. Удалённая задача недоступна (404). | US-5. |
| FR-3.12 | Название и теги отображаются как текст, HTML в них не выполняется. | Защита от XSS: токен сессии хранится в браузере и может быть украден скриптом. |
| FR-3.13 | При ошибке сервера интерфейс показывает сообщение и не теряет введённые данные молча. | Пользователь должен понять, что задача не сохранена. |
| FR-3.14 | Пока новая задача сохраняется, повторная отправка (двойной клик, второе нажатие Enter) не создаёт вторую задачу; кнопка недоступна до ответа сервера. | На медленной сети пользователи нажимают ещё раз; копия задачи — мусор, который им придётся убирать. |

### 3.4. Доступ к данным (US-6)

| ID | Требование | Обоснование |
| --- | --- | --- |
| FR-4.1 | Все операции с задачами требуют действующего токена, иначе 401. | Базовая защита. |
| FR-4.2 | Пользователь видит, изменяет и удаляет только свои задачи. | Главное обещание продукта. |
| FR-4.3 | Чужая задача на любой запрос отвечает 404, а не 403. | 403 подтверждает, что задача с таким ID существует. 404 не раскрывает ничего. |
| FR-4.4 | Идентификаторы задач и токены непредсказуемы (UUID и 24 случайных байта). | Перебор ID или токенов становится бесполезным. |

### 3.5. Что считается символом (решение от 2026-11-29)

| ID | Требование | Обоснование |
| --- | --- | --- |
| FR-5.1 | Все лимиты длины (имя, отображаемое имя, название, тег, комментарий) считаются в **видимых символах** — графемах Unicode. Буква с комбинируемым ударением, флаг и составное emoji — один символ. | Пользователь видит символы, а не кодовые единицы UTF-16. Раньше 60 emoji не помещались в лимит «100 символов» (находка [R-02](findings/R-02.md)). |
| FR-5.2 | На каждый разрешённый символ приходится не больше 10 кодовых единиц UTF-16. | Иначе одна графема с тысячами комбинируемых знаков («Zalgo») обходила бы лимит. |
| FR-5.3 | Текст, в котором после удаления пробелов и невидимых символов форматирования (`\p{Cf}`: U+200B, U+200D, U+2060, U+FEFF и т. п.) ничего не осталось, считается пустым. Невидимые символы внутри видимого текста сохраняются. | Находка [R-01](findings/R-01.md): задача, комментарий и имя из одного U+200B принимались. ZWJ нужен внутри emoji вроде 👩‍💻. |
| FR-5.4 | Интерфейс считает символы по тому же правилу, что и сервер, и показывает счётчик «n / лимит». При превышении форма не отправляется. | Находка [R-08](findings/R-08.md): интерфейс пускал 200 символов при лимите 100. Правило вынесено в общий модуль `app/public/text.js`. |

Решение можно пересмотреть. Альтернатива — считать кодовые единицы и написать в интерфейсе «до 100 знаков (emoji считаются за два)».

## 4. API

Все ответы в JSON. Ошибка имеет вид `{ "error": { "message": "...", "field": "..." } }`, где `field` указывает на поле формы, если ошибка относится к нему.

| Метод и путь | Авторизация | Успех | Ошибки |
| --- | --- | --- | --- |
| `GET /api/health` | нет | 200 | — |
| `POST /api/users` | нет | 201 `{ user }` | 400, 409, 422 |
| `POST /api/login` | нет | 200 `{ token, user }` | 400, 401 |
| `POST /api/logout` | да | 204 | 401 |
| `GET /api/me` | да | 200 `{ user }` | 401 |
| `GET /api/tasks?status=open\|done` | да | 200 `{ tasks }` | 401 |
| `POST /api/tasks` | да | 201 `{ task }` | 400, 401, 422 |
| `GET /api/tasks/:id` | да | 200 `{ task }` | 401, 404 |
| `PATCH /api/tasks/:id` | да | 200 `{ task }` | 400, 401, 404, 422 |
| `DELETE /api/tasks/:id` | да | 204 | 401, 404 |

**Коды ошибок**

| Код | Когда |
| --- | --- |
| 400 | Тело запроса — не JSON или не JSON-объект. |
| 401 | Нет токена, токен неверен или аннулирован; неверные данные для входа. |
| 404 | Ресурс не найден или принадлежит другому пользователю; неизвестный маршрут. |
| 409 | Email или имя пользователя уже заняты. |
| 422 | Данные не прошли проверку (поле указано в `field`). |
| 500 | Непредвиденная ошибка сервера. Детали не раскрываются клиенту. |

## 5. Интерфейс

| Страница | Назначение | Ключевые элементы |
| --- | --- | --- |
| `/` | Вход | Поля Email и Password, кнопка «Log in», ссылка на регистрацию, область ошибки |
| `/register.html` | Регистрация | Поля Username, Email, Password с подсказками о лимитах, кнопка «Create account» |
| `/tasks.html` | Список задач | Шапка с именем и кнопкой «Log out»; форма новой задачи; фильтры; список с чекбоксом, тегами, приоритетом и кнопкой удаления |

**Требования к интерфейсу**

| ID | Требование |
| --- | --- |
| UI-1 | Каждое поле формы имеет видимую подпись, связанную с полем (`<label for>`). |
| UI-2 | Ошибки выводятся в области с `role="alert"`, чтобы их озвучивали экранные читалки. |
| UI-3 | Кнопки в строке задачи имеют доступное имя с названием задачи: «Delete "…"», «Mark "…" as done». |
| UI-4 | Текст сообщений об ошибках в интерфейсе совпадает с текстом, который вернул сервер. |
| UI-5 | Пустой список показывает «No tasks yet». |

## 6. Нефункциональные требования

| ID | Требование | Как проверяется |
| --- | --- | --- |
| NFR-1 | Пароли хранятся только в виде хеша scrypt с индивидуальной солью; сравнение за постоянное время. | Ревью кода |
| NFR-2 | Раздача статики не выходит за пределы папки `public`. | API-тест |
| NFR-3 | Размер тела запроса ограничен 100 КБ. Превышение не должно приводить к ошибке 500. | API-тест (см. Q-1) |
| NFR-4 | Сервер не раскрывает стек ошибок и внутренние детали в ответах. | API-тест, ревью кода |
| NFR-5 | Приложение запускается одной командой без внешних зависимостей (только Node.js 20+). | CI |
| NFR-6 | Ответ API на локальной машине — быстрее 200 мс. | Не измеряется автоматически |
| NFR-7 | Поддерживаемый браузер — актуальный Chromium. Набор UI дополнительно проходит в Firefox и WebKit; детекторы дефектов идут только в Chromium. | CI |

## 7. Требования к тестированию

| ID | Требование |
| --- | --- |
| QA-1 | Каждое требование FR и UI покрыто хотя бы одним автотестом, ссылка ведётся в разделе 10. |
| QA-2 | Ограничения длины проверяются с обеих сторон границы (min−1, min, max, max+1). |
| QA-3 | Тесты независимы, выполняются параллельно и в любом порядке. |
| QA-4 | Тест на защиту доступа доказан мутацией: при удалении проверки владельца он падает. |
| QA-5 | Набор проходит 3 прогона подряд без нестабильных падений. |
| QA-6 | Найденный тестами дефект фиксируется в README и закрывается тестом, который падал до исправления. |
| QA-7 | Тесты запускаются в CI на каждый push и pull request; отчёт и trace упавших тестов доступны после прогона. |

## 8. Вне рамок версии 1.0

- Восстановление пароля, подтверждение email.
- Срок жизни сессии: токен действует до выхода или перезапуска сервера.
- Ограничение частоты запросов (защита от перебора паролей).
- Постоянное хранилище: данные в памяти и теряются при перезапуске.
- Общие задачи, команды, роли администратора.
- Сроки выполнения, напоминания, вложения.
- Мобильная вёрстка и браузеры, кроме Chromium.

Каждый пункт — осознанное ограничение учебного продукта, а не забытая функция. Пункты про сессии и частоту запросов первыми войдут в версию 2.0, если продукт выйдет за пределы демонстрации.

## 9. Открытые вопросы

| ID | Вопрос | Текущее поведение | Предложение |
| --- | --- | --- | --- |
| Q-1 | Какой ответ на тело больше 100 КБ? | По коду — общая ошибка и, вероятно, 500. Проверяется Codex. | 413 Payload Too Large |
| Q-2 | Что отвечать на неподдерживаемый метод для существующего пути (например, `PUT /api/tasks`)? | 404 «Not found» | Допустимо для 1.0; правильнее 405 с заголовком `Allow` |
| Q-3 | Нормализуются ли пробелы по краям email при входе? | Да, `trim()` и нижний регистр | Закрепить в FR-2.1 после подтверждения тестом |
| Q-4 | Нужны ли требования к сложности пароля (цифры, регистр)? | Только длина | Оставить длину: так советует NIST SP 800-63B |
| Q-5 | Должен ли интерфейс сохранять введённые данные при ошибке сервера (FR-3.13)? | Поля не очищаются, но это не проверено тестом | Добавить проверку в UI-тест |
| Q-6 | Достаточно ли хранить токен в `localStorage`? | Да, при условии FR-3.12 | Для 2.0 — cookie с `HttpOnly` и `SameSite` |

## 10. Трассировка требований и тестов

Таблица собирается из тестов: в [traceability.md](traceability.md#ru) для каждого требования этого ТЗ и [ТЗ 2.0](requirements-v2.md#ru) перечислены проверяющие его тесты. У тестов есть теги требований, поэтому `npx playwright test --grep @FR-1.2` запускает тесты одного требования. CI падает, если у требования нет ни теста, ни объяснения.

## 11. Глоссарий

| Термин | Значение |
| --- | --- |
| Токен сессии | Случайная строка, которую клиент передаёт в заголовке `Authorization: Bearer …` |
| IDOR | Insecure Direct Object Reference: доступ к чужому объекту по известному идентификатору |
| Граничные значения | Проверка на самой границе допустимого диапазона и сразу за ней |
| Мутационная проверка | Намеренная порча кода, чтобы убедиться, что тест её замечает |
