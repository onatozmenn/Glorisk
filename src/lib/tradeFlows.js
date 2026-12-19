/** Helpers for the per-country UN Comtrade files. Values are in current USD. */

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

/** Largest partners for 'exports' or 'imports'. */
export function topPartners(trade, flow = 'exports', limit = 5) {
  const entries = trade?.[flow] ?? {};
  return Object.entries(entries)
    .map(([id, value]) => ({ id, value: positive(value) }))
    .filter((entry) => entry.id && entry.value !== null)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

/** World goods exports and imports plus their difference; null if unavailable. */
export function worldTrade(trade) {
  const exportsValue = positive(trade?.world?.exports);
  const importsValue = positive(trade?.world?.imports);
  if (exportsValue === null && importsValue === null) return null;
  const balance = exportsValue !== null && importsValue !== null ? exportsValue - importsValue : null;
  return { year: trade?.year ?? null, exports: exportsValue, imports: importsValue, balance };
}

/**
 * Goods trade between two partners. The reporter's own figure wins; if it is
 * missing the partner-reported mirror is returned and marked as such, never
 * silently blended.
 *
 * - exports: origin -> destination (origin's exports, else destination's imports)
 * - imports: origin <- destination (origin's imports, else destination's exports)
 */
export function bilateralTrade(originTrade, targetTrade, originId, targetId) {
  if (!originId || !targetId || originId === targetId) return null;
  const pick = (primaryValue, primaryReporter, primaryYear, mirrorValue, mirrorReporter, mirrorYear, basis) => {
    if (primaryValue !== null) {
      return { value: primaryValue, basis: 'reported', reporterId: primaryReporter, year: primaryYear, direction: basis };
    }
    if (mirrorValue !== null) {
      return { value: mirrorValue, basis: 'mirror', reporterId: mirrorReporter, year: mirrorYear, direction: basis };
    }
    return null;
  };

  const exports = pick(
    positive(originTrade?.exports?.[targetId]), originId, originTrade?.year,
    positive(targetTrade?.imports?.[originId]), targetId, targetTrade?.year,
    'exports',
  );
  const imports = pick(
    positive(originTrade?.imports?.[targetId]), originId, originTrade?.year,
    positive(targetTrade?.exports?.[originId]), targetId, targetTrade?.year,
    'imports',
  );
  if (!exports && !imports) return null;
  const balance = exports && imports ? exports.value - imports.value : null;
  return { originId, targetId, exports, imports, balance };
}
