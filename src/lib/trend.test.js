import { describe, expect, it } from 'vitest';

import { referenceDistribution } from './riskModel.js';
import { buildTrendSeries } from './trend.js';

const flatReference = referenceDistribution(Array.from({ length: 101 }, (_, index) => index));

const references = {
  inflation: flatReference,
  growth: flatReference,
  unemployment: flatReference,
  debt: flatReference,
  currentAccount: flatReference,
  reserves: flatReference,
  stability: flatReference,
  ruleOfLaw: flatReference,
  corruption: flatReference,
  effectiveness: flatReference,
  voice: flatReference,
  regulation: flatReference,
};

// Economic: higher-is-riskier at 80 or lower-is-riskier at 20 both score 80.
// Governance: lower-is-riskier at 80 scores 20.
const fullHistory = {
  inflation: [[2020, 80]],
  growth: [[2020, 20]],
  unemployment: [[2020, 80]],
  debt: [[2020, 80]],
  currentAccount: [[2020, 20]],
  reserves: [[2020, 20]],
  stability: [[2020, 80]],
  ruleOfLaw: [[2020, 80]],
  corruption: [[2020, 80]],
  effectiveness: [[2020, 80]],
  voice: [[2020, 80]],
  regulation: [[2020, 80]],
};

describe('buildTrendSeries', () => {
  it('averages available indicators and blends with the supplied weights', () => {
    const series = buildTrendSeries({ history: fullHistory, references, weights: { economic: 0.5, governance: 0.5 }, fromYear: 2020, toYear: 2020 });
    expect(series).toEqual([{ year: 2020, economic: 80, governance: 20, composite: 50 }]);
    const tilted = buildTrendSeries({ history: fullHistory, references, weights: { economic: 0.8, governance: 0.2 }, fromYear: 2020, toYear: 2020 });
    expect(tilted[0].composite).toBe(68);
  });

  it('drops thin pillars and keeps missing years explicit', () => {
    const history = {
      inflation: [[2020, 50]],
      stability: [[2020, 50]],
      ruleOfLaw: [[2020, 50]],
      corruption: [[2020, 50]],
    };
    const series = buildTrendSeries({ history, references, weights: { economic: 0.5, governance: 0.5 }, fromYear: 2019, toYear: 2021 });
    expect(series).toHaveLength(3);
    expect(series[1]).toEqual({ year: 2020, economic: null, governance: 50, composite: 50 });
    expect(series[0]).toEqual({ year: 2019, economic: null, governance: null, composite: null });
  });
});
