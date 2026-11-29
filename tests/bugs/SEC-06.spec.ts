import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser } from '../../playwright-utils/test-data';

const SECRET_KEYS = ['hash', 'salt', 'password', 'passwordHash'];

/** Paths of secret-looking keys anywhere in a JSON value. */
function findSecretKeys(value: unknown, path = '$'): string[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => findSecretKeys(item, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => [
      ...(SECRET_KEYS.includes(key) ? [`${path}.${key}`] : []),
      ...findSecretKeys(child, `${path}.${key}`),
    ]);
  }
  return [];
}

test('[SEC-06 · API3:2023 · CWE-200] no user response contains credentials', async ({ detects, anonApi, adminApi }) => {
  detects('SEC-06');
  const user = buildUser();

  const responses = {
    register: await anonApi.register(user),
    login: await anonApi.login(user.email, user.password),
    me: await adminApi.me(),
    adminUsers: await adminApi.adminUsers(),
  };

  for (const [name, response] of Object.entries(responses)) {
    expect(response.status(), `${name} must return data, not an error`).toBe(name === 'register' ? 201 : 200);
    const body = await response.json();
    expect(name === 'adminUsers' ? body.users.length : body.user.id).toBeTruthy();
    expect(findSecretKeys(body), `${name} response`).toEqual([]);
  }
});
