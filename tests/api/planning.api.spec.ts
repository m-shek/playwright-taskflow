import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, type Stats } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';
import { todayIn } from '../../app/public/dates.js';

// Stage 5 of requirements-v2: due dates, the summary, the free plan limit and versions.
// Overdue checks use dates far in the past or future, so they never depend on the hour of the run;
// the midnight boundary itself is tested in the browser with a fixed clock (FN-03).

const PAST = '2000-01-01';
const FUTURE = '2999-12-31';

test.describe('Due dates (FR-17.1)', () => {
  test('a task keeps its due date, and null clears it', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Due'), due: '2030-02-28' });
    expect(task.due).toBe('2030-02-28');

    const cleared = await api.updateTask(task.id, { due: null });

    expect((await cleared.json()).task.due).toBeNull();
  });

  test('a task without a due date has null', async ({ freshUser: { api } }) => {
    expect((await api.task({ title: uniqueTitle('No due') })).due).toBeNull();
  });

  test('29 February is valid only in a leap year', async ({ freshUser: { api } }) => {
    expect((await api.createTask({ title: uniqueTitle(), due: '2028-02-29' })).status()).toBe(201);
    expect((await api.createTask({ title: uniqueTitle(), due: '2027-02-29' })).status()).toBe(422);
  });

  // Date.UTC maps years 0-99 to 1900-1999, so a naive check refuses these real dates.
  for (const due of ['0001-01-01', '0099-12-31']) {
    test(`a two-digit year ${due} is still a calendar date`, async ({ freshUser: { api } }) => {
      const response = await api.createTask({ title: uniqueTitle(), due });

      expect(response.status(), await response.text()).toBe(201);
      expect((await response.json()).task.due).toBe(due);
    });
  }

  for (const due of ['2026-02-30', '2026-13-01', '2026-00-10', '2026-2-3', '20260101', '2026-01-01T00:00:00Z', 'tomorrow', '', 20260101, true]) {
    test(`due ${JSON.stringify(due)} is refused`, async ({ freshUser: { api } }) => {
      const response = await api.createTask({ title: uniqueTitle(), due });

      expect(response.status()).toBe(422);
      expect((await response.json()).error).toEqual({ message: 'Due must be a date in YYYY-MM-DD format, or null', field: 'due' });
    });
  }

  test('sort=due puts the nearest first and tasks without a date last, in both directions', async ({ freshUser: { api } }) => {
    const none = await api.task({ title: uniqueTitle('None') });
    const late = await api.task({ title: uniqueTitle('Late'), due: '2031-01-01' });
    const early = await api.task({ title: uniqueTitle('Early'), due: '2030-01-01' });
    const ids = async (order: string) => (await api.taskPage({ sort: 'due', order })).tasks.map((t) => t.id);

    expect(await ids('asc')).toEqual([early.id, late.id, none.id]);
    expect(await ids('desc')).toEqual([late.id, early.id, none.id]);
  });

  test('dueTo leaves out later and undated tasks, and an invalid date is a validation error (FR-11.5)', async ({ freshUser: { api } }) => {
    await api.task({ title: uniqueTitle('None') });
    await api.task({ title: uniqueTitle('Later'), due: '2030-01-02' });
    const early = await api.task({ title: uniqueTitle('Early'), due: '2029-12-31' });

    expect((await api.taskPage({ dueTo: '2030-01-01' })).tasks.map((t) => t.id)).toEqual([early.id]);
    for (const dueTo of ['2030-02-30', '01.01.2030', '']) {
      const response = await api.listTasks({ dueTo });
      expect(response.status(), dueTo).toBe(422);
    }
  });
});

