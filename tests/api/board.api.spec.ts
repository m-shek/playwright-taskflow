import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, type Board } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// Requirements 3.0 (docs/requirements-v3.md): the kanban board through the API. Every test uses a
// fresh account, so its board starts with the three default columns.

/** Titles per column, in order: the board as a reader sees it. */
const layout = (board: Board) => Object.fromEntries(board.columns.map((c) => [c.name, c.cards.map((card) => card.title)]));
const positions = (board: Board) => board.columns.map((c) => c.cards.map((card) => card.position));

test.describe('Board model (FR-24)', () => {
  test('a new board has To do, In progress and Done; only Done is the done column', { tag: '@FR-24.1' }, async ({ freshUser: { api } }) => {
    const board = await api.board();
    expect(board.columns.map((c) => [c.name, c.position, c.done, c.wipLimit, c.cards.length])).toEqual([
      ['To do', 0, false, null, 0],
      ['In progress', 1, false, null, 0],
      ['Done', 2, true, null, 0],
    ]);
  });

  test('a new task goes to the end of the first column; deleting one closes the gap', { tag: ['@FR-24.2', '@FR-24.3'] }, async ({ freshUser: { api } }) => {
    await api.task({ title: 'A' });
    const b = await api.task({ title: 'B' });
    await api.task({ title: 'C' });
    expect(layout(await api.board())['To do']).toEqual(['A', 'B', 'C']);

    expect((await api.deleteTask(b.id)).status()).toBe(204);
    const board = await api.board();
    expect(layout(board)['To do']).toEqual(['A', 'C']);
    expect(positions(board)[0]).toEqual([0, 1]);
  });

  test('tasks made before the board was first opened are placed on it, done ones in Done', { tag: '@FR-24.2' }, async ({ freshUser: { api } }) => {
    const open = await api.task({ title: uniqueTitle('Open') });
    const finished = await api.task({ title: uniqueTitle('Finished') });
    expect((await api.updateTask(finished.id, { done: true })).status()).toBe(200);

    const board = layout(await api.board());
    expect(board['To do']).toEqual([open.title]);
    expect(board['Done']).toEqual([finished.title]);
  });

  test('positions stay 0, 1, 2… after a series of moves', { tag: '@FR-24.3' }, async ({ freshUser: { api } }) => {
    const tasks = [];
    for (const title of ['A', 'B', 'C', 'D']) tasks.push(await api.task({ title }));
    const progress = await api.column('In progress');
    for (const [task, index] of [[tasks[0], 0], [tasks[2], 0], [tasks[3], 1], [tasks[0], 2]] as const)
      expect((await api.moveCard(task.id, { columnId: progress.id, index })).status()).toBe(200);
    const todo = await api.column('To do');
    expect((await api.moveCard(tasks[3].id, { columnId: todo.id, index: 0 })).status()).toBe(200);

    const board = await api.board();
    expect(layout(board)).toEqual({ 'To do': ['D', 'B'], 'In progress': ['C', 'A'], Done: [] });
    expect(positions(board)).toEqual([[0, 1], [0, 1], []]);
  });

  test('moving a card into Done marks the task done, moving it out clears it', { tag: '@FR-24.4' }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Report') });
    const done = await api.column('Done');
    const moved = await api.moveCard(task.id, { columnId: done.id, index: 0 });
    expect((await moved.json()).task.done).toBe(true);

    const progress = await api.column('In progress');
    await api.moveCard(task.id, { columnId: progress.id, index: 0 });
    expect((await (await api.getTask(task.id)).json()).task.done).toBe(false);
  });

  test('ticking done elsewhere moves the card to the end of Done, unticking to the end of the first column', { tag: '@FR-24.4' }, async ({ freshUser: { api } }) => {
    const first = await api.task({ title: 'First' });
    const second = await api.task({ title: 'Second' });
    await api.task({ title: 'Third' });
    await api.updateTask(first.id, { done: true });
    await api.updateTask(second.id, { done: true });
    expect(layout(await api.board())).toEqual({ 'To do': ['Third'], 'In progress': [], Done: ['First', 'Second'] });

    await api.updateTask(first.id, { done: false });
    expect(layout(await api.board())).toEqual({ 'To do': ['Third', 'First'], 'In progress': [], Done: ['Second'] });
  });

  test('a shared task is not on the recipient\'s board; an editor ticking done moves the owner\'s card', { tag: '@FR-24.5' }, async ({ freshUser: { api: owner }, request }) => {
    const editorUser = buildUser();
    const editor = new ApiClient(request);
    await editor.signUp(editorUser);
    const task = await owner.task({ title: uniqueTitle('Shared') });
    expect((await owner.share(task.id, editorUser.username, 'editor')).status()).toBe(201);

    expect((await editor.board()).columns.flatMap((c) => c.cards)).toEqual([]);
    expect((await editor.updateTask(task.id, { done: true })).status()).toBe(200);
    expect(layout(await owner.board()).Done).toEqual([task.title]);
  });
});

