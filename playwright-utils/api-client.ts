import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { NewUser } from './test-data';

export type Task = {
  id: string;
  title: string;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
  done: boolean;
  createdAt: string;
};

export type TaskInput = { title: string; tags?: string[]; priority?: Task['priority'] };

export type TaskPage = { tasks: Task[]; total: number; page: number; pageSize: number; pages: number };

export type ListQuery = {
  status?: 'open' | 'done';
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

  updateTask(id: string, data: unknown): Promise<APIResponse> {
    return this.request.patch(`/api/tasks/${id}`, { data, headers: this.headers() });
  }

  deleteTask(id: string): Promise<APIResponse> {
    return this.request.delete(`/api/tasks/${id}`, { headers: this.headers() });
  }
}
