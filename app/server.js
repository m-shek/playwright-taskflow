// TaskFlow: a small task tracker used as the system under test.
// Zero runtime dependencies: Node's http, crypto, fs and sqlite modules only.
// Planted defects (app/bugs.js) are off unless BUGS is set.

import { createServer } from 'node:http';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bug, enabledBugs, CATALOG } from './bugs.js';
import { db, rowToTask, rowToUser } from './db.js';
import { checkLength, isBlank } from './public/text.js';

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();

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

// Unicode-aware lower(): SQLite's own lower() only folds ASCII.
db.function('js_lower', { deterministic: true }, (value) => String(value ?? '').toLowerCase());

// ---------- helpers ----------

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

function verifyPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}

function publicUser(u) {
  const out = { id: u.id, username: u.username, email: u.email, displayName: u.displayName, role: u.role };
  // [SEC-06] Excessive data exposure: credentials leak into every user response. API3:2023, CWE-200
  if (bug('SEC-06')) Object.assign(out, { hash: u.hash, salt: u.salt });
  return out;
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

const fail = (res, status, message, field) =>
  send(res, status, { error: field ? { message, field } : { message } });

class PayloadTooLargeError extends Error {}

async function readJson(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    // Drain an oversized request without retaining it. Throwing inside this
    // iterator destroys the request stream and can prevent the 413 response.
    if (bytes > 100_000) chunks.length = 0;
    else chunks.push(chunk);
  }
  if (bytes > 100_000) throw new PayloadTooLargeError();
  const raw = Buffer.concat(chunks).toString('utf8');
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

function currentUser(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const row = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  const user = row && findUserById(row.user_id);
  return user && !user.blocked ? user : null;
}

function validateUsername(value) {
  const username = typeof value === 'string' ? value.trim() : '';
  const { min, max } = LIMITS.username;
  // R-01, R-02: invisible names are blank; length counts visible characters.
  if (checkLength(username, { min, max }))
    return { error: [`Username must be ${min}-${max} characters`, 'username'] };
  return { value: username };
}

// ---------- tasks ----------

function validateTaskInput(body, { partial }) {
  const out = {};
  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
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
    const clean = tags.map((t) => t.trim().toLowerCase()).filter((t) => !isBlank(t));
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
  return { value: out };
}

const findTask = (id) => rowToTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));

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
  if (!['created', 'priority'].includes(sort)) return { error: ['sort must be created or priority', 'sort'] };
  const order = params.get('order') ?? 'desc';
  if (!['asc', 'desc'].includes(order)) return { error: ['order must be asc or desc', 'order'] };
  const status = params.get('status');
  if (status !== null && !['open', 'done'].includes(status))
    return { error: ['status must be open or done', 'status'] };

  return {
    value: { page: page.value, pageSize: pageSize.value, sort, order, status, q: params.get('q') ?? '' },
  };
}

