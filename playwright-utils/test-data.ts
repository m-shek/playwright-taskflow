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
