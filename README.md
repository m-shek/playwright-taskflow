# TaskFlow · Playwright test automation and bug hunting

[![Playwright tests](https://github.com/m-shek/playwright-taskflow/actions/workflows/playwright.yml/badge.svg)](https://github.com/m-shek/playwright-taskflow/actions/workflows/playwright.yml)

A Playwright + TypeScript test suite for TaskFlow, a small task tracker with sign-up, roles, search and a REST API. The application and the tests live in one repository, so the tests rely on the real markup and the real validation rules.

The project shows two things:

1. **Tests that pass on a correct application**: UI, API, access control, boundaries, parallel isolation.
2. **Tests that find defects**: TaskFlow contains planted defects from OWASP Top 10:2025, OWASP API Security Top 10:2023 and CWE. Each one is off by default, can be switched on separately, and has a detector test that is proven to catch it.

[Русская версия](README.ru.md) · [Latest HTML report](https://m-shek.github.io/playwright-taskflow/) · [Requirements 1.0](docs/requirements.ru.md) · [Requirements 2.0](docs/requirements-v2.ru.md) · [Defect catalogue](docs/bug-catalog.ru.md) · [Real findings](docs/findings/README.md) · [Backlog](docs/backlog.ru.md)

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
| SEC-19 | `pageSize` not limited | API4:2023 · CWE-770 | [SEC-19](tests/bugs/SEC-19.spec.ts) |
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

**Isolation is verified:** with each defect switched on alone, exactly its own detector fails and all others pass. This check found two weak spots during development: the SEC-04 detector also depended on SEC-03, and SQL injection broke the search caption that the SEC-05b detector reads. Both were fixed.

**The hunt cannot go green by accident:** it never reuses a running server, checks that the server runs exactly the requested defects, runs without retries, and a meta-test requires one detector per catalogued defect. These guards came from the independent review.

Each defect has a manual reproduction report in bug-bounty format: [docs/bugs/](docs/bugs/). The catalogue plans 40 defects in seven stages; stages 1–6 (37 defects) are implemented, plus 10 defects modelled on bugs that reached production in real products (FN-12…FN-21; four with a verified public case). See [docs/bug-catalog.ru.md](docs/bug-catalog.ru.md).

## What is covered

| Area | Tests | Examples |
| --- | ---: | --- |
| API: users | 24 | Length boundaries, email format and login normalisation, case-insensitive duplicates, malformed JSON, credential errors, token revoked on logout |
| API: tasks | 30 | CRUD and persistence, status filters, newest-first order, POST/PATCH validation and boundaries, atomic rejection, tag normalisation, authentication, access control (IDOR) |
| API: search and pages | 14 | Defaults, eight invalid parameters, page past the end, order, search with filters, `%` and `_` as literal text |
| API: profile | 7 | Display name and username rules, case-insensitive conflicts, non-editable fields ignored |
| API: sessions and passwords | 38 | JWT claims and lifetime, edited and foreign-algorithm tokens, malformed tokens, expiry on a server with a known key, login lock with Retry-After, lock per account, normalised e-mails, password change, one-time reset links, outbox only in development |
| API: attachments | 39 | Four types round-trip byte for byte, download headers, non-ASCII names, type checked by content, size and count limits, bad names, viewer and editor rights, access re-checked after a slow upload, files on disk under generated names and removed with the task, parallel uploads cannot exceed the limit, a task deleted mid-upload leaves no files |
| API: avatar by URL | 31 | PNG and JPEG from a local image stand, type from the bytes, 1 MB limit, redirects not followed, eleven internal addresses refused before connecting (loopback, IPv6, decimal and hex IPs, mapped IPv6, cloud metadata), bad schemes and credentials, a dropped connection and a byte-by-byte trickle end in 422 instead of a hang, a session that ends during the download stores nothing |
| API: due dates, summary, plan, versions | 46 | Calendar dates incl. leap years, sorting by due with undated last, the `dueTo` filter, completion percent rounding, overdue rules, "today" by parameter, profile or UTC, profile time zone, the 50-task limit, ETag and If-Match: current, outdated, future, malformed and parallel versions |
| API: security log | 17 | Logins, failures with the reason, lock, logout, password change and reset, blocking, admin role, denied admin access; no passwords, tokens or reset links in the log; huge e-mails cut; admin-only, newest first, filters and validation |
| API: errors, headers, CORS, v0 | 20 | A 500 gives only a message and an id, the details reach the server log under that id; CSP with the hash of each page's script; X-Frame-Options, nosniff, Referrer-Policy; CORS for the app's own origin only, look-alike origins refused; every `/api/v0` route is 410 |
| API: admin | 5 | User list with task counts, blocking revokes sessions and login, self-block refused |
| API: sharing | 9 | Viewer and editor rights, role change, revocation, deleted tasks, unknown users, strangers |
| API: comments | 9 | Who may read, write and delete; length boundaries; ordering |
| API: export | 4 | CSV headers and BOM, own tasks only, quoting and Cyrillic round trip |
| Server and robustness | 16 | Routes, methods, traversal, body limit, tied timestamps, invalid Host header, huge page numbers, Unicode username uniqueness |
| UI | 58 | Auth, password reset, attachments, the share dialog (focus, Esc, inert page, 375 px), every page under CSP with injected markup blocked, due dates and summary, the new-task draft (with a real back/forward cache restore), edit conflicts, tasks, sharing between two browsers, comments and markup, search via URL, CSV download, pagination |
| Real findings | 34 | Invisible text, visible-character limits, long words, target size, filters in the URL, deep links after login with open-redirect guards, delete confirmation, client and server limits in sync |
| Independent review (Codex) | 26 | Races with revocation, blocking and deletion; encoded redirects; inert HTML everywhere; tag and username counters; Escape in dialogs; layout at 375 px; multi-digit pages |
| Independent review of stage 3 (Codex) | 17 | Exact expiry boundaries on a server with a controlled clock (JWT 8 h, reset link 30 min, lock 15 min), only HS256 even with a valid HMAC, concurrent reset confirmations, X-Forwarded-For cannot bypass the lock, malformed bodies, pending password change after logout, reset or another change |
| Bug detectors | 47 | One per planted defect (table above) |
| Bug mode | 11 | Exact defect set, one detector per defect, banner on six pages, loopback binding, unknown IDs |
| Setup | 1 | Sign in and save browser state |

503 tests in total.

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

Ideas not taken yet are kept in the [backlog](docs/backlog.ru.md): a kanban board with drag and drop, subtasks, recurring tasks, mentions and more.

## Working with an AI agent

The repository is set up for Claude Code:

- [`CLAUDE.md`](CLAUDE.md): commands, layout and project test conventions.
- [`.claude/rules/playwright-scripting.md`](.claude/rules/playwright-scripting.md): general locator, assertion and isolation rules (in Russian), loaded only when tests are touched.
- [`.claude/skills/pw-new-test`](.claude/skills/pw-new-test/SKILL.md) and [`pw-debug-test`](.claude/skills/pw-debug-test/SKILL.md): writing and debugging tests.

Code is written by one agent and reviewed by another (Claude and Codex); the checks above decide what is accepted.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm ci
npx playwright install chromium
npm test             # starts the app and runs all tests
npm run test:hunt    # bug-hunting mode
npm run report       # opens the HTML report
```

Other commands: `npm start` (app at http://localhost:3000), `npm run test:api`, `npm run test:ui`, `npm run test:bugs`, `npm run typecheck`. Set `BASE_URL` to test a running instance. `BUGS=SEC-01 npm start` starts the app with a defect for manual exploration. `JWT_SECRET` sets the token signing key (random on every start otherwise). `DEV_OUTBOX=1` serves password reset e-mails at `/api/dev/outbox`; `DEV_FAULTS=1` adds `/api/dev/fail`, which raises a database error on purpose; the tests turn both on. `UPLOAD_DIR` sets where attachment files go (by default a per-run folder under `.data/`). The tests also start a local image stand (`scripts/image-stand.mjs`) and pass its origin in `AVATAR_TEST_ORIGIN`, the only loopback origin the avatar fetcher accepts.

> Never expose a server started with `BUGS` to a network. The first account registered with `ADMIN_EMAIL` becomes the administrator without email confirmation, `DEV_OUTBOX=1` hands out reset links to anyone, `DEV_FAULTS=1` lets anyone trigger errors, and `AVATAR_TEST_ORIGIN` exempts one origin from the public-address rule: fine for a local demo, not for production.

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
docs/                  requirements, defect catalogue, manual bug reports (docs/bugs)
.claude/               rules and skills for the AI agent
.github/workflows/     CI and report publishing
```

## License

[MIT](LICENSE)
