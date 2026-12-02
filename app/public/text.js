// Text rules shared by the server and the browser, so both count the same way
// (findings R-01, R-02, R-08 in docs/findings).

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Visible characters: "é" typed as e + U+0301, a flag or a family emoji count as one. */
export function countChars(text) {
  let count = 0;
  for (const _ of graphemes.segment(text)) count++;
  return count;
}

/** Shortens text to at most max visible characters and adds "…"; never cuts an emoji or an accent in half. */
export function truncateChars(text, max) {
  const parts = Array.from(graphemes.segment(text), (part) => part.segment);
  return parts.length <= max ? text : `${parts.slice(0, max).join('')}…`;
}

/** True when nothing visible is left after removing whitespace and invisible format characters. */
export const isBlank = (text) => text.replace(/[\s\p{Cf}]/gu, '') === '';

/**
 * One visible character may hide thousands of combining marks ("Zalgo" text).
 * A raw length cap of ten code units per allowed character keeps that bounded.
 */
export const MAX_UNITS_PER_CHAR = 10;

/** Checks a trimmed value against a visible-character limit. Returns 'blank', 'short', 'long' or null. */
export function checkLength(text, { min = 1, max }) {
  if (text.length > max * MAX_UNITS_PER_CHAR) return 'long';
  const count = countChars(text);
  if (count > max) return 'long';
  if (isBlank(text)) return min > 0 ? 'blank' : null;
  if (count < min) return 'short';
  return null;
}
