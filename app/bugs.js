// Planted defects for the bug-hunting demo. See docs/bug-catalog.ru.md.
// Every defect is off by default and is switched on individually:
//   BUGS=SEC-01,FN-02 npm start      or      BUGS=all npm start

export const CATALOG = {
  'SEC-01': 'SQL injection in task search (A05:2025, CWE-89)',
  'SEC-02a': 'A viewer can modify a shared task (A01:2025, API1:2023, CWE-285)',
  'SEC-02b': 'Revoked sharing keeps working from a stale cache (A01:2025, API1:2023, CWE-639)',
  'SEC-05a': 'Comments are rendered as HTML: stored XSS (A05:2025, CWE-79)',
  'SEC-05b': 'The search text is rendered as HTML: reflected XSS (A05:2025, CWE-79)',
  'SEC-12': 'CSV export does not neutralise formulas (A05:2025, CWE-1236)',
  'SEC-03':'Admin endpoints check login but not role (A01:2025, API5:2023, CWE-862)',
  'SEC-04': 'PATCH /api/me accepts the role field (A01:2025, API3:2023, CWE-915)',
  'SEC-06': 'User responses expose password hash and salt (API3:2023, CWE-200)',
  'SEC-19': 'pageSize is not limited (API4:2023, CWE-770)',
  'FN-01': 'Off-by-one page count hides the last page',
  'FN-02': 'Priority is sorted alphabetically',
  'FN-10': 'Search is case-sensitive and ignores tags',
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
