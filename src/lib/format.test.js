import { describe, expect, it } from 'vitest';

import { formatDecimal, formatPercentPoints, localiseCountryName } from './format.js';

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

describe('formatDecimal', () => {
  it('formats fixed decimals with the locale separator', () => {
    expect(formatDecimal(72.4, 'en-US', 1)).toBe('72.4');
    expect(formatDecimal(72.4, 'tr-TR', 1)).toBe('72,4');
    expect(formatDecimal(0.91, 'tr-TR', 2)).toBe('0,91');
    expect(formatDecimal(Number.NaN, 'en-US', 1)).toBe('—');
  });
});

describe('localiseCountryName', () => {
  const displayNames = new Intl.DisplayNames(['tr-TR'], { type: 'region' });

  it('uses the localized ISO2 name when available', () => {
    expect(localiseCountryName({ iso2: 'DE', name: 'Germany' }, displayNames)).toBe('Almanya');
    expect(localiseCountryName({ iso2: 'CW', name: 'Curacao' }, displayNames)).toBe('Curaçao');
  });

  it('falls back to the source name for non-ISO codes such as Channel Islands JG', () => {
    expect(localiseCountryName({ iso2: 'JG', name: 'Channel Islands' }, displayNames)).toBe('Channel Islands');
    expect(localiseCountryName({ name: 'No ISO' }, displayNames)).toBe('No ISO');
    expect(localiseCountryName(null, displayNames)).toBe('');
  });
});
