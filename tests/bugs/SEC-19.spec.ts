import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-19 · API4:2023 · CWE-770] pageSize is capped at 50', async ({ detects, freshUser: { api } }) => {
  detects('SEC-19');

  expect((await api.listTasks({ pageSize: 50 })).status(), 'pageSize=50').toBe(200);
  for (const pageSize of [51, 100_000]) {
    const response = await api.listTasks({ pageSize });
    expect(response.status(), `pageSize=${pageSize}`).toBe(422);
    expect((await response.json()).error.field).toBe('pageSize');
  }
});
