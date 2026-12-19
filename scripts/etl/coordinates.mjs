/**
 * The World Bank country endpoint leaves three scored territories without
 * coordinates (it returns 0,0). Their centres are completed from the open
 * OpenStreetMap Nominatim geocoder, queried once per place with a descriptive
 * User-Agent; the values are pinned here so daily data rebuilds stay
 * deterministic and do not depend on a live geocoding call.
 *
 * Source: https://www.openstreetmap.org/ (© OpenStreetMap contributors, ODbL)
 * Retrieved: 2026-12-19 via https://nominatim.openstreetmap.org/search
 *   Channel Islands  -> place/archipelago, 49.2123066, -2.1256000
 *   Curaçao          -> boundary/country,  12.1176488, -68.9309263
 *   Sint Maarten     -> boundary/country,  18.0423736, -63.0549948
 */
export const OPENSTREETMAP_RETRIEVED = '2026-12-19';

export const COORDINATE_FALLBACKS = {
  CHI: { latitude: 49.2123066, longitude: -2.1256, match: 'Channel Islands' },
  CUW: { latitude: 12.1176488, longitude: -68.9309263, match: 'Curaçao' },
  SXM: { latitude: 18.0423736, longitude: -63.0549948, match: 'Sint Maarten' },
};

/** Adds fallback centres only where the primary metadata has no usable coordinate. */
export function withCoordinateFallbacks(rows, fallbacks = COORDINATE_FALLBACKS) {
  return rows.map((row) => {
    const located =
      Number.isFinite(row.latitude) && Number.isFinite(row.longitude) &&
      !(row.latitude === 0 && row.longitude === 0);
    if (located) return row;
    const fallback = fallbacks[row.id];
    if (!fallback) return row;
    return { ...row, latitude: fallback.latitude, longitude: fallback.longitude };
  });
}
