import http from 'node:http';
import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { NewUser } from './test-data';

export type Task = {
  id: string;
  title: string;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
  done: boolean;
  /** Calendar date YYYY-MM-DD, or null (FR-17.1). */
  due: string | null;
  /** Grows with every change; sent back in If-Match (FR-18.3). */
  version: number;
  createdAt: string;
};

/** A board column with its cards in order (requirements 3.0, FR-24, FR-25). */
export type BoardColumn = {
  id: string;
  name: string;
  position: number;
  wipLimit: number | null;
  done: boolean;
  cards: (Task & { position: number })[];
};
export type Board = { columns: BoardColumn[] };

export type TaskInput = { title: string; tags?: string[]; priority?: Task['priority']; due?: string | null };

export type Stats = { total: number; done: number; overdue: number; percent: number; today: string; timeZone: string; limit: number };

/** One security log record (FR-22.1). */
export type AuditEvent = {
  id: number;
  at: string;
  type: string;
  actorId: string | null;
  userId: string | null;
  email: string | null;
  ip: string | null;
  details: Record<string, unknown>;
};

export type AuditQuery = { type?: string; userId?: string; email?: string; limit?: number | string };

export type TaskPage = { tasks: Task[]; total: number; page: number; pageSize: number; pages: number };

export type ListQuery = {
  status?: 'open' | 'done';
  dueTo?: string;
  q?: string;
  sort?: string;
  order?: string;
  page?: number | string;
  pageSize?: number | string;
};

export type User = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
};

/**
 * Typed wrapper over the TaskFlow API for test setup and API tests.
 * Raw methods return the response so tests can assert status codes;
 * helpers ending in a noun assert success and return parsed data.
 */
export class ApiClient {
  constructor(
    private readonly request: APIRequestContext,
    private token?: string,
  ) {}

  /** The session token, for handing an API sign-in to a browser page. */
  get authToken(): string | undefined {
    return this.token;
  }

