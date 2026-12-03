---
name: pw-new-test
description: Write a new Playwright test for TaskFlow from a user scenario or a test case. Use when asked to add, automate or cover a scenario with a UI or API test.
argument-hint: <scenario steps or test case text>
---

# New Playwright test

Input: a scenario in plain words or a test case. If none was given, ask for it.

## 1. Check what exists

- Search `tests/` for tests of the same feature. If the scenario is already covered, say so and stop.
- Note the patterns used next to it: fixtures, data builders, describe names.

## 2. Read the application code

- Find the page in `app/public/` and the endpoint in `app/server.js` that the scenario uses.
- Write down the exact accessible names, labels, messages and validation limits (`LIMITS`). Expected results come from the code or the requirement, never from a guess.
- If an element has no usable locator, add an `aria-label` or `data-testid` to the page and mention it in the report.

## 3. Write the test

- Follow `.claude/rules/playwright-scripting.md` and the test conventions in `CLAUDE.md`.
- Pick the project by what is being tested: `tests/api` for contract and validation, `tests/ui` for user flows.
- Arrange through the API when setup is not the subject of the test.
- One user flow per test, unique data, assertions scoped to the owning element.

## 4. Verify

1. Run only the new test: `npx playwright test <file> -g "<title>"`.
2. If it fails, find the cause from the error and trace (`npx playwright show-trace`) before changing anything. Decide whether the test or the app is wrong; do not weaken the assertion to make it pass.
3. Run it again with `--repeat-each=5` to catch flakiness.
4. Prove the test can fail: break the expected value or the app behaviour for a moment, confirm the failure, then revert.
5. Run `npm run typecheck`.

## 5. Report

Show the diff, the run output, the flakiness result and the mutation check. List anything you could not verify.
