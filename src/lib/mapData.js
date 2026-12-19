/**
 * Pure helpers shared by the map renderer, the ETL verifier and unit tests.
 * Keeping them outside the Leaflet component makes map coverage checkable
 * without a browser.
 */

/** True when a country has usable coordinates; World Bank's 0,0 placeholder is not a location. */
export function hasCoordinates(country) {
  if (!country) return false;
  const { latitude, longitude } = country;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (latitude === 0 && longitude === 0) return false;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

/** Countries not drawn as polygons that can still be placed from coordinates. */
export function missingPolygonMarkers(countries, polygonIds) {
  return countries.filter(
    (country) => country && hasCoordinates(country) && !polygonIds.has(country.id),
  );
}

/** Escapes text inserted into Leaflet's HTML tooltips. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

/**
 * Map hover tooltip: country name on the first line, then score, rank and
 * band on the second. One shared helper keeps polygons and microstate markers
 * identical and prevents unescaped names from reaching innerHTML.
 */
export function mapTooltipHtml(country, feature, { countryName, bandLabel, noData }) {
  const name = country ? countryName(country) : feature?.properties?.name ?? '';
  if (!country || country.score === null || country.score === undefined) {
    return `<strong>${escapeHtml(name)}</strong><span>${escapeHtml(noData)}</span>`;
  }
  const parts = [`${Math.round(country.score)}/100`];
  if (country.rank) parts.push(`#${country.rank}`);
  if (country.band) parts.push(bandLabel(country.band));
  return `<strong>${escapeHtml(name)}</strong><span>${escapeHtml(parts.join(' · '))}</span>`;
}

export function markerGeometryFor(countries) {
  return {
    type: 'FeatureCollection',
    features: countries.filter(hasCoordinates).map((country) => ({
      type: 'Feature',
      id: country.id,
      properties: { name: country.name },
      geometry: { type: 'Point', coordinates: [country.longitude, country.latitude] },
    })),
  };
}
