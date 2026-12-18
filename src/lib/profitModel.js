/**
 * Cross-border profit model: the arithmetic behind the market-entry
 * simulator, kept as pure functions so the interface, the tests and the
 * report template all share one implementation.
 *
 * What this is, precisely: a per-unit contribution estimate. The landed unit
 * cost is the product cost plus an ad-valorem tariff, plus international
 * logistics; annual profit subtracts operating expenses from the contribution
 * of every unit sold. That covers the decision "does this product clear its
 * costs in this market at this tariff" and nothing more.
 *
 * What it is not: a customs declaration. Real duty depends on the HS code,
 * origin, valuation method and destination (in the US, even the state for
 * some goods), and rates must come from official sources - USITC's HTS,
 * the EU's Access2Markets, the WTO tariff database. The model takes the rate
 * as an input on purpose. It never guesses one, because a plausible-looking
 * fabricated duty is worse than an honest blank.
 *
 * Two simplifications are worth stating rather than hiding:
 * - Duty applies to the product value, not to freight. That mirrors most
 *   customs regimes, where the customs value is the transaction value of
 *   the goods.
 * - Everything is one currency and one year. No FX path, no inflation, no
 *   payment terms - scenario overrides are how the caller explores those.
 */

/** How a business enters a market. The list mirrors the simulator form. */
export const ENTRY_MODES = [
  { id: 'export', label: 'Direct export' },
  { id: 'local-company', label: 'Local company' },
  { id: 'manufacturing', label: 'Manufacturing investment' },
  { id: 'joint-venture', label: 'Joint venture' },
  { id: 'ecommerce', label: 'E-commerce' },
];

/** Tariff rates the sensitivity bars show: 0 to 100% duty. */
export const TARIFF_GRID = [0, 0.1, 0.25, 0.5, 0.75, 1];

/** Upper bound of the model. Above 100% duty a product is usually not viable anyway. */
export const MAX_TARIFF = 1;

/** A neutral starting point, close to the product mock's textile scenario. */
export const DEFAULT_INPUTS = Object.freeze({
  productCost: 15,
  salePrice: 45,
  annualUnits: 10000,
  unitLogistics: 3,
  annualOperating: 60000,
  tariff: 0.15,
  investment: 0,
});

const toNumber = (value, fallback = 0) => {
  const number = typeof value === 'string' ? Number.parseFloat(value) : Number(value);
  return Number.isFinite(number) ? number : fallback;
};

/** Clamps to a range, mapping non-finite input onto the lower bound. */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Coerces raw form values (strings, empty fields, negatives) into the shape
 * the model expects. Every field is a non-negative number and the tariff is
 * capped at {@link MAX_TARIFF}.
 */
export function normalizeInputs(raw = {}) {
  return {
    productCost: Math.max(0, toNumber(raw.productCost)),
    salePrice: Math.max(0, toNumber(raw.salePrice)),
    annualUnits: Math.max(0, Math.floor(toNumber(raw.annualUnits))),
    unitLogistics: Math.max(0, toNumber(raw.unitLogistics)),
    annualOperating: Math.max(0, toNumber(raw.annualOperating)),
    tariff: clamp(toNumber(raw.tariff), 0, MAX_TARIFF),
    investment: Math.max(0, toNumber(raw.investment)),
  };
}

/** Returns a list of human-readable problems; empty means the inputs are usable. */
export function validateInputs(raw = {}) {
  const inputs = normalizeInputs(raw);
  const problems = [];
  if (inputs.salePrice <= 0) problems.push('salePrice');
  if (inputs.annualUnits <= 0) problems.push('annualUnits');
  if (inputs.productCost <= 0) problems.push('productCost');
  return problems;
}

/**
 * The full calculation for one scenario.
 *
 * `entryUnitCost` is the landed cost of one unit: product cost grown by the
 * tariff, plus logistics. `margin` is null when there is no revenue to divide
 * by - a missing margin is honest, a margin of zero would not be.
 * `breakEvenUnits` is the volume at which profit reaches zero, or null when
 * each unit loses money and no volume can save the operation.
 * `roi` and `paybackYears` are null unless an investment was supplied - and
 * payback is null while the operation loses money, because no profit stream
 * repays anything.
 */
export function computeProfit(raw = {}) {
  const inputs = normalizeInputs(raw);
  const entryUnitCost = inputs.productCost * (1 + inputs.tariff) + inputs.unitLogistics;
  const annualRevenue = inputs.salePrice * inputs.annualUnits;
  const annualLandedCost = entryUnitCost * inputs.annualUnits;
  const annualCost = annualLandedCost + inputs.annualOperating;
  const pretaxProfit = annualRevenue - annualCost;
  const margin = annualRevenue > 0 ? pretaxProfit / annualRevenue : null;
  const unitProfit = inputs.salePrice - entryUnitCost;
  const breakEvenUnits = unitProfit > 0 ? Math.ceil(inputs.annualOperating / unitProfit) : null;
  const roi = inputs.investment > 0 ? pretaxProfit / inputs.investment : null;
  const paybackYears = pretaxProfit > 0 && inputs.investment > 0 ? inputs.investment / pretaxProfit : null;

  return {
    inputs,
    entryUnitCost,
    annualRevenue,
    annualLandedCost,
    annualCost,
    pretaxProfit,
    margin,
    unitProfit,
    breakEvenUnits,
    roi,
    paybackYears,
  };
}

/**
 * Profit across a range of duties, for the sensitivity bars. Rates outside
 * the model's range are clamped by {@link normalizeInputs}, so the output
 * always has one entry per requested rate.
 */
export function tariffSensitivity(raw = {}, rates = TARIFF_GRID) {
  return rates.map((tariff) => {
    const result = computeProfit({ ...raw, tariff });
    return { tariff: result.inputs.tariff, pretaxProfit: result.pretaxProfit, margin: result.margin };
  });
}

/**
 * Runs named scenarios on top of the same inputs. Overrides are partial
 * input patches, so `{ best: { tariff: 0 }, worst: { tariff: 1 } }` asks two
 * questions of one model instead of maintaining two copies of the math.
 * Returns one computeProfit result per scenario, keyed by name.
 */
export function compareScenarios(raw = {}, scenarios = {}) {
  const results = {};
  for (const [name, overrides] of Object.entries(scenarios)) {
    results[name] = computeProfit({ ...raw, ...overrides });
  }
  return results;
}
