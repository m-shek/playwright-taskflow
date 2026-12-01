import { createHash } from 'node:crypto';

/**
 * FR-22.4: pages may run only their own inline module script (allowed by hash) and files
 * from this origin. Injected markup such as <img onerror> cannot run even if it gets in.
 *
 * R-14: browsers hash the script after HTML newline normalization (CRLF and lone CR become
 * LF), so the server does the same. Otherwise a CRLF checkout blocks every page script.
 */
export function pagePolicy(html) {
  const hashes = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .filter(([, code]) => code.trim())
    .map(([, code]) => code.replace(/\r\n?/g, '\n'))
    .map((code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
