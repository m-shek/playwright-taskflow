import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

// "é" can be one code point (U+00E9, NFC: Windows keyboards) or e + U+0301 (NFD: macOS file names, some phones).
const NFC = 'café';
const NFD = 'café';

test('[FN-21 · Unicode] search finds "café" however the accent was typed', async ({ detects, freshUser: { api } }) => {
  detects('FN-21');
  const typedOnMac = await api.task({ title: uniqueTitle(`${NFD} menu`) });
  const typedOnWindows = await api.task({ title: uniqueTitle(`${NFC} terrace`) });

  const ids = async (q: string) => (await api.taskPage({ q })).tasks.map((t) => t.id).sort();

  const both = [typedOnMac.id, typedOnWindows.id].sort();
  expect(await ids(NFC), 'FR-11.1: searching with one code point').toEqual(both);
  expect(await ids(NFD), 'FR-11.1: searching with a combining accent').toEqual(both);
});
