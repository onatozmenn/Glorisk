import { describe, expect, it } from 'vitest';

import { hasAdValorem, parseDutyRate, parseEuDutyRate } from './dutyRate.js';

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

describe('parseEuDutyRate', () => {
  it('reads decimal-comma percentages as ad valorem', () => {
    expect(parseEuDutyRate('12')).toEqual({ raw: '12', adValorem: 0.12, kind: 'ad-valorem' });
    expect(parseEuDutyRate('11,5')).toEqual({ raw: '11,5', adValorem: 0.115, kind: 'ad-valorem' });
    expect(parseEuDutyRate('5,1 ( 18 )').adValorem).toBeCloseTo(0.051, 10);
  });

  it('reads Free with or without footnote references as zero', () => {
    expect(parseEuDutyRate('Free')).toEqual({ raw: 'Free', adValorem: 0, kind: 'free' });
    expect(parseEuDutyRate('Free ( 18 )')).toEqual({ raw: 'Free ( 18 )', adValorem: 0, kind: 'free' });
  });

  it('never converts specific or compound formulas into a percentage', () => {
    for (const text of [
      '52 €/1 000 p/st',
      '0,9 €/% vol/hl + 7,2 €/hl',
      '17,3 MIN 1 €/% vol/hl',
      '10,2 + 93,1 €/100 kg/net ( 18 )',
      '12 MIN 0,4 €/100 kg/net',
      '(9 + EA) MAX (18,7 + AD S/Z) ( 49 )',
    ]) {
      const parsed = parseEuDutyRate(text);
      expect(parsed.adValorem).toBeNull();
      expect(['specific', 'compound']).toContain(parsed.kind);
    }
  });

  it('does not treat €/% vol/hl as an ad-valorem percentage', () => {
    const parsed = parseEuDutyRate('1,3 €/% vol/hl MIN 7,2 €/hl');
    expect(parsed.adValorem).toBeNull();
    expect(parsed.kind).toBe('compound');
  });

  it('reports footnote-only and empty cells honestly', () => {
    expect(parseEuDutyRate('( 64 )')).toEqual({ raw: '( 64 )', adValorem: null, kind: 'note' });
    expect(parseEuDutyRate('')).toEqual({ raw: '', adValorem: null, kind: 'none' });
    expect(parseEuDutyRate(null).kind).toBe('none');
  });
});

describe('hasAdValorem', () => {
  it('accepts finite percentages, including zero', () => {
    expect(hasAdValorem(parseDutyRate('16.5%'))).toBe(true);
    expect(hasAdValorem(parseDutyRate('Free'))).toBe(true);
    expect(hasAdValorem(parseEuDutyRate('11,5'))).toBe(true);
  });

  it('rejects missing or specific-only rates', () => {
    expect(hasAdValorem(parseDutyRate('4.4¢/kg'))).toBe(false);
    expect(hasAdValorem(parseDutyRate(''))).toBe(false);
    expect(hasAdValorem(null)).toBe(false);
    expect(hasAdValorem(parseEuDutyRate('52 €/1 000 p/st'))).toBe(false);
    expect(hasAdValorem(parseEuDutyRate('( 64 )'))).toBe(false);
  });
});
