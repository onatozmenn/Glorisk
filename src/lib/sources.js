/**
 * Catalogue of every external source behind the product. The methodology modal
 * renders this list with the same descriptions translated in i18n; the report
 * cites the same institutions in its sources section.
 */
export const SOURCE_GROUPS = ['score', 'validation', 'context', 'tariffs', 'basemap'];

export const SOURCE_CATALOG = [
  {
    id: 'world-bank-wdi',
    group: 'score',
    name: 'World Bank Open Data',
    url: 'https://data.worldbank.org',
    description: 'Macro-economic indicators.',
  },
  {
    id: 'wgi',
    group: 'score',
    name: 'Worldwide Governance Indicators',
    url: 'https://www.worldbank.org/en/publication/worldwide-governance-indicators',
    description: 'Governance scores, regions and income groups.',
  },
  {
    id: 'vdem',
    group: 'validation',
    name: 'V-Dem (via Our World in Data)',
    url: 'https://ourworldindata.org/grapher/rule-of-law-index',
    description: 'Expert-coded institutional indices, used as an independent check on the governance pillar.',
  },
  {
    id: 'ucdp',
    group: 'validation',
    name: 'UCDP (via Our World in Data)',
    url: 'https://ourworldindata.org/grapher/death-rate-in-armed-conflicts',
    description: 'Deaths per 100,000 in ongoing armed conflicts, used as an outcome measure.',
  },
  {
    id: 'imf-weo',
    group: 'context',
    name: 'IMF World Economic Outlook',
    url: 'https://www.imf.org/en/Publications/WEO',
    description: 'Macroeconomic estimates and projections; context only, never part of the score.',
  },
  {
    id: 'un-comtrade',
    group: 'context',
    name: 'UN Comtrade',
    url: 'https://comtradeplus.un.org/',
    description: 'Annual bilateral goods trade reported by national statistical authorities; context only.',
  },
  {
    id: 'usitc-hts',
    group: 'tariffs',
    name: 'USITC Harmonized Tariff Schedule',
    url: 'https://hts.usitc.gov/',
    description: 'US tariff lines (general column 1 rates and units).',
  },
  {
    id: 'eurlex-cn',
    group: 'tariffs',
    name: 'EUR-Lex — Combined Nomenclature 2026',
    url: 'https://eur-lex.europa.eu/eli/reg_impl/2025/1926/oj',
    description: 'EU conventional customs duties, CELEX 32025R1926, applicable from 1 January 2026.',
  },
  {
    id: 'access2markets',
    group: 'tariffs',
    name: 'Access2Markets / TARIC',
    url: 'https://trade.ec.europa.eu/access-to-markets/en/home',
    description: 'Official EU verification tool for preferential origin, anti-dumping and other measures.',
  },
  {
    id: 'worldbank-meta',
    group: 'basemap',
    name: 'World Bank country metadata',
    url: 'https://api.worldbank.org/v2/country?format=json',
    description: 'ISO codes, region and income groups, and coordinates for placing countries without a polygon on the map.',
  },
  {
    id: 'openstreetmap',
    group: 'basemap',
    name: 'OpenStreetMap · Nominatim',
    url: 'https://www.openstreetmap.org/',
    description: 'Open geodata used to complete coordinates for the three territories the World Bank metadata leaves blank.',
  },
  {
    id: 'esri',
    group: 'basemap',
    name: 'Esri basemaps',
    url: 'https://www.esri.com',
    description: 'Dark canvas, label-free dark hillshade and satellite tiles, with reference labels for English maps; OpenStreetMap and GIS User Community contributors.',
  },
];

export function sourcesByGroup(group) {
  return SOURCE_CATALOG.filter((source) => source.group === group);
}

export const SOURCE_BY_ID = new Map(SOURCE_CATALOG.map((source) => [source.id, source]));
