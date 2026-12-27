**English** · [Русский](#ru)

# Manual regression checklist

Use secure mode and disposable accounts A (owner), B (viewer/editor), C (stranger) and a local admin. Separate browser profiles for accounts; two tabs in one profile for UI-13. API rows can use a local HTTP client/DevTools; keep credentials local. Perform each whole row manually: a referenced test proves its named part, not every extra boundary or UI step. Manual only means no automated test is claimed for the row. API tests, UI tests and bug detectors all count as automation; detectors assert correct behaviour and pass in secure mode. Record pass/fail/blocked, build, browser, date and evidence per ID. FR/UI IDs come from [1.0](../requirements.md) and [2.0](../requirements-v2.md).

## Auth & sessions

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-AUTH-01 | Register a unique account. | 201; no password/hash in response. | FR-1.1, FR-1.7 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "registers a user and never returns the password" |
| CL-AUTH-02 | Register duplicate email in another case. | 409 naming the email field. | FR-1.5 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "rejects a duplicate email regardless of letter case" |
| CL-AUTH-03 | Compare wrong password and unknown email. | Same 401/message. | FR-2.2 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "uses the same message for a wrong password and an unknown email" |
| CL-AUTH-04 | Fail five logins; then use the correct password. | 429 during 15-minute lock; Retry-After present. | FR-21.1 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "a locked account is refused even with the right password, with Retry-After" |
| CL-AUTH-05 | Log out and replay an old-token request. | 401 even before token expiry. | FR-2.4 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "logout revokes the JWT before it expires" |
| CL-AUTH-06 | Reload signed in; visit tasks after logout. | Reload keeps login; signed-out visit redirects to login. | FR-2.3, FR-2.5 | [tests/ui/tasks.spec.ts](../../tests/ui/tasks.spec.ts) — "task list survives a page reload"; [tests/ui/auth.spec.ts](../../tests/ui/auth.spec.ts) — "signed-out visitor is redirected from the task list to login" |
| CL-AUTH-07 | Send simultaneous sign-ups with the same email, then the same username (case variants). | One 201 and one 409 in each race; only the winning account/password works. | FR-1.5 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one email at once: one account, the other gets 409"; [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one username at once: one account, the other gets 409" |
| CL-AUTH-08 | Sign in twice concurrently after registration. | Registration and both logins have distinct session tokens. | FR-4.4 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "each sign-in gets its own session token" |
| CL-AUTH-09 | Open tasks with a stored token already revoked by logout. | Token removed; browser goes to login. | FR-2.6 | [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "a token revoked by logout is removed and the user is sent to log in" |

## Password reset

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-RESET-01 | Request reset for known and unknown valid emails. | 202 and identical UI message. | FR-19.1 | [tests/ui/password-reset.spec.ts](../../tests/ui/password-reset.spec.ts) — "an unknown e-mail gets the same message as a registered one"; [tests/bugs/SEC-11b.spec.ts](../../tests/bugs/SEC-11b.spec.ts) — "password reset answers the same for known and unknown e-mails" |
| CL-RESET-02 | Use the dev outbox link to reset a password. | New password works; all old sessions revoked. | FR-19.2, FR-13.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "sets the new password and signs out every session" |
| CL-RESET-03 | Check separate links just before and exactly at 30 minutes. | Before expiry succeeds; at expiry 400, no change. | FR-19.2, FR-19.3 | [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "a reset link works just before 30 minutes but expires at the exact boundary" |
| CL-RESET-04 | Reuse a consumed link. | 400; password not changed again. | FR-19.3 | [tests/ui/password-reset.spec.ts](../../tests/ui/password-reset.spec.ts) — "a used link shows an error instead of changing the password again" |
| CL-RESET-05 | Request four live links without using them. | At most three mails; fourth response still 202. | FR-19.4 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "an account gets at most 3 live links; more requests answer 202 but send nothing" |
| CL-RESET-06 | Request outbox without DEV_OUTBOX=1. | Route unavailable. | FR-19.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "the outbox does not exist unless DEV_OUTBOX=1" |

## Profile & avatar

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-PROFILE-01 | Set display name at 40 and 41 visible characters. | 40 accepted; 41 refused. | FR-13.1 | [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "accepts a 40-character display name and rejects 41" |
| CL-PROFILE-02 | Send role and other non-editable fields. | Ignored; privileges unchanged. | FR-13.1 | [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "ignores fields that are not editable" |
| CL-PROFILE-03 | Change password with a wrong current password. | Refused; original remains valid. | FR-13.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "requires the current password" |
| CL-PROFILE-04 | Load PNG from a controlled server and download avatar. | Stored image served with inert image headers. | FR-13.3 | [tests/api/avatar.api.spec.ts](../../tests/api/avatar.api.spec.ts) — "a PNG is stored and served back as an inert image" |
| CL-PROFILE-05 | Replace avatar, then remove it. | Replacement visible; removed avatar unavailable. | FR-13.3 | [tests/api/avatar.api.spec.ts](../../tests/api/avatar.api.spec.ts) — "a new avatar replaces the old one, and it can be removed" |
| CL-PROFILE-06 | Load phone JPEG with EXIF orientation 6. | Photo upright; original bytes/metadata preserved. | FR-13.4 | [tests/bugs/FN-15.spec.ts](../../tests/bugs/FN-15.spec.ts) — "a phone photo avatar is shown upright" |
| CL-PROFILE-07 | Have two users claim one free username simultaneously. | One 200 and one 409; exactly one profile owns the name. | FR-13.1 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two users claim one free username at once: one gets it, the other 409" |
| CL-PROFILE-08 | Set an avatar URL on a non-resolving .invalid host. | 422 with a URL validation message. | FR-13.3 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "a host that does not resolve is a validation error, not a server error" |

## Tasks

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-TASK-01 | Create a task with mixed-case/spaced tags and defaults. | Open; priority medium; tags trimmed/lower-cased. | FR-3.1, FR-3.3, FR-3.5, FR-3.6 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "creates a task with defaults and normalised tags" |
| CL-TASK-02 | Create 100-character title with five tags; try 101 and six. | Limits accepted; overflow 422. | FR-3.2, FR-3.3 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "accepts the boundary values: 100-character title and five tags" |
| CL-TASK-03 | Edit title and toggle done → open. | Values persist on GET/reload. | FR-3.9, FR-3.10 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "updates title and completion state" |
| CL-TASK-04 | Apply empty PATCH. | Fields and version unchanged. | FR-3.10 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "an empty PATCH leaves the task and its version unchanged" |
| CL-TASK-05 | Delete a task; read its detail. | 404 after deletion. | FR-3.11 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "deletes a task" |
| CL-TASK-06 | Read/edit/delete another user's private task. | 404 for all; no mutation. | FR-4.2, FR-4.3 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "hides another user's task as not found for read, update and delete" |
| CL-TASK-07 | Create several tasks and inspect IDs. | Distinct UUID v4 identifiers. | FR-4.4 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "task ids are random UUIDs, not a sequence" |
| CL-TASK-08 | With network throttled to Slow 3G, double-click "Add task". | One task; the button is unavailable until the answer. | FR-3.14 | [tests/bugs/FN-11.spec.ts](../../tests/bugs/FN-11.spec.ts) — "creates one task" |
| CL-TASK-09 | Send a tag of `a`, 60 000 spaces and `a`; time it and call /api/health meanwhile. | 422 on tags within milliseconds; health not delayed. | FR-3.3, NFR-6 | [tests/bugs/SEC-18.spec.ts](../../tests/bugs/SEC-18.spec.ts) — "a tag full of spaces is refused at once" |

## Search/pagination

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-SEARCH-01 | Combine matching query with Open/Done. | Only matching selected-status tasks. | FR-11.1, FR-3.8 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "combines the search text with the status filter" |
| CL-SEARCH-02 | Search literal % and _. | Not treated as SQL wildcards. | FR-11.1 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "treats % and _ as ordinary characters" |
| CL-SEARCH-03 | Open page beyond the last. | Empty list; total unchanged. | FR-11.3 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "a page past the end is empty but keeps the total" |
| CL-SEARCH-04 | Sort due asc/desc with undated tasks. | Undated last in both orders. | FR-11.2 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "sort=due puts the nearest first and tasks without a date last, in both directions" |
| CL-SEARCH-05 | Apply dueTo on end date; try invalid date. | End date included, later/undated excluded; invalid 422. | FR-11.5 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "dueTo leaves out later and undated tasks, and an invalid date is a validation error" |
| CL-SEARCH-06 | Search case variants and NFC/NFD in titles/tags; page through 21 tasks at size 10. | Same matches; all 21 unique tasks reachable; query rendered as text. | FR-11.1, FR-11.3, FR-11.4 | [tests/bugs/FN-10.spec.ts](../../tests/bugs/FN-10.spec.ts) — "search ignores letter case and also matches tags"; [tests/bugs/FN-21.spec.ts](../../tests/bugs/FN-21.spec.ts) — "however the accent was typed"; [tests/bugs/FN-01.spec.ts](../../tests/bugs/FN-01.spec.ts) — "walking all pages returns every task exactly once"; [tests/bugs/SEC-05b.spec.ts](../../tests/bugs/SEC-05b.spec.ts) — "a search link cannot inject HTML into the page" |

## Due dates & summary & plan limit

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-PLAN-01 | Set/clear due; check 29 February. | Date persists, null clears; invalid leap day 422. | FR-17.1 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "29 February is valid only in a leap year" |
| CL-PLAN-02 | Check empty summary, then complete two of three tasks. | Initially 0%; then rounded 67%, no NaN/null. | FR-17.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a new account has zeros and 0%" |
| CL-PLAN-03 | Compare open/done × past/today/future/no due. | Only open tasks due before local today are overdue. | FR-17.2 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "overdue counts open tasks due before today, not done ones, future ones or ones without a date" |
| CL-PLAN-04 | Add task 51; delete one and retry. | 403 with plan message; deletion frees slot. | FR-18.1 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "the 51st task is refused with a clear message, and deleting one frees a slot" |
| CL-PLAN-05 | Move overdue due date to future on detail page; inspect calendar-day hints across DST. | Overdue disappears without reload; in N days counts calendar days. | FR-17.4, FR-17.5 | [tests/bugs/FN-20.spec.ts](../../tests/bugs/FN-20.spec.ts) — "moving the due date to the future clears the Overdue mark at once"; [tests/bugs/FN-14.spec.ts](../../tests/bugs/FN-14.spec.ts) — "counts calendar days across the DST change" |
| CL-PLAN-06 | From 49 tasks send ten concurrent creates. | Exactly 50 stored; excess requests refused. | FR-18.2 | [tests/bugs/FN-05.spec.ts](../../tests/bugs/FN-05.spec.ts) — "parallel requests cannot pass the 50-task limit" |

## Versions/If-Match

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-VERSION-01 | Read a new task; save with its current ETag. | Starts at 1; save increments version. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a change with the current version succeeds and returns the next one" |
| CL-VERSION-02 | Save second edit with old version. | 409 plus current task; no overwrite. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "an outdated version gets 409 with the current task, and nothing changes" |
| CL-VERSION-03 | Send future version and malformed If-Match including "01". | Future 409; malformed 400; unchanged state. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a version from the future is outdated too" |
| CL-VERSION-04 | Send two parallel edits of one version. | One 200, one 409; final state equals winner. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "of two parallel changes from the same version exactly one wins" |

## Attachments

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-ATTACH-01 | Upload exactly 2 MB and one byte over. | 2 MB accepted; overflow 413. | FR-16.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "one byte over 2 MB is refused with 413" |
| CL-ATTACH-02 | Download filename containing folders. | Only its own bytes; no traversal. | FR-16.2 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "a name with folders is shown as given, but the download returns only its own bytes" |
| CL-ATTACH-03 | Inspect download cache headers. | Cache-Control: private, no-store. | FR-16.3 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "an attachment download says private, no-store" |
| CL-ATTACH-04 | List/download/upload/delete as viewer. | Read/download allowed; mutations refused. | FR-14.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "a viewer can list and download, but not upload or delete" |
| CL-ATTACH-05 | Fill nine slots then upload several files simultaneously. | At most ten attachments stored. | FR-16.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "parallel uploads cannot push a task past 10 attachments" |
| CL-ATTACH-06 | Round-trip png/jpg/pdf/txt; try content mismatch and HTML/SVG. | Valid bytes preserved; unsafe types refused; attachment and nosniff headers. | FR-16.1, FR-16.3 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "round-trips byte for byte as a download"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "an HTML page"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "an SVG image"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "HTML named .png" |
| CL-ATTACH-07 | Send unsupported PUT on an attachment and DELETE on the collection. | 404; attachments unchanged. | FR-16.1 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Sharing

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-SHARE-01 | Share as viewer; inspect own/shared lists. | Readable under Shared with me, not own tasks. | FR-14.1, FR-14.4 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "a viewer reads the task and finds it under shared tasks, not in own list" |
| CL-SHARE-02 | Try edit/delete/share as editor. | Edit allowed; delete/access management owner-only. | FR-14.1, FR-14.2 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "an editor changes the task but cannot delete it or manage access" |
| CL-SHARE-03 | Change viewer to editor, then revoke. | Role immediate; revoked user loses task. | FR-14.1, FR-14.3 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "the owner revokes access and the task disappears for the other user" |
| CL-SHARE-04 | Send unsupported PUT/DELETE on the shares collection. | 404; shares unchanged. | FR-14.2 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Comments & markup

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-COMMENT-01 | Comment as owner/editor/viewer; inspect order/authors. | All can comment; oldest first with authors. | FR-15.1 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "everyone with access comments; the list is oldest first with authors" |
| CL-COMMENT-02 | Delete as author, task owner, other viewer. | Author/owner allowed; other viewer refused. | FR-15.3 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "the author and the task owner may delete a comment, a viewer may not" |
| CL-COMMENT-03 | Try empty, 1/1000/1001-character comments; bold/code/links/HTML. | 1–1000 accepted; safe markup works; HTML literal. | FR-15.1, FR-15.2 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "a comment that is"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "comment markup renders bold, code and safe links"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "task details, shared titles, tags and markup keep HTML inert" |
| CL-COMMENT-04 | Send unsupported PATCH on a comment and DELETE on the collection. | 404; comments unchanged. | FR-15.3 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Export CSV

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-CSV-01 | Export commas, quotes and Cyrillic; parse CSV. | UTF-8 text and cell boundaries preserved. | FR-20.1 | [tests/api/export.api.spec.ts](../../tests/api/export.api.spec.ts) — "quotes commas, quotes and Cyrillic text so the file parses back exactly" |
| CL-CSV-02 | Export =/+/-/@ prefixes, also after leading controls. | Formulas neutralized; no extra cells/rows. | FR-20.2 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "CSV preserves cell boundaries and neutralizes formulas after leading controls are trimmed" |
| CL-CSV-03 | Inspect caching and ownership. | private, no-store; only own tasks. | FR-16.3, FR-20.1 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "the CSV export says private, no-store" |
| CL-CSV-04 | Export task with no due date. | due cell empty, never text null. | FR-20.3 | [tests/bugs/FN-16.spec.ts](../../tests/bugs/FN-16.spec.ts) — "a task without a due date exports an empty due cell" |

## Security log & admin

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-ADMIN-01 | Read users as admin and ordinary user. | Admin sees role/status/task counts; user 403; no hashes/salts. | FR-12.2, FR-12.4 | [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "the admin sees every user with role, status and task count" |
| CL-ADMIN-02 | Block signed-in user; retry token and login. | Sessions revoked; new login refused. | FR-12.3 | [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "a blocked user loses current sessions and cannot log in again" |
| CL-ADMIN-03 | Read audit as non-admin and anonymous. | Only admin allowed. | FR-22.1 | [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "only an administrator can read it" |
| CL-ADMIN-04 | Log in; inspect audit event. | User/email/address present; no password/token. | FR-22.1, FR-22.2 | [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "a login is logged with the user, the e-mail and the address, and without the password or the token" |
| CL-ADMIN-05 | Cause two controlled 500s on local DEV_FAULTS stand. | Generic message, distinct ids; no stack/SQL/paths. | FR-22.3 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "a 500 says only "Internal server error" and gives an id, a new one each time" |

## Security headers/CSP/CORS

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-HEADER-01 | Inspect API security headers. | Framing/sniffing/referrers blocked; restrictive CSP. | FR-22.4 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "API answers forbid framing, sniffing, referrers and any content" |
| CL-HEADER-02 | Request/preflight from foreign and look-alike origins. | No CORS permission. | FR-22.4 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "another origin gets no CORS headers, on requests and on preflights" |
| CL-HEADER-03 | Open every HTML page under CSP; frame from another local origin. | Own scripts work; injected scripts/frames blocked. | FR-22.4 | [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "every page works without a single CSP violation"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "markup injected into a page cannot run script"; [tests/bugs/SEC-16.spec.ts](../../tests/bugs/SEC-16.spec.ts) — "another site can neither read the API nor frame the app" |
| CL-HEADER-04 | Request owned task through retired /api/v0. | 410; /api/v01 unknown. | FR-23.1 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "even the owner cannot read a task through v0, and /api/v01 is simply unknown" |

## UI accessibility & dialogs

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-A11Y-01 | Use keyboard through forms; inspect labels, names and errors. | Linked labels; actions name task; focus visible; alerts announced. | UI-1, UI-2, UI-3, UI-10 | [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "Every form field has a label (UI-1, UI-10)"; [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "on the task list and on a task page with its dialogs" |
| CL-A11Y-02 | Cycle Tab/Shift+Tab in sharing/delete dialogs; Cancel/Escape. | Focus trapped; background inert; close restores trigger focus; cancellation preserves task. | UI-11 | [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "opens on the username field; Shift+Tab from it goes to the last button; Cancel returns focus"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "the page behind the open dialog cannot be clicked"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "delete dialog cancels on Escape and returns keyboard focus" |
| CL-A11Y-03 | Inspect list/details/comments/dialog at 375×812 with long words. | No horizontal page scroll; controls usable. | UI-12 | [tests/bugs/FN-09.spec.ts](../../tests/bugs/FN-09.spec.ts) — "the task list fits a 375 px screen without sideways scrolling"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "long shared titles and comments fit at 375 pixels"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "fits a 375 px screen" |

## Drafts & multi-tab sessions UI-13

| ID | Check | Expected result | FR | Automated by |
| --- | --- | --- | --- | --- |
| CL-DRAFT-01 | Fill title/tags/priority/due, open task, return with Back. | All four draft fields restored in same session. | UI-13 | [tests/bugs/FN-12.spec.ts](../../tests/bugs/FN-12.spec.ts) — "a half-filled new task survives opening another task and coming Back" |
| CL-DRAFT-02 | Log out in B while A holds a draft (same browser profile). | A leaves old page; old draft absent after login. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "signing out in a second tab takes the first tab off the old user draft at once" |
| CL-DRAFT-03 | Sign in as another account in B; try old draft/comment in A. | Old page reloads; nothing sent with new account token. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "a form filled for one user is never sent with another"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "a comment typed for one user is never posted with another"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "the task page reloads for the new account when another tab signs in" |
| CL-DRAFT-04 | Sign in again as same user; use Back including bfcache restore. | New token starts empty; cached page cannot restore old-session draft. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "page after logout and login shows an empty form"; [tests/ui/bfcache.spec.ts](../../tests/ui/bfcache.spec.ts) — "a page restored from the cache after another user signed in is loaded again, without the old draft"; additionally check same-user login with a new token manually. |

---

<a id="ru"></a>
[English](#manual-regression-checklist) · **Русский**

# Чеклист ручной регрессии

Безопасный режим и временные аккаунты A (владелец), B (viewer/editor), C (посторонний), локальный администратор. Разным аккаунтам — разные профили браузера; для UI-13 — две вкладки одного профиля. API проверять локальным HTTP-клиентом/DevTools, не раскрывая учётные данные. Строку проходить вручную целиком: ссылка на тест подтверждает названную часть, а не каждый дополнительный шаг или границу. «Только вручную» означает отсутствие заявленного автотеста для строки. API-тесты, UI-тесты и детекторы считаются автоматизацией; детекторы проверяют правильное поведение и проходят в безопасном режиме. Записывать результат, сборку, браузер, дату и доказательства по ID. FR/UI взяты из [1.0](../requirements.md) и [2.0](../requirements-v2.md).

## Регистрация, вход и сессии

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-AUTH-01 | Зарегистрировать уникальный аккаунт. | 201; в ответе нет пароля и хеша. | FR-1.1, FR-1.7 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "registers a user and never returns the password" |
| CL-AUTH-02 | Повторить регистрацию той же почты в другом регистре. | 409 с указанием поля почты. | FR-1.5 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "rejects a duplicate email regardless of letter case" |
| CL-AUTH-03 | Сравнить неверный пароль и неизвестную почту. | Одинаковые 401 и сообщение. | FR-2.2 | [tests/api/users.api.spec.ts](../../tests/api/users.api.spec.ts) — "uses the same message for a wrong password and an unknown email" |
| CL-AUTH-04 | Пять раз ошибиться, затем ввести верный пароль. | 429 при блокировке на 15 минут; есть Retry-After. | FR-21.1 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "a locked account is refused even with the right password, with Retry-After" |
| CL-AUTH-05 | Выйти и повторить запрос со старым токеном. | 401, хотя срок токена ещё не истёк. | FR-2.4 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "logout revokes the JWT before it expires" |
| CL-AUTH-06 | Обновить после входа; открыть задачи после выхода. | Обновление сохраняет вход; после выхода — страница входа. | FR-2.3, FR-2.5 | [tests/ui/tasks.spec.ts](../../tests/ui/tasks.spec.ts) — "task list survives a page reload"; [tests/ui/auth.spec.ts](../../tests/ui/auth.spec.ts) — "signed-out visitor is redirected from the task list to login" |
| CL-AUTH-07 | Одновременно зарегистрировать аккаунты с одной почтой, затем с одним именем (разный регистр). | В каждой гонке один 201 и один 409; работает только аккаунт/пароль победителя. | FR-1.5 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one email at once: one account, the other gets 409"; [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two sign-ups with one username at once: one account, the other gets 409" |
| CL-AUTH-08 | После регистрации одновременно войти дважды. | Токены регистрации и обоих входов различаются. | FR-4.4 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "each sign-in gets its own session token" |
| CL-AUTH-09 | Открыть задачи с сохранённым токеном, уже отозванным при выходе. | Токен удалён; браузер переходит на вход. | FR-2.6 | [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "a token revoked by logout is removed and the user is sent to log in" |

## Сброс пароля

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-RESET-01 | Запросить сброс для существующей и неизвестной корректной почты. | 202 и одинаковое сообщение. | FR-19.1 | [tests/ui/password-reset.spec.ts](../../tests/ui/password-reset.spec.ts) — "an unknown e-mail gets the same message as a registered one"; [tests/bugs/SEC-11b.spec.ts](../../tests/bugs/SEC-11b.spec.ts) — "password reset answers the same for known and unknown e-mails" |
| CL-RESET-02 | Сбросить пароль по ссылке dev outbox. | Новый пароль работает; все старые сессии отозваны. | FR-19.2, FR-13.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "sets the new password and signs out every session" |
| CL-RESET-03 | Проверить разные ссылки перед истечением 30 минут и ровно на границе. | До границы — успех; на границе — 400 без изменений. | FR-19.2, FR-19.3 | [tests/api/auth-review.api.spec.ts](../../tests/api/auth-review.api.spec.ts) — "a reset link works just before 30 minutes but expires at the exact boundary" |
| CL-RESET-04 | Повторить использованную ссылку. | 400; пароль не меняется повторно. | FR-19.3 | [tests/ui/password-reset.spec.ts](../../tests/ui/password-reset.spec.ts) — "a used link shows an error instead of changing the password again" |
| CL-RESET-05 | Запросить четыре ссылки, не используя их. | Не больше трёх писем; четвёртый ответ тоже 202. | FR-19.4 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "an account gets at most 3 live links; more requests answer 202 but send nothing" |
| CL-RESET-06 | Запросить outbox без DEV_OUTBOX=1. | Маршрут недоступен. | FR-19.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "the outbox does not exist unless DEV_OUTBOX=1" |

## Профиль и аватар

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-PROFILE-01 | Задать отображаемое имя из 40 и 41 видимого символа. | 40 принято; 41 отклонён. | FR-13.1 | [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "accepts a 40-character display name and rejects 41" |
| CL-PROFILE-02 | Передать role и другие недоступные для правки поля. | Поля проигнорированы; права не меняются. | FR-13.1 | [tests/api/profile.api.spec.ts](../../tests/api/profile.api.spec.ts) — "ignores fields that are not editable" |
| CL-PROFILE-03 | Сменить пароль с неверным текущим. | Отказ; прежний пароль действует. | FR-13.2 | [tests/api/auth-security.api.spec.ts](../../tests/api/auth-security.api.spec.ts) — "requires the current password" |
| CL-PROFILE-04 | Загрузить PNG с подконтрольного сервера и скачать аватар. | Сохранённое изображение отдаётся с защитными заголовками. | FR-13.3 | [tests/api/avatar.api.spec.ts](../../tests/api/avatar.api.spec.ts) — "a PNG is stored and served back as an inert image" |
| CL-PROFILE-05 | Заменить аватар, затем удалить. | Видна замена; после удаления аватар недоступен. | FR-13.3 | [tests/api/avatar.api.spec.ts](../../tests/api/avatar.api.spec.ts) — "a new avatar replaces the old one, and it can be removed" |
| CL-PROFILE-06 | Загрузить JPEG с EXIF-ориентацией 6. | Фото прямо; исходные байты и метаданные сохранены. | FR-13.4 | [tests/bugs/FN-15.spec.ts](../../tests/bugs/FN-15.spec.ts) — "a phone photo avatar is shown upright" |
| CL-PROFILE-07 | Двум пользователям одновременно занять одно свободное имя. | Один 200 и один 409; имя только у одного профиля. | FR-13.1 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "two users claim one free username at once: one gets it, the other 409" |
| CL-PROFILE-08 | Указать URL аватара с неразрешимым хостом .invalid. | 422 с сообщением валидации URL. | FR-13.3 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "a host that does not resolve is a validation error, not a server error" |

## Задачи

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-TASK-01 | Создать задачу с тегами в разном регистре и пробелами. | Открыта; приоритет medium; теги без лишних пробелов, в нижнем регистре. | FR-3.1, FR-3.3, FR-3.5, FR-3.6 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "creates a task with defaults and normalised tags" |
| CL-TASK-02 | Создать заголовок 100 символов с пятью тегами; проверить 101 и шесть. | Границы приняты; превышение — 422. | FR-3.2, FR-3.3 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "accepts the boundary values: 100-character title and five tags" |
| CL-TASK-03 | Изменить заголовок и переключить готово → открыто. | Значения сохраняются в GET и после обновления. | FR-3.9, FR-3.10 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "updates title and completion state" |
| CL-TASK-04 | Отправить пустой PATCH. | Поля и версия не меняются. | FR-3.10 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "an empty PATCH leaves the task and its version unchanged" |
| CL-TASK-05 | Удалить задачу и запросить данные. | После удаления — 404. | FR-3.11 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "deletes a task" |
| CL-TASK-06 | Прочитать, изменить и удалить чужую закрытую задачу. | Везде 404; изменений нет. | FR-4.2, FR-4.3 | [tests/api/tasks.api.spec.ts](../../tests/api/tasks.api.spec.ts) — "hides another user's task as not found for read, update and delete" |
| CL-TASK-07 | Создать несколько задач и проверить ID. | Разные идентификаторы UUID v4. | FR-4.4 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "task ids are random UUIDs, not a sequence" |
| CL-TASK-08 | При замедлении сети Slow 3G дважды щёлкнуть «Add task». | Одна задача; кнопка недоступна до ответа. | FR-3.14 | [tests/bugs/FN-11.spec.ts](../../tests/bugs/FN-11.spec.ts) — "creates one task" |
| CL-TASK-09 | Отправить тег из `a`, 60 000 пробелов и `a`; замерить время и параллельно вызвать /api/health. | 422 по тегам за миллисекунды; health не задерживается. | FR-3.3, NFR-6 | [tests/bugs/SEC-18.spec.ts](../../tests/bugs/SEC-18.spec.ts) — "a tag full of spaces is refused at once" |

## Поиск и страницы

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-SEARCH-01 | Совместить поиск с Open/Done. | Только совпавшие задачи выбранного статуса. | FR-11.1, FR-3.8 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "combines the search text with the status filter" |
| CL-SEARCH-02 | Искать буквальные % и _. | Символы не работают как шаблоны SQL. | FR-11.1 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "treats % and _ as ordinary characters" |
| CL-SEARCH-03 | Открыть страницу после последней. | Пустой список; total сохранён. | FR-11.3 | [tests/api/search.api.spec.ts](../../tests/api/search.api.spec.ts) — "a page past the end is empty but keeps the total" |
| CL-SEARCH-04 | Сортировать сроки в обе стороны с задачами без срока. | Без срока — в конце в обоих случаях. | FR-11.2 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "sort=due puts the nearest first and tasks without a date last, in both directions" |
| CL-SEARCH-05 | Применить dueTo на границе; проверить неверную дату. | Граница включена, поздние и без срока исключены; неверная дата — 422. | FR-11.5 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "dueTo leaves out later and undated tasks, and an invalid date is a validation error" |
| CL-SEARCH-06 | Искать разные регистры и NFC/NFD в заголовках/тегах; пройти 21 задачу страницами по 10. | Совпадения одинаковы; доступны все 21 задача без дублей; запрос показан текстом. | FR-11.1, FR-11.3, FR-11.4 | [tests/bugs/FN-10.spec.ts](../../tests/bugs/FN-10.spec.ts) — "search ignores letter case and also matches tags"; [tests/bugs/FN-21.spec.ts](../../tests/bugs/FN-21.spec.ts) — "however the accent was typed"; [tests/bugs/FN-01.spec.ts](../../tests/bugs/FN-01.spec.ts) — "walking all pages returns every task exactly once"; [tests/bugs/SEC-05b.spec.ts](../../tests/bugs/SEC-05b.spec.ts) — "a search link cannot inject HTML into the page" |

## Сроки, статистика и лимит тарифа

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-PLAN-01 | Задать/очистить срок; проверить 29 февраля. | Дата сохранена, null очищает; неверное 29 февраля — 422. | FR-17.1 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "29 February is valid only in a leap year" |
| CL-PLAN-02 | Проверить пустую статистику, затем выполнить две из трёх задач. | Сначала 0%, затем округлённые 67%; без NaN/null. | FR-17.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a new account has zeros and 0%" |
| CL-PLAN-03 | Сравнить открыто/готово × прошлое/сегодня/будущее/без срока. | Просрочены только открытые со сроком раньше местного сегодня. | FR-17.2 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "overdue counts open tasks due before today, not done ones, future ones or ones without a date" |
| CL-PLAN-04 | Добавить 51-ю задачу; удалить одну и повторить. | 403 с сообщением о тарифе; удаление освобождает место. | FR-18.1 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "the 51st task is refused with a clear message, and deleting one frees a slot" |
| CL-PLAN-05 | Перенести просроченный срок в будущее на странице задачи; проверить подсказки при смене летнего времени. | Просрочка исчезает без обновления; in N days считает календарные дни. | FR-17.4, FR-17.5 | [tests/bugs/FN-20.spec.ts](../../tests/bugs/FN-20.spec.ts) — "moving the due date to the future clears the Overdue mark at once"; [tests/bugs/FN-14.spec.ts](../../tests/bugs/FN-14.spec.ts) — "counts calendar days across the DST change" |
| CL-PLAN-06 | При 49 задачах одновременно отправить десять созданий. | Сохранено ровно 50; лишние запросы отклонены. | FR-18.2 | [tests/bugs/FN-05.spec.ts](../../tests/bugs/FN-05.spec.ts) — "parallel requests cannot pass the 50-task limit" |

## Версии и If-Match

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-VERSION-01 | Прочитать новую задачу; сохранить с текущим ETag. | Начинается с 1; запись увеличивает версию. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a change with the current version succeeds and returns the next one" |
| CL-VERSION-02 | Сохранить вторую правку со старой версией. | 409 и текущая задача; без перезаписи. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "an outdated version gets 409 with the current task, and nothing changes" |
| CL-VERSION-03 | Передать будущую версию и неверный If-Match, включая "01". | Будущая — 409; неверный — 400; состояние сохранено. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "a version from the future is outdated too" |
| CL-VERSION-04 | Отправить две параллельные правки одной версии. | Один 200, один 409; итог соответствует победителю. | FR-18.3 | [tests/api/planning.api.spec.ts](../../tests/api/planning.api.spec.ts) — "of two parallel changes from the same version exactly one wins" |

## Вложения

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-ATTACH-01 | Загрузить ровно 2 МБ и на байт больше. | 2 МБ принято; превышение — 413. | FR-16.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "one byte over 2 MB is refused with 413" |
| CL-ATTACH-02 | Скачать файл с каталогами в исходном имени. | Только его байты; выхода за каталог нет. | FR-16.2 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "a name with folders is shown as given, but the download returns only its own bytes" |
| CL-ATTACH-03 | Проверить кеширование скачивания. | Cache-Control: private, no-store. | FR-16.3 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "an attachment download says private, no-store" |
| CL-ATTACH-04 | От viewer посмотреть/скачать/загрузить/удалить. | Чтение/скачивание доступны; изменения запрещены. | FR-14.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "a viewer can list and download, but not upload or delete" |
| CL-ATTACH-05 | Занять девять мест и одновременно загрузить несколько файлов. | Сохранено не больше десяти вложений. | FR-16.1 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "parallel uploads cannot push a task past 10 attachments" |
| CL-ATTACH-06 | Загрузить и скачать png/jpg/pdf/txt; проверить подмену содержимого и HTML/SVG. | Байты допустимых файлов сохранены; опасные типы отклонены; есть attachment и nosniff. | FR-16.1, FR-16.3 | [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "round-trips byte for byte as a download"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "an HTML page"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "an SVG image"; [tests/api/attachments.api.spec.ts](../../tests/api/attachments.api.spec.ts) — "HTML named .png" |
| CL-ATTACH-07 | Отправить неподдерживаемые PUT вложения и DELETE коллекции. | 404; вложения не изменены. | FR-16.1 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Общий доступ

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-SHARE-01 | Дать viewer; проверить свой и общий списки. | Доступна в Shared with me, но не в своих задачах. | FR-14.1, FR-14.4 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "a viewer reads the task and finds it under shared tasks, not in own list" |
| CL-SHARE-02 | От editor изменить/удалить/дать доступ. | Правка доступна; удаление и доступ — только владельцу. | FR-14.1, FR-14.2 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "an editor changes the task but cannot delete it or manage access" |
| CL-SHARE-03 | Сменить viewer на editor, затем отозвать. | Роль меняется сразу; после отзыва задача недоступна. | FR-14.1, FR-14.3 | [tests/api/sharing.api.spec.ts](../../tests/api/sharing.api.spec.ts) — "the owner revokes access and the task disappears for the other user" |
| CL-SHARE-04 | Отправить неподдерживаемые PUT/DELETE коллекции доступа. | 404; доступы не изменены. | FR-14.2 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Комментарии и разметка

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-COMMENT-01 | Добавить комментарии от владельца/editor/viewer; проверить порядок/авторов. | Все могут комментировать; сначала старые, авторы указаны. | FR-15.1 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "everyone with access comments; the list is oldest first with authors" |
| CL-COMMENT-02 | Удалить от автора, владельца задачи, другого viewer. | Автору/владельцу разрешено; другому viewer отказано. | FR-15.3 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "the author and the task owner may delete a comment, a viewer may not" |
| CL-COMMENT-03 | Проверить пустой, 1/1000/1001 символ; жирный/код/ссылки/HTML. | 1–1000 принято; безопасная разметка работает; HTML текстом. | FR-15.1, FR-15.2 | [tests/api/comments.api.spec.ts](../../tests/api/comments.api.spec.ts) — "a comment that is"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "comment markup renders bold, code and safe links"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "task details, shared titles, tags and markup keep HTML inert" |
| CL-COMMENT-04 | Отправить неподдерживаемые PATCH комментария и DELETE коллекции. | 404; комментарии не изменены. | FR-15.3 | [tests/api/edge-cases.api.spec.ts](../../tests/api/edge-cases.api.spec.ts) — "return 404 and change nothing on shares, comments and attachments" |

## Экспорт CSV

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-CSV-01 | Экспортировать запятые, кавычки и кириллицу; разобрать CSV. | Текст UTF-8 и границы ячеек сохранены. | FR-20.1 | [tests/api/export.api.spec.ts](../../tests/api/export.api.spec.ts) — "quotes commas, quotes and Cyrillic text so the file parses back exactly" |
| CL-CSV-02 | Экспортировать начала =/+/-/@, в том числе после управляющих символов. | Формулы обезврежены; лишних ячеек/строк нет. | FR-20.2 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "CSV preserves cell boundaries and neutralizes formulas after leading controls are trimmed" |
| CL-CSV-03 | Проверить кеширование и принадлежность задач. | private, no-store; только свои задачи. | FR-16.3, FR-20.1 | [tests/api/review.api.spec.ts](../../tests/api/review.api.spec.ts) — "the CSV export says private, no-store" |
| CL-CSV-04 | Экспортировать задачу без срока. | Ячейка due пустая, без текста null. | FR-20.3 | [tests/bugs/FN-16.spec.ts](../../tests/bugs/FN-16.spec.ts) — "a task without a due date exports an empty due cell" |

## Журнал безопасности и администрирование

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-ADMIN-01 | Открыть пользователей от администратора и обычного пользователя. | Администратор видит роли/статус/число задач; пользователь — 403; без хешей/солей. | FR-12.2, FR-12.4 | [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "the admin sees every user with role, status and task count" |
| CL-ADMIN-02 | Заблокировать вошедшего; повторить токен и вход. | Сессии отозваны; вход запрещён. | FR-12.3 | [tests/api/admin.api.spec.ts](../../tests/api/admin.api.spec.ts) — "a blocked user loses current sessions and cannot log in again" |
| CL-ADMIN-03 | Прочитать журнал без роли admin и без входа. | Разрешено только admin. | FR-22.1 | [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "only an administrator can read it" |
| CL-ADMIN-04 | Войти; проверить событие журнала. | Есть пользователь/почта/адрес; без пароля/токена. | FR-22.1, FR-22.2 | [tests/api/security-log.api.spec.ts](../../tests/api/security-log.api.spec.ts) — "a login is logged with the user, the e-mail and the address, and without the password or the token" |
| CL-ADMIN-05 | Вызвать две контролируемые 500 на локальном стенде DEV_FAULTS. | Общее сообщение, разные id; без стека/SQL/путей. | FR-22.3 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "a 500 says only "Internal server error" and gives an id, a new one each time" |

## Защитные заголовки, CSP и CORS

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-HEADER-01 | Проверить защитные заголовки API. | Встраивание/sniffing/referrer ограничены; строгая CSP. | FR-22.4 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "API answers forbid framing, sniffing, referrers and any content" |
| CL-HEADER-02 | Запрос/preflight с чужого и похожего origin. | CORS не разрешает доступ. | FR-22.4 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "another origin gets no CORS headers, on requests and on preflights" |
| CL-HEADER-03 | Открыть все HTML-страницы с CSP; встроить с другого локального origin. | Свои скрипты работают; внедрённые скрипты/фреймы заблокированы. | FR-22.4 | [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "every page works without a single CSP violation"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "markup injected into a page cannot run script"; [tests/bugs/SEC-16.spec.ts](../../tests/bugs/SEC-16.spec.ts) — "another site can neither read the API nor frame the app" |
| CL-HEADER-04 | Запросить свою задачу через старый /api/v0. | 410; /api/v01 неизвестен. | FR-23.1 | [tests/api/hardening.api.spec.ts](../../tests/api/hardening.api.spec.ts) — "even the owner cannot read a task through v0, and /api/v01 is simply unknown" |

## Доступность интерфейса и диалоги

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-A11Y-01 | Пройти формы клавиатурой; проверить подписи, названия и ошибки. | Подписи связаны; действия называют задачу; фокус виден; ошибки объявляются. | UI-1, UI-2, UI-3, UI-10 | [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "Every form field has a label (UI-1, UI-10)"; [tests/ui/forms.spec.ts](../../tests/ui/forms.spec.ts) — "on the task list and on a task page with its dialogs" |
| CL-A11Y-02 | Пройти Tab/Shift+Tab в диалогах доступа/удаления; Cancel/Escape. | Фокус внутри; фон недоступен; закрытие возвращает фокус; отмена сохраняет задачу. | UI-11 | [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "opens on the username field; Shift+Tab from it goes to the last button; Cancel returns focus"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "the page behind the open dialog cannot be clicked"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "delete dialog cancels on Escape and returns keyboard focus" |
| CL-A11Y-03 | Проверить список/задачу/комментарии/диалог при 375×812 с длинными словами. | Нет горизонтальной прокрутки страницы; элементы доступны. | UI-12 | [tests/bugs/FN-09.spec.ts](../../tests/bugs/FN-09.spec.ts) — "the task list fits a 375 px screen without sideways scrolling"; [tests/ui/review.spec.ts](../../tests/ui/review.spec.ts) — "long shared titles and comments fit at 375 pixels"; [tests/ui/hardening.spec.ts](../../tests/ui/hardening.spec.ts) — "fits a 375 px screen" |

## Черновики и сессии в нескольких вкладках UI-13

| ID | Проверка | Ожидаемый результат | FR | Автоматизация |
| --- | --- | --- | --- | --- |
| CL-DRAFT-01 | Заполнить заголовок/теги/приоритет/срок, открыть задачу, вернуться Назад. | Все четыре поля восстановлены в той же сессии. | UI-13 | [tests/bugs/FN-12.spec.ts](../../tests/bugs/FN-12.spec.ts) — "a half-filled new task survives opening another task and coming Back" |
| CL-DRAFT-02 | Выйти во вкладке B, пока A хранит черновик (один профиль). | A уходит со старой страницы; старого черновика после входа нет. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "signing out in a second tab takes the first tab off the old user draft at once" |
| CL-DRAFT-03 | В B войти в другой аккаунт; в A отправить старый черновик/комментарий. | Старая страница обновляется; данные не отправлены с токеном нового аккаунта. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "a form filled for one user is never sent with another"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "a comment typed for one user is never posted with another"; [tests/ui/collaboration.spec.ts](../../tests/ui/collaboration.spec.ts) — "the task page reloads for the new account when another tab signs in" |
| CL-DRAFT-04 | Войти заново тем же пользователем; Назад, включая bfcache. | С новым токеном форма пустая; кеш не возвращает черновик старой сессии. | UI-13 | [tests/ui/planning.spec.ts](../../tests/ui/planning.spec.ts) — "page after logout and login shows an empty form"; [tests/ui/bfcache.spec.ts](../../tests/ui/bfcache.spec.ts) — "a page restored from the cache after another user signed in is loaded again, without the old draft"; вручную дополнительно проверить повторный вход тем же пользователем с новым токеном. |
