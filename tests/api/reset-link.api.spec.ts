import { test, expect } from '../../playwright-utils/fixtures';
import { requestResetWithHeaders } from '../../playwright-utils/api-client';

// FR-19.5: the reset link is built from APP_URL only. Real case class: password reset poisoning
// through a forged Host header (PortSwigger Web Security Academy, "Password reset poisoning").
test.describe('Reset link address (FR-19.5)', () => {
  for (const [name, headers] of [
    ['Host', { host: 'evil.example' }],
    ['X-Forwarded-Host', { 'x-forwarded-host': 'evil.example' }],
    ['Origin', { origin: 'http://evil.example' }],
  ] as const) {
    test(`a forged ${name} header does not change the link`, { tag: '@FR-19.5' }, async ({ freshUser: { user, api }, baseURL }) => {
      expect(await requestResetWithHeaders(baseURL!, user.email, headers)).toBe(202);
      const [mail] = await api.outbox(user.email);
      expect(mail, 'a reset e-mail').toBeDefined();

      expect(new URL(mail.link).origin).toBe(new URL(baseURL!).origin);
      expect(mail.link).not.toContain('evil.example');
    });
  }
});
