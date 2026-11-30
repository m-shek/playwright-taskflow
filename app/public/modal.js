// UI-11: a modal dialog keeps keyboard focus inside, closes with Esc and gives focus back
// to the control that opened it (WCAG 2.1.2 No Keyboard Trap is about being able to leave:
// Esc and the Cancel button always close the dialog).

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const focusables = (dialog) => [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest('[hidden]'));

/**
 * Wires a <dialog> to the button that opens it. Returns { open, close }.
 * `broken` reproduces FN-08: the dialog opens without being modal, so Tab walks out of it,
 * Esc does nothing and focus is not returned.
 */
export function modal(dialog, opener, { broken = false } = {}) {
  if (!broken) {
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const items = focusables(dialog);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      // Wrap around at both ends; the browser would otherwise move focus to its own toolbar.
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    // Esc fires "cancel" and closes a modal dialog natively; every way of closing returns focus.
    dialog.addEventListener('close', () => opener.focus());
  }
  return {
    open() {
      if (broken) dialog.show();
      else dialog.showModal();
      focusables(dialog)[0]?.focus();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
}
