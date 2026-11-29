---
description: How Playwright tests are written in this repository
paths:
  - "tests/**"
  - "playwright-utils/**"
  - "playwright.config.ts"
---

# Playwright rules

## Locators

1. Use user-facing locators in this order: `getByRole` with `name`, `getByLabel`, `getByText`, `getByPlaceholder`.
2. Use `getByTestId` for repeated structures such as list rows (`task-item`). Narrow it with `.filter({ hasText })`.
3. If no accessible locator exists, add an accessible name or `data-testid` to `app/public/`. CSS classes are allowed only for decorative children inside an already scoped row (`.tag`). Never use XPath.
4. Scope assertions to the element that owns the data: check a tag inside the task row, not anywhere on the page.

## Assertions and waits

- Use web-first assertions (`await expect(locator).toBeVisible()`) which retry. Do not read values with `textContent()` and compare them afterwards.
- No `waitForTimeout`, no custom timeouts. Wait for a specific state or a specific response with `waitForResponse`.
- Each test checks one user flow and ends with an assertion about the outcome, not only about the action.
- Ask yourself whether the test could pass with a wrong result. A row count on a list shared with parallel tests can.

## Data and isolation

- Tests run fully parallel. Create unique data with `buildUser()` and `uniqueTitle()` from `playwright-utils/test-data.ts`.
- UI tests share the user from `auth.setup.ts`. Tests that need an empty account or sign-in flows use `freshUser` or an empty `storageState`.
- Arrange through the API (`api.task(...)`) when the UI step is not what the test is about.
- Never depend on the order of tests or on data created by another test.

## Structure

- Group with `test.describe` by feature. Name tests after the behaviour: "user creates a task with tags".
- Arrange, act, assert, separated by a blank line.
- Data-driven cases use a `for` loop over a table of inputs with an explicit expected result.
- No Page Object classes for now: specs stay readable top to bottom. Shared setup goes into fixtures.
