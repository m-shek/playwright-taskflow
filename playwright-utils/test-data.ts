import { randomUUID } from 'node:crypto';

export type NewUser = { username: string; email: string; password: string };

/** Short unique suffix: keeps usernames within the 20-character limit. */
export const uniqueId = () => randomUUID().replace(/-/g, '').slice(0, 10);

export function buildUser(overrides: Partial<NewUser> = {}): NewUser {
  const id = uniqueId();
  return {
    username: `user_${id}`,
    email: `user_${id}@example.test`,
    password: 'Secret-pass-1',
    ...overrides,
  };
}

export const uniqueTitle = (prefix = 'Task') => `${prefix} ${uniqueId()}`;

/**
 * The single administrator. The server grants the admin role to the first
 * account registered with ADMIN_EMAIL (FR-12.1); playwright.config.ts passes it in.
 */
export const ADMIN: NewUser = {
  username: 'taskflow_admin',
  email: 'admin@taskflow.test',
  password: 'Admin-pass-123',
};

/**
 * "Due Dec 31, 2099" for "2099-12-31": the due date as the pages show it in the test language,
 * en-US (playwright.config.ts). Built independently of the app's own formatDue (FR-17.8).
 */
export function dueText(due: string, locale = 'en-US'): string {
  const [year, month, day] = due.split('-').map(Number);
  const midnight = new Date(0);
  midnight.setUTCFullYear(year, month - 1, day);
  return `Due ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(midnight)}`;
}
