import { describe, expect, it } from 'vitest';

import { formatOutlookValue, outlookLatest, outlookValue } from './outlook.js';

const sample = {
  baseYear: 2025,
  forecastFrom: 2026,
  indicators: [{ key: 'growth', code: 'NGDP_RPCH', unit: '%', label: 'Real GDP growth' }],
  countries: {
    TUR: {
      growth: [[2024, 3.5], [2025, 3.7], [2026, 2.7], [2027, 3.6]],
    },
  },
};

describe('outlook helpers', () => {
  it('reads values and latest observations capped by year', () => {
    expect(outlookValue(sample, 'TUR', 'growth', 2026)).toBe(2.7);
    expect(outlookValue(sample, 'TUR', 'growth', 2030)).toBeNull();
    expect(outlookValue(sample, 'DEU', 'growth', 2026)).toBeNull();
    expect(outlookLatest(sample, 'TUR', 'growth')).toEqual({ year: 2027, value: 3.6 });
    expect(outlookLatest(sample, 'TUR', 'growth', 2025)).toEqual({ year: 2025, value: 3.7 });
  });

  it('formats values by unit and locale', () => {
    expect(formatOutlookValue(2.7, '%', 'en-US')).toBe('2.7%');
    expect(formatOutlookValue(-1.25, '% of GDP', 'tr-TR')).toBe('-1,25%');
    expect(formatOutlookValue(1500, 'USD bn', 'en-US')).toMatch(/\$/);
    expect(formatOutlookValue(85, 'millions', 'en-US')).toMatch(/M/);
    expect(formatOutlookValue(null, '%', 'en-US')).toBe('—');
  });
});
