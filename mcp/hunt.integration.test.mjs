// End-to-end: the real app, the real detector, through the real MCP server.
// Needs Chromium (npx playwright install chromium). Takes about a minute.
//   npm run test:mcp:e2e
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { ROOT } from './server.mjs';

test('an agent catches SEC-04 by hand and with its detector', { timeout: 300_000 }, async () => {
  const client = new Client({ name: 'e2e', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(ROOT, 'mcp', 'server.mjs')], cwd: ROOT }));
  try {
    // By hand: with SEC-04 on, a user can make themselves an admin.
    const started = await client.callTool({ name: 'start_app', arguments: { defects: ['SEC-04'] } });
    assert.notEqual(started.isError, true, started.content[0].text);
    const { url } = started.structuredContent;
    try {
      const id = Date.now().toString(36);
      const user = { email: `mcp_${id}@example.test`, username: `mcp_${id}`, password: 'Secret-pass-1' };
      const register = await fetch(`${url}/api/users`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(user) });
      assert.equal(register.status, 201, await register.clone().text());
      const login = await fetch(`${url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: user.email, password: user.password }) });
      const { token } = await login.json();
      const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
      await fetch(`${url}/api/me`, { method: 'PATCH', headers: auth, body: JSON.stringify({ role: 'admin' }) });
      const me = await (await fetch(`${url}/api/me`, { headers: auth })).json();
      assert.equal(me.user.role, 'admin', 'SEC-04 should let a user grant themselves the admin role');
    } finally {
      await client.callTool({ name: 'stop_app', arguments: {} });
    }

    // With the detector.
    const hunt = await client.callTool({ name: 'run_detectors', arguments: { defects: ['SEC-04'] } });
    assert.equal(hunt.isError, false, hunt.content[0].text);
    assert.equal(hunt.structuredContent.complete, true, JSON.stringify(hunt.structuredContent, null, 2));
    assert.deepEqual(hunt.structuredContent.caught, ['SEC-04']);
  } finally {
    await client.close();
  }
});
