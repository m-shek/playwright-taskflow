import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle, dueText } from '../../playwright-utils/test-data';

// Stage 5 in the browser: due dates, the overdue badge, the summary and edit conflicts.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Due date by role (FR-17.5)', () => {
  /** A task with a past due date, shared with a new user in the given role; that user is signed in. */
  async function sharedLateTask(role: 'editor' | 'viewer', owner: ApiClient, request: APIRequestContext, page: Page, signIn: (page: Page, token: string) => Promise<void>) {
    const task = await owner.task({ title: uniqueTitle(`Late for ${role}`), due: '2000-01-01' });
    const user = buildUser();
    const userApi = new ApiClient(request);
    await userApi.signUp(user);
    expect((await owner.share(task.id, user.username, role)).status()).toBe(201);
    await signIn(page, userApi.authToken!);
    await page.goto(`/task.html?id=${task.id}`);
    await expect(page.getByTestId('task-due')).toContainText('Overdue');
    return task;
  }

  test('an editor changes the due date: the owner reads the new date and the mark follows at once', {
    tag: '@FR-17.5:editor',
  }, async ({ page, request, freshUser: { api: owner }, signIn }) => {
    const task = await sharedLateTask('editor', owner, request, page, signIn);

    await page.getByLabel('Due date', { exact: true }).fill('2099-12-31');
    await page.getByRole('button', { name: 'Save date', exact: true }).click();

    const due = page.getByTestId('task-due');
    await expect(due).toHaveText(dueText('2099-12-31'));
    await expect(due).not.toContainText('Overdue');
    expect((await (await owner.getTask(task.id)).json()).task.due).toBe('2099-12-31');
  });

  test('a viewer sees the due date but gets no form to change it', { tag: '@FR-17.5' }, async ({
    page,
    request,
    freshUser: { api: owner },
    signIn,
  }) => {
    await sharedLateTask('viewer', owner, request, page, signIn);

    await expect(page.getByTestId('task-due')).toContainText(dueText('2000-01-01'));
    await expect(page.getByRole('button', { name: 'Save date', exact: true })).toBeHidden();
    await expect(page.getByLabel('Due date', { exact: true })).toBeHidden();
  });
});

test('due date changes and clearing survive API reads and page reloads', {
  tag: ['@FR-17.1', '@FR-17.5:owner'],
}, async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({
    title: uniqueTitle('Persisted due date'),
    tags: ['planning'],
    priority: 'high',
    due: '2000-01-01',
  });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await page.getByRole('link', { name: task.title, exact: true }).click();
  const due = page.getByTestId('task-due');
  const dateInput = page.getByLabel('Due date', { exact: true });
  await expect(dateInput).toHaveValue('2000-01-01');
  await expect(due).toContainText('Overdue');

  await dateInput.fill('2099-12-31');
  await page.getByRole('button', { name: 'Save date', exact: true }).click();

  await expect(due).toHaveText(dueText('2099-12-31'));
  await expect(due).not.toContainText('Overdue');
  // Read independently of the PATCH response: a plausible UI update is not proof of storage.
  const saved = await api.getTask(task.id);
  expect(saved.status()).toBe(200);
  expect((await saved.json()).task).toMatchObject({
    id: task.id,
    title: task.title,
    tags: ['planning'],
    priority: 'high',
    done: false,
    due: '2099-12-31',
  });
  await page.reload();
  await expect(dateInput).toHaveValue('2099-12-31');
  await expect(due).toHaveText(dueText('2099-12-31'));

  await dateInput.fill('');
  await page.getByRole('button', { name: 'Save date', exact: true }).click();

  await expect(due).toHaveText('No due date');
  const cleared = await api.getTask(task.id);
  expect(cleared.status()).toBe(200);
  expect((await cleared.json()).task).toMatchObject({
    id: task.id,
    title: task.title,
    tags: ['planning'],
    priority: 'high',
    done: false,
    due: null,
  });
  await page.reload();
  // The input starts empty: wait for loaded task data before checking it stays empty.
  await expect(due).toHaveText('No due date');
  await expect(dateInput).toHaveValue('');
  await page.getByRole('link', { name: 'Back to my tasks', exact: true }).click();
  const row = page.getByTestId('task-item').filter({ hasText: task.title });
  await expect(row).toBeVisible();
  await expect(row.locator('.due')).toHaveCount(0);
  await expect(row.locator('.overdue')).toHaveCount(0);
});

