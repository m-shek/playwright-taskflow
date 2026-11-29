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
    hash         TEXT NOT NULL,
    salt         TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users (lower(username));

  CREATE TABLE IF NOT EXISTS sessions (
    token   TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id         TEXT PRIMARY KEY,
    owner_id   TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    tags       TEXT NOT NULL DEFAULT '[]',
    priority   TEXT NOT NULL DEFAULT 'medium',
    done       INTEGER NOT NULL DEFAULT 0,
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
`);

export const rowToUser = (row) =>
  row && {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    blocked: row.blocked === 1,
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
    createdAt: row.created_at,
  };
