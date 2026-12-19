import { formatCompactNumber, formatCompactUsd, formatPercentPoints } from './format.js';

/** Returns the raw series [[year, value], ...] for one country and indicator. */
export function outlookSeries(outlook, iso3, key) {
  return outlook?.countries?.[iso3]?.[key] ?? [];
}

/** Exact year value, or null when the WEO vintage does not publish it. */
export function outlookValue(outlook, iso3, key, year) {
  const point = outlookSeries(outlook, iso3, key).find(([pointYear]) => pointYear === year);
  return point ? point[1] : null;
}

/** Latest available point, optionally capped at maxYear. */
export function outlookLatest(outlook, iso3, key, maxYear = Infinity) {
  const series = outlookSeries(outlook, iso3, key).filter(([year]) => year <= maxYear);
  if (series.length === 0) return null;
  const [year, value] = series[series.length - 1];
  return { year, value };
}

/** Indicator metadata from the outlook payload, by key. */
export function outlookIndicator(outlook, key) {
  return outlook?.indicators?.find((indicator) => indicator.key === key) ?? null;
}

/** Formats a WEO value according to its unit. */
export function formatOutlookValue(value, unit, locale = 'en-US') {
  const number = Number(value);
  if (value === null || value === undefined || !Number.isFinite(number)) return '—';
  switch (unit) {
    case '%':
      return `${formatPercentPoints(number, locale, 2)}%`;
    case '% of GDP':
      return `${formatPercentPoints(number, locale, 2)}%`;
    case 'USD bn':
      return formatCompactUsd(number * 1e9, locale);
    case 'intl $':
      return formatCompactUsd(number, locale);
    case 'millions':
      return formatCompactNumber(number * 1e6, locale, 2);
    default:
      return formatPercentPoints(number, locale, 2);
  }
}