function listTasks(ownerId, query) {
  const where = ['owner_id = ?'];
  const params = [ownerId];
  if (query.status === 'open') where.push('done = 0');
  if (query.status === 'done') where.push('done = 1');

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
      where.push(
        `(instr(js_lower(title), ${term}) > 0 OR EXISTS (SELECT 1 FROM json_each(tasks.tags) WHERE instr(value, ${term}) > 0))`,
      );
      if (!bug('SEC-01')) params.push(needle, needle);
    }
  }

  const dir = query.order === 'asc' ? 'ASC' : 'DESC';
  const priorityRank = "CASE priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END";
  // [FN-02] Priority compared as text: high < low < medium. Comparison logic
  const priorityKey = bug('FN-02') ? 'priority' : priorityRank;
  // rowid breaks ties between equal timestamps: later insert = newer task.
  const orderBy =
    query.sort === 'priority'
      ? `${priorityKey} ${dir}, created_at DESC, rowid DESC`
      : `created_at ${dir}, rowid ${dir}`;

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

  if (method === 'POST' && pathname === '/api/users') {
    const body = await readJson(req);
    const username = validateUsername(body.username);
    if (username.error) return fail(res, 422, ...username.error);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const { password: p } = LIMITS;
    if (!EMAIL_RE.test(email)) return fail(res, 422, 'Email is invalid', 'email');
    if (password.length < p.min || password.length > p.max)
      return fail(res, 422, `Password must be ${p.min}-${p.max} characters`, 'password');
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
    return send(res, 201, { user: publicUser(findUserById(id)) });
  }

  if (method === 'POST' && pathname === '/api/login') {
    const body = await readJson(req);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const user = findUserByEmail(email);
    if (!user || !verifyPassword(password, user)) return fail(res, 401, 'Invalid email or password');
    if (user.blocked) return fail(res, 403, 'Account is blocked');
    const token = randomBytes(24).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);
    return send(res, 200, { token, user: publicUser(user) });
  }

  // Everything below requires authentication.
  let user = currentUser(req);
  if (!user) return fail(res, 401, 'Authentication required');

  // Read the body before taking authorization/task snapshots. While a body is
  // arriving, another request may revoke access, block a user or delete a task.
  const needsBody = (method === 'PATCH' && (pathname === '/api/me' || /^\/api\/tasks\/[\w-]+$/.test(pathname))) ||
    (method === 'POST' && (pathname === '/api/tasks' || /^\/api\/tasks\/[\w-]+\/(shares|comments)$/.test(pathname)));
  const body = needsBody ? await readJson(req) : undefined;
  if (needsBody) {
    user = currentUser(req);
    if (!user) return fail(res, 401, 'Authentication required');
  }

  if (method === 'POST' && pathname === '/api/logout') {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(bearerToken(req));
    return send(res, 204);
  }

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
        changes.display_name = displayName;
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

  if (pathname.startsWith('/api/admin/')) {
    // [SEC-03] Broken function level authorization: being logged in is enough. A01:2025, API5:2023, CWE-862
    if (!bug('SEC-03') && user.role !== 'admin') return fail(res, 403, 'Admin role required');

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
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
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
      const id = randomUUID();
      const { title, tags, priority } = result.value;
      db.prepare(
        'INSERT INTO tasks (id, owner_id, title, tags, priority, done, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
      ).run(id, user.id, title, JSON.stringify(tags), priority, new Date().toISOString());
      return send(res, 201, { task: findTask(id) });
    }
  }

  if (method === 'GET' && pathname === '/api/tasks/export.csv') {
    const tasks = db
      .prepare('SELECT * FROM tasks WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC')
      .all(user.id)
      .map(rowToTask);
    const lines = [
      'id,title,tags,priority,done,createdAt',
      ...tasks.map((t) => [t.id, t.title, t.tags.join(';'), t.priority, t.done, t.createdAt].map(csvCell).join(',')),
    ];
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="tasks.csv"',
    });
    // The BOM makes Excel read UTF-8 (Cyrillic titles) correctly.
    return res.end(`﻿${lines.join('\r\n')}\r\n`);
  }

  if (method === 'GET' && pathname === '/api/shared-tasks') {
    const rows = db
      .prepare(
        `SELECT t.*, s.role AS access, u.username AS owner_username
           FROM task_shares s
           JOIN tasks t ON t.id = s.task_id
           JOIN users u ON u.id = t.owner_id
          WHERE s.user_id = ?
          ORDER BY t.created_at DESC, t.rowid DESC`,
      )
      .all(user.id);
    const tasks = rows.map((row) => ({ ...rowToTask(row), access: row.access, owner: { username: row.owner_username } }));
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

  const match = pathname.match(/^\/api\/tasks\/([\w-]+)$/);
  if (match) {
    const task = findTask(match[1]);
    const access = taskAccess(task, user);
    // A task the user has no access to is reported as missing so IDs cannot be probed.
    if (!access) return fail(res, 404, 'Task not found');
    if (method === 'GET') return send(res, 200, { task, access });
    if (method === 'PATCH') {
      // [SEC-02a] Broken object level authorization: viewers are treated as editors. A01:2025, API1:2023, CWE-285
      if (access === 'viewer' && !bug('SEC-02a')) return fail(res, 403, 'You can only view this task');
      const result = validateTaskInput(body, { partial: true });
      if (result.error) return fail(res, 422, ...result.error);
      const next = { ...task, ...result.value };
      db.prepare('UPDATE tasks SET title = ?, tags = ?, priority = ?, done = ? WHERE id = ?').run(
        next.title, JSON.stringify(next.tags), next.priority, next.done ? 1 : 0, task.id,
      );
      return send(res, 200, { task: findTask(task.id) });
    }
    if (method === 'DELETE') {
      if (access !== 'owner') return fail(res, 403, 'Only the owner can delete this task');
      db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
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
  try {
    const data = await readFile(full);
    res.writeHead(200, { 'Content-Type': MIME[extname(full)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

const server = createServer(async (req, res) => {
  try {
    // The Host header is client input: never use it to parse the path (a bad value crashed the server).
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await serveStatic(res, url.pathname);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) return fail(res, 413, 'Request body is too large');
    if (err instanceof SyntaxError) return fail(res, 400, 'Request body must be valid JSON');
    console.error(err);
    fail(res, 500, 'Internal server error');
  }
});

// With planted defects the server only accepts local connections (BUG-MODE-3).
const host = enabledBugs.size > 0 ? '127.0.0.1' : process.env.HOST;
if (enabledBugs.size > 0) {
  console.warn('WARNING: TaskFlow is running with planted defects. Never expose it to a network.');
  for (const id of enabledBugs) console.warn(`  ${id}  ${CATALOG[id]}`);
}
server.listen(PORT, host, () => console.log(`TaskFlow running at http://${host ?? 'localhost'}:${PORT}`));