test.describe('Summary (FR-17.2, FR-17.3)', () => {
  test('a new account has zeros and 0%', async ({ freshUser: { api } }) => {
    expect(await api.stats()).toMatchObject({ total: 0, done: 0, overdue: 0, percent: 0, limit: 50 });
  });

  for (const [done, total, percent] of [[1, 3, 33], [2, 3, 67], [1, 8, 13], [3, 3, 100]]) {
    test(`${done} of ${total} done is ${percent}%`, async ({ freshUser: { api } }) => {
      for (let i = 0; i < total; i++) {
        const task = await api.task({ title: uniqueTitle('Stats') });
        if (i < done) await api.updateTask(task.id, { done: true });
      }

      expect(await api.stats()).toMatchObject({ total, done, percent });
    });
  }

  test('overdue counts open tasks due before today, not done ones, future ones or ones without a date', async ({ freshUser: { api } }) => {
    await api.task({ title: uniqueTitle('Late'), due: PAST });
    const finished = await api.task({ title: uniqueTitle('Late but done'), due: PAST });
    await api.updateTask(finished.id, { done: true });
    await api.task({ title: uniqueTitle('Future'), due: FUTURE });
    await api.task({ title: uniqueTitle('No date') });

    expect(await api.stats()).toMatchObject({ total: 4, done: 1, overdue: 1 });
  });

  test('the summary counts only the caller\'s own tasks', async ({ freshUser: { api }, request }) => {
    const other = new ApiClient(request);
    await other.signUp(buildUser());
    await other.task({ title: uniqueTitle('Not mine'), due: PAST });

    expect((await api.stats()).total).toBe(0);
  });

  test('"today" follows the profile, then the timeZone parameter, then UTC (FR-17.2)', async ({ freshUser: { api } }) => {
    // Kiritimati (UTC+14) and Pago Pago (UTC-11) are a whole calendar day apart at any moment.
    const plus14 = 'Pacific/Kiritimati';
    const minus11 = 'Pacific/Pago_Pago';
    // The server's "today" must be the zone's date at some moment while the request was in flight.
    const statsIn = async (tz: string, parameter?: string) => {
      const before = todayIn(tz);
      const stats = await api.stats(parameter);
      expect([before, todayIn(tz)]).toContain(stats.today);
      return stats;
    };

    expect((await statsIn('UTC')).timeZone).toBe('UTC');

    // No zone in the profile yet: the browser's zone from the parameter is the default.
    const fromParameter = await statsIn(minus11, minus11);
    expect(fromParameter.timeZone).toBe(minus11);

    // Once the profile has a zone, it wins over the parameter.
    expect((await api.updateMe({ timeZone: plus14 })).status()).toBe(200);
    const fromProfile = await statsIn(plus14, minus11);
    expect(fromProfile.timeZone).toBe(plus14);
    expect(fromProfile.today).not.toBe(fromParameter.today);
    expect((await statsIn(plus14)).timeZone).toBe(plus14);
  });

  test('overdue is counted against the same "today" in the requested zone and in the profile zone', async ({ freshUser: { api } }) => {
    // UTC-12 and UTC+14 are always on different dates, and at least one of them differs from UTC,
    // so counting by UTC (or with <= instead of <) breaks the count for one of them at any hour.
    const behind = 'Etc/GMT+12';
    const ahead = 'Etc/GMT-14';
    const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
    const dates: string[] = [];
    for (let date = shift(todayIn(behind), -1); date <= shift(todayIn(ahead), 1); date = shift(date, 1)) dates.push(date);
    for (const due of dates) await api.task({ title: uniqueTitle(`Due ${due}`), due });
    // Compared with the "today" from the same response, so a midnight during the test changes nothing.
    const expectConsistent = (stats: Stats) => {
      expect(dates).toContain(stats.today);
      expect(stats.overdue, `overdue on ${stats.today} in ${stats.timeZone}`).toBe(dates.filter((due) => due < stats.today).length);
    };

    const fromBehind = await api.stats(behind);
    const fromAhead = await api.stats(ahead);
    expect(fromAhead.today > fromBehind.today).toBe(true);
    expectConsistent(fromBehind);
    expectConsistent(fromAhead);

    expect((await api.updateMe({ timeZone: ahead })).status()).toBe(200);
    const fromProfile = await api.stats();
    expect(fromProfile.timeZone).toBe(ahead);
    expectConsistent(fromProfile);
  });

  test('an unknown timeZone parameter is a validation error', async ({ freshUser: { api } }) => {
    const response = await api.statsResponse('Mars/Olympus_Mons');

    expect(response.status()).toBe(422);
    expect((await response.json()).error.field).toBe('timeZone');
  });
});

test.describe('Profile time zone (FR-17.2)', () => {
  test('can be set and cleared', async ({ freshUser: { api } }) => {
    expect((await (await api.updateMe({ timeZone: 'Asia/Almaty' })).json()).user.timeZone).toBe('Asia/Almaty');

    expect((await (await api.updateMe({ timeZone: null })).json()).user.timeZone).toBeNull();
  });

  for (const timeZone of ['Mars/Olympus_Mons', '', 42, 'x'.repeat(65)]) {
    test(`${JSON.stringify(timeZone).slice(0, 20)} is refused`, async ({ freshUser: { api } }) => {
      const response = await api.updateMe({ timeZone });

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('timeZone');
    });
  }
});

