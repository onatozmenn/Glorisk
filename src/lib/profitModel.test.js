import { describe, expect, it } from 'vitest';

import {
  DEFAULT_INPUTS,
  MAX_TARIFF,
  TARIFF_GRID,
  compareScenarios,
  computeProfit,
  normalizeInputs,
  tariffSensitivity,
  validateInputs,
} from './profitModel.js';

// The textile scenario shown in the product mock: 15/45/10000/3/60000 at 15%.
const mock = {
  productCost: 15,
  salePrice: 45,
  annualUnits: 10000,
  unitLogistics: 3,
  annualOperating: 60000,
  tariff: 0.15,
};

describe('normalizeInputs', () => {
  it('accepts form strings and empty fields', () => {
    const inputs = normalizeInputs({ productCost: '15', salePrice: '', annualUnits: '10000.9' });
    expect(inputs.productCost).toBe(15);
    expect(inputs.salePrice).toBe(0);
    expect(inputs.annualUnits).toBe(10000);
  });

  it('never produces negative quantities', () => {
    const inputs = normalizeInputs({ productCost: -5, annualUnits: -3, tariff: -0.2 });
    expect(inputs.productCost).toBe(0);
    expect(inputs.annualUnits).toBe(0);
    expect(inputs.tariff).toBe(0);
  });

  it('caps the tariff at the model maximum', () => {
    expect(normalizeInputs({ tariff: 4 }).tariff).toBe(MAX_TARIFF);
  });
});

describe('validateInputs', () => {
  it('accepts the mock scenario', () => {
    expect(validateInputs(mock)).toEqual([]);
  });

  it('names the fields that make the calculation meaningless', () => {
    expect(validateInputs({ ...mock, salePrice: 0 })).toContain('salePrice');
    expect(validateInputs({ ...mock, annualUnits: 0 })).toContain('annualUnits');
    expect(validateInputs({})).toEqual(expect.arrayContaining(['salePrice', 'annualUnits', 'productCost']));
  });
});

describe('computeProfit', () => {
  it('reproduces the product mock exactly', () => {
    const result = computeProfit(mock);
    expect(result.entryUnitCost).toBeCloseTo(20.25, 10);
    expect(result.annualRevenue).toBe(450000);
    expect(result.annualLandedCost).toBe(202500);
    expect(result.annualCost).toBe(262500);
    expect(result.pretaxProfit).toBe(187500);
    expect(result.margin).toBeCloseTo(0.4167, 3);
    expect(result.unitProfit).toBeCloseTo(24.75, 10);
  });

  it('charges duty on the product value, not on logistics', () => {
    const result = computeProfit({ ...mock, unitLogistics: 0, tariff: 0.5 });
    expect(result.entryUnitCost).toBeCloseTo(22.5, 10);
  });

  it('reports a null margin when there is no revenue to divide by', () => {
    const result = computeProfit({ ...mock, annualUnits: 0 });
    expect(result.annualRevenue).toBe(0);
    expect(result.margin).toBeNull();
    expect(result.pretaxProfit).toBe(-60000);
  });

  it('carries losses rather than clamping at zero', () => {
    const result = computeProfit({ ...mock, tariff: 1, annualUnits: 1000 });
    // Landed cost 33/unit against a 45 price still clears the unit, but the
    // fixed costs do not: 12 * 1000 - 60000.
    expect(result.unitProfit).toBeCloseTo(12, 10);
    expect(result.pretaxProfit).toBe(-48000);
    expect(result.margin).toBeLessThan(0);
  });

  it('computes the break-even volume from the unit contribution', () => {
    const result = computeProfit(mock);
    // 60000 / 24.75 = 2424.24 -> the first whole unit that clears fixed costs.
    expect(result.breakEvenUnits).toBe(2425);
    expect(result.breakEvenUnits * result.unitProfit).toBeGreaterThanOrEqual(60000);
  });

  it('reports no break-even when every unit loses money', () => {
    const result = computeProfit({ ...mock, salePrice: 10, tariff: 0.5 });
    expect(result.unitProfit).toBeLessThan(0);
    expect(result.breakEvenUnits).toBeNull();
  });

  it('computes ROI and payback when an investment is supplied', () => {
    const result = computeProfit({ ...mock, investment: 250000 });
    expect(result.roi).toBeCloseTo(0.75, 10);
    expect(result.paybackYears).toBeCloseTo(250000 / 187500, 10);
  });

  it('reports no ROI without an investment, and no payback while losing money', () => {
    expect(computeProfit(mock).roi).toBeNull();
    expect(computeProfit(mock).paybackYears).toBeNull();
    expect(computeProfit({ ...mock, investment: 250000, tariff: 1, annualUnits: 1000 }).paybackYears).toBeNull();
  });
});

describe('tariffSensitivity', () => {
  it('reproduces every bar in the product mock', () => {
    const bars = tariffSensitivity(mock);
    expect(bars.map((bar) => bar.tariff)).toEqual(TARIFF_GRID);
    const profitAt = Object.fromEntries(bars.map((bar) => [bar.tariff, bar.pretaxProfit]));
    expect(profitAt[0]).toBe(210000);
    expect(profitAt[0.1]).toBe(195000);
    expect(profitAt[0.25]).toBe(172500);
    expect(profitAt[0.5]).toBe(135000);
    expect(profitAt[0.75]).toBe(97500);
    expect(profitAt[1]).toBe(60000);
  });

  it('falls monotonically as the duty rises', () => {
    const profits = tariffSensitivity(mock).map((bar) => bar.pretaxProfit);
    for (let index = 1; index < profits.length; index += 1) {
      expect(profits[index]).toBeLessThan(profits[index - 1]);
    }
  });

  it('clamps rates outside the model range instead of dropping them', () => {
    const bars = tariffSensitivity(mock, [-0.5, 3]);
    expect(bars).toHaveLength(2);
    expect(bars[0].tariff).toBe(0);
    expect(bars[1].tariff).toBe(MAX_TARIFF);
  });
});

describe('compareScenarios', () => {
  it('runs each scenario as a patch of the same inputs', () => {
    const results = compareScenarios(mock, {
      best: { tariff: 0 },
      base: {},
      worst: { tariff: 1 },
    });
    expect(results.base.pretaxProfit).toBe(187500);
    expect(results.best.pretaxProfit).toBe(210000);
    expect(results.worst.pretaxProfit).toBe(60000);
    expect(results.best.inputs.salePrice).toBe(mock.salePrice);
  });

  it('returns an empty object when no scenarios are asked for', () => {
    expect(compareScenarios(mock)).toEqual({});
  });
});

describe('model defaults', () => {
  it('ships a default scenario that is valid and profitable', () => {
    expect(validateInputs(DEFAULT_INPUTS)).toEqual([]);
    expect(computeProfit(DEFAULT_INPUTS).pretaxProfit).toBeGreaterThan(0);
  });
});