  private headers(): Record<string, string> {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  register(user: Partial<NewUser>): Promise<APIResponse> {
    return this.request.post('/api/users', { data: user });
  }

  login(email: string, password: string): Promise<APIResponse> {
    return this.request.post('/api/login', { data: { email, password } });
  }

  /** Registers the user, logs in and keeps the token for later calls. */
  async signUp(user: NewUser): Promise<string> {
    expect((await this.register(user)).status()).toBe(201);
    const response = await this.login(user.email, user.password);
    expect(response.status()).toBe(200);
    this.token = (await response.json()).token;
    return this.token!;
  }

  createTask(data: unknown): Promise<APIResponse> {
    return this.request.post('/api/tasks', { data, headers: this.headers() });
  }

  async task(input: TaskInput): Promise<Task> {
    const response = await this.createTask(input);
    expect(response.status()).toBe(201);
    return (await response.json()).task;
  }

  /** Lists tasks. A string is a status filter; an object sets any query parameters. */
  listTasks(query?: 'open' | 'done' | ListQuery): Promise<APIResponse> {
    const params = typeof query === 'string' ? { status: query } : query;
    return this.request.get('/api/tasks', {
      headers: this.headers(),
      params: params as Record<string, string | number> | undefined,
    });
  }

  async taskPage(query: ListQuery = {}): Promise<TaskPage> {
    const response = await this.listTasks(query);
    expect(response.status(), await response.text()).toBe(200);
    return response.json();
  }

  me(): Promise<APIResponse> {
    return this.request.get('/api/me', { headers: this.headers() });
  }

  updateMe(data: unknown): Promise<APIResponse> {
    return this.request.patch('/api/me', { data, headers: this.headers() });
  }

  adminUsers(): Promise<APIResponse> {
    return this.request.get('/api/admin/users', { headers: this.headers() });
  }

  blockUser(id: string): Promise<APIResponse> {
    return this.request.post(`/api/admin/users/${id}/block`, { headers: this.headers() });
  }

  auditResponse(query: AuditQuery = {}): Promise<APIResponse> {
    const params = Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)]));
    return this.request.get('/api/admin/audit', { params, headers: this.headers() });
  }

  /** Security log records, newest first. */
  async audit(query: AuditQuery = {}): Promise<AuditEvent[]> {
    const response = await this.auditResponse(query);
    expect(response.status(), await response.text()).toBe(200);
    return (await response.json()).events;
  }

  async myId(): Promise<string> {
    return (await (await this.me()).json()).user.id;
  }

  share(taskId: string, username: string, role: 'viewer' | 'editor' | string): Promise<APIResponse> {
    return this.request.post(`/api/tasks/${taskId}/shares`, { data: { username, role }, headers: this.headers() });
  }

  shares(taskId: string): Promise<APIResponse> {
    return this.request.get(`/api/tasks/${taskId}/shares`, { headers: this.headers() });
  }

  revoke(taskId: string, userId: string): Promise<APIResponse> {
    return this.request.delete(`/api/tasks/${taskId}/shares/${userId}`, { headers: this.headers() });
  }

  sharedTasks(): Promise<APIResponse> {
    return this.request.get('/api/shared-tasks', { headers: this.headers() });
  }

  comments(taskId: string): Promise<APIResponse> {
    return this.request.get(`/api/tasks/${taskId}/comments`, { headers: this.headers() });
  }

  addComment(taskId: string, body: unknown): Promise<APIResponse> {
    return this.request.post(`/api/tasks/${taskId}/comments`, { data: { body }, headers: this.headers() });
  }

  deleteComment(taskId: string, commentId: string): Promise<APIResponse> {
    return this.request.delete(`/api/tasks/${taskId}/comments/${commentId}`, { headers: this.headers() });
  }

  exportCsv(): Promise<APIResponse> {
    return this.request.get('/api/tasks/export.csv', { headers: this.headers() });
  }

  getTask(id: string): Promise<APIResponse> {
    return this.request.get(`/api/tasks/${id}`, { headers: this.headers() });
  }

  boardResponse(): Promise<APIResponse> {
    return this.request.get('/api/board', { headers: this.headers() });
  }

  /** The user's board: columns in order, each with its cards in order. */
  async board(): Promise<Board> {
    const response = await this.boardResponse();
    expect(response.status(), await response.text()).toBe(200);
    return response.json();
  }

  /** The board column with this name; fails the test if there is none. */
  async column(name: string): Promise<BoardColumn> {
    const column = (await this.board()).columns.find((c) => c.name === name);
    expect(column, `column "${name}"`).toBeDefined();
    return column!;
  }

  addColumn(data: unknown): Promise<APIResponse> {
    return this.request.post('/api/board/columns', { data, headers: this.headers() });
  }

  updateColumn(id: string, data: unknown): Promise<APIResponse> {
    return this.request.patch(`/api/board/columns/${id}`, { data, headers: this.headers() });
  }

  deleteColumn(id: string): Promise<APIResponse> {
    return this.request.delete(`/api/board/columns/${id}`, { headers: this.headers() });
  }

  /** PATCH /api/tasks/:id/position; `version` adds If-Match (FR-26.1). */
  moveCard(taskId: string, data: unknown, version?: number): Promise<APIResponse> {
    const headers = { ...this.headers(), ...(version !== undefined && { 'If-Match': `"${version}"` }) };
    return this.request.patch(`/api/tasks/${taskId}/position`, { data, headers });
  }

  updateTask(id: string, data: unknown): Promise<APIResponse> {
    return this.request.patch(`/api/tasks/${id}`, { data, headers: this.headers() });
  }

  /** PATCH with If-Match: the version the caller last saw. */
  updateTaskAt(id: string, version: number | string, data: unknown): Promise<APIResponse> {
    const ifMatch = typeof version === 'number' ? `"${version}"` : version;
    return this.request.patch(`/api/tasks/${id}`, { data, headers: { ...this.headers(), 'If-Match': ifMatch } });
  }

  statsResponse(timeZone?: string): Promise<APIResponse> {
    return this.request.get('/api/stats', { params: timeZone === undefined ? {} : { timeZone }, headers: this.headers() });
  }

  async stats(timeZone?: string): Promise<Stats> {
    const response = await this.statsResponse(timeZone);
    expect(response.status(), await response.text()).toBe(200);
    return response.json();
  }

  deleteTask(id: string): Promise<APIResponse> {
    return this.request.delete(`/api/tasks/${id}`, { headers: this.headers() });
  }

  setAvatar(url: unknown): Promise<APIResponse> {
    return this.request.put('/api/me/avatar', { data: { url }, headers: this.headers() });
  }

  deleteAvatar(): Promise<APIResponse> {
    return this.request.delete('/api/me/avatar', { headers: this.headers() });
  }

  avatar(userId: string): Promise<APIResponse> {
    return this.request.get(`/api/users/${userId}/avatar`, { headers: this.headers() });
  }

  attachments(taskId: string): Promise<APIResponse> {
    return this.request.get(`/api/tasks/${taskId}/attachments`, { headers: this.headers() });
  }

  /** Uploads raw bytes; the file name travels percent-encoded in X-Filename. */
  upload(taskId: string, name: string, data: Buffer | string, contentType = 'application/octet-stream'): Promise<APIResponse> {
    return this.request.post(`/api/tasks/${taskId}/attachments`, {
      data: Buffer.isBuffer(data) ? data : Buffer.from(data),
      headers: { ...this.headers(), 'Content-Type': contentType, 'X-Filename': encodeURIComponent(name) },
    });
  }

  async attachment(taskId: string, name: string, data: Buffer | string): Promise<Attachment> {
    const response = await this.upload(taskId, name, data);
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()).attachment;
  }

  download(taskId: string, attachmentId: string): Promise<APIResponse> {
    return this.request.get(`/api/tasks/${taskId}/attachments/${attachmentId}`, { headers: this.headers() });
  }

  deleteAttachment(taskId: string, attachmentId: string): Promise<APIResponse> {
    return this.request.delete(`/api/tasks/${taskId}/attachments/${attachmentId}`, { headers: this.headers() });
  }

  logout(): Promise<APIResponse> {
    return this.request.post('/api/logout', { headers: this.headers() });
  }

  changePassword(currentPassword: unknown, newPassword: unknown): Promise<APIResponse> {
    return this.request.post('/api/me/password', { data: { currentPassword, newPassword }, headers: this.headers() });
  }

  requestReset(email: unknown): Promise<APIResponse> {
    return this.request.post('/api/password-reset', { data: { email } });
  }

  confirmReset(token: unknown, password: unknown): Promise<APIResponse> {
    return this.request.post('/api/password-reset/confirm', { data: { token, password } });
  }

  /** Reset e-mails sent to this address, newest first (GET /api/dev/outbox, DEV_OUTBOX=1). */
  async outbox(email: string): Promise<ResetMail[]> {
    const response = await this.request.get('/api/dev/outbox', { params: { to: email } });
    expect(response.status(), 'the server must run with DEV_OUTBOX=1').toBe(200);
    return (await response.json()).messages;
  }

  /** Requests a reset link and returns the token from the newest e-mail. */
  async resetToken(email: string): Promise<string> {
    expect((await this.requestReset(email)).status()).toBe(202);
    const [mail] = await this.outbox(email);
    expect(mail, `a reset e-mail for ${email}`).toBeDefined();
    return tokenFromLink(mail.link);
  }
}

