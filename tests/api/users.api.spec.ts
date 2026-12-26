import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// header.claims.signature, each part base64url (FR-21.2).
const JWT_FORMAT = /^[\w-]+\.[\w-]+\.[\w-]{43}$/;

test.describe('Users API: registration', () => {
  test('registers a user and never returns the password', { tag: ['@FR-1.1', '@FR-1.7'] }, async ({ anonApi }) => {
    const user = buildUser();

    const response = await anonApi.register(user);

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.user).toEqual({
      id: expect.any(String),
      username: user.username,
      email: user.email,
      displayName: '',
      role: 'user',
      timeZone: null,
      avatar: null,
    });
    expect(JSON.stringify(body)).not.toContain(user.password);
  });

  // Boundary values around the 3-20 character username rule.
  for (const { length, status } of [
    { length: 2, status: 422 },
    { length: 3, status: 201 },
    { length: 20, status: 201 },
    { length: 21, status: 422 },
  ]) {
    test(`username of ${length} characters returns ${status}`, { tag: '@FR-1.2' }, async ({ anonApi }) => {
      // Three BMP characters exercise the same length boundary with 36 random
      // bits, instead of only 256 possible names ("u" + two hex digits).
      const id = uniqueId();
      const username = length === 3
        ? [0, 3, 6].map((offset) => String.fromCharCode(0x4e00 + parseInt(id.slice(offset, offset + 3), 16))).join('')
        : `u${id}${'x'.repeat(20)}`.slice(0, length);

      const response = await anonApi.register(buildUser({ username }));

      expect(response.status()).toBe(status);
      if (status === 422) {
        expect((await response.json()).error.field).toBe('username');
      } else {
        expect((await response.json()).user.username).toBe(username);
      }
    });
  }

  for (const { length, status } of [
    { length: 7, status: 422 },
    { length: 8, status: 201 },
    { length: 64, status: 201 },
    { length: 65, status: 422 },
  ]) {
    test(`password of ${length} characters returns ${status}`, { tag: '@FR-1.4' }, async ({ anonApi }) => {
      const response = await anonApi.register(buildUser({ password: 'p'.repeat(length) }));

      expect(response.status()).toBe(status);
      if (status === 422) expect((await response.json()).error.field).toBe('password');
    });
  }

  for (const email of ['plainaddress', 'no-domain@', '@no-user.test', 'spaces in@mail.test']) {
    test(`rejects invalid email "${email}"`, { tag: '@FR-1.3' }, async ({ anonApi }) => {
      const response = await anonApi.register(buildUser({ email }));

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('email');
    });
  }

  test('rejects a duplicate email regardless of letter case', { tag: '@FR-1.5' }, async ({ anonApi }) => {
    const user = buildUser();
    await anonApi.register(user);

    const response = await anonApi.register(
      buildUser({ email: user.email.toUpperCase() }),
    );

    expect(response.status()).toBe(409);
    expect((await response.json()).error).toEqual({
      message: 'Email is already registered',
      field: 'email',
    });
  });

  test('rejects a duplicate username regardless of letter case', { tag: '@FR-1.5' }, async ({ anonApi }) => {
    const user = buildUser();
    await anonApi.register(user);

    const response = await anonApi.register(buildUser({ username: user.username.toUpperCase() }));

    expect(response.status()).toBe(409);
    expect((await response.json()).error.field).toBe('username');
  });

  // A Buffer is sent as raw bytes; a plain string would be serialised as a valid JSON string.
  for (const [name, raw] of [
    ['truncated JSON', '{"username": '],
    ['a JSON string instead of an object', '"user"'],
    ['a JSON array instead of an object', '[]'],
  ]) {
    test(`returns 400 for ${name}`, async ({ request }) => {
      const response = await request.post('/api/users', {
        headers: { 'Content-Type': 'application/json' },
        data: Buffer.from(raw),
      });

      expect(response.status()).toBe(400);
    });
  }
});

test.describe('Users API: login', () => {
  for (const variant of ['uppercase', 'whitespace', 'both'] as const) {
    test(`normalises ${variant} email and authenticates the same user`, { tag: ['@FR-1.3', '@FR-2.1'] }, async ({ request, anonApi }) => {
      const user = buildUser();
      const registration = await anonApi.register(user);
      expect(registration.status()).toBe(201);
      const expectedUser = (await registration.json()).user;
      let email = variant === 'whitespace' ? user.email : user.email.toUpperCase();
      if (variant !== 'uppercase') email = ` \t${email}\r\n `;

      const response = await anonApi.login(email, user.password);

      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.user).toEqual(expectedUser);
      expect(body.token).toMatch(JWT_FORMAT);
      const me = await request.get('/api/me', { headers: { Authorization: `Bearer ${body.token}` } });
      expect(me.status()).toBe(200);
      expect(await me.json()).toEqual({ user: expectedUser });
    });
  }

  test('returns a token for valid credentials', { tag: '@FR-2.1' }, async ({ anonApi }) => {
    const user = buildUser();
    await anonApi.register(user);

    const response = await anonApi.login(user.email, user.password);

    expect(response.status()).toBe(200);
    expect((await response.json()).token).toMatch(JWT_FORMAT);
  });

  test('uses the same message for a wrong password and an unknown email', { tag: '@FR-2.2' }, async ({ anonApi }) => {
    const user = buildUser();
    await anonApi.register(user);

    const wrongPassword = await anonApi.login(user.email, 'Wrong-pass-1');
    const unknownEmail = await anonApi.login(`nobody_${uniqueId()}@example.test`, user.password);

    expect(wrongPassword.status()).toBe(401);
    expect(unknownEmail.status()).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
  });

  test('invalidates the token on logout', { tag: '@FR-2.4' }, async ({ request, anonApi }) => {
    const token = await anonApi.signUp(buildUser());
    const headers = { Authorization: `Bearer ${token}` };

    expect((await request.post('/api/logout', { headers })).status()).toBe(204);

    expect((await request.get('/api/me', { headers })).status()).toBe(401);
  });
});
