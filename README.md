**English** · [Русский](#ru)

# TaskFlow · Playwright test automation and bug hunting

[![Playwright tests](https://github.com/m-shek/playwright-taskflow/actions/workflows/playwright.yml/badge.svg)](https://github.com/m-shek/playwright-taskflow/actions/workflows/playwright.yml)

**At a glance**

- **637 Playwright tests** for UI and API, fully parallel, run in CI on every push to `main` and every pull request; the UI suite also runs in Firefox and WebKit.
- **Every requirement traced to its tests**: 119 of 124 requirements of the three specifications are checked by automated tests, the other 5 by code review or CI with the reason stated; CI fails when a requirement, or a named part of one, loses its last test ([traceability](docs/traceability.md)).
- **Code coverage of the app under test**, measured during the regular run: server and page code, with minimum thresholds in CI ([server](https://m-shek.github.io/playwright-taskflow/coverage/server/index.html), [pages](https://m-shek.github.io/playwright-taskflow/coverage/pages/index.html)).
- **Manual checklists** for smoke and regression passes, adding a planted defect, test-design techniques and pull requests ([checklists](docs/checklists/README.md)).
- **66 planted defects** from OWASP Top 10:2025, OWASP API Security Top 10:2023, CWE and common functional bug classes; each is caught by its own detector test. [Live evidence: 66 of 66 caught](https://m-shek.github.io/playwright-taskflow/bug-report.html).
- **18 real bugs found and fixed**: 10 by the tests and reviews, 8 by probing typical bug classes ([below](#real-bugs-found-by-the-tests)).
- **MCP server for AI agents** ([below](#mcp-server-for-ai-agents)): an agent can list the defects, start the app with one switched on, reproduce it and prove the detector catches it.
- **Stack:** Playwright, TypeScript, Node.js with built-in SQLite, GitHub Actions, GitHub Pages. Written with Claude Code and cross-reviewed with Codex.

A Playwright + TypeScript test suite for TaskFlow, a small task tracker with sign-up, roles, search and a REST API. The application and the tests live in one repository, so the tests rely on the real markup and the real validation rules.

The project shows two things:

1. **Tests that pass on a correct application**: UI, API, access control, boundaries, parallel isolation.
2. **Tests that find defects**: TaskFlow contains planted defects from OWASP Top 10:2025, OWASP API Security Top 10:2023 and CWE. Each one is off by default, can be switched on separately, and has a detector test that is proven to catch it.

[Latest HTML report](https://m-shek.github.io/playwright-taskflow/) · [Defect evidence](https://m-shek.github.io/playwright-taskflow/bug-report.html) · [Status and priorities](STATUS.md) · [Requirements 1.0](docs/requirements.md) · [Requirements 2.0](docs/requirements-v2.md) · [Defect catalogue](docs/bug-catalog.md) · [Real findings](docs/findings/README.md) · [Traceability](docs/traceability.md) · [Checklists](docs/checklists/README.md) · [Backlog](docs/backlog.md)

## Bug hunting mode

```bash
npm run test:hunt              # all planted defects on; every detector must fail
npm run test:hunt -- SEC-04    # one defect only
```

With `BUGS` set, the server listens on `127.0.0.1` only, prints a warning and shows a "Bug mode" banner on every page. A detector is marked `test.fail()` while its defect is on, so a green hunt run means every planted defect was caught. An unknown ID in `BUGS` stops the server, so a typo cannot produce a clean run.

| ID | Planted defect | Registry | Detector |
| --- | --- | --- | --- |
| SEC-01 | Search text pasted into SQL | A05:2025 · CWE-89 | [SEC-01](tests/bugs/SEC-01.spec.ts) |
| SEC-02a | A viewer can modify a shared task | A01:2025 · API1:2023 · CWE-285 | [SEC-02a](tests/bugs/SEC-02a.spec.ts) |
| SEC-02b | Revoked sharing still works (stale cache) | A01:2025 · API1:2023 · CWE-639 | [SEC-02b](tests/bugs/SEC-02b.spec.ts) |
| SEC-03 | Admin endpoints check login, not role | A01:2025 · API5:2023 · CWE-862 | [SEC-03](tests/bugs/SEC-03.spec.ts) |
| SEC-04 | `PATCH /api/me` accepts `role` | A01:2025 · API3:2023 · CWE-915 | [SEC-04](tests/bugs/SEC-04.spec.ts) |
| SEC-05a | Comments rendered as HTML (stored XSS) | A05:2025 · CWE-79 | [SEC-05a](tests/bugs/SEC-05a.spec.ts) |
| SEC-05b | Search text rendered as HTML (reflected XSS) | A05:2025 · CWE-79 | [SEC-05b](tests/bugs/SEC-05b.spec.ts) |
| SEC-06 | Responses expose password hash and salt | API3:2023 · CWE-200 | [SEC-06](tests/bugs/SEC-06.spec.ts) |
| SEC-07a | Avatar fetch reaches internal addresses (SSRF) | A01:2025 · API7:2023 · CWE-918 | [SEC-07a](tests/bugs/SEC-07a.spec.ts) |
| SEC-07b | Avatar type taken from the remote header | A08:2025 · API10:2023 · CWE-345 | [SEC-07b](tests/bugs/SEC-07b.spec.ts) |
| SEC-08 | Attachments accept html/svg, served inline | A06:2025 · CWE-434 | [SEC-08](tests/bugs/SEC-08.spec.ts) |
| SEC-09 | Download path built from the client file name | A01:2025 · CWE-22 | [SEC-09](tests/bugs/SEC-09.spec.ts) |
| SEC-10a | JWT with `alg: none` accepted | A04:2025 · API2:2023 · CWE-347 | [SEC-10a](tests/bugs/SEC-10a.spec.ts) |
| SEC-10b | JWT signing key hard-coded as `secret` | A04:2025 · API2:2023 · CWE-321 | [SEC-10b](tests/bugs/SEC-10b.spec.ts) |
| SEC-10c | Password reset token reusable, never expires | A07:2025 · API2:2023 · CWE-640 | [SEC-10c](tests/bugs/SEC-10c.spec.ts) |
| SEC-10d | Password change keeps other sessions alive | A07:2025 · API2:2023 · CWE-613 | [SEC-10d](tests/bugs/SEC-10d.spec.ts) |
| SEC-11a | No limit on failed logins | A07:2025 · API4:2023 · CWE-307 | [SEC-11a](tests/bugs/SEC-11a.spec.ts) |
| SEC-11b | Password reset reveals registered emails | A07:2025 · API2:2023 · CWE-204 | [SEC-11b](tests/bugs/SEC-11b.spec.ts) |
| SEC-12 | CSV export does not neutralise formulas | A05:2025 · CWE-1236 | [SEC-12](tests/bugs/SEC-12.spec.ts) |
| SEC-13 | Login follows `?next=` to another site | A01:2025 · CWE-601 | [SEC-13](tests/bugs/SEC-13.spec.ts) |
| SEC-14a | Failed logins not written to the security log | A09:2025 · CWE-778 | [SEC-14a](tests/bugs/SEC-14a.spec.ts) |
| SEC-14b | Security log stores the login password | A09:2025 · CWE-532 | [SEC-14b](tests/bugs/SEC-14b.spec.ts) |
| SEC-15 | A 500 reveals the stack trace and SQL | A10:2025 · API8:2023 · CWE-209 | [SEC-15](tests/bugs/SEC-15.spec.ts) |
| SEC-16 | No CSP or X-Frame-Options; CORS echoes any Origin | A02:2025 · API8:2023 · CWE-942, 1021 | [SEC-16](tests/bugs/SEC-16.spec.ts) |
| SEC-17 | Retired `/api/v0` serves any task | A01:2025 · API9:2023 · CWE-862 | [SEC-17](tests/bugs/SEC-17.spec.ts) |
| SEC-18 | A tag full of spaces blocks the server (ReDoS) | A06:2025 · API4:2023 · CWE-1333 · real case: Stack Overflow, July 2016 | [SEC-18](tests/bugs/SEC-18.spec.ts) |
| SEC-19 | `pageSize` not limited | API4:2023 · CWE-770 | [SEC-19](tests/bugs/SEC-19.spec.ts) |
| SEC-20 | A card can be moved onto another user's board | A01:2025 · API1:2023 · CWE-639 | [SEC-20](tests/bugs/SEC-20.spec.ts) |
| SEC-21 | An editor rearranges the owner's board | A01:2025 · API5:2023 · CWE-285 | [SEC-21](tests/bugs/SEC-21.spec.ts) |
| SEC-22 | Password reset link built from the Host header | A07:2025 · API2:2023 · CWE-640 | [SEC-22](tests/bugs/SEC-22.spec.ts) |
| SEC-23 | A shared task reveals the owner's email | A01:2025 · API3:2023 · CWE-200 | [SEC-23](tests/bugs/SEC-23.spec.ts) |
| FN-01 | Page count drops the last partial page | Boundary values | [FN-01](tests/bugs/FN-01.spec.ts) |
| FN-02 | Priority sorted alphabetically | Comparison logic | [FN-02](tests/bugs/FN-02.spec.ts) |
| FN-03 | Overdue decided by the UTC date | Dates and time zones | [FN-03](tests/bugs/FN-03.spec.ts) |
| FN-04a | Completion percent for zero tasks is NaN | Division by zero · CWE-369 | [FN-04a](tests/bugs/FN-04a.spec.ts) |
| FN-04b | Completion percent rounded down | Rounding · CWE-682 | [FN-04b](tests/bugs/FN-04b.spec.ts) |
| FN-05 | Task limit passed with parallel requests | Race · API6:2023 · CWE-362 | [FN-05](tests/bugs/FN-05.spec.ts) |
| FN-06 | Blocking does not end sessions | Session state · A07:2025 · CWE-613 | [FN-06](tests/bugs/FN-06.spec.ts) |
| FN-07 | `If-Match` ignored: stale update overwrites | Lost update · CWE-362 | [FN-07](tests/bugs/FN-07.spec.ts) |
| FN-08 | Share dialog loses focus, ignores Esc | Accessibility · WCAG 2.1.2, 2.4.3 | [FN-08](tests/bugs/FN-08.spec.ts) |
| FN-09 | Task list scrolls sideways at 375 px | Responsive layout | [FN-09](tests/bugs/FN-09.spec.ts) |
| FN-10 | Search case-sensitive, ignores tags | Partly met requirement | [FN-10](tests/bugs/FN-10.spec.ts) |
| FN-11 | Double click on "Add task" creates two tasks | Double submit | [FN-11](tests/bugs/FN-11.spec.ts) |
| FN-12 | Back resets a half-filled new task | Lost input · real case: [htmx #2462](https://github.com/bigskysoftware/htmx/issues/2462) | [FN-12](tests/bugs/FN-12.spec.ts) |
| FN-13 | Due-date sort puts undated tasks first | Empty values · real case: [naive-ui #5281](https://github.com/tusen-ai/naive-ui/issues/5281) | [FN-13](tests/bugs/FN-13.spec.ts) |
| FN-14 | "In N days" one day short across DST | Daylight saving time · real case: [Laravel #61806](https://github.com/laravel/framework/issues/61806) | [FN-14](tests/bugs/FN-14.spec.ts) |
| FN-15 | Phone photo avatar lies on its side (EXIF lost) | Image metadata · real case: [Advanced User Avatar](https://wordpress.org/support/topic/error-image-rotates-when-cropping/) | [FN-15](tests/bugs/FN-15.spec.ts) |
| FN-16 | Empty due date exported as `null` | Empty values | [FN-16](tests/bugs/FN-16.spec.ts) |
| FN-17 | `dueTo` filter drops the end date | Boundary values | [FN-17](tests/bugs/FN-17.spec.ts) |
| FN-18 | Status filter not kept in the URL | State in the URL | [FN-18](tests/bugs/FN-18.spec.ts) |
| FN-19 | Tab title cuts an emoji in half | Unicode | [FN-19](tests/bugs/FN-19.spec.ts) |
| FN-20 | New due date keeps the Overdue mark | Stale derived state | [FN-20](tests/bugs/FN-20.spec.ts) |
| FN-21 | Search ignores Unicode normalisation | Unicode | [FN-21](tests/bugs/FN-21.spec.ts) |
| FN-22 | A card disappears when its move fails | Lost update in the UI | [FN-22](tests/bugs/FN-22.spec.ts) |
| FN-23 | Fast repeated moves lose the last choice | Double submit | [FN-23](tests/bugs/FN-23.spec.ts) |
| FN-24 | Simultaneous moves share a board position | Race · CWE-362 | [FN-24](tests/bugs/FN-24.spec.ts) |
| FN-25 | WIP limit skipped by the "Move to" menu | Second path · API6:2023 | [FN-25](tests/bugs/FN-25.spec.ts) |
| FN-26 | WIP limit enforced only in the browser | Client-side enforcement · API6:2023 | [FN-26](tests/bugs/FN-26.spec.ts) |
| FN-27 | Deleting a column deletes its cards | Data loss | [FN-27](tests/bugs/FN-27.spec.ts) |
| FN-28 | Moving out of Done keeps the task done | Stale derived state | [FN-28](tests/bugs/FN-28.spec.ts) |
| FN-29 | No keyboard alternative to dragging | WCAG 2.5.7, 2.1.1 | [FN-29](tests/bugs/FN-29.spec.ts) |
| FN-30 | A failed tick of done is not rolled back | Optimistic update without rollback | [FN-30](tests/bugs/FN-30.spec.ts) |
| FN-31 | A done task keeps the Overdue mark | Stale derived state | [FN-31](tests/bugs/FN-31.spec.ts) |
| FN-32 | "Today" for a task due tomorrow morning | Date arithmetic on instants | [FN-32](tests/bugs/FN-32.spec.ts) |
| FN-33a | Due dates ignore the browser language | Locale ignored | [FN-33a](tests/bugs/FN-33a.spec.ts) |
| FN-33b | Due dates a day early west of UTC | Time zone shift | [FN-33b](tests/bugs/FN-33b.spec.ts) |

**Isolation is verified:** with each defect switched on alone, exactly its own detector fails and all others pass. This check found two weak spots during development: the SEC-04 detector also depended on SEC-03, and SQL injection broke the search caption that the SEC-05b detector reads. Both were fixed.

**The hunt cannot go green by accident:** it never reuses a running server, checks that the server runs exactly the requested defects, runs without retries, and a meta-test requires one detector per catalogued defect. These guards came from the independent review.

Each defect has a manual reproduction report in bug-bounty format: [docs/bugs/](docs/bugs/). There are 66 implemented defects, including FN-12…FN-21 modelled on production bug classes (four with verified public cases) and SEC-18 modelled on the Stack Overflow outage of July 2016. See [docs/bug-catalog.md](docs/bug-catalog.md).

## What is covered

| Area | Tests | Examples |
| --- | ---: | --- |
| API: users | 24 | Length boundaries, email format and login normalisation, case-insensitive duplicates, malformed JSON, credential errors, token revoked on logout |
| API: tasks | 30 | CRUD and persistence, status filters, newest-first order, POST/PATCH validation and boundaries, atomic rejection, tag normalisation, authentication, access control (IDOR) |
| API: search and pages | 14 | Defaults, eight invalid parameters, page past the end, order, search with filters, `%` and `_` as literal text |
| API: profile | 7 | Display name and username rules, case-insensitive conflicts, non-editable fields ignored |
| API: sessions and passwords | 40 | JWT claims and lifetime, edited and foreign-algorithm tokens, malformed tokens, expiry on a server with a known key, login lock with Retry-After, lock per account, normalised e-mails, password change, one-time reset links, at most three live links per account, outbox only in development |
| API: attachments | 39 | Four types round-trip byte for byte, download headers, non-ASCII names, type checked by content, size and count limits, bad names, viewer and editor rights, access re-checked after a slow upload, files on disk under generated names and removed with the task, parallel uploads cannot exceed the limit, a task deleted mid-upload leaves no files |
| API: avatar by URL | 40 | PNG and JPEG from a local image stand, type from the bytes, 1 MB limit, redirects not followed and their bodies not read, fifteen internal addresses refused before connecting (loopback, IPv6, decimal and hex IPs, mapped and IPv4-compatible IPv6, 6to4, Teredo, NAT64, cloud metadata), bad schemes and credentials, a dropped connection and a byte-by-byte trickle end in 422 instead of a hang, a session that ends during the download stores nothing; at most two host lookups at once, a queue within the time budget and 503 with Retry-After when it is full, a lookup that outlives its request keeps its slot (private server with slowed DNS) |
| API: due dates, summary, plan, versions | 47 | Calendar dates incl. leap years, sorting by due with undated last, the `dueTo` filter, completion percent rounding, overdue rules, "today" by profile, then parameter, then UTC, profile time zone, the 50-task limit, ETag and If-Match: current, outdated, future, malformed (including `"01"`) and parallel versions |
| API: security log | 19 | Logins, failures with the reason, lock, logout, password change and reset, blocking, admin role, denied admin access; no passwords, tokens or reset links in the log; huge e-mails cut; admin-only, newest first, filters and validation; 90-day retention and a row cap against a flood of reset requests (private server with a moved clock) |
| API: errors, headers, CORS, v0 | 20 | A 500 gives only a message and an id, the details reach the server log under that id; CSP with the hash of each page's script; X-Frame-Options, nosniff, Referrer-Policy; CORS for the app's own origin only, look-alike origins refused; every `/api/v0` route is 410 |
| API: admin | 5 | User list with task counts, blocking revokes sessions and login, self-block refused |
| API: kanban board (spec 3.0) | 18 | Default columns, new tasks at the end of the first column, tasks made before the board placed on it, positions 0…n−1 after moves, Done tied to the done flag both ways, a shared task stays off the recipient's board, column name rules and the 8-column cap, rename and reorder, which columns cannot be deleted, WIP limits on every path, If-Match on moves, only the owner moves cards |
| API: sharing | 9 | Viewer and editor rights, role change, revocation, deleted tasks, unknown users, strangers |
| API: comments | 9 | Who may read, write and delete; length boundaries; ordering |
| API: export | 4 | CSV headers and BOM, own tasks only, quoting and Cyrillic round trip |
| Server and robustness | 16 | Routes, methods, traversal, body limit, tied timestamps, invalid Host header, huge page numbers, Unicode username uniqueness |
| UI | 70 | Auth, password reset, attachments, the share dialog (focus, Esc, inert page, 375 px), every page under CSP with injected markup blocked, due dates and summary, the new-task draft (with a real back/forward cache restore), edit conflicts, the task page bound to the session it was opened with, tasks, sharing between two browsers, comments and markup, search via URL, CSV download, pagination, a label for every form field on every page, a revoked stored token sends the user to log in, the due date by role (an editor changes it, a viewer cannot), text typed before the page script loads is kept as the draft |
| UI: kanban board | 15 | Link from the task list and what a card shows, mouse dragging, the keyboard "Move to" dialog, the move announcement and focus, column counters and the full mark, 375 px with touch dragging, rollback after a network failure or a refusal, fast moves in order, ticking done in the list moves the card, columns added, renamed, limited and deleted on the page, logout and an expired session |
| Real findings | 38 | Invisible text, visible-character limits, long words, target size, filters in the URL, deep links after login with open-redirect guards, delete confirmation, client and server limits in sync |
| Independent review (Codex) | 26 | Races with revocation, blocking and deletion; encoded redirects; inert HTML everywhere; tag and username counters; Escape in dialogs; layout at 375 px; multi-digit pages |
| Independent review of stage 3 (Codex) | 17 | Exact expiry boundaries on a server with a controlled clock (JWT 8 h, reset link 30 min, lock 15 min), only HS256 even with a valid HMAC, concurrent reset confirmations, X-Forwarded-For cannot bypass the lock, malformed bodies, pending password change after logout, reset or another change |
| Independent review 2026-12 (Codex + Claude) | 15 | Control and text-direction characters refused in usernames, display names and file names (ordinary right-to-left text still accepted); `Cache-Control: private, no-store` on attachment downloads and the CSV export |
| Edge cases found by code coverage | 20 | API: simultaneous sign-ups with one email or username, two users claiming one username, an avatar host that does not resolve, unsupported methods on shares, comments and attachments, random task ids, a token per sign-in. UI: "in N days", more than five tags, a task or file deleted elsewhere, a page past the last, a due-date conflict, a revoked or replaced token on the task page, Tab wrapping in the dialog, the reset form error |
| Storage across a restart | 3 | With `DB_PATH` and `UPLOAD_DIR` accounts, tasks and files survive a restart; a file from the previous run's default upload folder answers 404; without `DB_PATH` nothing is kept |
| Spec 3.1: list state, dates, reset links, shared data | 14 | A failed tick of done rolled back (network and 500), a done task never overdue in four places, "today" and days left at 00:05, 09:00 and 23:55, dates in three languages and zones on three pages, a forged Host, X-Forwarded-Host or Origin does not change the reset link, no email of another user in shared responses |
| Bug detectors | 66 | One per planted defect (table above) |
| Bug mode | 11 | Exact defect set, one detector per defect, banner on six pages, loopback binding, unknown IDs |
| Setup | 1 | Sign in and save browser state |

637 Playwright tests in total, plus 10 Node.js tests for defect report verdicts (`npm run test:report`). `npm run test:cross-browser` runs the UI suite in Firefox and WebKit (288 tests; 4 Chromium-only back/forward cache tests are skipped there).

### Requirements and code coverage

- **Requirements.** Tests carry requirement tags (`{ tag: '@FR-11.2' }`), so `npx playwright test --grep @FR-11.2` runs every test of one requirement. `npm run traceability` builds [docs/traceability.md](docs/traceability.md) from the tags, the titles and the defect catalogue; CI runs `npm run traceability:check`. A requirement that names several cases can be split into parts, and a test names its part in the tag (`@FR-17.5:editor`): the table shows tests per part and the check fails while a part has none.
- **Code.** `npm run test:coverage` runs the suite with V8 coverage of the server (through a loopback inspector, no app changes) and of the pages in Chromium, and writes `coverage/server/index.html` and `coverage/pages/index.html`. CI publishes both reports and fails below the thresholds in [playwright-utils/coverage.ts](playwright-utils/coverage.ts). About 90% of server lines and 85% of branches run in the secure suite; most of the rest are planted-defect branches, which run only in hunt mode. Pages: 86% of lines and 75% of branches. Page coverage is recorded across the navigations a test makes; code a page runs just before it leaves on its own (logout, a link) is not counted, because Chromium drops a document's counters when it navigates. The report found the untested cases now in [edge-cases.api.spec.ts](tests/api/edge-cases.api.spec.ts) and [edge-cases.spec.ts](tests/ui/edge-cases.spec.ts).
- **Checklists.** [docs/checklists](docs/checklists/README.md): a smoke pass, a regression checklist whose rows link to the tests that automate them, the steps to add a planted defect, test-design techniques with examples from this repo, and a [pull request template](.github/pull_request_template.md).

## How it is built

- **Four Playwright projects.** `setup` signs in once and saves the browser state, `ui` reuses it, `api` runs without a browser, `bugs` holds the detectors.
- **Fully parallel and order-independent.** Every test creates its own unique data. UI tests that share a user scope assertions to their own rows.
- **API for setup, UI for behaviour.** Preconditions go through a typed API client.
- **User-facing locators.** `getByRole` and `getByLabel` first; `data-testid` only for repeated rows. No XPath.
- **Storage on Node's built-in SQLite** (`node:sqlite`): real SQL, so the injection defect is real. No runtime dependencies.
- **Checked against false passes.** Mutation checks, `--repeat-each=3`, isolated accounts for list-wide assertions, detectors checked one defect at a time.
- **CI.** Two jobs: the full suite in secure mode and the hunt with all defects on. The HTML report goes to GitHub Pages; traces of failed tests are kept as artifacts.

## Real bugs found by the tests

These were not planted; the tests found them and each was reproduced before the fix.

| Bug | Found by | Before the fix | Fix |
| --- | --- | --- | --- |
| Valid JSON that is not an object (`"text"`, `[]`) | Claude | 422 as if fields were missing | 400 |
| 100,001-byte ASCII body | Codex review | 500 | 413, request drained so the response is delivered |
| 100,002-byte UTF-8 body | Codex review | 201 (characters counted, not bytes) | Count bytes |
| Two tasks with identical timestamps | Codex review | Oldest first | Insertion order breaks ties (SQLite `rowid`) |
| One request with `Host: a b` | Independent review (Claude, fresh context) | The server process crashed | Parse the path without the Host header, inside the error handler |
| `page=99999999999999999999` | Independent review | 500 (SQLite datatype mismatch) | Safe-integer validation, bound `LIMIT ? OFFSET ?` |
| Usernames `Ärger` and `ärger` | Independent review | Both accepted | Unicode-aware comparison |
| Avatar URL that drops the connection mid-image, or sends one byte per second | Independent review of stage 4 (Claude) | The API request never answered (idle timeout only, no listener for a dropped response) | Overall 5 s deadline and a check for an incomplete response |
| Five parallel uploads for the last free slot; a task deleted while files are written | Independent review of stage 4 (Claude) | 15 attachments on a task with a limit of 10; 500 (foreign key) and orphan files | Limit, session and access re-checked with no await before the insert; the file is removed on refusal |
| Pager on a one-page list | UI test (Claude) | Always visible: CSS `display: flex` overrode `hidden` | Global `[hidden] { display: none !important }` |

## Real defects found by probing bug classes

A list of typical task-tracker bugs (generated by Gemini, without sources, so used as bug classes rather than facts) was turned into probes against TaskFlow. Eight classes turned out to be real defects in the current version. Each got a report, a test that failed on the unfixed code (25 of 28 failed), and a fix:

| ID | Finding | Class |
| --- | --- | --- |
| [R-01](docs/findings/R-01.md) | A title, comment or username of a zero-width space was accepted | Unicode input validation |
| [R-02](docs/findings/R-02.md) | 60 emoji exceeded the "100 characters" limit (UTF-16 units were counted) | Boundary values, Unicode |
| [R-03](docs/findings/R-03.md) | A long word without spaces widened the page | Layout |
| [R-04](docs/findings/R-04.md) | The done checkbox was 13×13 px | Accessibility, WCAG 2.5.8 |
| [R-05](docs/findings/R-05.md) | The status filter reset after Back from a task | UI state, navigation |
| [R-06](docs/findings/R-06.md) | A task link opened while signed out was lost at login | Navigation (fix guarded against open redirect) |
| [R-07](docs/findings/R-07.md) | A task was deleted without confirmation | Error prevention |
| [R-08](docs/findings/R-08.md) | The UI allowed 200 and 2000 characters where the server allowed 100 and 1000 | Client and server consistency |
| [R-09](docs/findings/R-09.md) | A form submitted before the page script was ready sent the text in the URL (found through a flaky test) | Start-up race |
| [R-10](docs/findings/R-10.md) | A slow PATCH still applied after access was revoked (found by the Codex review) | TOCTOU, CWE-367 |
| [R-11](docs/findings/R-11.md) | Old failed logins re-locked the account at the exact 15-minute boundary (Codex review of stage 3) | Time boundary |
| [R-12](docs/findings/R-12.md) | A JWT with `exp: 1e309` never expired (Codex review of stage 3) | Number overflow in JSON |

The kanban board (F-01) is built to [requirements 3.0](docs/requirements-v3.md): columns with WIP limits, dragging with the mouse and touch, a keyboard "Move to" dialog, rollback when a move fails, and ten planted defects of its own. [Requirements 3.1](docs/requirements-v3-1.md) took five backlog candidates: rollback of a failed tick, done tasks never overdue, "today" by calendar date, dates in the browser language, absolute reset links from `APP_URL` and no foreign emails in shared tasks, with seven planted defects. Ideas not taken yet are kept in the [backlog](docs/backlog.md): subtasks, recurring tasks, mentions and more.

## Generated defect evidence

After `npm run test:hunt`, open `bug-report/bug-report.html`. It lists every implemented defect, its registry or class, detector and observed result, with search and result filters. `results.json` contains the same evidence without traces or session data. A missing, skipped, duplicate or retried enabled detector prevents a hunt from passing. The secure run produces a separate kind of verdict; a secure pass is not a caught defect. CI publishes the hunt evidence beside the secure report only after both jobs pass.

## Working with an AI agent

The repository is set up for Claude Code:

- [`CLAUDE.md`](CLAUDE.md): commands, layout and project test conventions.
- [`.claude/rules/playwright-scripting.md`](.claude/rules/playwright-scripting.md): general locator, assertion and isolation rules, loaded only when tests are touched.
- [`.claude/skills/pw-new-test`](.claude/skills/pw-new-test/SKILL.md) and [`pw-debug-test`](.claude/skills/pw-debug-test/SKILL.md): writing and debugging tests.

Code is written by one agent and reviewed by another (Claude and Codex); the checks above decide what is accepted.

## MCP server for AI agents

[`mcp/server.mjs`](mcp/server.mjs) is a [Model Context Protocol](https://modelcontextprotocol.io) server on the official TypeScript SDK v2. It turns the bug-hunting stand into something an AI agent (Claude Code, Cursor, any MCP host) can drive on its own. [`.mcp.json`](.mcp.json) registers it for Claude Code when the repository is opened.

| Kind | Name | What it gives the agent |
| --- | --- | --- |
| Tool | `run_detectors` | Switches the chosen defects on, runs their detectors without retries and returns a short verdict: caught, missed, errors |
| Tool | `start_app` / `stop_app` | TaskFlow on `127.0.0.1:3400` with the chosen defects, for reproducing them by hand |
| Resource | `taskflow://defects` | The catalogue: ID, kind, description, detector, report |
| Resource | `taskflow://defects/{id}` | The manual reproduction report from [docs/bugs/](docs/bugs/) |
| Resource | `taskflow://hunt/latest` | The full JSON result of the last hunt |
| Prompt | `hunt_defect` | Read the report → start the app → reproduce → stop → run the detector → report |
| Prompt | `triage_hunt` | Run every detector and explain anything not caught |

Design choices:

- **Only catalogue IDs reach a process.** The input schema is an enum of the 66 IDs; anything else is refused before a handler runs. Playwright is started through Node without a shell.
- **Lean results.** `run_detectors` returns counts and only the rows that need attention; the log tail is attached only when something failed. The full report is a resource the agent reads when it needs it.
- **No collisions.** One hunt at a time, and no hunt while the manual app is running; the manual app uses its own port and loopback only.
- **Stopping is bounded.** A timed-out hunt and `stop_app` stop the process and what it started: `taskkill /T` on Windows; on Linux and macOS the process group gets SIGTERM, then SIGKILL after 5 s. Web servers and browsers that Playwright starts in groups of their own are stopped by Playwright's own SIGTERM handling. When the client closes stdin, the server stops the app and any hunt and exits on its own. A forced kill of the server itself cannot be caught; on Windows Node's job object still takes its direct children down.
- **Tested.** 26 unit tests through a real MCP client with the hunt replaced by a fake (`npm run test:mcp`), plus an end-to-end test that reproduces SEC-04 through `start_app` and catches it through `run_detectors` (`npm run test:mcp:e2e`). Both run in CI.

```bash
npm run mcp                                       # serve over stdio
npx @modelcontextprotocol/inspector node mcp/server.mjs   # explore it in the MCP Inspector
```

In Claude Code, `/mcp` shows the `taskflow` server, and its prompts appear in the `/` menu.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm ci
npx playwright install chromium
npm test             # starts the app and runs all tests
npm run test:hunt    # bug-hunting mode
npm run report       # opens the HTML report
```

Other commands: `npm start` (app at http://localhost:3000), `npm run test:api`, `npm run test:ui`, `npm run test:bugs`, `npm run typecheck`, `npm run test:coverage` (suite with code coverage), `npm run test:cross-browser` (UI suite in Firefox and WebKit; once: `npx playwright install firefox webkit`), `npm run traceability` (rebuild the requirement table), `npm run docs:links` (check the links in the Markdown files). Set `BASE_URL` to test a running instance. `BUGS=SEC-01 npm start` starts the app with a defect for manual exploration. `JWT_SECRET` sets the token signing key (random on every start otherwise). `DEV_OUTBOX=1` serves password reset e-mails at `/api/dev/outbox`; `DEV_FAULTS=1` adds `/api/dev/fail`, which raises a database error on purpose; the tests turn both on. `UPLOAD_DIR` sets where attachment files go (by default a per-run folder under `.data/`). The tests also start a local image stand (`scripts/image-stand.mjs`) and pass its origin in `AVATAR_TEST_ORIGIN`, the only loopback origin the avatar fetcher accepts.

> Never expose a server started with `BUGS` to a network. The first account registered with `ADMIN_EMAIL` becomes the administrator without email confirmation, `DEV_OUTBOX=1` hands out reset links to anyone, `DEV_FAULTS=1` lets anyone trigger errors, and `AVATAR_TEST_ORIGIN` exempts one origin from the public-address rule: fine for a local demo, not for production.

Set `APP_URL` (for example `APP_URL=https://tasks.example.com`) to the address users open: links in password reset e-mails are built from it, never from the request headers. Without it they point to `http://localhost:<port>`, and the server warns at start.

## Project layout

```
app/
  server.js            API and static files
  db.js                SQLite schema (node:sqlite)
  bugs.js              planted-defect catalogue and switch
  public/              HTML pages and a small API client
tests/
  auth.setup.ts        signs in once and saves storage state
  api/                 API tests
  ui/                  browser tests
  bugs/                one detector per planted defect, plus bug-mode checks
playwright-utils/      fixtures, typed API client, test data
scripts/hunt.mjs       runs detectors with BUGS set
scripts/traceability.mjs  builds docs/traceability.md
scripts/coverage.mjs   runs the suite with code coverage
scripts/cross-browser.mjs  runs the UI suite in Firefox and WebKit
scripts/check-links.mjs  checks the links in the Markdown files
mcp/                   MCP server for AI agents and its tests
docs/                  requirements, traceability, checklists, defect catalogue, manual bug reports (docs/bugs)
.claude/               rules and skills for the AI agent
.github/workflows/     CI and report publishing
```

## License

[MIT](LICENSE)

---

<a id="ru"></a>
[English](#taskflow--playwright-test-automation-and-bug-hunting) · **Русский**

# TaskFlow · автотесты на Playwright и охота за багами

**Коротко**

- **637 тестов Playwright** для UI и API, полностью параллельные, запускаются в CI при каждом push в `main` и каждом pull request; набор UI проходит также в Firefox и WebKit.
- **Каждое требование связано с тестами**: 119 из 124 требований трёх спецификаций проверяются автотестами, остальные 5 — ревью кода или CI, с объяснением; CI падает, если у требования или у названной его части не осталось ни одного теста ([трассировка](docs/traceability.md#ru)).
- **Покрытие кода тестируемого приложения** замеряется в обычном прогоне: код сервера и страниц, с минимальными порогами в CI ([сервер](https://m-shek.github.io/playwright-taskflow/coverage/server/index.html), [страницы](https://m-shek.github.io/playwright-taskflow/coverage/pages/index.html)).
- **Ручные чек-листы**: smoke и регрессия, добавление встроенного дефекта, техники тест-дизайна и pull request ([чек-листы](docs/checklists/README.md#ru)).
- **66 встроенных дефектов** из OWASP Top 10:2025, OWASP API Security Top 10:2023, CWE и типичных функциональных классов ошибок; каждый ловит свой тест-детектор. [Витрина: поймано 66 из 66](https://m-shek.github.io/playwright-taskflow/bug-report.html).
- **18 реальных багов найдено и исправлено**: 10 — тестами и ревью, 8 — проверкой типичных классов ошибок ([ниже](#реальные-баги-найденные-тестами)).
- **MCP-сервер для AI-агентов** ([ниже](#mcp-сервер-для-ai-агентов)): агент видит каталог дефектов, запускает приложение с нужным дефектом, воспроизводит его и доказывает, что детектор его ловит.
- **Стек:** Playwright, TypeScript, Node.js со встроенным SQLite, GitHub Actions, GitHub Pages. Код написан с Claude Code, перекрёстное ревью — Codex.

Набор тестов на Playwright и TypeScript для TaskFlow — небольшого трекера задач с регистрацией, ролями, поиском и REST API. Приложение и тесты лежат в одном репозитории, поэтому тесты опираются на реальную разметку и реальные правила валидации.

Проект показывает две вещи:

1. **Тесты проходят на правильном приложении**: UI, API, контроль доступа, граничные значения, параллельная изоляция.
2. **Тесты находят дефекты**: в TaskFlow встроены дефекты из OWASP Top 10:2025, OWASP API Security Top 10:2023 и CWE. Каждый по умолчанию выключен, включается отдельно и имеет тест-детектор, который доказанно его ловит.

[Свежий HTML-отчёт](https://m-shek.github.io/playwright-taskflow/) · [Витрина дефектов](https://m-shek.github.io/playwright-taskflow/bug-report.html) · [Статус и приоритеты](STATUS.md) · [ТЗ 1.0](docs/requirements.md) · [Требования 2.0](docs/requirements-v2.md) · [Каталог дефектов](docs/bug-catalog.md) · [Реальные находки](docs/findings/README.md) · [Трассировка](docs/traceability.md#ru) · [Чек-листы](docs/checklists/README.md#ru) · [Реестр доработок](docs/backlog.md)

## Режим охоты за багами

```bash
npm run test:hunt              # все дефекты включены, каждый детектор обязан упасть
npm run test:hunt -- SEC-04    # только один дефект
```

С переменной `BUGS` сервер слушает только `127.0.0.1`, пишет предупреждение и показывает на каждой странице полосу «Bug mode». Пока дефект включён, его детектор помечен `test.fail()`, поэтому зелёный прогон охоты означает, что пойман каждый дефект. Неизвестный ID в `BUGS` останавливает сервер: опечатка не может дать «чистый» прогон.

| ID | Встроенный дефект | Реестр | Детектор |
| --- | --- | --- | --- |
| SEC-01 | Текст поиска вставляется в SQL | A05:2025 · CWE-89 | [SEC-01](tests/bugs/SEC-01.spec.ts) |
| SEC-02a | Наблюдатель меняет общую задачу | A01:2025 · API1:2023 · CWE-285 | [SEC-02a](tests/bugs/SEC-02a.spec.ts) |
| SEC-02b | Отозванный доступ работает (устаревший кэш) | A01:2025 · API1:2023 · CWE-639 | [SEC-02b](tests/bugs/SEC-02b.spec.ts) |
| SEC-03 | Админка проверяет вход, но не роль | A01:2025 · API5:2023 · CWE-862 | [SEC-03](tests/bugs/SEC-03.spec.ts) |
| SEC-04 | `PATCH /api/me` принимает `role` | A01:2025 · API3:2023 · CWE-915 | [SEC-04](tests/bugs/SEC-04.spec.ts) |
| SEC-05a | Комментарии выводятся как HTML (хранимый XSS) | A05:2025 · CWE-79 | [SEC-05a](tests/bugs/SEC-05a.spec.ts) |
| SEC-05b | Текст поиска выводится как HTML (отражённый XSS) | A05:2025 · CWE-79 | [SEC-05b](tests/bugs/SEC-05b.spec.ts) |
| SEC-06 | Ответы раскрывают хеш и соль пароля | API3:2023 · CWE-200 | [SEC-06](tests/bugs/SEC-06.spec.ts) |
| SEC-07a | Аватар скачивается с внутренних адресов (SSRF) | A01:2025 · API7:2023 · CWE-918 | [SEC-07a](tests/bugs/SEC-07a.spec.ts) |
| SEC-07b | Тип аватара берётся из заголовка удалённого сервера | A08:2025 · API10:2023 · CWE-345 | [SEC-07b](tests/bugs/SEC-07b.spec.ts) |
| SEC-08 | Вложения принимают html и svg и открываются в браузере | A06:2025 · CWE-434 | [SEC-08](tests/bugs/SEC-08.spec.ts) |
| SEC-09 | Путь к файлу строится из имени от клиента | A01:2025 · CWE-22 | [SEC-09](tests/bugs/SEC-09.spec.ts) |
| SEC-10a | JWT с `alg: none` принимается | A04:2025 · API2:2023 · CWE-347 | [SEC-10a](tests/bugs/SEC-10a.spec.ts) |
| SEC-10b | Ключ подписи JWT зашит в код (`secret`) | A04:2025 · API2:2023 · CWE-321 | [SEC-10b](tests/bugs/SEC-10b.spec.ts) |
| SEC-10c | Токен сброса пароля многоразовый и бессрочный | A07:2025 · API2:2023 · CWE-640 | [SEC-10c](tests/bugs/SEC-10c.spec.ts) |
| SEC-10d | Смена пароля не завершает другие сессии | A07:2025 · API2:2023 · CWE-613 | [SEC-10d](tests/bugs/SEC-10d.spec.ts) |
| SEC-11a | Нет ограничения неудачных входов | A07:2025 · API4:2023 · CWE-307 | [SEC-11a](tests/bugs/SEC-11a.spec.ts) |
| SEC-11b | Сброс пароля раскрывает зарегистрированные email | A07:2025 · API2:2023 · CWE-204 | [SEC-11b](tests/bugs/SEC-11b.spec.ts) |
| SEC-12 | Экспорт CSV не обезвреживает формулы | A05:2025 · CWE-1236 | [SEC-12](tests/bugs/SEC-12.spec.ts) |
| SEC-13 | После входа `?next=` уводит на чужой сайт | A01:2025 · CWE-601 | [SEC-13](tests/bugs/SEC-13.spec.ts) |
| SEC-14a | Неудачные входы не попадают в журнал | A09:2025 · CWE-778 | [SEC-14a](tests/bugs/SEC-14a.spec.ts) |
| SEC-14b | Журнал хранит пароль из запроса входа | A09:2025 · CWE-532 | [SEC-14b](tests/bugs/SEC-14b.spec.ts) |
| SEC-15 | Ошибка 500 раскрывает стек и SQL | A10:2025 · API8:2023 · CWE-209 | [SEC-15](tests/bugs/SEC-15.spec.ts) |
| SEC-16 | Нет CSP и X-Frame-Options; CORS отражает любой Origin | A02:2025 · API8:2023 · CWE-942, 1021 | [SEC-16](tests/bugs/SEC-16.spec.ts) |
| SEC-17 | Старый `/api/v0` отдаёт любую задачу | A01:2025 · API9:2023 · CWE-862 | [SEC-17](tests/bugs/SEC-17.spec.ts) |
| SEC-18 | Тег из пробелов блокирует сервер (ReDoS) | A06:2025 · API4:2023 · CWE-1333 · реальный случай: Stack Overflow, июль 2016 | [SEC-18](tests/bugs/SEC-18.spec.ts) |
| SEC-19 | `pageSize` не ограничен | API4:2023 · CWE-770 | [SEC-19](tests/bugs/SEC-19.spec.ts) |
| SEC-20 | Карточку можно перенести на чужую доску | A01:2025 · API1:2023 · CWE-639 | [SEC-20](tests/bugs/SEC-20.spec.ts) |
| SEC-21 | Редактор переставляет доску владельца | A01:2025 · API5:2023 · CWE-285 | [SEC-21](tests/bugs/SEC-21.spec.ts) |
| SEC-22 | Ссылка сброса пароля строится из заголовка Host | A07:2025 · API2:2023 · CWE-640 | [SEC-22](tests/bugs/SEC-22.spec.ts) |
| SEC-23 | Общая задача раскрывает email владельца | A01:2025 · API3:2023 · CWE-200 | [SEC-23](tests/bugs/SEC-23.spec.ts) |
| FN-01 | Число страниц теряет последнюю неполную | Граничные значения | [FN-01](tests/bugs/FN-01.spec.ts) |
| FN-02 | Приоритет сортируется по алфавиту | Логика сравнения | [FN-02](tests/bugs/FN-02.spec.ts) |
| FN-03 | Просрочка считается по дате UTC | Даты и часовые пояса | [FN-03](tests/bugs/FN-03.spec.ts) |
| FN-04a | Процент выполнения для нуля задач — NaN | Деление на ноль · CWE-369 | [FN-04a](tests/bugs/FN-04a.spec.ts) |
| FN-04b | Процент выполнения округляется вниз | Округление · CWE-682 | [FN-04b](tests/bugs/FN-04b.spec.ts) |
| FN-05 | Лимит задач обходится параллельными запросами | Гонка · API6:2023 · CWE-362 | [FN-05](tests/bugs/FN-05.spec.ts) |
| FN-06 | Блокировка не завершает сессии | Состояние сессии · A07:2025 · CWE-613 | [FN-06](tests/bugs/FN-06.spec.ts) |
| FN-07 | `If-Match` игнорируется: старая версия перезаписывает | Потерянное обновление · CWE-362 | [FN-07](tests/bugs/FN-07.spec.ts) |
| FN-08 | Окно доступа теряет фокус и не закрывается по Esc | Доступность · WCAG 2.1.2, 2.4.3 | [FN-08](tests/bugs/FN-08.spec.ts) |
| FN-09 | Список задач прокручивается вбок на 375 px | Адаптивная вёрстка | [FN-09](tests/bugs/FN-09.spec.ts) |
| FN-10 | Поиск чувствителен к регистру и не ищет по тегам | Требование выполнено частично | [FN-10](tests/bugs/FN-10.spec.ts) |
| FN-11 | Двойной клик «Add task» создаёт две задачи | Повторная отправка | [FN-11](tests/bugs/FN-11.spec.ts) |
| FN-12 | «Назад» сбрасывает недописанную задачу | Потеря ввода · реальный случай: [htmx #2462](https://github.com/bigskysoftware/htmx/issues/2462) | [FN-12](tests/bugs/FN-12.spec.ts) |
| FN-13 | Сортировка по сроку ставит задачи без срока первыми | Пустые значения · реальный случай: [naive-ui #5281](https://github.com/tusen-ai/naive-ui/issues/5281) | [FN-13](tests/bugs/FN-13.spec.ts) |
| FN-14 | «Осталось N дней» на день меньше при переходе на летнее время | Летнее время · реальный случай: [Laravel #61806](https://github.com/laravel/framework/issues/61806) | [FN-14](tests/bugs/FN-14.spec.ts) |
| FN-15 | Аватар с телефона на боку (потерян EXIF) | Метаданные изображения · реальный случай: [Advanced User Avatar](https://wordpress.org/support/topic/error-image-rotates-when-cropping/) | [FN-15](tests/bugs/FN-15.spec.ts) |
| FN-16 | Пустой срок в CSV записан как `null` | Пустые значения | [FN-16](tests/bugs/FN-16.spec.ts) |
| FN-17 | Фильтр `dueTo` теряет последний день | Граничные значения | [FN-17](tests/bugs/FN-17.spec.ts) |
| FN-18 | Фильтр по статусу не попадает в адрес | Состояние в URL | [FN-18](tests/bugs/FN-18.spec.ts) |
| FN-19 | Заголовок вкладки разрезает эмодзи | Unicode | [FN-19](tests/bugs/FN-19.spec.ts) |
| FN-20 | Новый срок не снимает «Overdue» | Устаревшее производное состояние | [FN-20](tests/bugs/FN-20.spec.ts) |
| FN-21 | Поиск без Unicode-нормализации | Unicode | [FN-21](tests/bugs/FN-21.spec.ts) |
| FN-22 | Карточка исчезает, если перенос не удался | Потерянное обновление в интерфейсе | [FN-22](tests/bugs/FN-22.spec.ts) |
| FN-23 | Быстрые переносы теряют последний выбор | Двойная отправка | [FN-23](tests/bugs/FN-23.spec.ts) |
| FN-24 | Одновременные переносы делят позицию на доске | Гонка · CWE-362 | [FN-24](tests/bugs/FN-24.spec.ts) |
| FN-25 | Меню «Move to» обходит лимит WIP | Второй путь · API6:2023 | [FN-25](tests/bugs/FN-25.spec.ts) |
| FN-26 | Лимит WIP проверяется только в браузере | Проверка на клиенте · API6:2023 | [FN-26](tests/bugs/FN-26.spec.ts) |
| FN-27 | Удаление колонки удаляет её карточки | Потеря данных | [FN-27](tests/bugs/FN-27.spec.ts) |
| FN-28 | Перенос из Done оставляет задачу выполненной | Устаревшее производное состояние | [FN-28](tests/bugs/FN-28.spec.ts) |
| FN-29 | Нет клавиатурной замены перетаскиванию | WCAG 2.5.7, 2.1.1 | [FN-29](tests/bugs/FN-29.spec.ts) |
| FN-30 | Неудачная отметка done не откатывается | Оптимистичное обновление без отката | [FN-30](tests/bugs/FN-30.spec.ts) |
| FN-31 | Выполненная задача сохраняет отметку Overdue | Устаревшее производное состояние | [FN-31](tests/bugs/FN-31.spec.ts) |
| FN-32 | «Today» утром у задачи со сроком завтра | Арифметика моментов времени | [FN-32](tests/bugs/FN-32.spec.ts) |
| FN-33a | Сроки не следуют языку браузера | Игнорирование локали | [FN-33a](tests/bugs/FN-33a.spec.ts) |
| FN-33b | Западнее UTC сроки на день раньше | Сдвиг часового пояса | [FN-33b](tests/bugs/FN-33b.spec.ts) |

**Изоляция проверена:** при включении каждого дефекта по отдельности падает ровно его детектор, все остальные проходят. Эта проверка нашла два слабых места ещё при разработке: детектор SEC-04 зависел от SEC-03, а SQL-инъекция ломала подпись поиска, которую читает детектор SEC-05b. Оба исправлены.

**Охота не может случайно стать зелёной:** она никогда не переиспользует запущенный сервер, проверяет, что сервер работает ровно с запрошенными дефектами, идёт без повторов, а мета-тест требует детектор для каждого дефекта каталога. Эти защиты появились после независимого ревью.

Для каждого дефекта есть ручной отчёт в формате bug bounty: [docs/bugs/](docs/bugs/). Реализовано 66 дефектов, включая FN-12…FN-21 по образцу продакшен-классов ошибок (у четырёх есть проверенные публичные случаи) и SEC-18 по образцу сбоя Stack Overflow в июле 2016 года. Подробности — в [docs/bug-catalog.md](docs/bug-catalog.md).

## Что покрыто

| Область | Тестов | Примеры |
| --- | ---: | --- |
| API: пользователи | 24 | Границы длины, формат и нормализация email при входе, дубли без учёта регистра, некорректный JSON, ошибки входа, отзыв токена |
| API: задачи | 30 | CRUD и сохранение, фильтры, новые первыми, валидация и границы POST/PATCH, атомарный отказ, нормализация тегов, авторизация, контроль доступа (IDOR) |
| API: поиск и страницы | 14 | Значения по умолчанию, восемь неверных параметров, страница за концом списка, порядок, поиск с фильтром, `%` и `_` как обычный текст |
| API: профиль | 7 | Правила имени и отображаемого имени, конфликты без учёта регистра, нередактируемые поля игнорируются |
| API: сессии и пароли | 40 | Состав и срок JWT, изменённые токены и чужие алгоритмы, испорченные токены, истечение срока на сервере с известным ключом, блокировка входа с Retry-After, блокировка по аккаунту, нормализация email, смена пароля, одноразовые ссылки сброса, не больше трёх действующих ссылок на аккаунт, outbox только для разработки |
| API: вложения | 39 | Четыре типа побайтно туда и обратно, заголовки скачивания, имена не на латинице, тип по содержимому, лимиты размера и количества, неверные имена, права наблюдателя и редактора, повторная проверка доступа после медленной загрузки, файлы на диске под сгенерированными именами и удаление вместе с задачей, параллельные загрузки не превышают лимит, задача, удалённая во время загрузки, не оставляет файлов |
| API: аватар по ссылке | 40 | PNG и JPEG с локального стенда картинок, тип по байтам, лимит 1 МБ, редиректы не выполняются и их тело не читается, пятнадцать внутренних адресов отклоняются до подключения (loopback, IPv6, десятичный и шестнадцатеричный IP, mapped и IPv4-compatible IPv6, 6to4, Teredo, NAT64, метаданные облака), неверные схемы и учётные данные в адресе, оборванное соединение и отдача по байту в секунду дают 422, а не зависание, сессия, завершённая во время скачивания, ничего не сохраняет; не больше двух поисков адреса одновременно, очередь в пределах времени и 503 с Retry-After при её заполнении, поиск, переживший свой запрос, держит место (отдельный сервер с замедленным DNS) |
| API: сроки, сводка, тариф, версии | 47 | Календарные даты с високосными годами, сортировка по сроку с задачами без даты в конце, фильтр `dueTo`, округление процента, правила просрочки, «сегодня» по профилю, затем параметру, затем UTC, часовой пояс профиля, лимит 50 задач, ETag и If-Match: текущая, устаревшая, будущая, неверная (включая `"01"`) и параллельные версии |
| API: журнал безопасности | 19 | Входы, отказы с причиной, блокировка входа, выход, смена и сброс пароля, блокировка пользователя, назначение администратора, отказ в доступе к админке; в журнале нет паролей, токенов и ссылок сброса; длинный email обрезается; только для admin, новые сверху, фильтры и проверка параметров; хранение 90 дней и предел строк против потока запросов сброса (отдельный сервер со сдвигаемыми часами) |
| API: ошибки, заголовки, CORS, v0 | 20 | Ошибка 500 — только сообщение и id, подробности попадают в журнал сервера под тем же id; CSP с хешем скрипта каждой страницы; X-Frame-Options, nosniff, Referrer-Policy; CORS только для своего origin, похожие адреса отклоняются; любой маршрут `/api/v0` отвечает 410 |
| API: администрирование | 5 | Список пользователей с числом задач, блокировка отзывает сессии и вход, самоблокировка запрещена |
| API: канбан-доска (ТЗ 3.0) | 18 | Колонки по умолчанию, новая задача в конце первой колонки, задачи, созданные до доски, на ней, позиции 0…n−1 после перемещений, Done связана с флагом выполнения в обе стороны, чужая задача не попадает на доску получателя, правила названий и предел 8 колонок, переименование и порядок, какие колонки нельзя удалить, лимиты WIP на всех путях, If-Match при перемещении, двигает карточки только владелец |
| API: совместный доступ | 9 | Права наблюдателя и редактора, смена роли, отзыв, удалённые задачи, неизвестные пользователи, посторонние |
| API: комментарии | 9 | Кто может читать, писать и удалять; границы длины; порядок |
| API: экспорт | 4 | Заголовки CSV и BOM, только свои задачи, кавычки и кириллица без потерь |
| Сервер и устойчивость | 16 | Маршруты, методы, выход за public, лимит тела, равные даты, неверный Host, огромные номера страниц, уникальность имён с Unicode |
| UI | 70 | Вход, сброс пароля, вложения, окно доступа (фокус, Esc, неактивный фон, 375 px), все страницы под CSP и блокировка внедрённой разметки, сроки и сводка, черновик новой задачи (с настоящим возвратом из кэша страниц), конфликты правок, страница задачи привязана к сессии, с которой открыта, задачи, совместная работа в двух браузерах, комментарии и разметка, поиск по ссылке, скачивание CSV, пагинация, подпись у каждого поля формы на каждой странице, отозванный сохранённый токен отправляет на вход, срок по ролям (редактор меняет, читатель не может), текст, набранный до загрузки скрипта страницы, сохраняется в черновике |
| UI: канбан-доска | 15 | Ссылка из списка задач и содержимое карточки, перетаскивание мышью, диалог «Move to» с клавиатуры, объявление о переносе и фокус, счётчики колонок и отметка full, 375 px и перетаскивание касанием, откат после обрыва сети или отказа, быстрые переносы по порядку, отметка выполнения в списке переносит карточку, колонки добавляются, переименовываются, ограничиваются и удаляются на странице, выход и истёкшая сессия |
| Реальные находки | 38 | Невидимый текст, лимиты в видимых символах, длинные слова, размер цели, фильтры в адресе, возврат после входа с защитой от открытого редиректа, подтверждение удаления, согласованные лимиты клиента и сервера |
| Независимое ревью (Codex) | 26 | Гонки с отзывом прав, блокировкой и удалением; кодированные редиректы; HTML везде как текст; счётчики тегов и имени; Escape в диалогах; вёрстка на 375 px; многозначные номера страниц |
| Независимое ревью этапа 3 (Codex) | 17 | Точные границы сроков на сервере с управляемыми часами (JWT 8 ч, ссылка сброса 30 мин, блокировка 15 мин), только HS256 даже при верной подписи, параллельное подтверждение сброса, обход блокировки через X-Forwarded-For невозможен, испорченные тела запросов, ожидающая смена пароля после выхода, сброса или другой смены |
| Независимое ревью 12.2026 (Codex + Claude) | 15 | Управляющие символы и символы смены направления текста отклоняются в именах пользователей, отображаемых именах и именах файлов (обычный текст справа налево принимается); `Cache-Control: private, no-store` при скачивании вложений и экспорте CSV |
| Граничные случаи по отчёту покрытия | 20 | API: одновременная регистрация с одним email или именем, два пользователя претендуют на одно имя, неразрешимое имя хоста аватара, неподдерживаемые методы для доступа, комментариев и вложений, случайные id задач, свой токен на каждый вход. UI: «in N days», больше пяти тегов, задача или файл удалены в другом месте, страница дальше последней, конфликт при сохранении срока, отозванный или подменённый токен на странице задачи, Tab по кругу в диалоге, ошибка формы сброса |
| Хранение после перезапуска | 3 | С `DB_PATH` и `UPLOAD_DIR` аккаунты, задачи и файлы переживают перезапуск; файл из папки загрузок прошлого запуска по умолчанию отвечает 404; без `DB_PATH` ничего не сохраняется |
| ТЗ 3.1: состояние списка, даты, ссылки сброса, общие данные | 14 | Неудачная отметка done откатывается (сеть и 500), выполненная задача не просрочена в четырёх местах, «today» и оставшиеся дни в 00:05, 09:00 и 23:55, даты на трёх языках и в трёх поясах на трёх страницах, подменённые Host, X-Forwarded-Host или Origin не меняют ссылку сброса, в ответах об общих задачах нет чужих email |
| Детекторы дефектов | 66 | По одному на каждый встроенный дефект (таблица выше) |
| Режим дефектов | 11 | Точный набор дефектов, детектор на каждый дефект, полоса на шести страницах, привязка к 127.0.0.1, неизвестные ID |
| Подготовка | 1 | Вход и сохранение состояния браузера |

Всего 637 тестов Playwright и 10 тестов Node.js для результатов витрины (`npm run test:report`). `npm run test:cross-browser` прогоняет набор UI в Firefox и WebKit (288 тестов; 4 теста кэша страниц, рассчитанные только на Chromium, там пропускаются).

### Покрытие требований и кода

- **Требования.** У тестов есть теги требований (`{ tag: '@FR-11.2' }`), поэтому `npx playwright test --grep @FR-11.2` запускает все тесты одного требования. `npm run traceability` собирает [docs/traceability.md](docs/traceability.md#ru) из тегов, названий тестов и каталога дефектов; CI запускает `npm run traceability:check`. Требование, где названо несколько случаев, можно разделить на части, и тест называет свою часть в теге (`@FR-17.5:editor`): таблица показывает тесты по частям, а проверка падает, пока у части нет теста.
- **Код.** `npm run test:coverage` прогоняет набор с замером V8: сервер — через инспектор на 127.0.0.1, без изменений в приложении, страницы — в Chromium. Отчёты: `coverage/server/index.html` и `coverage/pages/index.html`. CI публикует оба и падает ниже порогов из [playwright-utils/coverage.ts](playwright-utils/coverage.ts). В защищённом прогоне выполняется около 90% строк и 85% ветвлений сервера; почти всё остальное — ветки встроенных дефектов, они работают только в режиме охоты. Страницы: 86% строк и 75% ветвлений. Покрытие страниц собирается через все переходы, которые делает тест; код, который страница выполняет прямо перед уходом сама (выход, ссылка), не учитывается: Chromium сбрасывает счётчики документа при переходе. Найденные отчётом непроверенные случаи теперь в [edge-cases.api.spec.ts](tests/api/edge-cases.api.spec.ts) и [edge-cases.spec.ts](tests/ui/edge-cases.spec.ts).
- **Чек-листы.** [docs/checklists](docs/checklists/README.md#ru): smoke-проход, регрессионный чек-лист со ссылками на тесты, которые автоматизируют каждый пункт, шаги добавления встроенного дефекта, техники тест-дизайна с примерами из проекта и [шаблон pull request](.github/pull_request_template.md).

## Как устроено

- **Четыре проекта Playwright.** `setup` входит один раз и сохраняет состояние браузера, `ui` его переиспользует, `api` работает без браузера, `bugs` содержит детекторы.
- **Полная параллельность и независимость от порядка.** Каждый тест создаёт свои уникальные данные. UI-тесты с общим пользователем проверяют только свои строки.
- **API для подготовки, UI для поведения.** Предусловия создаются через типизированный API-клиент.
- **Локаторы, видимые пользователю.** Сначала `getByRole` и `getByLabel`, `data-testid` только для повторяющихся строк. Без XPath.
- **Хранилище на встроенном SQLite** (`node:sqlite`): настоящий SQL, поэтому и инъекция настоящая. Внешних зависимостей нет.
- **Проверка на ложное прохождение.** Мутационные проверки, `--repeat-each=3`, изолированные аккаунты для проверок всего списка, детекторы проверены по одному дефекту.
- **CI.** Две задачи: полный набор в безопасном режиме и охота со всеми дефектами. HTML-отчёт публикуется на GitHub Pages, trace упавших тестов сохраняется в артефактах.

## Реальные баги, найденные тестами

Эти баги не закладывались: их нашли тесты, и каждый воспроизведён до исправления.

| Баг | Кто нашёл | До исправления | Исправление |
| --- | --- | --- | --- |
| Корректный JSON, который не является объектом (`"text"`, `[]`) | Claude | 422, будто нет полей | 400 |
| Тело ASCII на 100 001 байт | Ревью Codex | 500 | 413; запрос дочитывается, чтобы ответ дошёл |
| Тело UTF-8 на 100 002 байта | Ревью Codex | 201 (считались символы, а не байты) | Подсчёт байтов |
| Две задачи с одинаковым временем создания | Ревью Codex | Старая первой | Порядок вставки решает при равенстве (SQLite `rowid`) |
| Один запрос с `Host: a b` | Независимое ревью (Claude без контекста) | Процесс сервера падал | Путь разбирается без заголовка Host, внутри обработчика ошибок |
| `page=99999999999999999999` | Независимое ревью | 500 (несовпадение типов SQLite) | Проверка безопасного целого, параметры `LIMIT ? OFFSET ?` |
| Имена `Ärger` и `ärger` | Независимое ревью | Оба принимались | Сравнение с учётом Unicode |
| Ссылка на аватар, которая обрывает соединение посреди картинки или отдаёт по байту в секунду | Независимое ревью этапа 4 (Claude) | Запрос к API не получал ответа (только таймаут простоя, обрыв ответа не обрабатывался) | Общий срок 5 с и проверка незавершённого ответа |
| Пять параллельных загрузок на последнее свободное место; задача удалена во время записи файлов | Независимое ревью этапа 4 (Claude) | 15 вложений при лимите 10; 500 (внешний ключ) и файлы-сироты | Лимит, сессия и доступ проверяются заново без await перед вставкой; при отказе файл удаляется |
| Пагинация на одностраничном списке | UI-тест (Claude) | Видна всегда: CSS `display: flex` перебивал `hidden` | Глобальное правило `[hidden] { display: none !important }` |

## Реальные дефекты, найденные проверкой классов ошибок

Список типичных ошибок таск-трекеров (составлен Gemini без источников, поэтому использован как набор классов ошибок, а не фактов) превращён в зонды против TaskFlow. Восемь классов оказались реальными недоработками текущей версии. Для каждой есть отчёт, тест, который падал на исходном коде (25 из 28 падали), и исправление:

| ID | Находка | Класс |
| --- | --- | --- |
| [R-01](docs/findings/R-01.md) | Название, комментарий или имя из zero-width пробела принимались | Валидация ввода, Unicode |
| [R-02](docs/findings/R-02.md) | 60 emoji превышали лимит «100 символов» (считались единицы UTF-16) | Граничные значения, Unicode |
| [R-03](docs/findings/R-03.md) | Длинное слово без пробелов расширяло страницу | Вёрстка |
| [R-04](docs/findings/R-04.md) | Чекбокс «выполнено» был 13×13 px | Доступность, WCAG 2.5.8 |
| [R-05](docs/findings/R-05.md) | Фильтр сбрасывался после «Назад» из задачи | Состояние интерфейса, навигация |
| [R-06](docs/findings/R-06.md) | Ссылка на задачу без входа терялась после логина | Навигация (исправление защищено от открытого редиректа) |
| [R-07](docs/findings/R-07.md) | Задача удалялась без подтверждения | Защита от ошибок пользователя |
| [R-08](docs/findings/R-08.md) | Интерфейс пускал 200 и 2000 символов при лимитах сервера 100 и 1000 | Согласованность клиента и сервера |
| [R-09](docs/findings/R-09.md) | Форма, отправленная до готовности скрипта, уносила текст в адрес (найдено по нестабильному тесту) | Гонка при загрузке |
| [R-10](docs/findings/R-10.md) | Медленный PATCH применялся после отзыва прав (найдено ревью Codex) | TOCTOU, CWE-367 |
| [R-11](docs/findings/R-11.md) | Старые неудачи входа снова блокировали аккаунт ровно на границе 15 минут (ревью Codex этапа 3) | Граница во времени |
| [R-12](docs/findings/R-12.md) | JWT с `exp: 1e309` никогда не истекал (ревью Codex этапа 3) | Переполнение числа в JSON |

Канбан-доска (F-01) сделана по [ТЗ 3.0](docs/requirements-v3.md#ru): колонки с лимитами WIP, перетаскивание мышью и касанием, клавиатурный диалог «Move to», откат неудачного переноса и десять собственных встроенных дефектов. [ТЗ 3.1](docs/requirements-v3-1.md#ru) взяло пять кандидатов из бэклога: откат неудачной отметки, выполненные задачи не просрочены, «today» по календарной дате, даты на языке браузера, полные ссылки сброса из `APP_URL` и отсутствие чужих email в общих задачах, с семью встроенными дефектами. Идеи, которые пока не взяты, лежат в [реестре доработок](docs/backlog.md#ru): подзадачи, повторяющиеся задачи, упоминания и другое.

## Витрина результатов детекторов

После `npm run test:hunt` откройте `bug-report/bug-report.html`. Для каждого реализованного дефекта показаны реестр или класс, детектор и фактический результат; есть поиск и фильтр. `results.json` содержит те же результаты без трассировок и данных сессий. Отсутствующий, пропущенный, дублированный или повторённый включённый детектор не позволяет охоте пройти. Успех в безопасном режиме отдельно помечен и не означает поимку дефекта. CI публикует охоту рядом с безопасным отчётом только после успеха обоих заданий.

## Работа с AI-агентом

Репозиторий настроен для Claude Code:

- [`CLAUDE.md`](CLAUDE.md): команды, структура и соглашения по тестам этого проекта.
- [`.claude/rules/playwright-scripting.md`](.claude/rules/playwright-scripting.md): общие правила локаторов, проверок и изоляции, загружаются только при работе с тестами.
- [`.claude/skills/pw-new-test`](.claude/skills/pw-new-test/SKILL.md) и [`pw-debug-test`](.claude/skills/pw-debug-test/SKILL.md): написание и отладка тестов.

Код пишет один агент, ревью делает другой (Claude и Codex). Что принимать, решают проверки выше.

## MCP-сервер для AI-агентов

[`mcp/server.mjs`](mcp/server.mjs) — сервер [Model Context Protocol](https://modelcontextprotocol.io) на официальном TypeScript SDK v2. С ним стендом для охоты за багами может самостоятельно управлять AI-агент (Claude Code, Cursor, любой MCP-хост). [`.mcp.json`](.mcp.json) подключает сервер в Claude Code при открытии репозитория.

| Вид | Имя | Что получает агент |
| --- | --- | --- |
| Инструмент | `run_detectors` | Включает выбранные дефекты, запускает их детекторы без повторов и возвращает короткий итог: пойманы, пропущены, ошибки |
| Инструмент | `start_app` / `stop_app` | TaskFlow на `127.0.0.1:3400` с выбранными дефектами, чтобы воспроизвести их вручную |
| Ресурс | `taskflow://defects` | Каталог: ID, вид, описание, детектор, отчёт |
| Ресурс | `taskflow://defects/{id}` | Ручной отчёт о воспроизведении из [docs/bugs/](docs/bugs/) |
| Ресурс | `taskflow://hunt/latest` | Полный JSON-результат последней охоты |
| Промпт | `hunt_defect` | Прочитать отчёт → запустить приложение → воспроизвести → остановить → запустить детектор → отчитаться |
| Промпт | `triage_hunt` | Запустить все детекторы и объяснить всё, что не поймано |

Решения:

- **До процесса доходят только ID из каталога.** Схема входа — перечисление 66 ID; всё остальное отклоняется до вызова обработчика. Playwright запускается через Node без shell.
- **Короткие ответы.** `run_detectors` возвращает счётчики и только строки, требующие внимания; конец лога прикладывается, только если что-то упало. Полный отчёт — ресурс, который агент читает при необходимости.
- **Без столкновений.** Одна охота за раз и никакой охоты, пока запущено приложение для ручной проверки; у него свой порт и только loopback.
- **Остановка ограничена по времени.** Охота по таймауту и `stop_app` останавливают процесс и то, что он запустил: `taskkill /T` в Windows; в Linux и macOS группа процессов получает SIGTERM, а через 5 с — SIGKILL. Веб-серверы и браузеры, которые Playwright запускает в отдельных группах, останавливает сам Playwright по SIGTERM. Когда клиент закрывает stdin, сервер останавливает приложение и охоту и сам завершается. Принудительное завершение самого сервера перехватить нельзя; в Windows его прямые дочерние процессы всё равно снимает job-объект Node.
- **Покрыт тестами.** 26 unit-тестов через настоящий MCP-клиент с подменённой охотой (`npm run test:mcp`) и сквозной тест: SEC-04 воспроизводится через `start_app` и ловится через `run_detectors` (`npm run test:mcp:e2e`). Оба идут в CI.

```bash
npm run mcp                                       # сервер по stdio
npx @modelcontextprotocol/inspector node mcp/server.mjs   # посмотреть в MCP Inspector
```

В Claude Code команда `/mcp` показывает сервер `taskflow`, а его промпты появляются в меню `/`.

## Локальный запуск

Нужен Node.js 22.13 или новее.

```bash
npm ci
npx playwright install chromium
npm test             # запускает приложение и все тесты
npm run test:hunt    # режим охоты за багами
npm run report       # открывает HTML-отчёт
```

Другие команды: `npm start` (приложение на http://localhost:3000), `npm run test:api`, `npm run test:ui`, `npm run test:bugs`, `npm run typecheck`, `npm run test:coverage` (набор с замером покрытия кода), `npm run test:cross-browser` (набор UI в Firefox и WebKit; один раз: `npx playwright install firefox webkit`), `npm run traceability` (пересобрать таблицу требований), `npm run docs:links` (проверить ссылки в файлах Markdown). Чтобы тестировать уже запущенный экземпляр, задайте `BASE_URL`. `BUGS=SEC-01 npm start` запускает приложение с дефектом для ручного исследования. `JWT_SECRET` задаёт ключ подписи токенов (иначе он случайный при каждом запуске). `DEV_OUTBOX=1` открывает письма сброса пароля по адресу `/api/dev/outbox`; `DEV_FAULTS=1` добавляет `/api/dev/fail`, который намеренно вызывает ошибку базы; тесты включают оба. `UPLOAD_DIR` задаёт папку для файлов вложений (по умолчанию своя папка на каждый запуск внутри `.data/`). Тесты также запускают локальный стенд картинок (`scripts/image-stand.mjs`) и передают его адрес в `AVATAR_TEST_ORIGIN` — единственный локальный адрес, который принимает загрузчик аватаров.

> Никогда не открывайте в сеть сервер, запущенный с `BUGS`. Первый аккаунт с адресом `ADMIN_EMAIL` становится администратором без подтверждения email, `DEV_OUTBOX=1` раздаёт ссылки сброса кому угодно, `DEV_FAULTS=1` позволяет кому угодно вызывать ошибки, а `AVATAR_TEST_ORIGIN` снимает запрет на внутренний адрес для одного origin: для локальной демонстрации это нормально, для продакшена — нет.

Задайте `APP_URL` (например, `APP_URL=https://tasks.example.com`) — адрес, который открывают пользователи: из него строятся ссылки в письмах сброса пароля, а не из заголовков запроса. Без него ссылки ведут на `http://localhost:<порт>`, и сервер предупреждает при запуске.

## Структура проекта

```
app/
  server.js            API и статические файлы
  db.js                схема SQLite (node:sqlite)
  bugs.js              каталог встроенных дефектов и переключатель
  public/              HTML-страницы и небольшой API-клиент
tests/
  auth.setup.ts        входит один раз и сохраняет состояние браузера
  api/                 API-тесты
  ui/                  браузерные тесты
  bugs/                по детектору на каждый дефект и проверки режима дефектов
playwright-utils/      фикстуры, типизированный API-клиент, тестовые данные
scripts/hunt.mjs       запускает детекторы с переменной BUGS
scripts/traceability.mjs  собирает docs/traceability.md
scripts/coverage.mjs   прогоняет набор с замером покрытия
scripts/cross-browser.mjs  прогоняет набор UI в Firefox и WebKit
scripts/check-links.mjs  проверяет ссылки в файлах Markdown
mcp/                   MCP-сервер для AI-агентов и его тесты
docs/                  требования, трассировка, чек-листы, каталог дефектов, ручные отчёты о багах (docs/bugs)
.claude/               правила и навыки для AI-агента
.github/workflows/     CI и публикация отчёта
```

## Лицензия

[MIT](LICENSE)
