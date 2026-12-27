// UI-13: a plain (blocking) script in <head>, so it runs before any form field exists to type into.
// It remembers which session the page is opened for; tasks.html compares the live token with it.
(() => {
  const TOKEN_KEY = 'taskflow.token';
  const DRAFT_KEY = 'taskflow:new-task-draft';
  const token = localStorage.getItem(TOKEN_KEY);
  window.taskflowPageToken = token;

  // The draft is bound to the session by a mark computed at once (FNV-1a, 64 bits), not by the token
  // itself: sessionStorage gets no copy of the token, and no await stands between typing and saving.
  function draftOwner(value) {
    if (!value) return null;
    let hash = 0xcbf29ce484222325n;
    for (const byte of new TextEncoder().encode(value)) hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn;
    return hash.toString(16).padStart(16, '0');
  }
  const owner = draftOwner(token);

  /** Saves the new-task form as this session's draft; false once the stored token is someone else's. */
  function saveDraft(form) {
    if (localStorage.getItem(TOKEN_KEY) !== token) return false;
    if (owner) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ owner, values: Object.fromEntries(new FormData(form)) }));
    return true;
  }
  window.taskflowDraft = { owner, save: saveDraft };

  // Listening on the document catches typing from the first moment, before the page module loads.
  const onEdit = (event) => event.target.form?.id === 'task-form' && saveDraft(event.target.form);
  document.addEventListener('input', onEdit, true);
  document.addEventListener('change', onEdit, true);
})();
