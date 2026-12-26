#!/usr/bin/env node
// Checks the relative links in every Markdown file of the repository: the target file exists, and an
// anchor (#…) names a heading or an <a id> in it, slugged the way GitHub does. Web links are not
// fetched. Run: npm run docs:links (CI runs it too).

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** GitHub's heading anchor: lower case, punctuation dropped, each space a hyphen, repeats get -1, -2… */
function anchorsOf(file) {
  const text = readFileSync(file, 'utf8');
  const anchors = new Set([...text.matchAll(/<a (?:id|name)="([^"]+)"/g)].map((m) => m[1]));
  const seen = new Map();
  for (const [, heading] of stripCode(text).matchAll(/^#{1,6} +(.+?) *#*$/gm)) {
    const base = heading
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M} _-]/gu, '')
      .replace(/ /g, '-');
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    anchors.add(n ? `${base}-${n}` : base);
  }
  return anchors;
}

/** Fenced blocks and inline code are not links. */
const stripCode = (text) => text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');

const files = execFileSync('git', ['ls-files', '*.md'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const cache = new Map();
const problems = [];
let checked = 0;

for (const file of files) {
  const path = join(ROOT, file);
  const text = stripCode(readFileSync(path, 'utf8'));
  for (const [, link] of text.matchAll(/\]\(<?([^)\s>]+)>?(?: "[^"]*")?\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) continue; // https:, mailto: and the like
    checked++;
    const [target, hash] = link.split('#');
    const targetPath = target ? resolve(dirname(path), decodeURIComponent(target)) : path;
    if (!existsSync(targetPath)) {
      problems.push(`${file}: ${link} (no such file)`);
      continue;
    }
    if (!hash || !targetPath.endsWith('.md')) continue;
    if (!cache.has(targetPath)) cache.set(targetPath, anchorsOf(targetPath));
    if (!cache.get(targetPath).has(decodeURIComponent(hash))) {
      problems.push(`${file}: ${link} (no heading #${hash} in ${relative(ROOT, targetPath).replace(/\\/g, '/')})`);
    }
  }
}

if (problems.length) {
  console.error(`Broken links (${problems.length}):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Links OK: ${checked} relative links in ${files.length} Markdown files.`);
