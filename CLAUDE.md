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

- General Playwright rules are in `.claude/rules/playwright-scripting.md` (in Russian) and load when you touch tests. Project-specific conventions are below.
- Prefer reading `app/` over exploring the running app in a browser.
- If a locator needs a `data-testid`, add it to the page in `app/public/` instead of writing a fragile CSS selector.
- After changing tests, run them and show the result. Do not report success without a run.

## Test conventions in this repository

- Repeated rows use `getByTestId('task-item')` narrowed with `.filter({ hasText })`. CSS classes are allowed only for decorative children inside an already scoped row (`.tag`).
- Tests run fully parallel. Create unique data with `buildUser()` and `uniqueTitle()` from `playwright-utils/test-data.ts`.
- UI tests share the user from `tests/auth.setup.ts`. Tests that need an empty account or sign-in flows use `freshUser` or an empty `storageState`.
- Arrange through the API client (`api.task(...)`) when the UI step is not what the test is about.
- Group with `test.describe` by feature and name tests after the behaviour: "user creates a task with tags".
- Data-driven cases use a `for` loop over a table of inputs with an explicit expected result.
- No Page Object classes for now: specs stay readable top to bottom. Shared setup goes into fixtures.

## Planted defects

- Each defect is one `bug('ID')` branch in `app/` with a comment naming the ID and registry. Add new IDs to `CATALOG` in `app/bugs.js` and to `docs/bug-catalog.ru.md`.
- Each defect has exactly one detector `tests/bugs/<ID>.spec.ts` that calls `detects('<ID>')` first and asserts the consequence (data leaked, limit exceeded), not the code.
- A detector must stay green when any *other* defect is on. Check isolation with `npm run test:hunt -- <ID>` for every ID.
- Secure mode (`npm test`) must stay fully green.
