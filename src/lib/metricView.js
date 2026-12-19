import { bandFor, bandThresholds } from './riskModel.js';

export const MAP_METRICS = ['composite', 'economic', 'governance'];

/**
 * Re-ranks and re-bands the country list for a map layer. Composite uses the
 * blended score; economic/governance use the pillar score when usable, so
 * missing pillars become no-data rather than being invented.
 */
export function buildMetricView(countries, metric = 'composite') {
  const list = countries.map((country) => {
    const raw = metric === 'composite'
      ? country.score
      : country[metric]?.usable
        ? country[metric].score
        : null;
    return {
      ...country,
      score: raw === null || raw === undefined ? null : Number(Number(raw).toFixed(1)),
    };
  });
  const ranked = list.filter((country) => country.score !== null).sort((a, b) => a.score - b.score);
  const thresholds = bandThresholds(ranked.map((country) => country.score));
  ranked.forEach((country, index) => {
    country.rank = ranked.length - index;
    country.percentileNow = ranked.length < 2 ? 50 : Math.round((index / (ranked.length - 1)) * 100);
    country.band = bandFor(country.score, thresholds);
  });
  for (const country of list) {
    if (country.score === null) {
      country.rank = null;
      country.percentileNow = null;
      country.band = null;
    }
  }
  return { countries: list, thresholds, scoredCount: ranked.length };
}
