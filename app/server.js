// TaskFlow: a small task tracker used as the system under test.
// Zero runtime dependencies: Node's http, crypto, fs and sqlite modules only.
// Planted defects (app/bugs.js) are off unless BUGS is set.

import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bug, enabledBugs, CATALOG } from './bugs.js';
import { pagePolicy } from './csp.js';
import { db, rowToTask, rowToUser } from './db.js';
import { addColumn, BoardError, checkRoomForNewTask, closeGap, deleteColumn, moveCard, moveCardRacy, placeNewTask, prepareDoneChange, readBoard, updateColumn } from './board.js';
import { checkLength, isBlank } from './public/text.js';
import { isCalendarDate, isOverdue, isTimeZone, todayIn } from './public/dates.js';
import { checkAttachment, contentDisposition, createUploadDir, displayName, BusyError, fetchImage, ImageError, sniff, stripJpegMetadata } from './files.js';

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
// FR-19.5: the site address for links in e-mails. Only its origin is kept; a bad value stops the start.
const APP_URL = process.env.APP_URL ? new URL(process.env.APP_URL).origin : null;
/** The configured site address, otherwise http://localhost:<the real port>. */
const appUrl = () => APP_URL ?? `http://localhost:${server.address().port}`;

export const LIMITS = {
  username: { min: 3, max: 20 },
  displayName: { max: 40 },
  password: { min: 8, max: 64 },
  title: { min: 1, max: 100 },
  tags: { max: 5, tagMax: 20 },
  pageSize: { default: 20, max: 50 },
};
const PRIORITIES = ['low', 'medium', 'high'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SESSION_TTL_S = 8 * 60 * 60; // FR-21.2
const LOGIN_LIMIT = { failures: 5, lockMs: 15 * 60_000 }; // FR-21.1
const RESET_TTL_MS = 30 * 60_000; // FR-19.2
const RESET_MAX_OPEN = 3; // live reset links per account (FR-19.4)
// Password reset e-mails go to an in-memory outbox readable at GET /api/dev/outbox (FR-19.2).
// It exposes reset links, so it exists only when DEV_OUTBOX=1.
const DEV_OUTBOX = process.env.DEV_OUTBOX === '1';
// GET /api/dev/fail raises a database error on purpose, so tests can check what a 500 reveals (FR-22.3).
const DEV_FAULTS = process.env.DEV_FAULTS === '1';

const FREE_PLAN_TASKS = 50; // FR-18.1
const ATTACHMENT_MAX_BYTES = 2_000_000; // FR-16.1
const ATTACHMENTS_PER_TASK = 10;
const AVATAR_MAX_BYTES = 1_000_000; // FR-13.3
// The local test stand serves avatar images from loopback. Only this exact origin is exempt
// from the public-address rule; it is meant for the test stand and never for production.
const AVATAR_TEST_ORIGIN = process.env.AVATAR_TEST_ORIGIN ?? '';
const UPLOAD_DIR = createUploadDir();

// [SEC-10b] Hard-coded JWT signing key: anyone can mint tokens. A04:2025, API2:2023, CWE-321
const JWT_KEY = bug('SEC-10b') ? 'secret' : process.env.JWT_SECRET || randomBytes(32).toString('hex');

// Unicode-aware lower(): SQLite's own lower() only folds ASCII.
db.function('js_lower', { deterministic: true }, (value) => String(value ?? '').toLowerCase());
// FR-11.1: search compares NFC forms, so rows saved before titles were normalised are still found.
db.function('js_fold', { deterministic: true }, (value) => String(value ?? '').normalize('NFC').toLowerCase());

// ---------- helpers ----------

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

function verifyPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}

function publicUser(u) {
  const hasAvatar = db.prepare('SELECT 1 FROM avatars WHERE user_id = ?').get(u.id);
  const out = {
    id: u.id,
    username: u.username,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    timeZone: u.timeZone ?? null,
    avatar: hasAvatar ? `/api/users/${u.id}/avatar` : null,
  };
  // [SEC-06] Excessive data exposure: credentials leak into every user response. API3:2023, CWE-200
  if (bug('SEC-06')) Object.assign(out, { hash: u.hash, salt: u.salt });
  return out;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

const fail = (res, status, message, field) =>
  send(res, status, { error: field ? { message, field } : { message } });

class PayloadTooLargeError extends Error {}

async function readRaw(req, limit) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    // Drain an oversized request without retaining it. Throwing inside this
    // iterator destroys the request stream and can prevent the 413 response.
    if (bytes > limit) chunks.length = 0;
    else chunks.push(chunk);
  }
  if (bytes > limit) throw new PayloadTooLargeError();
  return Buffer.concat(chunks);
}

async function readJson(req) {
  const raw = (await readRaw(req, 100_000)).toString('utf8');
  if (!raw) return {};
  const body = JSON.parse(raw);
  // Valid JSON that is not an object ("text", [], 42) is still a bad request.
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new SyntaxError('Request body must be a JSON object');
  }
  return body;
}

const isUniqueViolation = (err) => /UNIQUE constraint failed/.test(err?.message ?? '');

// ---------- users ----------

const findUserById = (id) => rowToUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
const findUserByEmail = (email) => rowToUser(db.prepare('SELECT * FROM users WHERE email = ?').get(email));
const findUserByUsername = (username) =>
  rowToUser(db.prepare('SELECT * FROM users WHERE js_lower(username) = js_lower(?)').get(username));

