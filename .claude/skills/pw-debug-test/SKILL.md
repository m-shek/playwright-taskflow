---
name: pw-debug-test
description: Find out why a Playwright test fails, locally or in GitHub Actions, using the error, the trace and the app source. Use when a test is red or flaky.
argument-hint: <test title or file, or "ci" for the latest failed workflow run>
---

# Debug a failing Playwright test

## 1. Get the evidence

- **Local:** run the test with `npx playwright test <file> -g "<title>" --trace on`. Read the error and `test-results/**/error-context.md`.
- **CI:** `gh run list --workflow playwright.yml --status failure --limit 1`, then `gh run view <id> --log-failed`. Download the report with `gh run download <id> -n playwright-report`.
- For a trace: `npx playwright show-trace <trace.zip>`, or unzip it and read the actions and network entries.

## 2. Find the first divergence

- Name the first action whose result differs from what the test expects. Later errors are usually consequences.
- Check the page state at that step: what was rendered, which request was sent, what status it returned.
- Compare with the source of truth: `app/public/` for markup and texts, `app/server.js` for status codes and messages.

## 3. Classify

| Cause | Typical sign | Fix |
| --- | --- | --- |
| Test is wrong | Expected text or status differs from the code | Fix the test to match the requirement |
| App bug | Code contradicts the requirement or other endpoints | Report it; fix the app only if asked |
| Race or shared data | Passes alone, fails in parallel or on repeat | Unique data, scoped assertion, wait for a response |
| Environment | Port busy, browser missing, server not started | Fix setup, not the test |

## 4. Fix and verify

- Change the smallest thing that removes the cause. Never add `waitForTimeout` or loosen an assertion to hide a symptom.
- Run the test, then `--repeat-each=5`, then the whole project.
- Report the cause with the evidence (error line, trace step, request), the fix and the run output.
