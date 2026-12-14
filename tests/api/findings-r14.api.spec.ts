import { createHash } from 'node:crypto';
import { test, expect } from '../../playwright-utils/fixtures';
import { pagePolicy } from '../../app/csp.js';

// R-14: the CSP hash of each page's inline script was computed from the raw file bytes.
// Browsers hash the script after HTML newline normalization (CRLF and lone CR become LF).
// A checkout with CRLF line endings (Git for Windows, core.autocrlf=true) produced hashes
// that never matched: every page script was blocked, and the app did not work at all.
// These checks run on any OS, whatever line endings the checkout has.

const browserHash = (code: string) =>
  `'sha256-${createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64')}'`;

for (const { name, newline } of [
  { name: 'CRLF (Windows checkout)', newline: '\r\n' },
  { name: 'lone CR', newline: '\r' },
  { name: 'LF', newline: '\n' },
]) {
  test(`[R-14] the script hash matches what the browser computes, with ${name} line endings`, () => {
    const code = [``, `const answer = 42;`, `console.log(answer);`, ``].join(newline);

    const policy = pagePolicy(`<!doctype html>${newline}<script type="module">${code}</script>${newline}`);

    expect(policy).toContain(`script-src 'self' ${browserHash(code)}`);
  });
}