function bearerToken(req) {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// ---------- sessions: JWT HS256 (FR-21.2, FR-21.3) ----------

const base64url = (value) => Buffer.from(value).toString('base64url');
const jwtSignature = (input) => createHmac('sha256', JWT_KEY).update(input).digest('base64url');

function signJwt(payload) {
  const input = `${base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64url(JSON.stringify(payload))}`;
  return `${input}.${jwtSignature(input)}`;
}

const decodePart = (part) => {
  try {
    const value = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

/** Claims of a valid, unexpired token, or null. Never throws on malformed input. */
function verifyJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [head, body, signature] = parts;
  const header = decodePart(head);
  const claims = decodePart(body);
  if (!header || !claims) return null;
  // [SEC-10a] alg "none" is trusted: an unsigned token is accepted. A04:2025, API2:2023, CWE-347
  const unsigned = bug('SEC-10a') && String(header.alg).toLowerCase() === 'none';
  if (!unsigned) {
    // Only the algorithm we issue; compare the signature text, since base64url decoding is lenient.
    if (header.alg !== 'HS256') return null;
    const expected = Buffer.from(jwtSignature(`${head}.${body}`));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  }
  if (typeof claims.sub !== 'string' || typeof claims.jti !== 'string') return null;
  if (!Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) return null;
  return claims;
}

function startSession(user) {
  const id = randomUUID();
  db.prepare('INSERT INTO user_sessions (id, user_id, created_at) VALUES (?, ?, ?)').run(id, user.id, new Date().toISOString());
  const iat = Math.floor(Date.now() / 1000);
  return signJwt({ sub: user.id, jti: id, iat, exp: iat + SESSION_TTL_S });
}

/**
 * The signature vouches for "sub"; the session row (jti) only says the session is
 * still alive, so logout, blocking and password changes end it before it expires.
 */
function currentSession(req) {
  const token = bearerToken(req);
  const claims = token && verifyJwt(token);
  if (!claims) return null;
  if (!db.prepare('SELECT 1 FROM user_sessions WHERE id = ?').get(claims.jti)) return null;
  const user = findUserById(claims.sub);
  // [FN-06] Blocking does not end existing sessions. Session state, A07:2025, CWE-613
  return user && (!user.blocked || bug('FN-06')) ? { user, id: claims.jti } : null;
}

// ---------- security log (FR-22.1, FR-22.2) ----------

export const AUDIT_TYPES = [
  'login_succeeded',
  'login_failed',
  'login_locked',
  'logout',
  'password_changed',
  'password_change_failed',
  'password_reset_requested',
  'password_reset',
  'user_blocked',
  'role_granted',
  'admin_access_denied',
];

// FR-22.5: the log keeps 90 days and at most AUDIT_MAX_ROWS rows (100 000 by default), so a flood
// of requests (password resets for made-up e-mails, failed logins) cannot grow it without end.
const AUDIT_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const AUDIT_MAX_ROWS = Math.max(1, Number(process.env.AUDIT_MAX_ROWS) || 100_000);
const AUDIT_AGE_CHECK_MS = 60 * 60 * 1000;
let auditAgeCheckedAt = -Infinity;

/**
 * Writes one security event. Callers pass only known safe fields: never a password, a token
 * or a request body. The e-mail is what the client typed, so it is cut to a sane length.
 */
function audit(type, req, { actorId = null, userId = null, email = null, details = {} } = {}) {
  const now = Date.now();
  const { lastInsertRowid } = db.prepare('INSERT INTO audit_log (at, type, actor_id, user_id, email, ip, details) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    new Date(now).toISOString(),
    type,
    actorId,
    userId,
    email ? email.slice(0, 254) : null,
    req.socket.remoteAddress ?? null,
    JSON.stringify(details),
  );
  // Rows are numbered in order of writing: the cap drops the oldest by number, which is cheap.
  db.prepare('DELETE FROM audit_log WHERE id <= ?').run(Number(lastInsertRowid) - AUDIT_MAX_ROWS);
  // Age is checked at most once an hour; the first write after a start checks at once.
  if (now - auditAgeCheckedAt >= AUDIT_AGE_CHECK_MS) {
    auditAgeCheckedAt = now;
    db.prepare('DELETE FROM audit_log WHERE at < ?').run(new Date(now - AUDIT_RETENTION_MS).toISOString());
  }
}

const auditRow = (row) => ({
  id: row.id,
  at: row.at,
  type: row.type,
  actorId: row.actor_id,
  userId: row.user_id,
  email: row.email,
  ip: row.ip,
  details: JSON.parse(row.details),
});

// ---------- passwords ----------

function passwordError(password) {
  const { min, max } = LIMITS.password;
  return typeof password === 'string' && password.length >= min && password.length <= max
    ? null
    : `Password must be ${min}-${max} characters`;
}

function setPassword(userId, password) {
  const { hash, salt } = hashPassword(password);
  db.prepare('UPDATE users SET hash = ?, salt = ? WHERE id = ?').run(hash, salt, userId);
}

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

// ---------- login throttling (FR-21.1) ----------

/** `${email}\n${ip}` → { count, first, lockedUntil }. In memory: a restart clears it. */
const loginFailures = new Map();
const throttleKey = (email, req) => `${email}\n${req.socket.remoteAddress}`;

function lockedFor(key) {
  const entry = loginFailures.get(key);
  return entry && entry.lockedUntil > Date.now() ? entry.lockedUntil - Date.now() : 0;
}

function recordLoginFailure(key) {
  const now = Date.now();
  let entry = loginFailures.get(key);
  // Failures older than the lock window no longer count.
  if (!entry || now - entry.first >= LOGIN_LIMIT.lockMs) entry = { count: 0, first: now, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= LOGIN_LIMIT.failures) entry.lockedUntil = now + LOGIN_LIMIT.lockMs;
  loginFailures.set(key, entry);
  if (loginFailures.size > 10_000) {
    for (const [k, e] of loginFailures) if (e.lockedUntil < now && now - e.first > LOGIN_LIMIT.lockMs) loginFailures.delete(k);
  }
}

function clearLoginFailures(email) {
  for (const key of loginFailures.keys()) if (key.startsWith(`${email}\n`)) loginFailures.delete(key);
}

// ---------- password reset outbox (FR-19.2) ----------

const outbox = [];

function sendResetMail(user, token, req) {
  const sentAt = Date.now();
  // FR-19.5: an absolute link from APP_URL, never from Host, X-Forwarded-Host or Origin; the token
  // rides in the fragment, so it does not reach server logs or the Referer header.
  // [SEC-22] The link is built from the Host header: an attacker's host gets the victim's token. Password reset poisoning
  const site = bug('SEC-22') ? `http://${req.headers.host}` : appUrl();
  outbox.push({
    to: user.email,
    subject: 'Reset your TaskFlow password',
    link: `${site}/reset.html#token=${token}`,
    sentAt: new Date(sentAt).toISOString(),
    expiresAt: new Date(sentAt + RESET_TTL_MS).toISOString(),
  });
  if (outbox.length > 1000) outbox.shift();
}

// C0 and C1 controls, DEL, and the bidi embeddings, overrides and isolates (U+202A-U+202E,
// U+2066-U+2069, U+061C): in a name they can reorder what others see ("abc‮txt.exe").
const UNSAFE_NAME_CHARS = /[\u0000-\u001f\u007f-\u009f؜‪-‮⁦-⁩]/;

function validateUsername(value) {
  const username = typeof value === 'string' ? value.trim() : '';
  const { min, max } = LIMITS.username;
  // R-01, R-02: invisible names are blank; length counts visible characters.
  if (checkLength(username, { min, max }))
    return { error: [`Username must be ${min}-${max} characters`, 'username'] };
  if (UNSAFE_NAME_CHARS.test(username))
    return { error: ['Username must not contain control or text-direction characters', 'username'] };
  return { value: username };
}

// ---------- tasks ----------

function validateTaskInput(body, { partial }) {
  const out = {};
  if (!partial || body.title !== undefined) {
    // FR-11.1: text is stored in NFC, so "é" typed as e + U+0301 and as one code point match in search.
    // [FN-21] No Unicode normalisation: the same word in NFD and NFC is two different strings. Unicode
    const raw = typeof body.title === 'string' ? body.title.trim() : '';
    const title = bug('FN-21') ? raw : raw.normalize('NFC');
    const problem = checkLength(title, LIMITS.title);
    if (problem === 'blank' || problem === 'short') return { error: ['Title is required', 'title'] };
    if (problem === 'long') return { error: [`Title must be at most ${LIMITS.title.max} characters`, 'title'] };
    out.title = title;
  }
  if (!partial || body.tags !== undefined) {
    const tags = body.tags ?? [];
    if (!Array.isArray(tags) || tags.some((t) => typeof t !== 'string'))
      return { error: ['Tags must be a list of strings', 'tags'] };
    // Invisible tags are dropped like empty ones (R-01).
    // [SEC-18] Spaces are trimmed with /^\s+|\s+$/ before the length check: a tag with a long run of spaces inside
    // takes quadratic time and blocks the server for everyone. A06:2025, API4:2023, CWE-1333
    const trim = (t) => (bug('SEC-18') ? t.replace(/^\s+|\s+$/g, '') : t.trim());
    const clean = tags.map((t) => trim(bug('FN-21') ? t : t.normalize('NFC')).toLowerCase()).filter((t) => !isBlank(t));
    if (clean.length > LIMITS.tags.max)
      return { error: [`At most ${LIMITS.tags.max} tags are allowed`, 'tags'] };
    if (clean.some((t) => checkLength(t, { max: LIMITS.tags.tagMax }) === 'long'))
      return { error: [`Each tag must be at most ${LIMITS.tags.tagMax} characters`, 'tags'] };
    if (new Set(clean).size !== clean.length) return { error: ['Tags must be unique', 'tags'] };
    out.tags = clean;
  }
  if (!partial || body.priority !== undefined) {
    const priority = body.priority ?? 'medium';
    if (!PRIORITIES.includes(priority))
      return { error: [`Priority must be one of: ${PRIORITIES.join(', ')}`, 'priority'] };
    out.priority = priority;
  }
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') return { error: ['Done must be true or false', 'done'] };
    out.done = body.done;
  }
  if (body.due !== undefined) {
    if (body.due !== null && !isCalendarDate(body.due)) return { error: ['Due must be a date in YYYY-MM-DD format, or null', 'due'] };
    out.due = body.due;
  }
  return { value: out };
}

const findTask = (id) => rowToTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));

/**
 * FR-18.3: optimistic locking. If-Match carries the version the client last saw. Sends the refusal
 * and returns true when the request must not go on.
 */
