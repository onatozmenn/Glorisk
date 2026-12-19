export function formatValue(value, unit, locale = 'en-US') {
  if (value === null || value === undefined) return '—';
  const compactNumber = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const rounded = Math.abs(value) >= 1000 ? compactNumber.format(value) : new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
  if (!unit) return rounded;
  return unit === '%' ? `${rounded}%` : `${rounded} ${unit}`;
}

/**
 * Formats a percentage value already expressed in points ("11.5" -> "11.5" in
 * en-US, "11,5" in tr-TR) without the % sign, so a quoted duty and the tariff
 * fed to the arithmetic can never disagree through rounding.
 */
export function formatPercentPoints(value, locale = 'en-US', maximumFractionDigits = 2) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(number);
}

/** Formats a plain decimal with a fixed number of digits in the given locale. */
export function formatDecimal(value, locale = 'en-US', digits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(number);
}

/** Compact US-dollar amount, e.g. $261.8B, from a value already in dollars. */
export function formatCompactUsd(value, locale = 'en-US') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(number);
}

/** Compact count, e.g. 85M people, in the active locale. */
export function formatCompactNumber(value, locale = 'en-US', maximumFractionDigits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits }).format(number);
}

export function formatDate(iso, locale) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Localizes a country name via ISO2, falling back to the source name for non-ISO codes. */
export function localiseCountryName(country, displayNames) {
  if (!country) return '';
  const code = country.iso2?.toUpperCase();
  if (!code || !displayNames) return country.name ?? '';
  try {
    const localized = displayNames.of(code);
    // World Bank custom codes such as Channel Islands ("JG") echo the code
    // itself; keep the readable English/source name rather than showing "JG".
    if (!localized || localized.toUpperCase() === code) return country.name ?? '';
    return localized;
  } catch {
    return country.name ?? '';
  }
}

/** Removes diacritics so that "Turkiye" also matches "Türkiye". */
export function normalise(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