test.describe('Columns (FR-25)', () => {
  test('a column name is 1–30 characters and unique regardless of case', { tag: '@FR-25.1' }, async ({ freshUser: { api } }) => {
    const cases: [unknown, number, string?][] = [
      ['   ', 422, 'Column name is required'],
      [undefined, 422, 'Column name is required'],
      ['x'.repeat(31), 422, 'Column name must be at most 30 characters'],
      ['  done ', 422, 'A column with this name already exists'],
      ['y'.repeat(30), 201],
    ];
    for (const [name, status, message] of cases) {
      const response = await api.addColumn({ name });
      expect(response.status(), String(name)).toBe(status);
      if (message) expect((await response.json()).error).toEqual({ message, field: 'name' });
    }
  });

  test('a board has at most 8 columns', { tag: '@FR-25.1' }, async ({ freshUser: { api } }) => {
    for (let i = 4; i <= 8; i++) expect((await api.addColumn({ name: `Stage ${i}` })).status()).toBe(201);
    const ninth = await api.addColumn({ name: 'Stage 9' });
    expect(ninth.status()).toBe(422);
    expect((await ninth.json()).error.message).toBe('A board has at most 8 columns');
    expect((await api.board()).columns).toHaveLength(8);
  });

  test('the owner adds, renames and reorders columns', { tag: '@FR-25.2' }, async ({ freshUser: { api } }) => {
    const added = (await (await api.addColumn({ name: 'Review' })).json()).column;
    expect(added).toMatchObject({ name: 'Review', position: 3, wipLimit: null, done: false });

    expect((await api.updateColumn(added.id, { name: ' Code review ', position: 2 })).status()).toBe(200);
    const done = await api.column('Done');
    expect((await api.updateColumn(done.id, { name: 'Shipped', position: 0 })).status()).toBe(200);
    const board = await api.board();
    expect(board.columns.map((c) => [c.name, c.position, c.done])).toEqual([
      ['Shipped', 0, true],
      ['To do', 1, false],
      ['In progress', 2, false],
      ['Code review', 3, false],
    ]);

    // With Done first, a new task still goes to the first column that is not the done column.
    await api.task({ title: 'New' });
    expect(layout(await api.board())['To do']).toEqual(['New']);
    for (const position of [-1, 4, 1.5, '1'])
      expect((await api.updateColumn(added.id, { position })).status(), String(position)).toBe(422);
  });

  test('a column with cards, the done column and the last open column cannot be deleted', { tag: '@FR-25.3' }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Kept') });
    const [todo, progress, done] = (await api.board()).columns;

    const busy = await api.deleteColumn(todo.id);
    expect(busy.status()).toBe(409);
    expect((await busy.json()).error.message).toBe('The column has 1 card: move it to another column first');
    expect((await api.deleteColumn(done.id)).status()).toBe(409);

    expect((await api.deleteColumn(progress.id)).status()).toBe(204);
    await api.moveCard(task.id, { columnId: done.id, index: 0 });
    const last = await api.deleteColumn(todo.id);
    expect(last.status()).toBe(409);
    expect((await last.json()).error.message).toBe('A board needs at least one column besides the done column');
    expect((await api.board()).columns.map((c) => c.name)).toEqual(['To do', 'Done']);
  });

  test('a WIP limit is 1–50 or none, and not below the cards already there', { tag: '@FR-25.4' }, async ({ freshUser: { api } }) => {
    await api.task({ title: 'A' });
    await api.task({ title: 'B' });
    const todo = await api.column('To do');
    for (const wipLimit of [0, 51, 1.5, '2'])
      expect((await api.updateColumn(todo.id, { wipLimit })).status(), String(wipLimit)).toBe(422);
    const below = await api.updateColumn(todo.id, { wipLimit: 1 });
    expect(below.status()).toBe(422);
    expect((await below.json()).error.message).toBe('The column already has 2 cards: move some out before setting a limit of 1');

    expect((await (await api.updateColumn(todo.id, { wipLimit: 2 })).json()).column.wipLimit).toBe(2);
    expect((await (await api.updateColumn(todo.id, { wipLimit: null })).json()).column.wipLimit).toBe(null);
    expect((await (await api.addColumn({ name: 'Review', wipLimit: 50 })).json()).column.wipLimit).toBe(50);
  });

  test('another user\'s column is not found', { tag: '@FR-25.2' }, async ({ freshUser: { api }, request }) => {
    const stranger = new ApiClient(request);
    await stranger.signUp(buildUser());
    const theirs = await stranger.column('To do');
    expect((await api.updateColumn(theirs.id, { name: 'Mine' })).status()).toBe(404);
    expect((await api.deleteColumn(theirs.id)).status()).toBe(404);
    expect((await stranger.column('To do')).name).toBe('To do');
  });
});

