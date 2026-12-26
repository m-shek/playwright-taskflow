import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, FILES } from '../../playwright-utils/api-client';
import { APP_PORT, STAND_ORIGIN } from '../../playwright-utils/stand';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// FR-13.3: avatar by URL. Images come from the local stand (scripts/image-stand.mjs);
// no test contacts an external service, and refused addresses are refused before connecting.

test.describe('Avatar by URL (FR-13.3)', () => {
  test('a PNG is stored and served back as an inert image', async ({ freshUser: { api } }) => {
    const response = await api.setAvatar(`${STAND_ORIGIN}/avatar.png`);

    expect(response.status()).toBe(200);
    const { user } = await response.json();
    expect(user.avatar).toBe(`/api/users/${user.id}/avatar`);
    const image = await api.avatar(user.id);
    expect(image.status()).toBe(200);
    expect(await image.body()).toEqual(FILES.png);
    expect(image.headers()).toMatchObject({
      'content-type': 'image/png',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
  });

  test('a JPEG is accepted', async ({ freshUser: { api } }) => {
    const { user } = await (await api.setAvatar(`${STAND_ORIGIN}/avatar.jpg`)).json();

    expect((await api.avatar(user.id)).headers()['content-type']).toBe('image/jpeg');
  });

  test('the type comes from the bytes: a PNG sent as text/plain is still a PNG', async ({ freshUser: { api } }) => {
    const response = await api.setAvatar(`${STAND_ORIGIN}/png-as-text`);

    expect(response.status()).toBe(200);
    expect((await api.avatar((await response.json()).user.id)).headers()['content-type']).toBe('image/png');
  });

  test('a new avatar replaces the old one, and it can be removed', async ({ freshUser: { api } }) => {
    await api.setAvatar(`${STAND_ORIGIN}/avatar.png`);
    const { user } = await (await api.setAvatar(`${STAND_ORIGIN}/avatar.jpg`)).json();
    expect((await api.avatar(user.id)).headers()['content-type']).toBe('image/jpeg');

    expect((await api.deleteAvatar()).status()).toBe(204);

    expect((await (await api.me()).json()).user.avatar).toBeNull();
    expect((await api.avatar(user.id)).status()).toBe(404);
  });

  test('other signed-in users can see an avatar; anonymous visitors cannot', async ({ freshUser: { api }, anonApi, request }) => {
    const { user } = await (await api.setAvatar(`${STAND_ORIGIN}/avatar.png`)).json();
    const other = new ApiClient(request);
    await other.signUp(buildUser());

    expect((await other.avatar(user.id)).status()).toBe(200);
    expect((await anonApi.avatar(user.id)).status()).toBe(401);
  });

  test('an image over 1 MB is refused', async ({ freshUser: { api } }) => {
    const response = await api.setAvatar(`${STAND_ORIGIN}/big.png`);

    expect(response.status()).toBe(422);
    expect((await response.json()).error).toEqual({ message: 'Avatar must be at most 1 MB', field: 'url' });
  });

  test('a missing image is refused with the remote status', async ({ freshUser: { api } }) => {
    const response = await api.setAvatar(`${STAND_ORIGIN}/missing.png`);

    expect(response.status()).toBe(422);
    expect((await response.json()).error.message).toBe('Avatar URL answered 404');
  });

  // Both used to leave the request hanging with no answer at all.
  const broken: [string, string, string][] = [
    ['a connection dropped mid-image', '/truncated.png', 'Avatar could not be downloaded'],
    ['an image that trickles in byte by byte past the 5 s limit', '/drip.png', 'Avatar download timed out'],
  ];
  for (const [what, path, message] of broken) {
    test(`${what} is refused, not left hanging`, async ({ freshUser: { api } }) => {
      const response = await api.setAvatar(`${STAND_ORIGIN}${path}`);

      expect(response.status()).toBe(422);
      expect((await response.json()).error).toEqual({ message, field: 'url' });
      expect((await (await api.me()).json()).user.avatar).toBeNull();
    });
  }

  for (const [name, target] of [
    ['an image on the same stand', `${STAND_ORIGIN}/avatar.png`],
    ['the app itself on loopback', `http://127.0.0.1:${APP_PORT}/api/health`],
  ]) {
    test(`a redirect is not followed, even to ${name}`, async ({ freshUser: { api } }) => {
      const response = await api.setAvatar(`${STAND_ORIGIN}/redirect?to=${encodeURIComponent(target)}`);

      expect(response.status()).toBe(422);
      expect((await response.json()).error.message).toBe('Avatar URL redirects; redirects are not followed');
    });
  }

  test('a refused answer is not read to the end: the app hangs up on an endless redirect body', async ({ freshUser: { api }, request }) => {
    const id = uniqueId();
    const response = await api.setAvatar(`${STAND_ORIGIN}/endless-redirect/${id}`);

    expect(response.status()).toBe(422);
    expect((await response.json()).error.message).toBe('Avatar URL redirects; redirects are not followed');
    // The stand counts the moment the app closes the connection; draining would keep it open forever.
    await expect
      .poll(async () => (await (await request.get(`${STAND_ORIGIN}/probes/${id}-closed`)).json()).hits, { timeout: 3_000 })
      .toBe(1);
  });

  // Each of these names a non-public address; none of them is ever contacted.
  const internal = {
    'IPv4 loopback': `http://127.0.0.1:${APP_PORT}/api/health`,
    'another loopback address': `http://127.0.0.2:${APP_PORT}/`,
    'the name localhost': `http://localhost:${APP_PORT}/`,
    'IPv6 loopback': `http://[::1]:${APP_PORT}/`,
    'the unspecified address': `http://0.0.0.0:${APP_PORT}/`,
    'cloud metadata (link-local)': 'http://169.254.169.254/latest/meta-data/',
    'a private network address': 'http://10.0.0.1/',
    'a decimal IP': `http://2130706433:${APP_PORT}/`,
    'a hexadecimal IP': `http://0x7f000001:${APP_PORT}/`,
    'an IPv4-mapped IPv6 address': `http://[::ffff:127.0.0.1]:${APP_PORT}/`,
    // Transition addresses carry an IPv4 address inside; a relay may deliver to it.
    'an IPv4-compatible IPv6 address (::/96)': `http://[::127.0.0.1]:${APP_PORT}/`,
    'a 6to4 address wrapping 127.0.0.1': `http://[2002:7f00:1::]:${APP_PORT}/`,
    'a Teredo address': 'http://[2001:0:4136:e378:8000:63bf:3fff:fdd2]/',
    'a local-use NAT64 address': `http://[64:ff9b:1::7f00:1]:${APP_PORT}/`,
    'the stand under another name (only its exact origin is trusted)': STAND_ORIGIN.replace('127.0.0.1', 'localhost') + '/avatar.png',
  };
  for (const [name, url] of Object.entries(internal)) {
    test(`${name} is refused`, async ({ freshUser: { api } }) => {
      const response = await api.setAvatar(url);

      expect(response.status()).toBe(422);
      expect((await response.json()).error).toEqual({ message: 'Avatar URL must point to a public address', field: 'url' });
    });
  }

  const invalid: [string, unknown, string][] = [
    ['a file URL', 'file:///etc/passwd', 'Avatar URL must use http or https'],
    ['an ftp URL', 'ftp://example.test/a.png', 'Avatar URL must use http or https'],
    ['a javascript URL', 'javascript:alert(1)', 'Avatar URL must use http or https'],
    ['credentials in the URL', `http://user:pass@127.0.0.1:${APP_PORT}/`, 'Avatar URL must not contain credentials'],
    ['the stand origin as userinfo', `${STAND_ORIGIN}@127.0.0.1:${APP_PORT}/`, 'Avatar URL must not contain credentials'],
    ['text that is not a URL', 'not a url', 'Avatar URL is invalid'],
    ['a missing URL', undefined, 'Avatar URL is invalid'],
  ];
  for (const [name, url, message] of invalid) {
    test(`${name} is a validation error`, async ({ freshUser: { api } }) => {
      const response = await api.setAvatar(url);

      expect(response.status()).toBe(422);
      expect((await response.json()).error).toEqual({ message, field: 'url' });
    });
  }

  test('a session that ends during the download stores nothing', async ({ freshUser: { api }, request }) => {
    const held = uniqueId();
    const userId = await api.myId();
    const pending = api.setAvatar(`${STAND_ORIGIN}/held/${held}.png`);
    // The stand has the request and keeps the answer back until it is released.
    await expect.poll(async () => (await (await request.get(`${STAND_ORIGIN}/probes/${held}`)).json()).hits).toBe(1);

    expect((await api.logout()).status()).toBe(204);
    await request.get(`${STAND_ORIGIN}/release/${held}`);

    expect((await pending).status()).toBe(401);
    const other = new ApiClient(request);
    await other.signUp(buildUser());
    expect((await other.avatar(userId)).status(), 'nothing is stored').toBe(404);
  });

  test('setting an avatar needs a session', async ({ anonApi }) => {
    expect((await anonApi.setAvatar(`${STAND_ORIGIN}/avatar.png`)).status()).toBe(401);
  });
});
