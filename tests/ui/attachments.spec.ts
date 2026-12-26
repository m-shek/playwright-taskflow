import { readFile } from 'node:fs/promises';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-16 in the browser: attach, download, delete; viewers only download.
test.use({ storageState: { cookies: [], origins: [] } });

test('the owner attaches a file, downloads it and deletes it', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('With files') });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const card = page.getByTestId('attachments-card');
  await expect(card.getByText('No attachments yet')).toBeVisible();

  await card.getByLabel('File').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Ship on Friday') });
  await card.getByRole('button', { name: 'Upload' }).click();
  const item = page.getByTestId('attachment');
  await expect(item).toHaveText(/notes\.txt · 14 B/);

  const downloading = page.waitForEvent('download');
  await card.getByRole('button', { name: 'Download notes.txt' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('notes.txt');
  expect(await readFile(await download.path(), 'utf8')).toBe('Ship on Friday');

  await card.getByRole('button', { name: 'Delete attachment notes.txt' }).click();
  await expect(item).toHaveCount(0);
  await expect(card.getByText('No attachments yet')).toBeVisible();
  expect((await (await api.attachments(task.id)).json()).attachments).toEqual([]);
});

test('a refused file type shows the server message and adds nothing', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('With files') });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const card = page.getByTestId('attachments-card');

  await card.getByLabel('File').setInputFiles({ name: 'page.html', mimeType: 'text/html', buffer: Buffer.from('<script>alert(1)</script>') });
  await card.getByRole('button', { name: 'Upload' }).click();

  await expect(card.getByRole('alert')).toHaveText('Allowed file types: png, jpg, pdf, txt');
  await expect(page.getByTestId('attachment')).toHaveCount(0);
});

test('a file over 2 MB is stopped in the browser before it is sent', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('With files') });
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const card = page.getByTestId('attachments-card');
  const uploads: string[] = [];
  page.on('request', (request) => request.method() === 'POST' && uploads.push(request.url()));

  await card.getByLabel('File').setInputFiles({ name: 'big.txt', mimeType: 'text/plain', buffer: Buffer.alloc(2_000_001, 'a') });
  await card.getByRole('button', { name: 'Upload' }).click();

  await expect(card.getByRole('alert')).toHaveText('File must be at most 2 MB');
  expect(uploads).toEqual([]);
});

test('a name with markup is shown as text', async ({ page, freshUser: { api }, signIn }) => {
  const task = await api.task({ title: uniqueTitle('With files') });
  const name = '<img src=x onerror=alert(1)>.txt';
  await api.attachment(task.id, name, 'text');
  await signIn(page, api.authToken!);
  await page.goto(`/task.html?id=${task.id}`);

  await expect(page.getByTestId('attachment')).toContainText(name);
  await expect(page.getByRole('list', { name: 'Attachments' }).locator('img')).toHaveCount(0);
});

test('a viewer can download but sees no upload form and no delete buttons', async ({ page, freshUser: { api: owner }, request, signIn }) => {
  const viewerUser = buildUser();
  const viewer = new ApiClient(request);
  await viewer.signUp(viewerUser);
  const task = await owner.task({ title: uniqueTitle('Shared files') });
  await owner.share(task.id, viewerUser.username, 'viewer');
  await owner.attachment(task.id, 'plan.txt', 'the plan');
  await signIn(page, viewer.authToken!);
  await page.goto(`/task.html?id=${task.id}`);
  const card = page.getByTestId('attachments-card');

  await expect(card.getByRole('button', { name: 'Download plan.txt' })).toBeVisible();
  await expect(card.getByLabel('File')).toBeHidden();
  await expect(card.getByRole('button', { name: /^Delete attachment/ })).toHaveCount(0);

  const downloading = page.waitForEvent('download');
  await card.getByRole('button', { name: 'Download plan.txt' }).click();
  expect(await readFile(await (await downloading).path(), 'utf8')).toBe('the plan');
});
