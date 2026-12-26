import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueId, uniqueTitle } from '../../playwright-utils/test-data';

// Real defects found by probing the app with bug classes from the Gemini list.
// Reports: docs/findings/R-01.md, R-02.md.

test.describe('[R-01] invisible text is treated as empty', { tag: '@FR-5.3' }, () => {
  const invisible = ['​', '​ ', '⁠﻿', '‍‌'];

  for (const text of invisible) {
    const shown = [...text].map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`).join(' ');

    test(`task title of ${shown} is rejected`, async ({ freshUser: { api } }) => {
      const response = await api.createTask({ title: text });

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('title');
    });

    test(`comment of ${shown} is rejected`, async ({ freshUser: { api } }) => {
      const task = await api.task({ title: uniqueTitle() });

      const response = await api.addComment(task.id, text);

      expect(response.status()).toBe(422);
    });
  }

  test('an invisible tag is dropped like an empty one', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle(), tags: ['qa', '​'] });

    expect(task.tags).toEqual(['qa']);
  });

  test('a username made of invisible characters is rejected', async ({ anonApi }) => {
    // Three zero-width spaces passed the 3-character minimum: an "empty" name to impersonate others.
    const response = await anonApi.register(buildUser({ username: '​​​' }));

    expect(response.status()).toBe(422);
    expect((await response.json()).error.field).toBe('username');
  });

  test('zero-width joiners inside visible text are kept', async ({ freshUser: { api } }) => {
    const family = '👩‍💻 code review';

    const task = await api.task({ title: family });

    expect(task.title).toBe(family);
  });
});

test.describe('[R-02] length limits count visible characters', { tag: '@FR-5.1' }, () => {
  test('a title of 100 emoji is accepted, 101 is rejected', async ({ freshUser: { api } }) => {
    // Each emoji is two UTF-16 code units: 60 emoji used to be rejected as "too long".
    expect((await api.createTask({ title: '😀'.repeat(100) })).status()).toBe(201);
    expect((await api.createTask({ title: '😀'.repeat(101) })).status()).toBe(422);
  });

  test('letters with combining accents count once', async ({ freshUser: { api } }) => {
    // "é" typed as e + U+0301 is one visible character.
    const response = await api.createTask({ title: 'é'.repeat(100) });

    expect(response.status()).toBe(201);
  });

  test('a flag or a family emoji is one character in a tag', async ({ freshUser: { api } }) => {
    const tag = '🇰🇿'.repeat(10) + '👨‍👩‍👧'.repeat(10);

    expect((await api.createTask({ title: uniqueTitle(), tags: [tag] })).status()).toBe(201);
    expect((await api.createTask({ title: uniqueTitle(), tags: [tag + 'x'] })).status()).toBe(422);
  });

  test('one character stacked with thousands of combining marks is still rejected', { tag: '@FR-5.2' }, async ({ freshUser: { api } }) => {
    // Counting visible characters must not open a hole: "Zalgo" text is one grapheme but kilobytes long.
    const response = await api.createTask({ title: 'Z' + '̶'.repeat(2000) });

    expect(response.status()).toBe(422);
    expect((await response.json()).error.field).toBe('title');
  });

  test('comments are counted the same way', async ({ freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle() });

    expect((await api.addComment(task.id, '😀'.repeat(1000))).status()).toBe(201);
    expect((await api.addComment(task.id, '😀'.repeat(1001))).status()).toBe(422);
  });

  test('usernames are counted the same way', async ({ anonApi }) => {
    expect((await anonApi.register(buildUser({ username: `${'é'.normalize('NFD').repeat(10)}${uniqueId()}` }))).status()).toBe(201);
  });
});
