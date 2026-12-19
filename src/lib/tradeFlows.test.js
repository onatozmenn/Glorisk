import { describe, expect, it } from 'vitest';

import { bilateralTrade, topPartners, worldTrade } from './tradeFlows.js';

const TUR = {
  year: 2024,
  world: { exports: 261_778_130_881, imports: 344_010_273_095 },
  exports: { DEU: 22_000_000_000, USA: 15_000_000_000, ITA: 12_000_000_000 },
  imports: { DEU: 25_000_000_000, RUS: 40_000_000_000 },
};
const DEU = {
  year: 2024,
  world: { exports: 1_500_000_000_000, imports: 1_300_000_000_000 },
  exports: { TUR: 24_000_000_000 },
  imports: { TUR: 21_000_000_000 },
};

describe('trade flow helpers', () => {
  it('ranks partners and computes the world goods balance', () => {
    expect(topPartners(TUR, 'exports', 2).map((entry) => entry.id)).toEqual(['DEU', 'USA']);
    expect(topPartners(null, 'exports')).toEqual([]);
    expect(worldTrade(TUR).balance).toBe(TUR.world.exports - TUR.world.imports);
    expect(worldTrade({ world: { exports: 100, imports: null } })).toMatchObject({ exports: 100, imports: null, balance: null });
  });

  it('prefers the reporter figure and falls back to a labelled mirror', () => {
    const both = bilateralTrade(TUR, DEU, 'TUR', 'DEU');
    expect(both.exports).toMatchObject({ value: 22_000_000_000, basis: 'reported', reporterId: 'TUR', year: 2024 });
    expect(both.imports).toMatchObject({ value: 25_000_000_000, basis: 'reported', reporterId: 'TUR' });
    expect(both.balance).toBe(-3_000_000_000);

    // Target imports from origin available, origin's own export figure missing.
    const mirror = bilateralTrade({ year: 2024, exports: {}, imports: {} }, { year: 2023, exports: { TUR: 24 }, imports: { TUR: 21 } }, 'TUR', 'DEU');
    expect(mirror.exports).toMatchObject({ value: 21, basis: 'mirror', reporterId: 'DEU', year: 2023 });
    expect(mirror.imports).toMatchObject({ value: 24, basis: 'mirror', reporterId: 'DEU', year: 2023 });
    expect(bilateralTrade(TUR, DEU, 'TUR', 'TUR')).toBeNull();
    expect(bilateralTrade({}, {}, 'TUR', 'DEU')).toBeNull();
  });
});
