**English** · [Русский](#ru)

# TaskFlow + Playwright

A small task tracker (`app/`) and its Playwright test suite live in one repository, so an agent can read the source of the page it is testing. The app also contains planted defects for bug-hunting demos; they are off unless `BUGS` is set.

## Commands

- `npm start`: run the app at http://localhost:3000 (SQLite in memory, resets on restart)
- `npm test`: run all tests in secure mode; Playwright starts the app itself
- `npm run test:api` / `test:ui` / `test:bugs`: one project only
- `npm run test:hunt [-- ID]`: detectors with planted defects on (all, or one ID)
- `npm run typecheck`: TypeScript check of tests and utilities

## Layout

- `app/server.js`: API and static files. Validation limits are in `LIMITS`.
- `app/db.js`: SQLite schema on `node:sqlite`. `app/bugs.js`: defect catalogue and the `bug(id)` switch.
- `app/public/`: plain HTML and JS pages.
- `tests/api`, `tests/ui`, `tests/bugs`: one Playwright project each. `tests/auth.setup.ts` saves the signed-in state for UI tests.
- `playwright-utils/`: fixtures (`freshUser`, `adminApi`, `detects`), typed API client, test data.
- `docs/`: requirements 1.0 and 2.0, defect catalogue.

## Working rules

- General Playwright rules are in `.claude/rules/playwright-scripting.md` and load when you touch tests. Project-specific conventions are below.
- Prefer reading `app/` over exploring the running app in a browser.
- If a locator needs a `data-testid`, add it to the page in `app/public/` instead of writing a fragile CSS selector.
- After changing tests, run them and show the result. Do not report success without a run.
- Instructions and descriptions (`README.md`, `CLAUDE.md`, `.claude/`, `docs/`) are bilingual in one file: English first, Russian below, with `**English** · [Русский](#ru)` at the top. A change in one half is repeated in the other.

## Test conventions in this repository

- Repeated rows use `getByTestId('task-item')` narrowed with `.filter({ hasText })`. CSS classes are allowed only for decorative children inside an already scoped row (`.tag`).
- Tests run fully parallel. Create unique data with `buildUser()` and `uniqueTitle()` from `playwright-utils/test-data.ts`.
- UI tests share the user from `tests/auth.setup.ts`. Tests that need an empty account or sign-in flows use `freshUser` or an empty `storageState`.
- Arrange through the API client (`api.task(...)`) when the UI step is not what the test is about.
- Group with `test.describe` by feature and name tests after the behaviour: "user creates a task with tags".
- Data-driven cases use a `for` loop over a table of inputs with an explicit expected result.
- No Page Object classes for now: specs stay readable top to bottom. Shared setup goes into fixtures.

## Planted defects

- Each defect is one `bug('ID')` branch in `app/` with a comment naming the ID and registry. Add new IDs to `CATALOG` in `app/bugs.js` and to `docs/bug-catalog.md`.
- Each defect has exactly one detector `tests/bugs/<ID>.spec.ts` that calls `detects('<ID>')` first and asserts the consequence (data leaked, limit exceeded), not the code.
- A detector must stay green when any *other* defect is on. Check isolation with `npm run test:hunt -- <ID>` for every ID.
- Secure mode (`npm test`) must stay fully green.

---

<a id="ru"></a>
[English](#taskflow--playwright) · **Русский**

# TaskFlow + Playwright

Небольшой трекер задач (`app/`) и его набор тестов Playwright лежат в одном репозитории, поэтому агент может читать исходник страницы, которую тестирует. В приложении есть встроенные дефекты для демонстрации охоты за багами; они выключены, пока не задана переменная `BUGS`.

## Команды

- `npm start`: приложение на http://localhost:3000 (SQLite в памяти, сбрасывается при перезапуске)
- `npm test`: все тесты в безопасном режиме; Playwright сам запускает приложение
- `npm run test:api` / `test:ui` / `test:bugs`: только один проект
- `npm run test:hunt [-- ID]`: детекторы с включёнными дефектами (все или один ID)
- `npm run typecheck`: проверка типов TypeScript в тестах и утилитах

## Структура

- `app/server.js`: API и статические файлы. Ограничения валидации — в `LIMITS`.
- `app/db.js`: схема SQLite на `node:sqlite`. `app/bugs.js`: каталог дефектов и переключатель `bug(id)`.
- `app/public/`: простые страницы HTML и JS.
- `tests/api`, `tests/ui`, `tests/bugs`: по одному проекту Playwright. `tests/auth.setup.ts` сохраняет состояние входа для UI-тестов.
- `playwright-utils/`: фикстуры (`freshUser`, `adminApi`, `detects`), типизированный API-клиент, тестовые данные.
- `docs/`: требования 1.0 и 2.0, каталог дефектов.

## Правила работы

- Общие правила Playwright — в `.claude/rules/playwright-scripting.md`, загружаются при работе с тестами. Соглашения этого проекта — ниже.
- Читать `app/` лучше, чем исследовать запущенное приложение в браузере.
- Если локатору нужен `data-testid`, добавить его на страницу в `app/public/`, а не писать хрупкий CSS-селектор.
- После изменения тестов запустить их и показать результат. Не сообщать об успехе без прогона.
- Инструкции и описания (`README.md`, `CLAUDE.md`, `.claude/`, `docs/`) ведутся на двух языках в одном файле: сначала английский, ниже русский, вверху `**English** · [Русский](#ru)`. Правка в одной половине повторяется в другой.

## Соглашения по тестам в этом репозитории

- Повторяющиеся строки — `getByTestId('task-item')` с уточнением `.filter({ hasText })`. CSS-классы допустимы только для декоративных дочерних элементов внутри уже найденной строки (`.tag`).
- Тесты идут полностью параллельно. Уникальные данные — через `buildUser()` и `uniqueTitle()` из `playwright-utils/test-data.ts`.
- UI-тесты используют общего пользователя из `tests/auth.setup.ts`. Тестам, которым нужен пустой аккаунт или сценарии входа, — `freshUser` или пустой `storageState`.
- Подготовка через API-клиент (`api.task(...)`), если шаг интерфейса не является предметом теста.
- Группировать через `test.describe` по функции, называть тесты по поведению: «user creates a task with tags».
- Табличные случаи — цикл `for` по таблице входов с явным ожидаемым результатом.
- Пока без классов Page Object: спецификации читаются сверху вниз. Общая подготовка — в фикстурах.

## Встроенные дефекты

- Каждый дефект — одна ветка `bug('ID')` в `app/` с комментарием, где указаны ID и реестр. Новые ID добавлять в `CATALOG` в `app/bugs.js` и в `docs/bug-catalog.md`.
- У каждого дефекта ровно один детектор `tests/bugs/<ID>.spec.ts`: он сначала вызывает `detects('<ID>')` и проверяет последствие (утечка данных, превышение лимита), а не код.
- Детектор должен оставаться зелёным, когда включён любой *другой* дефект. Изоляцию проверять командой `npm run test:hunt -- <ID>` для каждого ID.
- Безопасный режим (`npm test`) должен оставаться полностью зелёным.