function refusedByIfMatch(req, res, task) {
  const ifMatch = req.headers['if-match'];
  // [FN-07] If-Match is ignored: the last write silently wins. Lost update, CWE-362
  if (ifMatch === undefined || ifMatch === '*' || bug('FN-07')) return false;
  // Entity tags compare as exact strings: "01" is not the tag "1" the server sent.
  const version = /^"(0|[1-9]\d{0,8})"$/.exec(ifMatch);
  if (!version) {
    fail(res, 400, 'If-Match must be a task version such as "3"');
    return true;
  }
  if (Number(version[1]) !== task.version) {
    send(res, 409, { error: { message: 'This task was changed by someone else. Reload it and try again' }, task }, {
      ETag: `"${task.version}"`,
    });
    return true;
  }
  return false;
}

const publicAttachment = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type,
  size: row.size,
  uploaderId: row.uploader_id,
  createdAt: row.created_at,
});

/** Removes a stored attachment file; a file that is already gone is fine. */
async function removeStoredFile(storedName) {
  await unlink(join(UPLOAD_DIR, storedName)).catch(() => {});
}

// ---------- sharing ----------

// Granted access is cached per task and user, as a real app would do to save a
// query per request. Every change to a share must invalidate the entry.
const accessCache = new Map();
const cacheKey = (taskId, userId) => `${taskId}:${userId}`;

function shareRole(taskId, userId) {
  const key = cacheKey(taskId, userId);
  if (accessCache.has(key)) return accessCache.get(key);
  const role = db.prepare('SELECT role FROM task_shares WHERE task_id = ? AND user_id = ?').get(taskId, userId)?.role;
  if (role) accessCache.set(key, role);
  return role ?? null;
}

function forgetTaskAccess(taskId) {
  for (const key of accessCache.keys()) if (key.startsWith(`${taskId}:`)) accessCache.delete(key);
}

/** 'owner', 'editor', 'viewer' or null when the user may not even know the task exists. */
function taskAccess(task, user) {
  if (!task) return null;
  if (task.ownerId === user.id) return 'owner';
  return shareRole(task.id, user.id);
}

// ---------- CSV export ----------