export type Attachment = { id: string; name: string; type: string; size: number; uploaderId: string; createdAt: string };

/** Minimal files whose first bytes carry the real type signature. */
export const FILES = {
  png: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
    'base64',
  ),
  jpg: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 0x20), Buffer.from([0xff, 0xd9])]),
  pdf: Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n', 'latin1'),
  txt: Buffer.from('Meeting notes: ship on Friday. Привет 👋\n'),
};

export type ResetMail = { to: string; subject: string; link: string; sentAt: string; expiresAt: string };

export const tokenFromLink = (link: string): string =>
  new URLSearchParams(new URL(link, 'http://x').hash.slice(1)).get('token') ?? '';

/** Header and claims of a JWT, decoded without checking the signature. */
export function decodeJwt(token: string): { header: Record<string, unknown>; claims: Record<string, unknown> } {
  const [header, claims] = token.split('.').slice(0, 2).map((part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8')));
  return { header, claims };
}

/** Builds a JWT from parts; signs it with HS256 when a key is given, otherwise leaves the signature empty. */
export function forgeJwt(header: object, claims: object, key?: string): string {
  const input = [header, claims].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');
  const signature = key ? createHmac('sha256', key).update(input).digest('base64url') : '';
  return `${input}.${signature}`;
}

/**
 * POST /api/password-reset with exactly these headers, Host included. Node's http client is used
 * because a browser-like client may replace Host; reset poisoning needs a forged one (FR-19.5).
 */
export function requestResetWithHeaders(baseURL: string, email: string, headers: Record<string, string>): Promise<number> {
  const body = JSON.stringify({ email });
  return new Promise((resolve, reject) => {
    const request = http.request(
      new URL('/api/password-reset', baseURL),
      { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), ...headers } },
      (response) => {
        response.resume();
        response.on('end', () => resolve(response.statusCode ?? 0));
      },
    );
    request.on('error', reject);
    request.end(body);
  });
}
