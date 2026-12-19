import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SOURCE_CATALOG, SOURCE_GROUPS, SOURCE_BY_ID, sourcesByGroup } from './sources.js';

let COPY;
const hadWindow = typeof globalThis.window !== 'undefined';

beforeAll(async () => {
  if (!hadWindow) globalThis.window = { location: { search: '' } };
  ({ COPY } = await import('../i18n.jsx'));
});

afterAll(() => {
  if (!hadWindow) delete globalThis.window;
});

describe('source catalogue', () => {
  it('has unique ids, https links and a known group for every source', () => {
    const ids = SOURCE_CATALOG.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const source of SOURCE_CATALOG) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.name.length).toBeGreaterThan(2);
      expect(SOURCE_GROUPS).toContain(source.group);
      expect(SOURCE_BY_ID.get(source.id)).toBe(source);
    }
    expect(SOURCE_GROUPS.flatMap((group) => sourcesByGroup(group))).toHaveLength(SOURCE_CATALOG.length);
  });

  it('documents every source in both languages with publisher, role and access details', () => {
    for (const language of ['en', 'tr']) {
      const { sources } = COPY[language];
      for (const source of SOURCE_CATALOG) {
        const entry = sources.catalog[source.id];
        expect(entry, `${language}: missing catalogue entry for ${source.id}`).toBeTruthy();
        expect(entry.name.length).toBeGreaterThan(2);
        expect(entry.publisher.length).toBeGreaterThan(2);
        expect(entry.description.length).toBeGreaterThan(20);
        expect(entry.vintage).toBeTruthy();
        expect(entry.coverage).toBeTruthy();
        expect(entry.access).toBeTruthy();
        expect(sources.groups[source.group]).toBeTruthy();
        expect(sources.groupNotes[source.group]).toBeTruthy();
      }
    }
  });
});