function csvCell(value) {
  let text = String(value);
  // Spreadsheets execute cells that start with these characters as formulas.
  // [SEC-12] CSV injection: the value is exported as is. A05:2025, CWE-1236
  if (!bug('SEC-12') && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseListQuery(params) {
  const intParam = (name, fallback) => {
    const raw = params.get(name);
    if (raw === null) return { value: fallback };
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || !Number.isSafeInteger(Number(raw)))
      return { error: [`${name} must be a positive integer`, name] };
    return { value: Number(raw) };
  };
  const page = intParam('page', 1);
  if (page.error) return page;
  const pageSize = intParam('pageSize', LIMITS.pageSize.default);
  if (pageSize.error) return pageSize;
  // [SEC-19] Unrestricted resource consumption: the upper bound is not enforced. API4:2023, CWE-770
  if ((page.value - 1) * pageSize.value > Number.MAX_SAFE_INTEGER) return { error: ['page is too large', 'page'] };
  if (!bug('SEC-19') && pageSize.value > LIMITS.pageSize.max)
    return { error: [`pageSize must be at most ${LIMITS.pageSize.max}`, 'pageSize'] };

  const sort = params.get('sort') ?? 'created';
  if (!['created', 'due', 'priority'].includes(sort)) return { error: ['sort must be created, due or priority', 'sort'] };
  const order = params.get('order') ?? 'desc';
  if (!['asc', 'desc'].includes(order)) return { error: ['order must be asc or desc', 'order'] };
  const status = params.get('status');
  if (status !== null && !['open', 'done'].includes(status))
    return { error: ['status must be open or done', 'status'] };
  // FR-11.5: dueTo is a calendar date, and the range includes that whole day.
  const dueTo = params.get('dueTo');
  if (dueTo !== null && !isCalendarDate(dueTo)) return { error: ['dueTo must be a date in YYYY-MM-DD format', 'dueTo'] };
  const q = params.get('q') ?? '';

  return {
    value: { page: page.value, pageSize: pageSize.value, sort, order, status, dueTo, q: bug('FN-21') ? q : q.normalize('NFC') },
  };
}

const AUDIT_LIMIT = { default: 50, max: 200 };

/** GET /api/admin/audit?type=&userId=&email=&limit= */
function parseAuditQuery(params) {
  const type = params.get('type');
  if (type !== null && !AUDIT_TYPES.includes(type)) return { error: [`type must be one of: ${AUDIT_TYPES.join(', ')}`, 'type'] };
  const userId = params.get('userId');
  if (userId !== null && !/^[\w-]{1,64}$/.test(userId)) return { error: ['userId must be a user id', 'userId'] };
  const email = params.get('email');
  if (email !== null && (email.length === 0 || email.length > 254)) return { error: ['email must be 1-254 characters', 'email'] };
  const raw = params.get('limit');
  const limit = raw === null ? AUDIT_LIMIT.default : /^\d{1,4}$/.test(raw) ? Number(raw) : NaN;
  if (!(limit >= 1 && limit <= AUDIT_LIMIT.max)) return { error: [`limit must be 1-${AUDIT_LIMIT.max}`, 'limit'] };
  return { value: { type, userId, email: email === null ? null : normalizeEmail(email), limit } };
}

function listTasks(ownerId, query) {
  const where = ['owner_id = ?'];
  const params = [ownerId];
  if (query.status === 'open') where.push('done = 0');
  if (query.status === 'done') where.push('done = 1');
  if (query.dueTo) {
    // [FN-17] The end date is read as midnight at its start: tasks due on that day are left out. Boundary values
    where.push(bug('FN-17') ? 'due < ?' : 'due <= ?');
    params.push(query.dueTo);
  }

  // The search condition goes last so that it is the only part an injection can rewrite.
  if (query.q) {
    // [FN-10] Search is case-sensitive and ignores tags. FR-11.1 partly met
    const needle = bug('FN-10') ? query.q : query.q.toLowerCase();
    // [SEC-01] SQL injection: the search text is pasted into the SQL string. A05:2025, CWE-89
    const term = bug('SEC-01') ? `'${needle}'` : '?';
    if (bug('FN-10')) {
      where.push(`instr(title, ${term}) > 0`);
      if (!bug('SEC-01')) params.push(needle);
    } else {
      // [FN-21] Stored text is compared as is, so the same word in NFD and NFC does not match.
      const [titleExpr, tagExpr] = bug('FN-21') ? ['js_lower(title)', 'value'] : ['js_fold(title)', 'js_fold(value)'];
      where.push(
        `(instr(${titleExpr}, ${term}) > 0 OR EXISTS (SELECT 1 FROM json_each(tasks.tags) WHERE instr(${tagExpr}, ${term}) > 0))`,
      );
      if (!bug('SEC-01')) params.push(needle, needle);
    }
  }

  const dir = query.order === 'asc' ? 'ASC' : 'DESC';
  const priorityRank = "CASE priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END";
  // [FN-02] Priority compared as text: high < low < medium. Comparison logic
  const priorityKey = bug('FN-02') ? 'priority' : priorityRank;
  // rowid breaks ties between equal timestamps: later insert = newer task.
  // Tasks without a due date come last in either direction.
  const orderBy = {
    priority: `${priorityKey} ${dir}, created_at DESC, rowid DESC`,
    // [FN-13] Empty due dates are not placed explicitly: SQLite puts NULL first in ascending order. Empty values
    due: `${bug('FN-13') ? '' : 'due IS NULL, '}due ${dir}, created_at DESC, rowid DESC`,
    created: `created_at ${dir}, rowid ${dir}`,
  }[query.sort];

  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT count(*) AS n FROM tasks WHERE ${whereSql}`).get(...params).n;
  // [FN-01] Off-by-one: the page count drops a trailing partial page. Boundary values
  const pages = bug('FN-01')
    ? Math.floor(total / query.pageSize) || 1
    : Math.max(1, Math.ceil(total / query.pageSize));
  const offset = (query.page - 1) * query.pageSize;

  let tasks = [];
  if (!(bug('FN-01') && query.page > pages)) {
    // FR-10.3: LIMIT and OFFSET are bound too. Inside the SEC-01 branch they are pasted, as code that
    // concatenates SQL would; a bound placeholder after an injected comment would break the injection.
    const paging = bug('SEC-01') ? `LIMIT ${query.pageSize} OFFSET ${offset}` : 'LIMIT ? OFFSET ?';
    const pagingParams = bug('SEC-01') ? [] : [query.pageSize, offset];
    tasks = db
      .prepare(`SELECT * FROM tasks WHERE ${whereSql} ORDER BY ${orderBy} ${paging}`)
      .all(...params, ...pagingParams)
      .map(rowToTask);
  }
  return { tasks, total, page: query.page, pageSize: query.pageSize, pages };
}

// ---------- API ----------

async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method;

  if (method === 'GET' && pathname === '/api/health')
    return send(res, 200, { status: 'ok', bugs: [...enabledBugs] });

  // FR-23.1: the v0 API is retired. Old clients get 410, not a silent 404 or the old behaviour.
  if (isRetiredApi(pathname) && !bug('SEC-17')) return gone(res);

  if (method === 'GET' && pathname === '/api/dev/fail' && DEV_FAULTS) {
    // Fault injection for tests: a query against a missing table, like schema drift after a bad deploy.
    const sql = 'SELECT id, title FROM missing_table WHERE owner_id = ?';
    try {
      db.prepare(sql).get('nobody');
    } catch (err) {
      err.sql = sql; // kept for the server log only
      throw err;
    }
  }

  if (method === 'POST' && pathname === '/api/users') {
    const body = await readJson(req);
    const username = validateUsername(body.username);
    if (username.error) return fail(res, 422, ...username.error);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!EMAIL_RE.test(email)) return fail(res, 422, 'Email is invalid', 'email');
    if (passwordError(password)) return fail(res, 422, passwordError(password), 'password');
    if (findUserByEmail(email)) return fail(res, 409, 'Email is already registered', 'email');
    if (findUserByUsername(username.value)) return fail(res, 409, 'Username is already taken', 'username');

    const hasAdmin = db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
    const role = ADMIN_EMAIL && email === ADMIN_EMAIL && !hasAdmin ? 'admin' : 'user';
    const id = randomUUID();
    const { hash, salt } = hashPassword(password);
    try {
      db.prepare('INSERT INTO users (id, username, email, role, hash, salt) VALUES (?, ?, ?, ?, ?, ?)').run(
        id, username.value, email, role, hash, salt,
      );
    } catch (err) {
      // Two parallel sign-ups with the same email or username: the index decides.
      if (!isUniqueViolation(err)) throw err;
      const field = /email/.test(err.message) ? 'email' : 'username';
      return fail(res, 409, field === 'email' ? 'Email is already registered' : 'Username is already taken', field);
    }
    // FR-12.1 has no role change endpoint: the only way to become admin is ADMIN_EMAIL at sign-up.
    if (role === 'admin') audit('role_granted', req, { userId: id, email, details: { role, reason: 'ADMIN_EMAIL' } });
    return send(res, 201, { user: publicUser(findUserById(id)) });
  }

  if (method === 'POST' && pathname === '/api/login') {
    const body = await readJson(req);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    const key = throttleKey(email, req);
    // [SEC-11a] No limit on login attempts: passwords can be guessed. A07:2025, API4:2023, CWE-307
    const throttled = !bug('SEC-11a');
    // [SEC-14b] The whole login request, password included, is copied into the security log. A09:2025, CWE-532
    const loginDetails = (details) => (bug('SEC-14b') ? { ...details, request: body } : details);
    // [SEC-14a] Failed logins are not logged: password guessing leaves no trace. A09:2025, CWE-778
    const auditFailure = (user, reason) => {
      if (!bug('SEC-14a')) audit('login_failed', req, { userId: user?.id ?? null, email, details: loginDetails({ reason }) });
    };
    // A locked pair is refused before the password is checked, so a correct guess reveals nothing.
    const wait = throttled ? lockedFor(key) : 0;
    if (wait > 0) {
      audit('login_locked', req, { email, details: loginDetails({}) });
      return send(res, 429, { error: { message: 'Too many failed attempts. Try again later' } }, {
        'Retry-After': String(Math.ceil(wait / 1000)),
      });
    }
    const user = findUserByEmail(email);
    if (!user || !verifyPassword(password, user)) {
      if (throttled) recordLoginFailure(key);
      auditFailure(user, user ? 'wrong_password' : 'unknown_email');
      return fail(res, 401, 'Invalid email or password');
    }
    if (user.blocked) {
      auditFailure(user, 'blocked');
      return fail(res, 403, 'Account is blocked');
    }
    loginFailures.delete(key);
    audit('login_succeeded', req, { userId: user.id, email, details: loginDetails({}) });
    return send(res, 200, { token: startSession(user), user: publicUser(user) });
  }

  if (method === 'POST' && pathname === '/api/password-reset') {
    const body = await readJson(req);
    const email = normalizeEmail(body.email);
    if (!EMAIL_RE.test(email)) return fail(res, 422, 'Email is invalid', 'email');
    const user = findUserByEmail(email);
    audit('password_reset_requested', req, { userId: user?.id ?? null, email, details: { known: Boolean(user) } });
    if (user) {
      const now = Date.now();
      // Used and expired links can never work again: drop them, so repeated requests do not
      // pile up rows. SEC-10c keeps them, because that defect still accepts old links.
      if (!bug('SEC-10c')) db.prepare('DELETE FROM password_resets WHERE used = 1 OR expires_at <= ?').run(now);
      // At most RESET_MAX_OPEN live links per account: an anonymous caller cannot flood one
      // mailbox or the database. Over the cap nothing is sent, and the answer stays the same 202.
      const open = db.prepare('SELECT COUNT(*) AS n FROM password_resets WHERE user_id = ? AND used = 0 AND expires_at > ?').get(user.id, now).n;
      if (open < RESET_MAX_OPEN) {
        const token = randomBytes(32).toString('base64url');
        // Only a hash is stored: a database leak does not hand out working links.
        db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
          sha256(token), user.id, now + RESET_TTL_MS,
        );
        sendResetMail(user, token, req);
      }
    } else if (bug('SEC-11b')) {
      // [SEC-11b] User enumeration: unknown e-mails get a different answer. A07:2025, API2:2023, CWE-204
      return fail(res, 404, 'No account with this email', 'email');
    }
    // FR-19.1: the same answer whether or not the account exists.
    return send(res, 202, { message: 'If an account exists for this email, a reset link has been sent' });
  }

  if (method === 'POST' && pathname === '/api/password-reset/confirm') {
    const body = await readJson(req);
    const tokenHash = typeof body.token === 'string' && body.token ? sha256(body.token) : null;
    const row = tokenHash && db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(tokenHash);
    // [SEC-10c] The reset token is reusable and never expires. A07:2025, API2:2023, CWE-640
    const lax = bug('SEC-10c');
    const invalid = () => fail(res, 400, 'This reset link is invalid or has expired', 'token');
    if (!row || (!lax && (row.used === 1 || row.expires_at <= Date.now()))) return invalid();
    // Validate before using the token up, so a typo does not burn the link.
    if (passwordError(body.password)) return fail(res, 422, passwordError(body.password), 'password');
    if (!lax) {
      const used = db
        .prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ? AND used = 0 AND expires_at > ?')
        .run(tokenHash, Date.now());
      if (used.changes === 0) return invalid();
      // Older links for the same account stop working too.
      db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ?').run(row.user_id);
    }
    setPassword(row.user_id, body.password);
    // Whoever knew the old password is signed out everywhere, and the login lock is lifted.
    db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(row.user_id);
    clearLoginFailures(findUserById(row.user_id).email);
    audit('password_reset', req, { userId: row.user_id });
    return send(res, 204);
  }

  if (method === 'GET' && pathname === '/api/dev/outbox' && DEV_OUTBOX) {
    const to = normalizeEmail(url.searchParams.get('to'));
    const messages = outbox.filter((m) => !to || m.to === to).reverse();
    return send(res, 200, { messages });
  }

  // Everything below requires authentication.
  let session = currentSession(req);
  let user = session?.user;
  if (!user) return fail(res, 401, 'Authentication required');

  // Read the body before taking authorization/task snapshots. While a body is
  // arriving, another request may revoke access, block a user or delete a task.
  const needsBody = (method === 'PATCH' && (pathname === '/api/me' || /^\/api\/tasks\/[\w-]+(\/position)?$/.test(pathname) || /^\/api\/board\/columns\/[\w-]+$/.test(pathname))) ||
    (method === 'POST' && pathname === '/api/board/columns') ||
    (method === 'PUT' && pathname === '/api/me/avatar') ||
    (method === 'POST' &&
      (pathname === '/api/tasks' || pathname === '/api/me/password' || /^\/api\/tasks\/[\w-]+\/(shares|comments)$/.test(pathname)));
  const body = needsBody ? await readJson(req) : undefined;
  if (needsBody) {
    session = currentSession(req);
    user = session?.user;
    if (!user) return fail(res, 401, 'Authentication required');
  }

  if (method === 'POST' && pathname === '/api/logout') {
    db.prepare('DELETE FROM user_sessions WHERE id = ?').run(session.id);
    audit('logout', req, { userId: user.id });
    return send(res, 204);
  }

  if (method === 'POST' && pathname === '/api/me/password') {
    const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    if (!verifyPassword(current, user)) {
      // A stolen session guessing the password is worth a record.
      audit('password_change_failed', req, { userId: user.id });
      return fail(res, 403, 'Current password is incorrect', 'currentPassword');
    }
    if (passwordError(body.newPassword)) return fail(res, 422, passwordError(body.newPassword), 'newPassword');
    setPassword(user.id, body.newPassword);
    // FR-13.2: every other session ends; the one that made the change stays signed in.
    // [SEC-10d] Changing the password leaves other sessions alive. A07:2025, API2:2023, CWE-613
    const ended = bug('SEC-10d') ? 0 : db.prepare('DELETE FROM user_sessions WHERE user_id = ? AND id <> ?').run(user.id, session.id).changes;
    audit('password_changed', req, { userId: user.id, details: { sessionsEnded: Number(ended) } });
    return send(res, 204);
  }

  // [SEC-17] The retired v0 API still answers, and it never checks the owner. A01:2025, API9:2023, CWE-862
  const legacy = pathname.match(/^\/api\/v0\/tasks\/([\w-]+)$/);
  if (method === 'GET' && legacy && bug('SEC-17')) {
    const task = findTask(legacy[1]);
    return task ? send(res, 200, { task }) : fail(res, 404, 'Task not found');
  }
  if (isRetiredApi(pathname)) return gone(res);

  if (pathname === '/api/me') {
    if (method === 'GET') return send(res, 200, { user: publicUser(user) });
    if (method === 'PATCH') {
      const changes = {};
      if (body.username !== undefined) {
        const username = validateUsername(body.username);
        if (username.error) return fail(res, 422, ...username.error);
        const owner = findUserByUsername(username.value);
        if (owner && owner.id !== user.id) return fail(res, 409, 'Username is already taken', 'username');
        changes.username = username.value;
      }
      if (body.displayName !== undefined) {
        if (typeof body.displayName !== 'string') return fail(res, 422, 'Display name must be text', 'displayName');
        const displayName = body.displayName.trim();
        if (checkLength(displayName, { min: 0, max: LIMITS.displayName.max }) === 'long')
          return fail(res, 422, `Display name must be at most ${LIMITS.displayName.max} characters`, 'displayName');
        if (UNSAFE_NAME_CHARS.test(displayName))
          return fail(res, 422, 'Display name must not contain control or text-direction characters', 'displayName');
        changes.display_name = displayName;
      }
      if (body.timeZone !== undefined) {
        if (body.timeZone !== null && !isTimeZone(body.timeZone))
          return fail(res, 422, 'Time zone must be an IANA name such as Europe/Berlin, or null', 'timeZone');
        changes.time_zone = body.timeZone;
      }
      // [SEC-04] Mass assignment: the role field from the request is trusted. A01:2025, API3:2023, CWE-915
      if (bug('SEC-04') && ['user', 'admin'].includes(body.role)) changes.role = body.role;
      // Every other field is ignored on purpose (FR-13.1).
      const columns = Object.keys(changes);
      if (columns.length > 0) {
        try {
          db.prepare(`UPDATE users SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(
            ...Object.values(changes), user.id,
          );
        } catch (err) {
          if (!isUniqueViolation(err)) throw err;
          return fail(res, 409, 'Username is already taken', 'username');
        }
      }
      return send(res, 200, { user: publicUser(findUserById(user.id)) });
    }
  }

  if (pathname === '/api/me/avatar') {
    if (method === 'PUT') {
      let image;
      try {
        // [SEC-07a] SSRF: the server fetches any address, including loopback and cloud metadata. A01:2025, API7:2023, CWE-918
        image = await fetchImage(body.url, {
          checkAddress: !bug('SEC-07a'),
          trustedOrigin: AVATAR_TEST_ORIGIN,
          maxBytes: AVATAR_MAX_BYTES,
        });
      } catch (err) {
        if (err instanceof ImageError) return fail(res, 422, err.message, 'url');
        if (err instanceof BusyError) {
          res.setHeader('Retry-After', '5');
          return fail(res, 503, err.message, 'url');
        }
        throw err;
      }
      // [SEC-07b] The type is taken from the remote Content-Type header instead of the bytes. A08:2025, API10:2023, CWE-345
      const declared = image.contentType.split(';')[0].trim().toLowerCase();
      const type = bug('SEC-07b') ? declared : sniff(image.data);
      if (type !== 'image/png' && type !== 'image/jpeg') return fail(res, 422, 'Avatar must be a PNG or JPEG image', 'url');
      // FR-13.4: the image is stored byte for byte, so a phone photo keeps its EXIF orientation.
      // [FN-15] Metadata is stripped together with the Orientation tag: phone photos lie on their side. Image metadata
      if (bug('FN-15') && type === 'image/jpeg') image.data = stripJpegMetadata(image.data);
      // The download took time: the session may have ended meanwhile (see R-10).
      session = currentSession(req);
      user = session?.user;
      if (!user) return fail(res, 401, 'Authentication required');
      db.prepare('INSERT INTO avatars (user_id, type, data) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET type = excluded.type, data = excluded.data')
        .run(user.id, type, image.data);
      return send(res, 200, { user: publicUser(user) });
    }
    if (method === 'DELETE') {
      db.prepare('DELETE FROM avatars WHERE user_id = ?').run(user.id);
      return send(res, 204);
    }
  }

  const avatarRoute = pathname.match(/^\/api\/users\/([\w-]+)\/avatar$/);
  if (method === 'GET' && avatarRoute) {
    const avatar = db.prepare('SELECT type, data FROM avatars WHERE user_id = ?').get(avatarRoute[1]);
    if (!avatar) return fail(res, 404, 'No avatar');
    res.writeHead(200, {
      'Content-Type': avatar.type,
      'Content-Length': avatar.data.length,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-cache',
    });
    return res.end(Buffer.from(avatar.data));
  }

  if (pathname.startsWith('/api/admin/')) {
    // [SEC-03] Broken function level authorization: being logged in is enough. A01:2025, API5:2023, CWE-862
    if (!bug('SEC-03') && user.role !== 'admin') {
      audit('admin_access_denied', req, { userId: user.id, details: { method, path: pathname.slice(0, 200) } });
      return fail(res, 403, 'Admin role required');
    }

    if (method === 'GET' && pathname === '/api/admin/audit') {
      const query = parseAuditQuery(url.searchParams);
      if (query.error) return fail(res, 422, ...query.error);
      const { type, userId, email, limit } = query.value;
      const rows = db
        .prepare(
          `SELECT * FROM audit_log
           WHERE (?1 IS NULL OR type = ?1) AND (?2 IS NULL OR user_id = ?2 OR actor_id = ?2) AND (?3 IS NULL OR email = ?3)
           ORDER BY id DESC LIMIT ?4`,
        )
        .all(type, userId, email, limit);
      return send(res, 200, { events: rows.map(auditRow) });
    }

    if (method === 'GET' && pathname === '/api/admin/users') {
      const rows = db
        .prepare('SELECT u.*, (SELECT count(*) FROM tasks t WHERE t.owner_id = u.id) AS task_count FROM users u ORDER BY u.rowid')
        .all();
      const users = rows.map((row) => ({
        ...publicUser(rowToUser(row)),
        blocked: row.blocked === 1,
        taskCount: row.task_count,
      }));
      return send(res, 200, { users });
    }

    const block = pathname.match(/^\/api\/admin\/users\/([\w-]+)\/block$/);
    if (method === 'POST' && block) {
      const target = findUserById(block[1]);
      if (!target) return fail(res, 404, 'User not found');
      if (target.id === user.id) return fail(res, 422, 'You cannot block yourself');
      db.prepare('UPDATE users SET blocked = 1 WHERE id = ?').run(target.id);
      if (!bug('FN-06')) db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(target.id);
      audit('user_blocked', req, { actorId: user.id, userId: target.id, email: target.email });
      return send(res, 204);
    }
  }

  if (pathname === '/api/tasks') {
    if (method === 'GET') {
      const query = parseListQuery(url.searchParams);
      if (query.error) return fail(res, 422, ...query.error);
      return send(res, 200, listTasks(user.id, query.value));
    }
    if (method === 'POST') {
      const result = validateTaskInput(body, { partial: false });
      if (result.error) return fail(res, 422, ...result.error);
      const owned = () => db.prepare('SELECT count(*) AS n FROM tasks WHERE owner_id = ?').get(user.id).n;
      if (owned() >= FREE_PLAN_TASKS)
        return fail(res, 403, `The free plan allows up to ${FREE_PLAN_TASKS} tasks. Delete a task to add a new one`);
      // The check and the INSERT run with no await in between, so parallel requests cannot both
      // take the last free slot (FR-18.2).
      // [FN-05] Check-then-act across an await: a slow plan lookup lets parallel requests pass. Race, API6:2023, CWE-362
      if (bug('FN-05')) await new Promise((resolve) => setTimeout(resolve, 50));
      // FR-26.3: the first column must have room for the new card.
      try {
        checkRoomForNewTask(user.id);
      } catch (err) {
        if (err instanceof BoardError) return fail(res, err.status, err.message);
        throw err;
      }
      const id = randomUUID();
      const { title, tags, priority, due = null } = result.value;
      db.prepare(
        'INSERT INTO tasks (id, owner_id, title, tags, priority, done, due, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      ).run(id, user.id, title, JSON.stringify(tags), priority, due, new Date().toISOString());
      placeNewTask(user.id, id);
      return send(res, 201, { task: findTask(id) });
    }
  }

  if (method === 'GET' && pathname === '/api/tasks/export.csv') {
    const tasks = db
      .prepare('SELECT * FROM tasks WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC')
      .all(user.id)
      .map(rowToTask);
    const lines = [
      'id,title,tags,priority,done,due,createdAt',
      // [FN-16] A task without a due date is exported as the word "null" instead of an empty cell. Empty values
      ...tasks.map((t) =>
        [t.id, t.title, t.tags.join(';'), t.priority, t.done, bug('FN-16') ? t.due : (t.due ?? ''), t.createdAt].map(csvCell).join(','),
      ),
    ];
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="tasks.csv"',
      // Private data: no copy stays in a browser or proxy cache after logout.
      'Cache-Control': 'private, no-store',
    });
    // The BOM makes Excel read UTF-8 (Cyrillic titles) correctly.
    return res.end(`﻿${lines.join('\r\n')}\r\n`);
  }

  if (method === 'GET' && pathname === '/api/shared-tasks') {
    const rows = db
      .prepare(
        `SELECT t.*, s.role AS access, u.username AS owner_username, u.email AS owner_email
           FROM task_shares s
           JOIN tasks t ON t.id = s.task_id
           JOIN users u ON u.id = t.owner_id
          WHERE s.user_id = ?
          ORDER BY t.created_at DESC, t.rowid DESC`,
      )
      .all(user.id);
    // FR-14.5: another user is described by id and username only.
    // [SEC-23] The owner's email is sent to everyone the task is shared with. Excessive data exposure
    const tasks = rows.map((row) => ({
      ...rowToTask(row),
      access: row.access,
      owner: bug('SEC-23') ? { username: row.owner_username, email: row.owner_email } : { username: row.owner_username },
    }));
    return send(res, 200, { tasks });
  }

  const sharesRoute = pathname.match(/^\/api\/tasks\/([\w-]+)\/shares(?:\/([\w-]+))?$/);
  if (sharesRoute) {
    const task = findTask(sharesRoute[1]);
    const access = taskAccess(task, user);
    if (!access) return fail(res, 404, 'Task not found');
    if (access !== 'owner') return fail(res, 403, 'Only the owner can manage sharing');
    const targetId = sharesRoute[2];

    if (method === 'GET' && !targetId) {
      const shares = db
        .prepare(
          `SELECT s.user_id AS userId, u.username, s.role
             FROM task_shares s JOIN users u ON u.id = s.user_id
            WHERE s.task_id = ? ORDER BY lower(u.username)`,
        )
        .all(task.id)
        .map((row) => ({ ...row }));
      return send(res, 200, { shares });
    }
    if (method === 'POST' && !targetId) {
      if (!['viewer', 'editor'].includes(body.role)) return fail(res, 422, 'Role must be viewer or editor', 'role');
      const target = typeof body.username === 'string' && findUserByUsername(body.username.trim());
      if (!target) return fail(res, 404, 'User not found', 'username');
      if (target.id === user.id) return fail(res, 422, 'You already own this task', 'username');
      const existed = db.prepare('SELECT 1 FROM task_shares WHERE task_id = ? AND user_id = ?').get(task.id, target.id);
      db.prepare(
        `INSERT INTO task_shares (task_id, user_id, role) VALUES (?, ?, ?)
         ON CONFLICT (task_id, user_id) DO UPDATE SET role = excluded.role`,
      ).run(task.id, target.id, body.role);
      accessCache.delete(cacheKey(task.id, target.id));
      return send(res, existed ? 200 : 201, { share: { userId: target.id, username: target.username, role: body.role } });
    }
    if (method === 'DELETE' && targetId) {
      const removed = db.prepare('DELETE FROM task_shares WHERE task_id = ? AND user_id = ?').run(task.id, targetId);
      if (removed.changes === 0) return fail(res, 404, 'Share not found');
      // [SEC-02b] Stale authorization: the cached grant outlives the revoked share. A01:2025, API1:2023, CWE-639
      if (!bug('SEC-02b')) accessCache.delete(cacheKey(task.id, targetId));
      return send(res, 204);
    }
    return fail(res, 404, 'Not found');
  }

  const commentsRoute = pathname.match(/^\/api\/tasks\/([\w-]+)\/comments(?:\/([\w-]+))?$/);
  if (commentsRoute) {
    const task = findTask(commentsRoute[1]);
    const access = taskAccess(task, user);
    if (!access) return fail(res, 404, 'Task not found');
    const commentId = commentsRoute[2];

    if (method === 'GET' && !commentId) {
      const comments = db
        .prepare(
          `SELECT c.id, c.body, c.created_at, u.id AS author_id, u.username
             FROM comments c JOIN users u ON u.id = c.author_id
            WHERE c.task_id = ? ORDER BY c.created_at, c.rowid`,
        )
        .all(task.id)
        .map((row) => ({
          id: row.id,
          body: row.body,
          createdAt: row.created_at,
          author: { id: row.author_id, username: row.username },
        }));
      return send(res, 200, { comments });
    }
    if (method === 'POST' && !commentId) {
      const text = typeof body.body === 'string' ? body.body.trim() : '';
      if (checkLength(text, { max: 1000 }))
        return fail(res, 422, 'Comment must be 1-1000 characters', 'body');
      const comment = { id: randomUUID(), body: text, createdAt: new Date().toISOString() };
      db.prepare('INSERT INTO comments (id, task_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)').run(
        comment.id, task.id, user.id, comment.body, comment.createdAt,
      );
      return send(res, 201, { comment: { ...comment, author: { id: user.id, username: user.username } } });
    }
    if (method === 'DELETE' && commentId) {
      const comment = db.prepare('SELECT * FROM comments WHERE id = ? AND task_id = ?').get(commentId, task.id);
      if (!comment) return fail(res, 404, 'Comment not found');
      if (comment.author_id !== user.id && access !== 'owner')
        return fail(res, 403, 'Only the author or the task owner can delete a comment');
      db.prepare('DELETE FROM comments WHERE id = ?').run(comment.id);
      return send(res, 204);
    }
    return fail(res, 404, 'Not found');
  }

  if (method === 'GET' && pathname === '/api/stats') {
    // "Today" depends on where the user is: the profile setting, then the timeZone parameter
    // (the browser's zone, the default when the profile has none), then UTC (FR-17.2).
    const requested = url.searchParams.get('timeZone');
    if (requested !== null && !isTimeZone(requested))
      return fail(res, 422, 'timeZone must be an IANA name such as Europe/Berlin', 'timeZone');
    const timeZone = user.timeZone ?? requested ?? 'UTC';
    const today = todayIn(timeZone);
    const tasks = db.prepare('SELECT done, due FROM tasks WHERE owner_id = ?').all(user.id).map((row) => ({ done: row.done === 1, due: row.due }));
    const done = tasks.filter((t) => t.done).length;
    const overdue = tasks.filter((t) => isOverdue(t, today)).length;
    // [FN-04a] Division by zero: no tasks gives NaN, sent as null. CWE-369
    // [FN-04b] Rounding down: 2 of 3 shows 66 instead of 67. CWE-682
    const ratio = (done * 100) / tasks.length;
    const round = bug('FN-04b') ? Math.floor : Math.round;
    const percent = tasks.length === 0 && !bug('FN-04a') ? 0 : round(ratio);
    return send(res, 200, { total: tasks.length, done, overdue, percent, today, timeZone, limit: FREE_PLAN_TASKS });
  }

  const attachmentsRoute = pathname.match(/^\/api\/tasks\/([\w-]+)\/attachments(?:\/([\w-]+))?$/);
  if (attachmentsRoute) {
    let task = findTask(attachmentsRoute[1]);
    let access = taskAccess(task, user);
    if (!access) return fail(res, 404, 'Task not found');
    const attachmentId = attachmentsRoute[2];

    if (method === 'GET' && !attachmentId) {
      const attachments = db
        .prepare('SELECT * FROM attachments WHERE task_id = ? ORDER BY created_at, rowid')
        .all(task.id)
        .map(publicAttachment);
      return send(res, 200, { attachments });
    }

    if (method === 'POST' && !attachmentId) {
      if (access === 'viewer') return fail(res, 403, 'You can only view this task');
      let name = null;
      try {
        name = decodeURIComponent(String(req.headers['x-filename'] ?? ''));
      } catch {
        // Broken percent-encoding: reported below as an invalid name.
      }
      if (!name || UNSAFE_NAME_CHARS.test(name) || checkLength(name, { max: 100 }))
        return fail(res, 422, 'File name must be 1-100 characters without control characters', 'name');
      const data = await readRaw(req, ATTACHMENT_MAX_BYTES);
      // Session, access and the per-task limit, read fresh. Called after every await, because
      // meanwhile the session may end, access may be revoked, the task may be deleted or a
      // parallel upload may take the last free slot (see R-10).
      const refusal = () => {
        session = currentSession(req);
        user = session?.user;
        if (!user) return [401, 'Authentication required'];
        task = findTask(task.id);
        access = taskAccess(task, user);
        if (!access) return [404, 'Task not found'];
        if (access === 'viewer') return [403, 'You can only view this task'];
        const count = db.prepare('SELECT count(*) AS n FROM attachments WHERE task_id = ?').get(task.id).n;
        if (count >= ATTACHMENTS_PER_TASK) return [422, `A task can have at most ${ATTACHMENTS_PER_TASK} attachments`, 'file'];
        return null;
      };
      const refusedAfterBody = refusal();
      if (refusedAfterBody) return fail(res, ...refusedAfterBody);

      if (data.length === 0) return fail(res, 422, 'File is empty', 'file');
      // [SEC-08] Unrestricted upload: html and svg are accepted and the content is not checked. A06:2025, CWE-434
      const checked = checkAttachment(name, data, { lax: bug('SEC-08') });
      if (checked.error) return fail(res, 422, checked.error, 'file');

      // FR-16.2: stored under a generated name; the client's name is only shown.
      // [SEC-09] (see download) files are kept per task under the name the client sent.
      const stored = bug('SEC-09') ? `${task.id}/${displayName(name)}` : randomUUID();
      const path = join(UPLOAD_DIR, stored);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
      // Writing took time as well. Nothing awaits between this check and the INSERT, so the
      // two are atomic: no 11th file from parallel uploads, no row for a deleted task.
      const refusedAfterWrite = refusal();
      if (refusedAfterWrite) {
        await removeStoredFile(stored);
        return fail(res, ...refusedAfterWrite);
      }
      const row = { id: randomUUID(), task_id: task.id, uploader_id: user.id, name, stored_name: stored, type: checked.type, size: data.length, created_at: new Date().toISOString() };
      db.prepare(
        'INSERT INTO attachments (id, task_id, uploader_id, name, stored_name, type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(row.id, row.task_id, row.uploader_id, row.name, row.stored_name, row.type, row.size, row.created_at);
      return send(res, 201, { attachment: publicAttachment(row) });
    }

    const row = attachmentId && db.prepare('SELECT * FROM attachments WHERE id = ? AND task_id = ?').get(attachmentId, task.id);
    if (attachmentId && !row) return fail(res, 404, 'Attachment not found');

    if (method === 'GET' && row) {
      // [SEC-09] Path traversal: the file is located by the name the client sent. A01:2025, CWE-22
      const path = bug('SEC-09') ? join(UPLOAD_DIR, task.id, row.name) : join(UPLOAD_DIR, row.stored_name);
      let data;
      try {
        data = await readFile(path);
      } catch {
        return fail(res, 404, 'File not found');
      }
      // FR-16.3: always a download, never rendered by the browser.
      const active = bug('SEC-08');
      // The defect serves the file as a page of the app, without the protective headers.
      if (active) for (const name of ['Content-Security-Policy', 'X-Content-Type-Options']) res.removeHeader(name);
      res.writeHead(200, {
        'Content-Type': row.type,
        'Content-Length': data.length,
        'Content-Disposition': contentDisposition(row.name, { inline: active }),
        // Access can be revoked later; a cached copy would outlive it.
        'Cache-Control': 'private, no-store',
        ...(!active && { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" }),
      });
      return res.end(data);
    }

    if (method === 'DELETE' && row) {
      if (access === 'viewer') return fail(res, 403, 'You can only view this task');
      db.prepare('DELETE FROM attachments WHERE id = ?').run(row.id);
      await removeStoredFile(row.stored_name);
      return send(res, 204);
    }
    return fail(res, 404, 'Not found');
  }

  // ---------- kanban board (requirements 3.0) ----------
  const boardError = (err) => {
    if (err instanceof BoardError) return fail(res, err.status, err.message, err.field);
    throw err;
  };
  if (pathname === '/api/board') {
    if (method === 'GET') return send(res, 200, readBoard(user.id));
    return fail(res, 404, 'Not found');
  }
  if (pathname === '/api/board/columns' && method === 'POST') {
    try {
      return send(res, 201, { column: addColumn(user.id, body) });
    } catch (err) {
      return boardError(err);
    }
  }
  const columnRoute = pathname.match(/^\/api\/board\/columns\/([\w-]+)$/);
  if (columnRoute && (method === 'PATCH' || method === 'DELETE')) {
    try {
      if (method === 'DELETE') {
        deleteColumn(user.id, columnRoute[1]);
        return send(res, 204);
      }
      return send(res, 200, { column: updateColumn(user.id, columnRoute[1], body) });
    } catch (err) {
      return boardError(err);
    }
  }
  const positionRoute = pathname.match(/^\/api\/tasks\/([\w-]+)\/position$/);
  if (positionRoute && method === 'PATCH') {
    const task = findTask(positionRoute[1]);
    const access = taskAccess(task, user);
    if (!access) return fail(res, 404, 'Task not found');
    // FR-26.2: the board is the owner's; people the task is shared with do not arrange it.
    // [SEC-21] An editor of a shared task may move it on the owner's board. A01:2025, API5:2023, CWE-285
    if (access !== 'owner' && !(access === 'editor' && bug('SEC-21'))) return fail(res, 403, 'Only the owner can move cards on the board');
    if (refusedByIfMatch(req, res, task)) return;
    try {
      // [FN-24] The move yields between reading the column and writing the card: parallel moves share a position. Race, CWE-362
      const saved = bug('FN-24') ? await moveCardRacy(task, body) : moveCard(task, body);
      return send(res, 200, { task: saved }, { ETag: `"${saved.version}"` });
    } catch (err) {
      return boardError(err);
    }
  }

  const match = pathname.match(/^\/api\/tasks\/([\w-]+)$/);
  if (match) {
    const task = findTask(match[1]);
    const access = taskAccess(task, user);
    // A task the user has no access to is reported as missing so IDs cannot be probed.
    if (!access) return fail(res, 404, 'Task not found');
    if (method === 'GET') return send(res, 200, { task, access }, { ETag: `"${task.version}"` });
    if (method === 'PATCH') {
      // [SEC-02a] Broken object level authorization: viewers are treated as editors. A01:2025, API1:2023, CWE-285
      if (access === 'viewer' && !bug('SEC-02a')) return fail(res, 403, 'You can only view this task');
      if (refusedByIfMatch(req, res, task)) return;
      const result = validateTaskInput(body, { partial: true });
      if (result.error) return fail(res, 422, ...result.error);
      const next = { ...task, ...result.value };
      // The version changes only when the task does: an empty PATCH is not a new version.
      const changed = ['title', 'priority', 'done', 'due'].some((key) => next[key] !== task[key]) ||
        JSON.stringify(next.tags) !== JSON.stringify(task.tags);
      if (changed) {
        // FR-24.4: a change of `done` moves the card to the done column or back to the first column.
        let moveOnBoard = () => {};
        if (next.done !== task.done) {
          try {
            moveOnBoard = prepareDoneChange(task, next.done);
          } catch (err) {
            if (err instanceof BoardError) return fail(res, err.status, err.message, 'done');
            throw err;
          }
        }
        db.prepare('UPDATE tasks SET title = ?, tags = ?, priority = ?, done = ?, due = ?, version = version + 1 WHERE id = ?').run(
          next.title, JSON.stringify(next.tags), next.priority, next.done ? 1 : 0, next.due, task.id,
        );
        moveOnBoard();
      }
      const saved = findTask(task.id);
      return send(res, 200, { task: saved }, { ETag: `"${saved.version}"` });
    }
    if (method === 'DELETE') {
      if (access !== 'owner') return fail(res, 403, 'Only the owner can delete this task');
      const files = db.prepare('SELECT stored_name FROM attachments WHERE task_id = ?').all(task.id);
      const { column_id: columnId } = db.prepare('SELECT column_id FROM tasks WHERE id = ?').get(task.id);
      db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
      closeGap(columnId);
      await Promise.all(files.map((f) => removeStoredFile(f.stored_name)));
      forgetTaskAccess(task.id);
      return send(res, 204);
    }
  }

  return fail(res, 404, 'Not found');
}

// ---------- static files ----------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

async function serveStatic(res, pathname) {
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  const full = normalize(join(PUBLIC_DIR, file));
  if (!full.startsWith(normalize(PUBLIC_DIR))) return fail(res, 403, 'Forbidden');
  let data;
  try {
    data = await readFile(full);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  const type = MIME[extname(full)] ?? 'application/octet-stream';
  if (type.startsWith('text/html') && res.hasHeader('Content-Security-Policy')) {
    res.setHeader('Content-Security-Policy', pagePolicy(data.toString('utf8')));
  }
  res.writeHead(200, { 'Content-Type': type });
  res.end(data);
}

// ---------- security headers and CORS (FR-22.4) ----------

const CORS_METHODS = 'GET, POST, PUT, PATCH, DELETE';
const CORS_HEADERS = 'Authorization, Content-Type, If-Match, X-Filename';

/** The app's own origin as the browser sees it. Pages and API share it, so CORS is never needed for them. */
const ownOrigin = (req) => `http://${req.headers.host}`;

function securityHeaders(req, res) {
  const origin = req.headers.origin;
  // [SEC-16] Security misconfiguration: no CSP or X-Frame-Options, and CORS echoes any Origin
  // together with credentials, so every site may read the API and frame the pages. A02:2025, API8:2023, CWE-942, CWE-1021
  if (bug('SEC-16')) {
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    return;
  }
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Origin');
  // Only the app's own origin is allowed; any other Origin gets no CORS headers, so the browser
  // keeps the response from the other site's script.
  if (origin && origin === ownOrigin(req)) res.setHeader('Access-Control-Allow-Origin', origin);
}

/** Answers a CORS preflight. The headers above decide whether the origin is allowed. */
function preflight(res) {
  if (res.hasHeader('Access-Control-Allow-Origin')) {
    res.setHeader('Access-Control-Allow-Methods', CORS_METHODS);
    res.setHeader('Access-Control-Allow-Headers', CORS_HEADERS);
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.writeHead(204);
  res.end();
}

// ---------- retired API (FR-23.1) ----------

const isRetiredApi = (pathname) => pathname === '/api/v0' || pathname.startsWith('/api/v0/');
const gone = (res) => fail(res, 410, 'API v0 has been retired. Use /api/tasks');

// ---------- errors (FR-22.3) ----------

/**
 * The client gets a generic message and an id; the details go to the server log under the
 * same id, so a support request can be matched to the cause without exposing it.
 */
function internalError(res, err) {
  const id = randomUUID();
  console.error(`Error ${id}:`, err, err?.sql ? `\nSQL: ${err.sql}` : '');
  if (res.headersSent) return res.destroy();
  // [SEC-15] The 500 response carries the stack trace, the SQL and file paths. A10:2025, API8:2023, CWE-209
  if (bug('SEC-15')) return send(res, 500, { error: { message: String(err?.message), stack: err?.stack, query: err?.sql } });
  send(res, 500, { error: { message: 'Internal server error', id } });
}

const server = createServer(async (req, res) => {
  try {
    securityHeaders(req, res);
    // The Host header is client input: never use it to parse the path (a bad value crashed the server).
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) return preflight(res);
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await serveStatic(res, url.pathname);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) return fail(res, 413, 'Request body is too large');
    if (err instanceof SyntaxError) return fail(res, 400, 'Request body must be valid JSON');
    internalError(res, err);
  }
});

// With planted defects the server only accepts local connections (BUG-MODE-3).
const host = enabledBugs.size > 0 ? '127.0.0.1' : process.env.HOST;
if (enabledBugs.size > 0) {
  console.warn('WARNING: TaskFlow is running with planted defects. Never expose it to a network.');
  for (const id of enabledBugs) console.warn(`  ${id}  ${CATALOG[id]}`);
}
if (!APP_URL) console.warn('WARNING: APP_URL is not set; links in e-mails point to http://localhost:<port>.');
if (DEV_OUTBOX) console.warn('WARNING: DEV_OUTBOX=1 serves password reset links at /api/dev/outbox. Development only.');
if (DEV_FAULTS) console.warn('WARNING: DEV_FAULTS=1 serves /api/dev/fail, which raises an error on purpose. Development only.');
// The real port, so PORT=0 (any free port) still prints a usable address.
server.listen(PORT, host, () => console.log(`TaskFlow running at http://${host ?? 'localhost'}:${server.address().port}`));
