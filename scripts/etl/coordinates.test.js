import { describe, expect, it } from 'vitest';

import { COORDINATE_FALLBACKS, OPENSTREETMAP_RETRIEVED, withCoordinateFallbacks } from './coordinates.mjs';
import { hasCoordinates } from '../../src/lib/mapData.js';

describe('coordinate fallbacks', () => {
  it('fills only rows missing usable coordinates', () => {
    const rows = [
      { id: 'DEU', latitude: 51.1, longitude: 10.4 },
      { id: 'CUW', latitude: null, longitude: null },
      { id: 'SXM', latitude: null, longitude: null },
      { id: 'CHI', latitude: null, longitude: null },
      { id: 'XXX', latitude: null, longitude: null },
    ];
    const out = withCoordinateFallbacks(rows);
    expect(out.find((row) => row.id === 'DEU')).toEqual({ id: 'DEU', latitude: 51.1, longitude: 10.4 });
    for (const id of ['CUW', 'SXM', 'CHI']) {
      expect(hasCoordinates(out.find((row) => row.id === id))).toBe(true);
    }
    expect(out.find((row) => row.id === 'XXX')).toMatchObject({ latitude: null, longitude: null });
  });

  it('keeps primary coordinates when present and every fallback is valid', () => {
    const out = withCoordinateFallbacks([{ id: 'CUW', latitude: 12.1, longitude: -68.9 }]);
    expect(out[0]).toMatchObject({ latitude: 12.1, longitude: -68.9 });
    for (const entry of Object.values(COORDINATE_FALLBACKS)) expect(hasCoordinates(entry)).toBe(true);
    expect(OPENSTREETMAP_RETRIEVED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
