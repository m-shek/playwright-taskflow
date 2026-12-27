// Storage on Node's built-in SQLite (node:sqlite, Node.js 22.5+). No dependencies.
// DB_PATH selects the database file; the default keeps everything in memory.

import { DatabaseSync } from 'node:sqlite';

export const db = new DatabaseSync(process.env.DB_PATH ?? ':memory:');

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id           TEXT PRIMARY KEY,
    username     TEXT NOT NULL,
    email        TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL DEFAULT '',
    role         TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    blocked      INTEGER NOT NULL DEFAULT 0,
    time_zone    TEXT,
    hash         TEXT NOT NULL,
    salt         TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users (lower(username));

  -- One row per live JWT (its jti). Deleting the row revokes the token before it expires.
  CREATE TABLE IF NOT EXISTS user_sessions (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS user_sessions_user ON user_sessions (user_id);

  -- Password reset links: only the SHA-256 of the token is stored.
  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used       INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id         TEXT PRIMARY KEY,
    owner_id   TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    tags       TEXT NOT NULL DEFAULT '[]',
    priority   TEXT NOT NULL DEFAULT 'medium',
    done       INTEGER NOT NULL DEFAULT 0,
    due        TEXT,
    version    INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS tasks_owner ON tasks (owner_id);

  CREATE TABLE IF NOT EXISTS task_shares (
    task_id TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role    TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
    PRIMARY KEY (task_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id         TEXT PRIMARY KEY,
    task_id    TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    author_id  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body       TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS comments_task ON comments (task_id);

  -- FR-16: the file itself is on disk under stored_name; name is the client's, for display only.
  CREATE TABLE IF NOT EXISTS attachments (
    id          TEXT PRIMARY KEY,
    task_id     TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    uploader_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    type        TEXT NOT NULL,
    size        INTEGER NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS attachments_task ON attachments (task_id);

  -- FR-13.3: avatars are small (at most 1 MB) and kept in the database.
  CREATE TABLE IF NOT EXISTS avatars (
    user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    type    TEXT NOT NULL,
    data    BLOB NOT NULL
  );

  -- FR-22.1: security events. No foreign keys: the record outlives what it describes.
  -- FR-22.2: "details" holds only known safe fields, never a password or a token.
  CREATE TABLE IF NOT EXISTS audit_log (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    at       TEXT NOT NULL,
    type     TEXT NOT NULL,
    actor_id TEXT,
    user_id  TEXT,
    email    TEXT,
    ip       TEXT,
    details  TEXT NOT NULL DEFAULT '{}'
  );
  CREATE INDEX IF NOT EXISTS audit_log_type ON audit_log (type);
  CREATE INDEX IF NOT EXISTS audit_log_at ON audit_log (at);

  -- FR-24, FR-25: one personal board per user. Exactly one column has is_done = 1 (FR-24.4).
  CREATE TABLE IF NOT EXISTS board_columns (
    id        TEXT PRIMARY KEY,
    owner_id  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name      TEXT NOT NULL,
    position  INTEGER NOT NULL,
    wip_limit INTEGER,
    is_done   INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS board_columns_owner ON board_columns (owner_id);
`);

// FR-24.2: a task's place on the board. Added to databases created before the board existed;
// such tasks have no place yet and are put on the board the first time it is used (app/board.js).
const taskColumns = new Set(db.prepare('PRAGMA table_info(tasks)').all().map((c) => c.name));
if (!taskColumns.has('column_id')) db.exec('ALTER TABLE tasks ADD COLUMN column_id TEXT REFERENCES board_columns (id)');
if (!taskColumns.has('position')) db.exec('ALTER TABLE tasks ADD COLUMN position INTEGER');
db.exec('CREATE INDEX IF NOT EXISTS tasks_column ON tasks (column_id, position)');

export const rowToUser = (row) =>
  row && {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    blocked: row.blocked === 1,
    timeZone: row.time_zone ?? null,
    hash: row.hash,
    salt: row.salt,
  };

export const rowToTask = (row) =>
  row && {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    tags: JSON.parse(row.tags),
    priority: row.priority,
    done: row.done === 1,
    due: row.due ?? null,
    version: row.version,
    createdAt: row.created_at,
  };
