import { describe, expect, it } from 'vitest';

import { formatPercentPoints } from './format.js';

describe('formatPercentPoints', () => {
  it('keeps fractional duties instead of rounding them to integers', () => {
    expect(formatPercentPoints(16.5, 'en-US')).toBe('16.5');
    expect(formatPercentPoints(11.5, 'en-US')).toBe('11.5');
    expect(formatPercentPoints(11.5, 'tr-TR')).toBe('11,5');
    expect(formatPercentPoints(12, 'en-US')).toBe('12');
  });

  it('caps at two decimals and handles non-finite values', () => {
    expect(formatPercentPoints(12.345, 'en-US')).toBe('12.35');
    expect(formatPercentPoints(Number.NaN, 'en-US')).toBe('0');
  });
});
