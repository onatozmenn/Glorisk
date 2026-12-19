/**
 * Sanity checks for the generated datasets. Runs in CI before anything is
 * committed so that an upstream API outage cannot quietly publish a broken or
 * half-empty map.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../../src/lib/riskModel.js';
import { parseEuDutyRate } from '../../src/lib/dutyRate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATA_DIR = path.join(ROOT, 'public', 'data');

const MIN_SCORED_COUNTRIES = 150;
const MIN_GEOMETRY_MATCH = 0.9;

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(DATA_DIR, file), 'utf8'));

const [countriesFile, meta, geometry] = await Promise.all([
  readJson('countries.json'),
  readJson('meta.json'),
  readJson('world.geo.json'),
]);

const countries = countriesFile.countries ?? [];
const scored = countries.filter((country) => country.total !== null);

check(scored.length >= MIN_SCORED_COUNTRIES, `only ${scored.length} scored countries, expected at least ${MIN_SCORED_COUNTRIES}`);
check(Boolean(countriesFile.generatedAt), 'countries.json is missing generatedAt');

for (const country of countries) {
  const where = `${country.id} (${country.name})`;
  check(/^[A-Z]{3}$/.test(country.id), `${where}: malformed ISO3 code`);
  check(Boolean(country.name), `${where}: missing name`);
  check(['high', 'medium', 'low'].includes(country.confidence), `${where}: unknown confidence "${country.confidence}"`);
  if (country.total !== null) {
    check(country.total >= 0 && country.total <= 100, `${where}: score ${country.total} out of range`);
    check(country.economic.usable || country.governance.usable, `${where}: scored without a usable pillar`);
  }
  for (const point of country.trajectory) {
    check(point[1] >= 0 && point[1] <= 100, `${where}: trajectory value ${point[1]} out of range`);
  }
}

const duplicates = countries.length - new Set(countries.map((country) => country.id)).size;
check(duplicates === 0, `${duplicates} duplicate country ids`);

const scoredIds = new Set(countries.map((country) => country.id));
const matched = geometry.features.filter((feature) => scoredIds.has(feature.id)).length;
const matchRatio = matched / geometry.features.length;
check(
  matchRatio >= MIN_GEOMETRY_MATCH,
  `only ${(matchRatio * 100).toFixed(1)}% of map polygons joined to a country record`,
);

const historyFiles = new Set(await fs.readdir(path.join(DATA_DIR, 'history')));
const missingHistory = countries.filter((country) => !historyFiles.has(`${country.id}.json`));
check(missingHistory.length === 0, `missing history for: ${missingHistory.map((c) => c.id).join(', ')}`);

const definedKeys = [...ECONOMIC_INDICATORS, ...GOVERNANCE_INDICATORS].map((definition) => definition.key).sort();
const metaKeys = [...(meta.economicIndicators ?? []), ...(meta.governanceIndicators ?? [])]
  .map((definition) => definition.key)
  .sort();
check(
  JSON.stringify(definedKeys) === JSON.stringify(metaKeys),
  'meta.json indicator definitions do not match the risk model',
);

for (const key of definedKeys) {
  const reference = meta.references?.[key];
  check(Boolean(reference), `no reference distribution published for ${key}`);
  if (!reference) continue;
  check(reference.breakpoints?.length === 101, `${key}: reference should have 101 breakpoints`);
  const ascending = reference.breakpoints.every((value, index, all) => index === 0 || value >= all[index - 1]);
  check(ascending, `${key}: reference breakpoints are not sorted`);
  check(reference.count >= 200, `${key}: only ${reference.count} observations behind the reference distribution`);
}

check(Number.isFinite(meta.diagnostics?.betweenPillars), 'meta.json is missing the pillar correlation diagnostic');
check(
  Number.isFinite(meta.diagnostics?.weightSensitivity?.median),
  'meta.json is missing the weight sensitivity diagnostic',
);

const validationChecks = [...(meta.validation?.convergent ?? []), ...(meta.validation?.criterion ?? [])];
check(validationChecks.length >= 5, 'meta.json is missing the external validation results');
for (const entry of validationChecks) {
  check(Number.isFinite(entry.rho), `validation "${entry.label}" produced no correlation`);
  check(entry.rho >= -1 && entry.rho <= 1, `validation "${entry.label}": rho ${entry.rho} out of range`);
  check(entry.countries >= 100, `validation "${entry.label}": only ${entry.countries} countries matched`);
}
// The governance pillar agreeing with independent expert coding is the whole
// point of the check; a collapse here means something upstream broke.
const governanceCheck = meta.validation?.convergent?.find((entry) => entry.label === 'Governance pillar');
check(
  (governanceCheck?.rho ?? 0) >= 0.6,
  `governance pillar only correlates with V-Dem at ${governanceCheck?.rho}`,
);

// --- US tariff lines (USITC HTS) ------------------------------------------
// A rate line without a code, a description or a rate is worse than no line:
// the simulator would quote a duty nobody can trace back.

const MIN_HTS_LINES = 5000;
const hts = await readJson('hts.json');
const htsEntries = hts.entries ?? [];
check(htsEntries.length >= MIN_HTS_LINES, `hts.json: only ${htsEntries.length} tariff lines, expected at least ${MIN_HTS_LINES}`);
check(Boolean(hts.generatedAt), 'hts.json is missing generatedAt');
check(/^https?:\/\//.test(hts.source?.url ?? ''), 'hts.json is missing the source url');

const htsCodes = new Set();
for (const [code, description, general, units] of htsEntries) {
  check(/^\d{4}(\.\d{2}){2,3}$/.test(code ?? ''), `hts.json: malformed code "${code}"`);
  check(Boolean(description), `hts.json: ${code} has no description`);
  check(Boolean(general), `hts.json: ${code} has no general rate`);
  check(units === undefined || typeof units === 'string', `hts.json: ${code} has malformed units`);
  htsCodes.add(code);
}
check(htsCodes.size === htsEntries.length, `hts.json: ${htsEntries.length - htsCodes.size} duplicate codes`);
check([...htsCodes].some((code) => code.startsWith('61')), 'hts.json: no textile chapter 61 lines');

// --- EU tariff lines (Combined Nomenclature 2026, EUR-Lex) ----------------
// Same rule as the US export, plus one EU-specific check: a specific or
// compound expression must never surface as an ad-valorem rate.

const MIN_EU_LINES = 9500;
const eu = await readJson('euTariffs.json');
const euEntries = eu.entries ?? [];
const euSource = eu.source ?? {};
check(euEntries.length >= MIN_EU_LINES, `euTariffs.json: only ${euEntries.length} tariff lines, expected at least ${MIN_EU_LINES}`);
check(Boolean(eu.generatedAt) && Number.isFinite(Date.parse(eu.generatedAt)), 'euTariffs.json is missing a valid generatedAt');
check(Boolean(euSource.name), 'euTariffs.json is missing the source name');
check(/^https?:\/\//.test(euSource.url ?? ''), 'euTariffs.json is missing the source url');
check(euSource.celex === '32025R1926', `euTariffs.json: unexpected CELEX "${euSource.celex}"`);
check(euSource.appliesFrom === '2026-01-01', `euTariffs.json: unexpected appliesFrom "${euSource.appliesFrom}"`);
check(Boolean(euSource.coverage), 'euTariffs.json is missing the coverage statement');
check(
  /Customs Union/.test(euSource.caveat ?? '') && /anti-dumping/i.test(euSource.caveat ?? ''),
  'euTariffs.json caveat must state the Customs Union preference and anti-dumping exclusions',
);
check(
  /^https:\/\/trade\.ec\.europa\.eu\/access-to-markets\/.+\{code\}.+\{origin\}.+\{destination\}/.test(euSource.lookup?.url ?? ''),
  'euTariffs.json is missing the Access2Markets lookup template',
);
check(/^https?:\/\//.test(euSource.lookup?.home ?? ''), 'euTariffs.json is missing the Access2Markets home url');

const euCodes = new Set();
const euKinds = new Map();
const euNoteCount = { total: 0, rateOnly: 0 };
for (const entry of euEntries) {
  const [code, description, rateRaw, units, note] = entry;
  const where = `euTariffs.json: ${code}`;
  check(Array.isArray(entry) && entry.length >= 4 && entry.length <= 5, `${where}: malformed row`);
  check(/^\d{8}$/.test(code ?? ''), `${where}: malformed CN8 code`);
  check(Boolean(description) && description.length <= 340, `${where}: missing or oversized description`);
  check(typeof rateRaw === 'string', `${where}: malformed rate`);
  check(typeof units === 'string', `${where}: malformed units`);
  check(note === undefined || (typeof note === 'string' && note.length > 0), `${where}: empty note`);
  check(Boolean(rateRaw) || Boolean(note), `${where}: no rate and no footnote`);
  check(!/\(\s*\d+\s*\)/.test(rateRaw), `${where}: rate still carries a footnote reference "${rateRaw}"`);
  check(!/<(?:br|p|span|td|tr|div|a)\b/i.test(description ?? ''), `${where}: description contains raw HTML`);
  check(!/&(?:nbsp|amp|lt|gt|quot|#\d+|#x[0-9a-f]+);/i.test(`${description} ${note ?? ''}`), `${where}: description or footnote contains HTML entities`);

  const parsed = parseEuDutyRate(rateRaw);
  if (rateRaw) {
    check(parsed.kind !== 'unparsed', `${where}: unparsed rate "${rateRaw}"`);
    check(parsed.kind !== 'note', `${where}: rate is only a footnote reference "${rateRaw}"`);
  }
  if (parsed.kind === 'specific' || parsed.kind === 'compound') {
    check(parsed.adValorem === null, `${where}: ${parsed.kind} rate exposed as ad valorem`);
  }
  if (parsed.kind === 'ad-valorem' || parsed.kind === 'free') {
    check(parsed.adValorem !== null && parsed.adValorem >= 0 && parsed.adValorem <= 1, `${where}: ad-valorem value out of range`);
  }
  if (/€|%/.test(rateRaw)) check(parsed.adValorem === null, `${where}: currency or volume expression exposed as ad valorem`);
  euKinds.set(parsed.kind, (euKinds.get(parsed.kind) ?? 0) + 1);
  if (note) {
    euNoteCount.total += 1;
    if (rateRaw) euNoteCount.rateOnly += 1;
  }
  euCodes.add(code);
}
check(euCodes.size === euEntries.length, `euTariffs.json: ${euEntries.length - euCodes.size} duplicate codes`);
check(euNoteCount.total >= 150, `euTariffs.json: only ${euNoteCount.total} lines keep their footnote conditions`);
check(euNoteCount.total - euNoteCount.rateOnly >= 100, 'euTariffs.json: footnote-only duty lines lost their note');
check((euKinds.get('specific') ?? 0) + (euKinds.get('compound') ?? 0) >= 500, 'euTariffs.json: too few specific/compound lines');
check((euKinds.get('ad-valorem') ?? 0) >= 5000, 'euTariffs.json: too few ad-valorem lines');
check((euKinds.get('free') ?? 0) >= 1500, 'euTariffs.json: too few free lines');

const euByCode = new Map(euEntries.map((entry) => [entry[0], entry]));
const euSpot = (code, label) => check(euCodes.has(code), `euTariffs.json: missing ${label} (${code})`);
euSpot('61091000', 't-shirts');
euSpot('69072100', 'ceramic tiles');
euSpot('01012100', 'pure-bred horses');
euSpot('08081080', 'footnote-only apples');
euSpot('22051090', 'volume-based wine duty');
const euTshirt = euByCode.get('61091000');
check(parseEuDutyRate(euTshirt?.[2]).adValorem === 0.12, 'euTariffs.json: CN 61091000 should carry the 12% conventional rate');
const euTiles = euByCode.get('69072100');
check(parseEuDutyRate(euTiles?.[2]).adValorem === 0.05, 'euTariffs.json: CN 69072100 should carry the 5% conventional rate');
const euHorse = euByCode.get('01012100');
check(parseEuDutyRate(euHorse?.[2]).kind === 'free' && euHorse?.[3] === 'p/st', 'euTariffs.json: CN 01012100 should be free with supplementary unit p/st');
const euApples = euByCode.get('08081080');
check(!euApples?.[2] && /Annex 2/.test(euApples?.[4] ?? ''), 'euTariffs.json: CN 08081080 should be footnote-only with its entry-price note');
const euWine = euByCode.get('22051090');
check(parseEuDutyRate(euWine?.[2]).adValorem === null, 'euTariffs.json: CN 22051090 specific duty must not be treated as ad valorem');

if (failures.length > 0) {
  console.error(`[verify] ${failures.length} problem(s) found:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `[verify] ok: ${scored.length} scored countries, ${(matchRatio * 100).toFixed(1)}% of polygons joined, ${htsEntries.length} US and ${euEntries.length} EU tariff lines`,
);
