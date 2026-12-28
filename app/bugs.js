// Planted defects for the bug-hunting demo. See docs/bug-catalog.md.
// Every defect is off by default and is switched on individually:
//   BUGS=SEC-01,FN-02 npm start      or      BUGS=all npm start

export const CATALOG = {
  'SEC-01': 'SQL injection in task search (A05:2025, CWE-89)',
  'SEC-02a': 'A viewer can modify a shared task (A01:2025, API1:2023, CWE-285)',
  'SEC-02b': 'Revoked sharing keeps working from a stale cache (A01:2025, API1:2023, CWE-639)',
  'SEC-05a': 'Comments are rendered as HTML: stored XSS (A05:2025, CWE-79)',
  'SEC-05b': 'The search text is rendered as HTML: reflected XSS (A05:2025, CWE-79)',
  'SEC-12': 'CSV export does not neutralise formulas (A05:2025, CWE-1236)',
  'SEC-07a': 'Avatar download reaches internal addresses: SSRF (A01:2025, API7:2023, CWE-918)',
  'SEC-07b': 'Avatar type is taken from the remote Content-Type header (A08:2025, API10:2023, CWE-345)',
  'SEC-08': 'Attachments accept html and svg and are served inline (A06:2025, CWE-434)',
  'SEC-09': 'Attachment download builds the path from the client file name (A01:2025, CWE-22)',
  'SEC-10a': 'JWT with alg "none" is accepted (A04:2025, API2:2023, CWE-347)',
  'SEC-10b': 'JWT signing key is hard-coded as "secret" (A04:2025, API2:2023, CWE-321)',
  'SEC-10c': 'Password reset token is reusable and never expires (A07:2025, API2:2023, CWE-640)',
  'SEC-10d': 'Changing the password keeps other sessions alive (A07:2025, API2:2023, CWE-613)',
  'SEC-11a': 'No limit on failed login attempts (A07:2025, API4:2023, CWE-307)',
  'SEC-11b': 'Password reset reveals whether an email is registered (A07:2025, API2:2023, CWE-204)',
  'SEC-13': 'Login follows ?next= to an external site: open redirect (A01:2025, CWE-601)',
  'SEC-03': 'Admin endpoints check login but not role (A01:2025, API5:2023, CWE-862)',
  'SEC-04': 'PATCH /api/me accepts the role field (A01:2025, API3:2023, CWE-915)',
  'SEC-06': 'User responses expose password hash and salt (API3:2023, CWE-200)',
  'SEC-18': 'Tag trimming uses a regular expression with quadratic backtracking: ReDoS (A06:2025, API4:2023, CWE-1333)',
  'SEC-19': 'pageSize is not limited (API4:2023, CWE-770)',
  'SEC-14a': 'Failed logins are not written to the security log (A09:2025, CWE-778)',
  'SEC-14b': 'The security log stores the login request with the password (A09:2025, CWE-532)',
  'SEC-15': 'A 500 response reveals the stack trace and the SQL (A10:2025, API8:2023, CWE-209)',
  'SEC-16': 'No CSP or X-Frame-Options, and CORS echoes any Origin with credentials (A02:2025, API8:2023, CWE-942, CWE-1021)',
  'SEC-17': 'The retired /api/v0 still serves any task without an owner check (A01:2025, API9:2023, CWE-862)',
  'SEC-20': 'A card can be moved into a column of another user\'s board (A01:2025, API1:2023, CWE-639)',
  'SEC-21': 'An editor of a shared task can move its card on the owner\'s board (A01:2025, API5:2023, CWE-285)',
  'SEC-22': 'The password reset link is built from the Host header: reset poisoning (A07:2025, API2:2023, CWE-640)',
  'SEC-23': 'The "Shared with me" list sends the owner\'s email (A01:2025, API3:2023, CWE-200)',
  'FN-01': 'Off-by-one page count hides the last page',
  'FN-02': 'Priority is sorted alphabetically',
  'FN-03': 'Overdue is decided by the UTC date, not by the user time zone',
  'FN-04a': 'Completion percent for zero tasks is NaN (sent as null)',
  'FN-04b': 'Completion percent is rounded down (2 of 3 = 66%)',
  'FN-05': 'The 50-task limit can be passed with parallel requests (API6:2023, CWE-362)',
  'FN-06': 'Blocking a user does not end their sessions (A07:2025, CWE-613)',
  'FN-07': 'If-Match is ignored: a stale update silently overwrites (CWE-362)',
  'FN-08': 'The share dialog does not keep focus inside and does not close with Esc (WCAG 2.1.2, 2.4.3)',
  'FN-09': 'Task rows do not wrap: the list scrolls sideways at 375 px',
  'FN-10': 'Search is case-sensitive and ignores tags',
  'FN-11': 'A double click on "Add task" creates two tasks',
  'FN-12': 'Back to the task list resets the half-filled new-task form',
  'FN-13': 'Sorting by due date puts tasks without a date first',
  'FN-14': '"Due in N days" is one day short across the spring DST change',
  'FN-15': 'JPEG avatars lose the EXIF orientation: phone photos lie on their side',
  'FN-16': 'CSV export writes "null" for an empty due date',
  'FN-17': 'The dueTo filter leaves out tasks due on the end date',
  'FN-18': 'The status filter is not kept in the URL',
  'FN-19': 'The tab title cuts an emoji in half (UTF-16 slice)',
  'FN-20': 'A new due date does not clear the Overdue mark until reload',
  'FN-22': 'A card disappears from the board when its move request fails: the optimistic move is not rolled back',
  'FN-23': 'Fast repeated moves of one card are sent at once: the later one fails on a stale version and the last choice is lost',
  'FN-24': 'Two simultaneous moves into one column give two cards the same position (CWE-362)',
  'FN-25': 'The WIP limit is checked for dragging but not for the "Move to" menu',
  'FN-26': 'The WIP limit is enforced only in the browser: the API accepts any move (API6:2023)',
  'FN-27': 'Deleting a column with cards deletes the cards',
  'FN-28': 'Moving a card out of Done leaves the task marked done',
  'FN-29': 'No keyboard alternative to dragging: the "Move" control on a card is not a button (WCAG 2.5.7, 2.1.1)',
  'FN-21': 'Search ignores Unicode normalisation: "café" typed two ways does not match',
  'FN-30': 'A failed change of done in the task list is not rolled back: the task looks done',
  'FN-31': 'A done task with a past date keeps the Overdue mark in the task list',
  'FN-32': 'Less than 24 hours before the due day counts as "today": at 09:00 a task due tomorrow shows "today"',
  'FN-33a': 'Due dates ignore the browser language: always the US format',
  'FN-33b': 'A due date is read as UTC midnight and shown in the local zone: a day early west of UTC',
};

export function parseBugs(value = '') {
  const requested = value
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  // IDs are matched without regard to case (SEC-02a = sec-02A) and stored in catalogue spelling.
  const canonical = new Map(Object.keys(CATALOG).map((id) => [id.toUpperCase(), id]));
  const isAll = (id) => id.toLowerCase() === 'all';
  // Unknown IDs are checked first, so "all,NOPE" fails too (BUG-MODE-6).
  const unknown = requested.filter((id) => !isAll(id) && !canonical.has(id.toUpperCase()));
  if (unknown.length > 0) {
    throw new Error(`Unknown bug ID in BUGS: ${unknown.join(', ')}. Known: ${Object.keys(CATALOG).join(', ')}`);
  }
  if (requested.some(isAll)) return new Set(Object.keys(CATALOG));
  return new Set(requested.map((id) => canonical.get(id.toUpperCase())));
}

export const enabledBugs = parseBugs(process.env.BUGS);

/** True when the planted defect with this ID is switched on. */
export const bug = (id) => enabledBugs.has(id);
