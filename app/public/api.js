// Thin client for the TaskFlow API. The session token is kept in localStorage.

const TOKEN_KEY = 'taskflow.token';
// UI-13: the new-task draft belongs to one sign-in. Every login and logout gets a new id, kept in
// localStorage so that all tabs see it; a draft saved under another id is never shown.
export const DRAFT_KEY = 'taskflow:new-task-draft';
const LOGIN_ID_KEY = 'taskflow.login-id';

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  /** Changes on every login and logout, in every tab. */
  get loginId() {
    return localStorage.getItem(LOGIN_ID_KEY);
  },
  set token(value) {
    sessionStorage.removeItem(DRAFT_KEY);
    localStorage.setItem(LOGIN_ID_KEY, crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  },
};

export async function api(method, path, body, extraHeaders = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) {
    const error = new Error(data?.error?.message ?? `Request failed: ${res.status}`);
    error.status = res.status;
    error.field = data?.error?.field;
    throw error;
  }
  return data;
}

/** Planted defects switched on in the server; client-side defects read it too. */
export const enabledBugs = fetch('/api/health')
  .then((res) => res.json())
  .then(({ bugs = [] }) => bugs)
  .catch(() => []);

// Bug mode banner (BUG-MODE-3): every page warns when planted defects are on.
enabledBugs
  .then((bugs) => {
    // Marks that the banner decision is made, so tests can check "no banner" without guessing a delay.
    document.documentElement.dataset.bugMode = bugs.length ? bugs.join(',') : 'off';
    if (bugs.length === 0) return;
    const banner = document.createElement('div');
    banner.className = 'bug-banner';
    banner.setAttribute('role', 'status');
    banner.dataset.testid = 'bug-banner';
    banner.textContent = `Bug mode: ${bugs.join(', ')}. Planted defects are switched on; run locally only.`;
    document.body.prepend(banner);
  })
  .catch(() => {});

/**
 * R-09: submit buttons start disabled in the markup and are enabled only after the
 * page script has attached its handlers; otherwise the browser would submit the form
 * natively and put the typed text into the address bar.
 */
export function markReady() {
  for (const button of document.querySelectorAll('[data-enable-when-ready]')) button.disabled = false;
}

export function showError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}
