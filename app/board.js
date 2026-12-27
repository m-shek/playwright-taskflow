// Kanban board (requirements 3.0, docs/requirements-v3.md). One personal board per user; the cards
// are the user's tasks. Every function here is synchronous: a change is read, checked and written
// with no await in between, so parallel requests cannot interleave inside it (FR-24.3).

import { randomUUID } from 'node:crypto';
import { bug } from './bugs.js';
import { db, rowToTask } from './db.js';
import { checkLength } from './public/text.js';

export const BOARD_LIMITS = { columns: { min: 2, max: 8 }, nameMax: 30, wip: { min: 1, max: 50 } };
const DEFAULT_COLUMNS = [
  ['To do', 0],
  ['In progress', 0],
  ['Done', 1],
];

/** A refusal with its HTTP status; `field` names the input at fault. */
export class BoardError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/** Runs `fn` in one transaction: a failure in the middle leaves the board as it was. */
function atomically(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const columnsOf = (ownerId) => db.prepare('SELECT * FROM board_columns WHERE owner_id = ? ORDER BY position').all(ownerId);
const cardIds = (columnId) => db.prepare('SELECT id FROM tasks WHERE column_id = ? ORDER BY position, created_at').all(columnId).map((r) => r.id);
const cardCount = (columnId) => db.prepare('SELECT count(*) AS n FROM tasks WHERE column_id = ?').get(columnId).n;
const doneColumn = (columns) => columns.find((c) => c.is_done === 1);
// "The first column" for open tasks is the first one that is not the done column.
const firstOpenColumn = (columns) => columns.find((c) => c.is_done === 0);

/** Writes positions 0, 1, 2… in the given order (FR-24.3). */
function renumber(columnId, ids) {
  const update = db.prepare('UPDATE tasks SET column_id = ?, position = ? WHERE id = ?');
  ids.forEach((id, index) => update.run(columnId, index, id));
}

/**
 * The user's columns, creating the board on first use (FR-24.1). Tasks without a place, such as
 * those saved before the board existed, are put at the end of the done or the first column.
 */
export function ensureBoard(ownerId) {
  let columns = columnsOf(ownerId);
  if (columns.length === 0) {
    const insert = db.prepare('INSERT INTO board_columns (id, owner_id, name, position, is_done) VALUES (?, ?, ?, ?, ?)');
    DEFAULT_COLUMNS.forEach(([name, isDone], index) => insert.run(randomUUID(), ownerId, name, index, isDone));
    columns = columnsOf(ownerId);
  }
  const loose = db.prepare('SELECT id, done FROM tasks WHERE owner_id = ? AND column_id IS NULL ORDER BY created_at, rowid').all(ownerId);
  for (const task of loose) {
    const column = task.done ? doneColumn(columns) : firstOpenColumn(columns);
    db.prepare('UPDATE tasks SET column_id = ?, position = ? WHERE id = ?').run(column.id, cardCount(column.id), task.id);
  }
  return columns;
}

const columnJson = (column) => ({
  id: column.id,
  name: column.name,
  position: column.position,
  wipLimit: column.wip_limit ?? null,
  done: column.is_done === 1,
});

/** GET /api/board: columns in order, each with its cards in order. */
export function readBoard(ownerId) {
  const columns = ensureBoard(ownerId);
  const cards = db.prepare('SELECT * FROM tasks WHERE column_id = ? ORDER BY position, created_at');
  return {
    columns: columns.map((column) => ({
      ...columnJson(column),
      cards: cards.all(column.id).map((row) => ({ ...rowToTask(row), position: row.position })),
    })),
  };
}

/** Refuses a move into a column at its WIP limit (FR-26.3). Moves inside one column are always allowed. */
function checkWip(column, fromColumnId) {
  if (column.id === fromColumnId || column.wip_limit === null) return;
  // [FN-26] The WIP limit is enforced only in the browser: the API accepts any move. Client-side enforcement, API6:2023
  if (bug('FN-26')) return;
  if (cardCount(column.id) >= column.wip_limit)
    throw new BoardError(409, `"${column.name}" is at its limit of ${column.wip_limit} cards. Move a card out first`, 'columnId');
}

/** A new task goes to the end of the first column (FR-24.2); checkRoomForNewTask ran before it was created. */
export function placeNewTask(ownerId, taskId) {
  const column = firstOpenColumn(ensureBoard(ownerId));
  db.prepare('UPDATE tasks SET column_id = ?, position = ? WHERE id = ?').run(column.id, cardCount(column.id), taskId);
}

/** Checks that a new task has room before it is created, so a refused task leaves nothing behind. */
export function checkRoomForNewTask(ownerId) {
  checkWip(firstOpenColumn(ensureBoard(ownerId)), null);
}

/**
 * Where a task goes when its `done` flag changes elsewhere (FR-24.4): the end of the done column or
 * of the first column. Throws BoardError when that column is full. Returns a function that moves it,
 * to be run in the same transaction as the update of the task.
 */
export function prepareDoneChange(task, done) {
  const columns = ensureBoard(task.ownerId);
  const from = db.prepare('SELECT column_id FROM tasks WHERE id = ?').get(task.id).column_id;
  const target = done ? doneColumn(columns) : firstOpenColumn(columns);
  if (target.id === from) return () => {};
  checkWip(target, from);
  return () => {
    renumber(target.id, [...cardIds(target.id), task.id]);
    renumber(from, cardIds(from).filter((id) => id !== task.id));
  };
}

/** After a task is deleted, its column closes the gap (FR-24.3). */
export function closeGap(columnId) {
  if (columnId) renumber(columnId, cardIds(columnId));
}

/** The column with this id on this user's board, or a 404 that does not say whether it exists elsewhere. */
function ownColumn(ownerId, columnId) {
  const column = typeof columnId === 'string' ? db.prepare('SELECT * FROM board_columns WHERE id = ?').get(columnId) : undefined;
  if (!column || column.owner_id !== ownerId) throw new BoardError(404, 'Column not found', 'columnId');
  return column;
}

/** The done flag after a move: the done column and the flag always agree (FR-24.4). */
function doneAfterMove(task, target, from) {
  // [FN-28] Moving a card out of Done leaves the task done: only moving in sets the flag. Stale derived state
  if (bug('FN-28') && target.is_done === 0 && from !== target.id) return task.done ? 1 : 0;
  return target.is_done === 1 ? 1 : 0;
}

/** WIP check for a move; `via` says which control the page used (drag or menu). */
function checkMoveWip(target, from, body) {
  // [FN-25] The limit is checked for moves made by dragging, not for the "Move to" menu. Limit bypassed through a second path
  if (bug('FN-25') && body?.via === 'menu') return;
  checkWip(target, from);
}

/** The column a card is moved into: it must be on the task owner's board (FR-26.2). */
function targetColumn(task, body) {
  // [SEC-20] The column is looked up by id alone, not on the task owner's board. A01:2025, API1:2023, CWE-639
  if (bug('SEC-20') && typeof body?.columnId === 'string') {
    const any = db.prepare('SELECT * FROM board_columns WHERE id = ?').get(body.columnId);
    if (any) return any;
  }
  return ownColumn(task.ownerId, body?.columnId);
}

/**
 * PATCH /api/tasks/:id/position (FR-26.1–26.3): moves the card to `index` in `columnId` and shifts
 * the others. Moving into or out of the done column sets `done` (FR-24.4). Returns the saved task.
 */
export function moveCard(task, body) {
  return atomically(() => {
    ensureBoard(task.ownerId);
    const target = targetColumn(task, body);
    const from = db.prepare('SELECT column_id FROM tasks WHERE id = ?').get(task.id).column_id;
    const others = cardIds(target.id).filter((id) => id !== task.id);
    const index = body?.index;
    if (!Number.isInteger(index) || index < 0 || index > others.length)
      throw new BoardError(422, `index must be a whole number from 0 to ${others.length}`, 'index');
    checkMoveWip(target, from, body);
    others.splice(index, 0, task.id);
    renumber(target.id, others);
    if (from !== target.id) renumber(from, cardIds(from).filter((id) => id !== task.id));
    db.prepare('UPDATE tasks SET done = ?, version = version + 1 WHERE id = ?').run(doneAfterMove(task, target, from), task.id);
    return rowToTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id));
  });
}

