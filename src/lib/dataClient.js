/**
 * Loads the static datasets produced by the ETL pipeline. Every payload is
 * fetched at most once per session and shared between components.
 */

const asset = (file) => `${import.meta.env.BASE_URL}data/${file}`;

const cache = new Map();

async function loadJson(file) {
  if (!cache.has(file)) {
    const promise = fetch(asset(file))
      .then((res) => {
        if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
        return res.json();
      })
      .catch((error) => {
        // A failed fetch must not poison the cache for later retries.
        cache.delete(file);
        throw error;
      });
    cache.set(file, promise);
  }
  return cache.get(file);
}

export const loadCountries = () => loadJson('countries.json');
export const loadGeometry = () => loadJson('world.geo.json');
export const loadMeta = () => loadJson('meta.json');
export const loadHistory = (iso3) => loadJson(`history/${iso3}.json`);
/** US tariff lines; ~2 MB, so fetched only when the HS picker is opened. */
export const loadHts = () => loadJson('hts.json');
/** EU Combined Nomenclature lines; lazy for the same reason as hts.json. */
export const loadEuTariffs = () => loadJson('euTariffs.json');
/** IMF World Economic Outlook projections; context only, never scored. */
export const loadOutlook = () => loadJson('outlook.json');
/** UN Comtrade metadata and per-reporter annual trade files. */
export const loadTradeIndex = () => loadJson('trade/index.json');
export const loadCountryTrade = (iso3) => loadJson(`trade/${iso3}.json`);

/** Returns null without a 404 when the index says the reporter has no file. */
export async function loadCountryTradeIfAvailable(iso3) {
  if (!iso3) return null;
  const index = await loadTradeIndex();
  if (Array.isArray(index?.available) && !index.available.includes(iso3)) return null;
  try {
    return await loadCountryTrade(iso3);
  } catch {
    return null;
  }
}
