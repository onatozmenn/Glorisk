import { describe, expect, it } from 'vitest';

import { EU_MEMBER_ISO3, isEuMemberId } from './tariffRegimes.js';

describe('tariff regimes', () => {
  it('lists the 27 EU member states once', () => {
    expect(EU_MEMBER_ISO3).toHaveLength(27);
    expect(new Set(EU_MEMBER_ISO3).size).toBe(27);
    expect(isEuMemberId('DEU')).toBe(true);
    expect(isEuMemberId('TUR')).toBe(false);
    expect(isEuMemberId('USA')).toBe(false);
    expect(isEuMemberId(undefined)).toBe(false);
  });
});
