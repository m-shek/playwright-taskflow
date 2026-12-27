// File handling for attachments (FR-16) and avatars (FR-13.3): type checks by content,
// storage under generated names, safe download headers, and fetching an image by URL.

import { mkdirSync, rmSync } from 'node:fs';
import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- storage ----------

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/**
 * Creates the folder for attachment files and returns its path: UPLOAD_DIR, or by default
 * a fresh folder per run under .data/uploads/ (git-ignored). Called once by the server.
 */
export function createUploadDir() {
  if (process.env.UPLOAD_DIR) {
    mkdirSync(process.env.UPLOAD_DIR, { recursive: true });
    return process.env.UPLOAD_DIR;
  }
  const dir = join(ROOT, '.data', 'uploads', `run-${Date.now()}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  // Only the folder this process created is removed, never a configured UPLOAD_DIR.
  // A forced kill (as on Windows) leaves it behind; .data/ can be deleted at any time.
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
  return dir;
}

// ---------- types by content ----------

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The real type of a binary file from its first bytes, or null. */
export function sniff(data) {
  if (data.length >= 8 && data.subarray(0, 8).equals(PNG)) return 'image/png';
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}

/**
 * Removes the APP1–APP15 and comment segments of a JPEG (EXIF, XMP, camera notes).
 * The EXIF Orientation tag lives in APP1 too, so a phone photo loses its rotation.
 * Used only by the planted defect FN-15. Malformed data is returned unchanged.
 */
export function stripJpegMetadata(data) {
  if (sniff(data) !== 'image/jpeg') return data;
  const kept = [data.subarray(0, 2)];
  let pos = 2;
  while (pos + 4 <= data.length && data[pos] === 0xff) {
    const marker = data[pos + 1];
    if (marker === 0xda) break; // start of scan: the image data follows
    const end = pos + 2 + data.readUInt16BE(pos + 2);
    if (end > data.length) return data;
    if (!((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) kept.push(data.subarray(pos, end));
    pos = end;
  }
  return Buffer.concat([...kept, data.subarray(pos)]);
}

function isPlainText(data) {
  if (data.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(data);
    return true;
  } catch {
    return false;
  }
}

const ATTACHMENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
};
// Types the planted SEC-08 defect lets through: they run script when opened inline.
const ACTIVE_TYPES = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', svg: 'image/svg+xml' };

/** Last path segment of a client-supplied name, for display and extension checks. */
export const displayName = (name) => name.split(/[\\/]/).pop() || 'file';
const extension = (name) => {
  const base = displayName(name);
  return base.includes('.') ? base.split('.').pop().toLowerCase() : '';
};

/**
 * { type } for an acceptable attachment, or { error }.
 * `lax` (SEC-08) trusts the extension, admits active content and skips the content check.
 */
export function checkAttachment(name, data, { lax = false } = {}) {
  const ext = extension(name);
  if (lax) {
    const type = ATTACHMENT_TYPES[ext] ?? ACTIVE_TYPES[ext];
    return type ? { type } : { error: 'Allowed file types: png, jpg, pdf, txt' };
  }
  const type = ATTACHMENT_TYPES[ext];
  if (!type) return { error: 'Allowed file types: png, jpg, pdf, txt' };
  const matches = ext === 'txt' ? sniff(data) === null && isPlainText(data) : sniff(data) === type;
  return matches ? { type } : { error: 'File content does not match its type' };
}

/** Content-Disposition with an ASCII fallback and the exact name (RFC 6266, RFC 5987). */
export function contentDisposition(name, { inline = false } = {}) {
  const shown = displayName(name);
  const ascii = shown.replace(/[^\w.\- ]/g, '_');
  const encoded = encodeURIComponent(shown).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

// ---------- fetching an image by URL (FR-13.3) ----------

export class ImageError extends Error {}
/** Too many avatar host lookups at once: the client should retry later (503). */
export class BusyError extends Error {}

// dns.lookup runs on libuv's thread pool (four threads by default), which also serves scrypt and file
// access. A lookup that outlives the request's time budget keeps its thread, so slow hosts could
// otherwise stall sign-ins and uploads. At most two lookups run at once; a slot is freed only when the
// lookup itself ends, not when the request gives up on it. Others wait in a short queue within their
// own time budget; a request that gets no slot in time, or finds the queue full, is told to retry.
export const DNS_MAX_IN_FLIGHT = 2;
export const DNS_MAX_WAITING = 20;
let dnsInFlight = 0;
const dnsWaiting = [];
const busy = () => new BusyError('Too many avatar downloads at once, try again shortly');

function releaseDnsSlot() {
  const next = dnsWaiting.shift();
  if (next) next();
  else dnsInFlight -= 1;
}

async function limitedLookup(host, waitMs) {
  if (dnsInFlight >= DNS_MAX_IN_FLIGHT) {
    if (dnsWaiting.length >= DNS_MAX_WAITING) throw busy();
    await new Promise((resolve, reject) => {
      const grant = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        dnsWaiting.splice(dnsWaiting.indexOf(grant), 1);
        reject(busy());
      }, waitMs);
      dnsWaiting.push(grant);
    });
  } else {
    dnsInFlight += 1;
  }
  // The slot is handed over or released only when the lookup really ends.
  return lookup(host, { all: true, verbatim: true }).finally(releaseDnsSlot);
}

// Loopback, private, link-local (cloud metadata), shared, documentation, multicast and reserved ranges.
// Separate lists: a BlockList also matches IPv4 addresses against IPv6 rules such as
// ::ffff:0:0/96, which would mark every IPv4 address as non-public.
const NON_PUBLIC_V4 = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) NON_PUBLIC_V4.addSubnet(net, prefix, 'ipv4');
const NON_PUBLIC_V6 = new BlockList();
for (const [net, prefix] of [
  // ::/96 (IPv4-compatible, deprecated) also covers :: and ::1.
  ['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64],
  // Transition ranges carry an IPv4 address inside: Teredo (2001::/32) and 6to4 (2002::/16).
  // A relay may deliver them to that embedded address, so they are refused outright.
  ['2001::', 32], ['2001:db8::', 32], ['2002::', 16],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) NON_PUBLIC_V6.addSubnet(net, prefix, 'ipv6');
// IPv4-mapped IPv6 (::ffff:127.0.0.1, ::ffff:7f00:1) is refused outright: it only hides an IPv4 address.
const MAPPED_V4 = new BlockList();
MAPPED_V4.addSubnet('::ffff:0:0', 96, 'ipv6');

export const isPublicAddress = (address) => {
  const family = isIP(address);
  if (family === 4) return !NON_PUBLIC_V4.check(address, 'ipv4');
  if (family === 6) return !MAPPED_V4.check(address, 'ipv6') && !NON_PUBLIC_V6.check(address, 'ipv6');
  return false;
};

/**
 * Downloads an image. With `checkAddress`, every address the host resolves to must be
 * public, and the connection goes to the address that was checked (no DNS rebinding).
 * `trustedOrigin` (the local test stand only) skips the address check for that exact origin.
 * Redirects are never followed. Resolves to { data, contentType }.
 */
export async function fetchImage(rawUrl, { checkAddress, trustedOrigin, maxBytes, timeoutMs = 5000 }) {
  let url;
  try {
    url = new URL(String(rawUrl));
  } catch {
    throw new ImageError('Avatar URL is invalid');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new ImageError('Avatar URL must use http or https');
  if (url.username || url.password) throw new ImageError('Avatar URL must not contain credentials');

  // One budget for the whole call: a slow DNS answer counts against the same five seconds.
  const startedAt = Date.now();
  const timedOut = () => new ImageError('Avatar download timed out');

  let pinned = null;
  if (checkAddress && !(trustedOrigin && url.origin === trustedOrigin)) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    let records;
    let dnsTimer;
    try {
      records = await Promise.race([
        limitedLookup(host, timeoutMs),
        new Promise((_, reject) => { dnsTimer = setTimeout(() => reject(timedOut()), timeoutMs); }),
      ]);
    } catch (err) {
      throw err instanceof ImageError || err instanceof BusyError ? err : new ImageError('Avatar host could not be resolved');
    } finally {
      clearTimeout(dnsTimer);
    }
    if (records.length === 0 || !records.every((r) => isPublicAddress(r.address)))
      throw new ImageError('Avatar URL must point to a public address');
    pinned = records[0];
  }

  const client = url.protocol === 'https:' ? https : http;
  const lookupPinned = (_host, options, callback) =>
    options?.all ? callback(null, [pinned]) : callback(null, pinned.address, pinned.family);

  return new Promise((resolve, reject) => {
    let failure = null;
    const abort = (err) => {
      failure ??= err;
      req.destroy(failure);
    };
    // `timeout` below only limits idle time between packets; this caps the whole download,
    // so a server that drips one byte at a time cannot hold the request open.
    const deadline = setTimeout(() => abort(timedOut()), Math.max(0, timeoutMs - (Date.now() - startedAt)));
    const settle = (fn, value) => {
      clearTimeout(deadline);
      fn(value);
    };
    // A refused answer is not read to the end: its body has no size limit and could stream forever.
    const refuse = (err) => {
      failure ??= err;
      settle(reject, err);
      req.destroy();
    };
    const req = client.get(
      url,
      {
        timeout: timeoutMs,
        headers: { Accept: 'image/png, image/jpeg', 'User-Agent': 'TaskFlow avatar fetcher' },
        ...(pinned && { lookup: lookupPinned }),
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400)
          return refuse(new ImageError('Avatar URL redirects; redirects are not followed'));
        if (res.statusCode !== 200) return refuse(new ImageError(`Avatar URL answered ${res.statusCode}`));
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > maxBytes) abort(new ImageError(`Avatar must be at most ${maxBytes / 1_000_000} MB`));
          else chunks.push(chunk);
        });
        res.on('end', () => settle(resolve, { data: Buffer.concat(chunks), contentType: String(res.headers['content-type'] ?? '') }));
        // Once the response has started, a dropped connection is not reported on `req`:
        // without this the promise never settles and the API request hangs.
        res.on('close', () => {
          if (!res.complete) settle(reject, failure ?? new ImageError('Avatar could not be downloaded'));
        });
      },
    );
    req.on('timeout', () => abort(timedOut()));
    req.on('error', (err) => settle(reject, failure ?? (err instanceof ImageError ? err : new ImageError('Avatar could not be downloaded'))));
  });
}
