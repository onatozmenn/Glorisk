import { describe, expect, it } from 'vitest';

import { hasAdValorem, parseDutyRate } from './dutyRate.js';

describe('parseDutyRate', () => {
  it('reads a plain ad-valorem rate', () => {
    expect(parseDutyRate('16.5%')).toEqual({ raw: '16.5%', adValorem: 0.165, kind: 'ad-valorem' });
    expect(parseDutyRate('2.9%').adValorem).toBeCloseTo(0.029, 10);
  });

  it('reads Free as zero', () => {
    expect(parseDutyRate('Free')).toEqual({ raw: 'Free', adValorem: 0, kind: 'free' });
    expect(parseDutyRate(' free ')).toEqual({ raw: 'free', adValorem: 0, kind: 'free' });
  });

  it('keeps the percentage of a compound rate but flags it', () => {
    const parsed = parseDutyRate('6.4¢/kg + 2.5%');
    expect(parsed.kind).toBe('compound');
    expect(parsed.adValorem).toBeCloseTo(0.025, 10);
  });

  it('never turns a specific duty into a percentage', () => {
    const parsed = parseDutyRate('4.4¢/kg');
    expect(parsed.kind).toBe('specific');
    expect(parsed.adValorem).toBeNull();
    expect(parseDutyRate('$1.10/kg').adValorem).toBeNull();
  });

  it('sums multiple percentage components', () => {
    const parsed = parseDutyRate('1.5% + 1.5%');
    expect(parsed.kind).toBe('compound');
    expect(parsed.adValorem).toBeCloseTo(0.03, 10);
  });

  it('reports an empty or unreadable expression honestly', () => {
    expect(parseDutyRate('')).toEqual({ raw: '', adValorem: null, kind: 'none' });
    expect(parseDutyRate(null).kind).toBe('none');
    expect(parseDutyRate('see subheading note').kind).toBe('unparsed');
  });

  it('normalises whitespace in the raw text', () => {
    expect(parseDutyRate('  16.5  %  ').raw).toBe('16.5 %');
  });
});

describe('hasAdValorem', () => {
  it('accepts finite percentages, including zero', () => {
    expect(hasAdValorem(parseDutyRate('16.5%'))).toBe(true);
    expect(hasAdValorem(parseDutyRate('Free'))).toBe(true);
  });

  it('rejects missing or specific-only rates', () => {
    expect(hasAdValorem(parseDutyRate('4.4¢/kg'))).toBe(false);
    expect(hasAdValorem(parseDutyRate(''))).toBe(false);
    expect(hasAdValorem(null)).toBe(false);
  });
});
