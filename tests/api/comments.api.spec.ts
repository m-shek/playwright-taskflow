import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { buildUser, uniqueTitle } from '../../playwright-utils/test-data';

// FR-15: comments on tasks. The stored-XSS detector is tests/bugs/SEC-05a.

test.describe('Comments API', () => {
  test('everyone with access comments; the list is oldest first with authors', { tag: '@FR-15.1' }, async ({ freshUser: owner, request }) => {
    const viewerUser = buildUser();
    const viewer = new ApiClient(request);
    await viewer.signUp(viewerUser);
    const task = await owner.api.task({ title: uniqueTitle('Discussed') });
    await owner.api.share(task.id, viewerUser.username, 'viewer');

    const first = await owner.api.addComment(task.id, '  First from owner  ');
    const second = await viewer.addComment(task.id, 'Reply from viewer');

    expect([first.status(), second.status()]).toEqual([201, 201]);
    const { comments } = await (await owner.api.comments(task.id)).json();
    expect(comments.map((c: { body: string; author: { username: string } }) => [c.author.username, c.body])).toEqual([
      [owner.user.username, 'First from owner'],
      [viewerUser.username, 'Reply from viewer'],
    ]);
    expect((await (await viewer.comments(task.id)).json()).comments).toEqual(comments);
  });

  test('a stranger can neither read nor write comments', { tag: '@FR-15.1' }, async ({ freshUser: owner, anonApi: stranger }) => {
    const task = await owner.api.task({ title: uniqueTitle() });
    await owner.api.addComment(task.id, 'Private note');
    await stranger.signUp(buildUser());

    expect((await stranger.comments(task.id)).status()).toBe(404);
    expect((await stranger.addComment(task.id, 'Hello')).status()).toBe(404);
  });

  for (const [name, body, status] of [
    ['empty', '', 422],
    ['whitespace only', '   ', 422],
    ['not text', 42, 422],
    ['1000 characters', 'c'.repeat(1000), 201],
    ['1001 characters', 'c'.repeat(1001), 422],
  ] as const) {
    test(`a comment that is ${name} returns ${status}`, { tag: '@FR-15.1' }, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle() });

      const response = await api.addComment(task.id, body);

      expect(response.status()).toBe(status);
      if (status === 422) expect((await response.json()).error.field).toBe('body');
    });
  }

  test('the author and the task owner may delete a comment, a viewer may not', { tag: '@FR-15.3' }, async ({ freshUser: owner, request }) => {
    const viewerUser = buildUser();
    const viewer = new ApiClient(request);
    await viewer.signUp(viewerUser);
    const task = await owner.api.task({ title: uniqueTitle() });
    await owner.api.share(task.id, viewerUser.username, 'viewer');
    const ownerComment = (await (await owner.api.addComment(task.id, 'By owner')).json()).comment;
    const viewerComment = (await (await viewer.addComment(task.id, 'By viewer')).json()).comment;
    const viewerSecond = (await (await viewer.addComment(task.id, 'Another by viewer')).json()).comment;

    expect((await viewer.deleteComment(task.id, ownerComment.id)).status()).toBe(403);
    expect((await viewer.deleteComment(task.id, viewerComment.id)).status()).toBe(204);
    expect((await owner.api.deleteComment(task.id, viewerSecond.id)).status()).toBe(204);

    const { comments } = await (await owner.api.comments(task.id)).json();
    expect(comments.map((c: { id: string }) => c.id)).toEqual([ownerComment.id]);
  });

  test('deleting an unknown comment returns 404', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle() });

    expect((await api.deleteComment(task.id, 'missing-comment')).status()).toBe(404);
  });
});