test('a task created with a due date shows it, and a past date is marked overdue', async ({ page, freshUser: { api }, signIn }) => {
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const late = uniqueTitle('Late report');

  await page.getByLabel('Title').fill(late);
  await page.getByLabel('Due date').fill('2000-01-01');
  await page.getByRole('button', { name: 'Add task' }).click();

  const row = page.getByTestId('task-item').filter({ hasText: late });
  await expect(row).toContainText(dueText('2000-01-01'));
  await expect(row).toContainText('Overdue');
  expect((await api.taskPage()).tasks[0].due).toBe('2000-01-01');
});

test('a done task is not marked overdue, and a task without a date shows no date', async ({ page, freshUser: { api }, signIn }) => {
  const finished = await api.task({ title: uniqueTitle('Finished'), due: '2000-01-01' });
  await api.updateTask(finished.id, { done: true });
  const undated = await api.task({ title: uniqueTitle('Undated') });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const row = (title: string) => page.getByTestId('task-item').filter({ hasText: title });
  await expect(row(finished.title)).toContainText(dueText('2000-01-01'));
  await expect(row(finished.title)).not.toContainText('Overdue');
  await expect(row(undated.title)).not.toContainText('Due');
});

test('the summary follows changes made in the list', async ({ page, freshUser: { api }, signIn }) => {
  const first = await api.task({ title: uniqueTitle('First'), due: '2000-01-01' });
  await api.task({ title: uniqueTitle('Second') });
  await api.task({ title: uniqueTitle('Third') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const stats = page.getByTestId('stats');
  await expect(stats).toHaveText('3 tasks · 0 done · 1 overdue · 0% complete');

  await page.getByRole('checkbox', { name: `Mark "${first.title}" as done` }).check();

  await expect(stats).toHaveText('3 tasks · 1 done · 0 overdue · 33% complete');
});

test('the summary counts all tasks, not only the filtered list', async ({ page, freshUser: { api }, signIn }) => {
  const done = await api.task({ title: uniqueTitle('Done') });
  await api.updateTask(done.id, { done: true });
  await api.task({ title: uniqueTitle('Open') });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html?status=open');

  await expect(page.getByTestId('task-item')).toHaveCount(1);
  await expect(page.getByTestId('stats')).toHaveText('2 tasks · 1 done · 0 overdue · 50% complete');
});

test('a change made in another tab is not overwritten: the list says so and refreshes', async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  const task = await api.task({ title: uniqueTitle('Contested') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const checkbox = page.getByRole('checkbox', { name: `Mark "${task.title}" as done` });
  await expect(checkbox).not.toBeChecked();

  // Meanwhile the same task is renamed elsewhere: the open list now shows an old version.
  const renamed = uniqueTitle('Renamed elsewhere');
  expect((await api.updateTaskAt(task.id, 1, { title: renamed })).status()).toBe(200);
  // click, not check: the refreshed list leaves the box unticked, which check() would treat as a failure.
  await checkbox.click();

  await expect(page.getByRole('alert')).toHaveText('This task was changed elsewhere. The list has been refreshed.');
  const row = page.getByTestId('task-item').filter({ hasText: renamed });
  await expect(row).toBeVisible();
  await expect(row.getByRole('checkbox')).not.toBeChecked();
  expect((await (await api.getTask(task.id)).json()).task).toMatchObject({ title: renamed, done: false });
});

test('the free plan message is shown when the 51st task is added', async ({ page, freshUser: { api }, signIn }) => {
  for (let i = 0; i < 50; i++) await api.task({ title: uniqueTitle(`Task ${i}`) });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await expect(page.getByTestId('stats')).toHaveText('50 tasks · 0 done · 0 overdue · 0% complete');

  await page.getByLabel('Title').fill(uniqueTitle('One too many'));
  await page.getByRole('button', { name: 'Add task' }).click();

  await expect(page.getByRole('alert').first()).toHaveText('The free plan allows up to 50 tasks. Delete a task to add a new one');
  await expect(page.getByTestId('stats')).toHaveText('50 tasks · 0 done · 0 overdue · 0% complete');
});

test.describe('with a profile time zone', () => {
  // The browser is in Los Angeles, the profile says Almaty: the profile decides (FR-17.2).
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('the overdue badge follows the profile time zone, not the browser one', async ({ page, freshUser: { api }, signIn }) => {
    expect((await api.updateMe({ timeZone: 'Asia/Almaty' })).status()).toBe(200);
    const task = await api.task({ title: uniqueTitle('Due yesterday in Almaty'), due: '2030-06-15' });
    // 22:30 on 15 June in Los Angeles is already the morning of 16 June in Almaty.
    await page.clock.setFixedTime(new Date('2030-06-16T05:30:00Z'));
    await signIn(page, api.authToken!);

    await page.goto('/tasks.html');

    const row = page.getByTestId('task-item').filter({ hasText: task.title });
    await expect(row).toContainText(dueText('2030-06-15'));
    await expect(row).toContainText('Overdue');
  });
});

test('the new-task draft is dropped on logout, so the next user in the tab does not see it (UI-13)', async ({
  page,
  anonApi,
  freshUser: { api },
  signIn,
}) => {
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  await page.getByLabel('Title', { exact: true }).fill('Private note for the lawyer');
  await page.getByLabel('Due date', { exact: true }).fill('2030-03-15');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();

  const next = buildUser();
  await anonApi.register(next);
  await page.getByLabel('Email').fill(next.email);
  await page.getByLabel('Password').fill(next.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText(`Signed in as ${next.username}`)).toBeVisible();

  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Due date', { exact: true })).toHaveValue('');
});

async function logIn(page: Page, user: { email: string; password: string; username: string }) {
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText(`Signed in as ${user.username}`)).toBeVisible();
}

test('signing out in a second tab takes the first tab off the old user draft at once (UI-13)', async ({
  context,
  anonApi,
}) => {
  const [first, second] = [buildUser(), buildUser()];
  await anonApi.register(first);
  await anonApi.register(second);

  const tab1 = await context.newPage();
  await tab1.goto('/');
  await logIn(tab1, first);
  await tab1.getByLabel('Title', { exact: true }).fill('Private note for the lawyer');

  // The first user signs out in another tab: the first tab leaves the page without being touched.
  const tab2 = await context.newPage();
  await tab2.goto('/tasks.html');
  await tab2.getByRole('button', { name: 'Log out' }).click();
  await expect(tab1.getByRole('heading', { name: 'Log in' })).toBeVisible();

  // The second user signs in there; the first tab, opened again, has nothing of the first user.
  await logIn(tab2, second);
  await tab1.goto('/tasks.html');
  await expect(tab1.getByText(`Signed in as ${second.username}`)).toBeVisible();
  await expect(tab1.getByLabel('Title', { exact: true })).toHaveValue('');
});

test('a draft is not restored once the stored token belongs to someone else, however it got there (UI-13)', async ({
  page,
  anonApi,
}) => {
  const [first, second] = [buildUser(), buildUser()];
  await anonApi.register(first);
  await anonApi.register(second);
  const { token: secondToken } = await (await anonApi.login(second.email, second.password)).json();
  await page.goto('/');
  await logIn(page, first);
  await page.getByLabel('Title', { exact: true }).fill('Private note for the lawyer');

  // The token is replaced without the login page, as a script or another client could do.
  await page.evaluate((token) => localStorage.setItem('taskflow.token', token), secondToken);
  await page.reload();

  await expect(page.getByText(`Signed in as ${second.username}`)).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
});

test('going Back to the previous user\'s page after logout and login shows an empty form (UI-13)', async ({
  page,
  anonApi,
}) => {
  const [first, second] = [buildUser(), buildUser()];
  await anonApi.register(first);
  await anonApi.register(second);
  await page.goto('/');
  await logIn(page, first);
  await page.getByLabel('Title', { exact: true }).fill('Private note for the lawyer');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await logIn(page, second);

  // History: tasks (first) → login → tasks (second). Two steps Back reach the first user's page.
  // One history.go(-2), not two goBack(): in WebKit the second goBack can cancel the first while the
  // login page is still loading ("Load request cancelled"). Started on the next tick, so evaluate returns
  // before the navigation destroys its context ("Execution context was destroyed", seen once in CI).
  await page.evaluate(() => void setTimeout(() => history.go(-2)));
  await expect(page).toHaveURL(/\/tasks\.html$/);
  await expect(page.getByText(`Signed in as ${second.username}`)).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
});

test('a form filled for one user is never sent with another user\'s token (UI-13)', async ({ page, anonApi }) => {
  const [first, second] = [buildUser(), buildUser()];
  await anonApi.register(first);
  await anonApi.register(second);
  const { token: secondToken } = await (await anonApi.login(second.email, second.password)).json();
  await page.goto('/');
  await logIn(page, first);
  const title = uniqueTitle('Private note');
  await page.getByLabel('Title', { exact: true }).fill(title);

  // The token changes under the open form (in this tab no storage event fires), then the user submits.
  await page.evaluate((token) => localStorage.setItem('taskflow.token', token), secondToken);
  await page.getByRole('button', { name: 'Add task' }).click();

  await expect(page.getByText(`Signed in as ${second.username}`)).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});

test('text typed before the page script loads stays with the user who opened the page (UI-13)', async ({
  context,
  anonApi,
}) => {
  const [first, second] = [buildUser(), buildUser()];
  await anonApi.register(first);
  await anonApi.register(second);
  const tab1 = await context.newPage();
  await tab1.goto('/');
  await logIn(tab1, first);

  // The page script is held back: the form is on screen, nothing on the page is running yet.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await tab1.route('**/api.js', async (route) => {
    await held;
    await route.continue();
  });
  await tab1.goto('/tasks.html', { waitUntil: 'commit' });
  const title = uniqueTitle('Typed early');
  await tab1.getByLabel('Title', { exact: true }).fill(title);

  // Meanwhile the first user signs out in another tab and the second signs in.
  const tab2 = await context.newPage();
  await tab2.goto('/tasks.html');
  await tab2.getByRole('button', { name: 'Log out' }).click();
  await logIn(tab2, second);

  release();
  await expect(tab1.getByText(`Signed in as ${second.username}`)).toBeVisible();
  await expect(tab1.getByLabel('Title', { exact: true })).toHaveValue('');
});

test('text typed before the page script is ready is still kept as the draft (UI-13)', async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  await signIn(page, api.authToken!);
  // A slow network holds the page module: the form is on screen, its handlers are not attached yet.
  let releaseModule!: () => void;
  const held = new Promise<void>((resolve) => (releaseModule = resolve));
  await page.route('**/api.js', async (route) => {
    await held;
    // The navigation below may have cancelled the held request already.
    await route.continue().catch(() => {});
  });
  await page.goto('/tasks.html', { waitUntil: 'commit' });
  await page.getByLabel('Title', { exact: true }).fill('Typed in the first second');
  await page.getByLabel('Tags', { exact: true }).fill('early');

  // The user leaves before the script ever runs, then opens the list again.
  await page.goto('/tasks.html', { waitUntil: 'commit' });
  releaseModule();

  await expect(page.getByRole('button', { name: 'Add task' })).toBeEnabled();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Typed in the first second');
  await expect(page.getByLabel('Tags', { exact: true })).toHaveValue('early');
});