/**
 * [FN-24] The defect's version of a move: it reads the target column, yields, then writes the card
 * at the end it saw. Two moves at once both take the same position. Race, CWE-362
 */
export async function moveCardRacy(task, body) {
  ensureBoard(task.ownerId);
  const target = targetColumn(task, body);
  const from = db.prepare('SELECT column_id FROM tasks WHERE id = ?').get(task.id).column_id;
  const position = cardIds(target.id).filter((id) => id !== task.id).length;
  checkMoveWip(target, from, body);
  await new Promise((resolve) => setTimeout(resolve, 50));
  db.prepare('UPDATE tasks SET column_id = ?, position = ?, done = ?, version = version + 1 WHERE id = ?').run(
    target.id, position, doneAfterMove(task, target, from), task.id,
  );
  if (from !== target.id) renumber(from, cardIds(from));
  return rowToTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id));
}

function validName(ownerId, raw, exceptId = null) {
  if (typeof raw !== 'string') throw new BoardError(422, 'Column name is required', 'name');
  const name = raw.trim();
  const length = checkLength(name, { max: BOARD_LIMITS.nameMax });
  if (length === 'blank') throw new BoardError(422, 'Column name is required', 'name');
  if (length === 'long') throw new BoardError(422, `Column name must be at most ${BOARD_LIMITS.nameMax} characters`, 'name');
  const taken = columnsOf(ownerId).some((c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());
  if (taken) throw new BoardError(422, 'A column with this name already exists', 'name');
  return name;
}

function validWip(raw, column) {
  if (raw === null) return null;
  if (!Number.isInteger(raw) || raw < BOARD_LIMITS.wip.min || raw > BOARD_LIMITS.wip.max)
    throw new BoardError(422, `WIP limit must be a whole number from ${BOARD_LIMITS.wip.min} to ${BOARD_LIMITS.wip.max}, or null`, 'wipLimit');
  const count = column ? cardCount(column.id) : 0;
  if (raw < count) throw new BoardError(422, `The column already has ${count} cards: move some out before setting a limit of ${raw}`, 'wipLimit');
  return raw;
}

/** POST /api/board/columns: a new column at the end (FR-25.1, FR-25.2, FR-25.4). */
export function addColumn(ownerId, body) {
  return atomically(() => {
    const columns = ensureBoard(ownerId);
    if (columns.length >= BOARD_LIMITS.columns.max)
      throw new BoardError(422, `A board has at most ${BOARD_LIMITS.columns.max} columns`, 'name');
    const name = validName(ownerId, body?.name);
    const wip = body?.wipLimit === undefined ? null : validWip(body.wipLimit, null);
    const id = randomUUID();
    db.prepare('INSERT INTO board_columns (id, owner_id, name, position, wip_limit, is_done) VALUES (?, ?, ?, ?, ?, 0)').run(
      id, ownerId, name, columns.length, wip,
    );
    return columnJson(db.prepare('SELECT * FROM board_columns WHERE id = ?').get(id));
  });
}

/** PATCH /api/board/columns/:id: name, WIP limit and place among the columns (FR-25.2, FR-25.4). */
export function updateColumn(ownerId, columnId, body) {
  return atomically(() => {
    const columns = ensureBoard(ownerId);
    const column = ownColumn(ownerId, columnId);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new BoardError(422, 'Body must be an object');
    if (body.name !== undefined) db.prepare('UPDATE board_columns SET name = ? WHERE id = ?').run(validName(ownerId, body.name, column.id), column.id);
    if (body.wipLimit !== undefined) db.prepare('UPDATE board_columns SET wip_limit = ? WHERE id = ?').run(validWip(body.wipLimit, column), column.id);
    if (body.position !== undefined) {
      if (!Number.isInteger(body.position) || body.position < 0 || body.position >= columns.length)
        throw new BoardError(422, `position must be a whole number from 0 to ${columns.length - 1}`, 'position');
      const order = columns.map((c) => c.id).filter((id) => id !== column.id);
      order.splice(body.position, 0, column.id);
      const update = db.prepare('UPDATE board_columns SET position = ? WHERE id = ?');
      order.forEach((id, index) => update.run(index, id));
    }
    return columnJson(db.prepare('SELECT * FROM board_columns WHERE id = ?').get(column.id));
  });
}

/** DELETE /api/board/columns/:id: only an empty column that is not the done column (FR-25.3). */
export function deleteColumn(ownerId, columnId) {
  return atomically(() => {
    const columns = ensureBoard(ownerId);
    const column = ownColumn(ownerId, columnId);
    if (column.is_done === 1) throw new BoardError(409, 'The done column cannot be deleted; it can be renamed');
    if (columns.filter((c) => c.is_done === 0).length <= 1)
      throw new BoardError(409, 'A board needs at least one column besides the done column');
    const count = cardCount(column.id);
    // [FN-27] A column with cards is deleted together with its tasks. Data loss
    if (bug('FN-27')) db.prepare('DELETE FROM tasks WHERE column_id = ?').run(column.id);
    else if (count > 0) throw new BoardError(409, `The column has ${count} card${count === 1 ? '' : 's'}: move ${count === 1 ? 'it' : 'them'} to another column first`);
    db.prepare('DELETE FROM board_columns WHERE id = ?').run(column.id);
    const update = db.prepare('UPDATE board_columns SET position = ? WHERE id = ?');
    columns.filter((c) => c.id !== column.id).forEach((c, index) => update.run(index, c.id));
  });
}
