/**
 * Builds pillar and composite trajectories from a country's raw indicator
 * history and the published reference distributions. Mirrors the ETL rule:
 * a pillar is charted only when at least half its indicators have an
 * observation in that year.
 */

import {
  ECONOMIC_INDICATORS,
  GOVERNANCE_INDICATORS,
  pillarScore,
  scoreIndicator,
  totalRisk,
} from './riskModel.js';

function valueInYear(points, year) {
  if (!points) return null;
  const found = points.find(([pointYear]) => pointYear === year);
  return found ? found[1] : null;
}

function pillarAt(definitions, history, references, year) {
  const scores = definitions.map((definition) =>
    scoreIndicator(valueInYear(history?.[definition.key], year), references?.[definition.key], definition.direction),
  );
  const { score, coverage } = pillarScore(scores);
  return coverage >= 0.5 && score !== null ? Number(score.toFixed(1)) : null;
}

export function buildTrendSeries({ history, references, weights, fromYear, toYear } = {}) {
  if (!history || !references) return [];
  const years = new Set();
  for (const points of Object.values(history)) {
    for (const [year] of points ?? []) years.add(year);
  }
  if (years.size === 0) return [];
  const sorted = [...years].sort((a, b) => a - b);
  const first = Number.isFinite(fromYear) ? fromYear : sorted[0];
  const last = Number.isFinite(toYear) ? toYear : sorted[sorted.length - 1];
  const series = [];
  for (let year = first; year <= last; year += 1) {
    const economic = pillarAt(ECONOMIC_INDICATORS, history, references, year);
    const governance = pillarAt(GOVERNANCE_INDICATORS, history, references, year);
    const composite = totalRisk(economic, governance, weights);
    series.push({
      year,
      economic,
      governance,
      composite: composite === null ? null : Number(composite.toFixed(1)),
    });
  }
  return series;
}
