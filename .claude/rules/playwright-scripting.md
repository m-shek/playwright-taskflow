---
description: How to write and fix Playwright tests in this project / Как писать и править тесты Playwright в этом проекте
paths:
  - "tests/**"
  - "playwright-utils/**"
  - "playwright.config.ts"
---
**English** · [Русский](#ru)

# Playwright tests: rules

This is a working rule, not a complete one: if an agent repeats a mistake that is not listed here, add it as a "bad → good" pair.

## Where facts come from

- Button texts, field labels, messages and limits (length, format) come from the application source, word for word. Do not paraphrase or guess.
- The expected result comes from a requirement or the code. If it cannot be found, ask a person instead of inventing it.
- Do not read or edit `.env*` files. Say which variables are needed; a person fills them in.

## Locators

1. Order of choice: `getByRole` with `name` → `getByLabel` → `getByText` / `getByPlaceholder` → `getByTestId`.
2. If there is no suitable locator and the source is available, add an `aria-label` or `data-testid` to the markup and mention it in the report. `data-testid` naming: subject-description-element (`order-paid-badge`).
3. No XPath. No CSS by style classes; as a last resort a CSS selector goes into a constant with a clear name and a comment explaining why there is no other way.
4. Before an action the locator matches exactly one element. Several only for `toHaveCount`, `all()`, `nth()`.
5. Repeated blocks (rows, cards): find the right container first, then act and assert inside it. A bare `.first()` is a sign the container was not found.
6. Filter with parameters: `getByRole('button', { name: 'Save' })`, `.filter({ hasText })`, no long chains.

Bad: `page.locator('.btn-primary').first().click()`
Good: `row.getByRole('button', { name: 'Delete' }).click()`

## Assertions and waits

- Web-first assertions only: `await expect(locator).toHaveText(...)`. Do not read a value with `textContent()` to compare it later.
- No `waitForTimeout`, no custom assertion timeouts, no `waitFor()` before `click`.
- An explicit wait (an API response via `waitForResponse`, a specific state) only before methods without auto-waiting (`count`, `allTextContents`, `inputValue`) and before a negative assertion right after an action.
- No soft assertions.
- The assertion is meaningful and in its own place: "3 of 5" in the summary panel, not anywhere on the page.
- Ask of every test: can it pass with a wrong result? For example, a row count in a list that other tests write to in parallel can.

Bad: `expect(await page.locator('#total').textContent()).toBe('3')`
Good: `await expect(summary.getByText('3 of 5')).toBeVisible()`

## Data and isolation

- Assume tests run in parallel. Data is unique (name generator, e-mail with a timestamp, within the field length limits).
- Do not depend on test order or on data created by another test.
- Arrange through the API when the UI step is not what the test is about.
- Sign in once in a setup project with `storageState`, one per role. Sign-in tests and empty-account tests get a clean state.

## Structure

- The test name describes user behaviour: "user creates a task with tags".
- One user flow per test. `goto` to the start page, then navigate by clicks.
- Arrange, act, assert, separated by a blank line. The test ends with an assertion about the outcome, not with an action.
- The purpose of the test is visible in the test itself, not hidden in a helper.
- One statement per line. A repeated click is `click({ clickCount: n })`.
- Table-driven cases: a loop over an array of inputs, each with an explicit expected result.
- Page Objects only if the project already has them; then reuse the existing methods first.

## Running and debugging

- New or fixed test: `npx playwright test <file> --trace on --retries 0`.
- If it fails: trace first (`npx playwright trace open <zip>` → `actions` → `errors`), a hypothesis, a check against the source, then the fix. Do not add waits "just in case".
- Do not run two test runs in one project at the same time and do not keep your own app server running next to it: the run will pick up the other server.
- Once the test is green, remove debug comments and `test.only`. Commit only after a person confirms.

---

<a id="ru"></a>
[English](#playwright-tests-rules) · **Русский**

# Тесты Playwright: правила

Правило рабочее, а не полное: если агент повторил ошибку, которой здесь нет, — допиши её сюда парой «плохо → хорошо».

## Откуда брать факты

- Тексты кнопок, подписи полей, сообщения и ограничения (длина, формат) — из исходников приложения, дословно. Не пересказывать и не угадывать.
- Ожидаемый результат — из требования или кода. Если его нельзя найти, спросить человека, а не придумать.
- Файлы `.env*` не читать и не править. Сказать, какие переменные нужны, — заполнит человек.

## Локаторы

1. Порядок выбора: `getByRole` с `name` → `getByLabel` → `getByText` / `getByPlaceholder` → `getByTestId`.
2. Если подходящего локатора нет и исходники доступны — добавить в разметку `aria-label` или `data-testid` и написать об этом в отчёте. Имя `data-testid`: предмет-описание-элемент (`order-paid-badge`).
3. XPath не использовать. CSS по стилевым классам — нет; в крайнем случае CSS-селектор выносится в константу с понятным именем и комментарием, почему иначе нельзя.
4. Перед действием локатор находит ровно один элемент. Несколько — только для `toHaveCount`, `all()`, `nth()`.
5. Повторяющиеся блоки (строки, карточки): сначала найти нужный контейнер, потом действовать и проверять внутри него. Голый `.first()` — признак, что контейнер не найден.
6. Фильтр — параметрами: `getByRole('button', { name: 'Сохранить' })`, `.filter({ hasText })`, без длинных цепочек.

Плохо: `page.locator('.btn-primary').first().click()`
Хорошо: `row.getByRole('button', { name: 'Удалить' }).click()`

## Проверки и ожидания

- Только web-first проверки: `await expect(locator).toHaveText(...)`. Не читать значение через `textContent()`, чтобы сравнить его потом.
- Без `waitForTimeout`, без своих таймаутов у проверок, без `waitFor()` перед `click`.
- Явное ожидание (ответ API через `waitForResponse`, конкретное состояние) — только перед методами без автоожидания (`count`, `allTextContents`, `inputValue`) и перед негативной проверкой сразу после действия.
- Soft assertions не использовать.
- Проверка смысловая и в своём месте: «3 из 5» — в панели итогов, а не где-то на странице.
- Вопрос к каждому тесту: может ли он пройти при неправильном результате? Например, счётчик строк в списке, куда параллельно пишут другие тесты, — может.

Плохо: `expect(await page.locator('#total').textContent()).toBe('3')`
Хорошо: `await expect(summary.getByText('3 из 5')).toBeVisible()`

## Данные и изоляция

- Тесты считать параллельными. Данные уникальные (генератор имён, e-mail с меткой времени — с учётом ограничений длины полей).
- Не зависеть от порядка тестов и от данных, созданных другим тестом.
- Подготовка через API, если шаг интерфейса не является предметом теста.
- Вход — один раз в setup-проекте со `storageState`; на каждую роль — свой. Тестам входа и пустого аккаунта — чистое состояние.

## Структура

- Имя теста описывает поведение пользователя: «пользователь создаёт задачу с тегами».
- Один пользовательский поток на тест. `goto` — на стартовую страницу, дальше переходы кликами.
- Подготовка, действие, проверка — разделены пустой строкой. Тест заканчивается проверкой результата, а не действием.
- Цель теста видна в самом тесте, а не спрятана во вспомогательной функции.
- Одно выражение на строку. Повтор клика — `click({ clickCount: n })`.
- Табличные случаи — цикл по массиву входов с явным ожидаемым результатом у каждого.
- Page Object — только если он уже есть в проекте; тогда сначала переиспользовать существующие методы.

## Прогон и отладка

- Новый или исправленный тест: `npx playwright test <файл> --trace on --retries 0`.
- Упал — сначала trace (`npx playwright trace open <zip>` → `actions` → `errors`), гипотеза, сверка с исходником, правка. Не добавлять ожидания «на всякий случай».
- Не запускать два прогона в одном проекте одновременно и не держать рядом свой сервер приложения: прогон подхватит чужой сервер.
- Тест зелёный — убрать отладочные комментарии и `test.only`. Коммит — только после подтверждения человека.