test.describe('Free plan limit (FR-18.1, FR-18.2)', () => {
  test('the 51st task is refused with a clear message, and deleting one frees a slot', async ({ freshUser: { api } }) => {
    const tasks = [];
    for (let i = 0; i < 50; i++) tasks.push(await api.task({ title: uniqueTitle(`Task ${i}`) }));
    // Done tasks still count toward the plan.
    expect((await api.updateTask(tasks[1].id, { done: true })).status()).toBe(200);

    const extra = await api.createTask({ title: uniqueTitle('One too many') });
    expect(extra.status()).toBe(403);
    expect((await extra.json()).error.message).toBe('The free plan allows up to 50 tasks. Delete a task to add a new one');

    expect((await api.deleteTask(tasks[0].id)).status()).toBe(204);
    expect((await api.createTask({ title: uniqueTitle('Fits again') })).status()).toBe(201);
  });

  test('tasks shared with a user do not count toward their limit', async ({ freshUser: { api: owner }, request }) => {
    const guestUser = buildUser();
    const guest = new ApiClient(request);
    await guest.signUp(guestUser);
    const shared = await owner.task({ title: uniqueTitle('Shared') });
    await owner.share(shared.id, guestUser.username, 'editor');

    expect((await guest.stats()).total).toBe(0);
    expect((await guest.createTask({ title: uniqueTitle('Own') })).status()).toBe(201);
  });
});

test.describe('Versions and If-Match (FR-18.3)', () => {
  test('a new task is version 1 and GET sends it as an ETag', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });

    expect(task.version).toBe(1);
    expect((await api.getTask(task.id)).headers().etag).toBe('"1"');
  });

  test('a change with the current version succeeds and returns the next one', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });

    const response = await api.updateTaskAt(task.id, 1, { done: true });

    expect(response.status()).toBe(200);
    expect(response.headers().etag).toBe('"2"');
    expect((await response.json()).task).toMatchObject({ done: true, version: 2 });
  });

  test('an outdated version gets 409 with the current task, and nothing changes', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });
    await api.updateTaskAt(task.id, 1, { title: 'Saved first' });

    const stale = await api.updateTaskAt(task.id, 1, { title: 'Saved second' });

    expect(stale.status()).toBe(409);
    const body = await stale.json();
    expect(body.error.message).toBe('This task was changed by someone else. Reload it and try again');
    expect(body.task).toMatchObject({ title: 'Saved first', version: 2 });
    expect(stale.headers().etag).toBe('"2"');
    expect((await (await api.getTask(task.id)).json()).task).toMatchObject({ title: 'Saved first', version: 2 });
  });

  test('a version from the future is outdated too', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });

    expect((await api.updateTaskAt(task.id, 7, { done: true })).status()).toBe(409);
  });

  test('If-Match: * and a request without If-Match are accepted', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });

    expect((await api.updateTaskAt(task.id, '*', { done: true })).status()).toBe(200);
    expect((await api.updateTask(task.id, { done: false })).status()).toBe(200);
    expect((await (await api.getTask(task.id)).json()).task.version).toBe(3);
  });

  // "01" names the same number but is not the tag "1" the server sent: tags compare as strings.
  for (const header of ['1', 'W/"1"', '"one"', '"1", "2"', '""', '"01"']) {
    test(`a malformed If-Match ${header} is a bad request`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle('Versioned') });

      const response = await api.updateTaskAt(task.id, header, { done: true });

      expect(response.status()).toBe(400);
      expect((await (await api.getTask(task.id)).json()).task.done).toBe(false);
    });
  }

  test('a viewer cannot change a task even with the right version', async ({ freshUser: { api: owner }, request }) => {
    const viewerUser = buildUser();
    const viewer = new ApiClient(request);
    await viewer.signUp(viewerUser);
    const task = await owner.task({ title: uniqueTitle('Shared') });
    await owner.share(task.id, viewerUser.username, 'viewer');

    expect((await viewer.updateTaskAt(task.id, 1, { done: true })).status()).toBe(403);
  });

  test('of two parallel changes from the same version exactly one wins', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Versioned') });

    const responses = await Promise.all(['A', 'B'].map((title) => api.updateTaskAt(task.id, 1, { title })));

    expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
    const winner = responses.find((r) => r.status() === 200)!;
    expect((await (await api.getTask(task.id)).json()).task.title).toBe((await winner.json()).task.title);
  });
});
