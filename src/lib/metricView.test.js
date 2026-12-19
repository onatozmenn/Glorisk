import { describe, expect, it } from 'vitest';

import { buildMetricView } from './metricView.js';

const sample = [
  { id: 'AAA', score: 10, economic: { usable: true, score: 80 }, governance: { usable: false, score: null } },
  { id: 'BBB', score: 50, economic: { usable: true, score: 20 }, governance: { usable: true, score: 70 } },
  { id: 'CCC', score: 90, economic: { usable: false, score: null }, governance: { usable: true, score: 30 } },
];

describe('buildMetricView', () => {
  it('re-ranks by economic risk and drops countries without that pillar', () => {
    const view = buildMetricView(sample, 'economic');
    expect(view.scoredCount).toBe(2);
    expect(view.countries.find((c) => c.id === 'BBB')).toMatchObject({ score: 20, rank: 2 });
    expect(view.countries.find((c) => c.id === 'AAA')).toMatchObject({ score: 80, rank: 1 });
    expect(view.countries.find((c) => c.id === 'CCC')).toMatchObject({ score: null, band: null, rank: null });
    expect(view.thresholds).toHaveLength(4);
    // Bands are global quintiles of the filtered sample, so a two-country sample
    // still gets monotonic thresholds.
    expect(view.thresholds[0]).toBeLessThanOrEqual(view.thresholds[3]);
  });

  it('switches to governance scores and keeps composite untouched', () => {
    const governance = buildMetricView(sample, 'governance');
    expect(governance.countries.find((c) => c.id === 'BBB').score).toBe(70);
    const composite = buildMetricView(sample, 'composite');
    expect(composite.countries.map((c) => c.score)).toEqual([10, 50, 90]);
    expect(composite.scoredCount).toBe(3);
  });
});