test.describe('Moving cards (FR-26)', () => {
  test('a move puts the card at the index and shifts the others; the version grows', { tag: '@FR-26.1' }, async ({ freshUser: { api } }) => {
    await api.task({ title: 'A' });
    await api.task({ title: 'B' });
    const c = await api.task({ title: 'C' });
    const todo = await api.column('To do');
    const response = await api.moveCard(c.id, { columnId: todo.id, index: 0 }, c.version);
    expect(response.status()).toBe(200);
    const moved = (await response.json()).task;
    expect(moved.version).toBe(c.version + 1);
    expect(response.headers().etag).toBe(`"${moved.version}"`);
    expect(layout(await api.board())['To do']).toEqual(['C', 'A', 'B']);
  });

  test('a bad index or column is refused and nothing moves', { tag: '@FR-26.1' }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: 'A' });
    const progress = await api.column('In progress');
    for (const [data, status, field] of [
      [{ columnId: progress.id, index: 1 }, 422, 'index'],
      [{ columnId: progress.id, index: -1 }, 422, 'index'],
      [{ columnId: progress.id, index: '0' }, 422, 'index'],
      [{ columnId: progress.id }, 422, 'index'],
      [{ columnId: 'no-such-column', index: 0 }, 404, 'columnId'],
      [{ index: 0 }, 404, 'columnId'],
    ] as const) {
      const response = await api.moveCard(task.id, data);
      expect(response.status(), JSON.stringify(data)).toBe(status);
      expect((await response.json()).error.field).toBe(field);
    }
    expect(layout(await api.board())['To do']).toEqual(['A']);
  });

  test('a move based on a stale version gets 409 and changes nothing', { tag: ['@FR-26.1', '@FR-26.6'] }, async ({ freshUser: { api } }) => {
    const task = await api.task({ title: 'A' });
    const [, progress, done] = (await api.board()).columns;
    // Another tab moved it meanwhile.
    expect((await api.moveCard(task.id, { columnId: progress.id, index: 0 }, task.version)).status()).toBe(200);

    const stale = await api.moveCard(task.id, { columnId: done.id, index: 0 }, task.version);
    expect(stale.status()).toBe(409);
    expect(layout(await api.board())).toEqual({ 'To do': [], 'In progress': ['A'], Done: [] });
  });

  test('only the owner moves cards: an editor and a viewer get 403, a stranger 404', { tag: '@FR-26.2' }, async ({ freshUser: { api: owner }, request }) => {
    const task = await owner.task({ title: uniqueTitle('Shared') });
    const progress = await owner.column('In progress');
    for (const role of ['editor', 'viewer'] as const) {
      const user = buildUser();
      const other = new ApiClient(request);
      await other.signUp(user);
      await owner.share(task.id, user.username, role);
      expect((await other.moveCard(task.id, { columnId: progress.id, index: 0 })).status(), role).toBe(403);
    }
    const stranger = new ApiClient(request);
    await stranger.signUp(buildUser());
    expect((await stranger.moveCard(task.id, { columnId: progress.id, index: 0 })).status()).toBe(404);
    expect(layout(await owner.board())['To do']).toEqual([task.title]);
  });

  test('a full column refuses a card from every path; moving inside it is allowed', { tag: '@FR-26.3' }, async ({ freshUser: { api } }) => {
    const [a, b] = [await api.task({ title: 'A' }), await api.task({ title: 'B' })];
    const [todo, progress, done] = (await api.board()).columns;
    await api.updateColumn(progress.id, { wipLimit: 1 });
    await api.updateColumn(done.id, { wipLimit: 1 });
    expect((await api.moveCard(a.id, { columnId: progress.id, index: 0 })).status()).toBe(200);

    const full = await api.moveCard(b.id, { columnId: progress.id, index: 0 });
    expect(full.status()).toBe(409);
    expect((await full.json()).error.message).toBe('"In progress" is at its limit of 1 cards. Move a card out first');

    // The done path: Done takes one card, a second tick is refused.
    expect((await api.updateTask(b.id, { done: true })).status()).toBe(200);
    await api.task({ title: 'C' });
    const c = (await api.board()).columns[0].cards[0];
    const tick = await api.updateTask(c.id, { done: true });
    expect(tick.status()).toBe(409);
    expect((await (await api.getTask(c.id)).json()).task.done).toBe(false);

    // A new task when the first column is full.
    await api.updateColumn(todo.id, { wipLimit: 1 });
    const extra = await api.createTask({ title: 'D' });
    expect(extra.status()).toBe(409);

    // Moving inside a full column is fine.
    expect((await api.moveCard(a.id, { columnId: progress.id, index: 0 })).status()).toBe(200);
    expect(layout(await api.board())).toEqual({ 'To do': ['C'], 'In progress': ['A'], Done: ['B'] });
  });
});
