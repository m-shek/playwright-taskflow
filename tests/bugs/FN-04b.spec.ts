import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[FN-04b · rounding · CWE-682] 2 of 3 tasks done is 67%', async ({ detects, freshUser: { api }, request }) => {
  detects('FN-04b');
  const tasks = [];
  for (let i = 0; i < 3; i++) tasks.push(await api.task({ title: uniqueTitle('Stats') }));
  for (const task of tasks.slice(0, 2)) expect((await api.updateTask(task.id, { done: true })).status()).toBe(200);

  const stats = await (await request.get('/api/stats', { headers: { Authorization: `Bearer ${api.authToken}` } })).json();

  // FR-17.3: rounded to the nearest whole number (66.67 → 67), not down.
  expect(stats).toMatchObject({ total: 3, done: 2, percent: 67 });
});
