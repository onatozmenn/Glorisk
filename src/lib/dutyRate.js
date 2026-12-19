/**
 * Harmonized Tariff Schedule duty expressions, parsed into the ad-valorem
 * part the simulator can use.
 *
 * HTS rates are free text, not numbers: "Free", "16.5%", "4.4¢/kg",
 * "6.4¢/kg + 2.5%". The profit model works in percentages, so this extracts
 * the percentage when one exists - and never pretends that a specific duty
 * (cents per kilogram) is one. A caller that gets `adValorem: null` must keep
 * its own assumption and say so, not silently substitute zero.
 *
 * Shared between the ETL (which stores the raw text) and the browser (which
 * labels the number), like riskModel.js.
 */

/** Parses one HTS duty expression. */
export function parseDutyRate(raw) {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return { raw: text, adValorem: null, kind: 'none' };
  if (/^free$/i.test(text)) return { raw: text, adValorem: 0, kind: 'free' };

  const percents = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((match) => Number(match[1]));
  // Specific components: cents per unit of weight or quantity, dollars per unit…
  const hasSpecific = /[¢$€£]\s*\/\s*\w/.test(text) || /\d\s*(¢|₵)/.test(text);

  if (percents.length > 0) {
    const adValorem = percents.reduce((sum, value) => sum + value, 0) / 100;
    return { raw: text, adValorem, kind: percents.length > 1 || hasSpecific ? 'compound' : 'ad-valorem' };
  }
  if (hasSpecific) return { raw: text, adValorem: null, kind: 'specific' };
  return { raw: text, adValorem: null, kind: 'unparsed' };
}

/**
 * EU Combined Nomenclature duty expressions from Annex I of Regulation (EEC)
 * No 2658/87. They use a different notation: "12" and "11,5" mean percentages,
 * "Free" is zero, footnote references such as "( 18 )" are stripped, and
 * everything else (specific or compound formulas, MIN/MAX, agricultural
 * components, entry-price or seasonal footnotes) is kept opaque.
 *
 * Unlike the US schedule, a compound EU expression is never reduced to its
 * percentage component: the simulator must keep the user's assumption.
 */
export function parseEuDutyRate(raw) {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return { raw: text, adValorem: null, kind: 'none' };

  const expression = text.replace(/\(\s*\d+\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!expression) return { raw: text, adValorem: null, kind: 'note' };
  if (/^free$/i.test(expression)) return { raw: text, adValorem: 0, kind: 'free' };
  if (/^\d+(?:[.,]\d+)?$/.test(expression)) {
    const value = Number(expression.replace(',', '.'));
    if (Number.isFinite(value)) return { raw: text, adValorem: value / 100, kind: 'ad-valorem' };
  }

  const hasCurrency = /[€£$]\s*\//.test(expression) || /\d\s*[€£$]/.test(expression);
  const hasOperator = /\+/.test(expression) || /\b(?:MIN|MAX|EA|AD\s*[SF]\/[ZM])\b/i.test(expression);
  if (hasCurrency) {
    return { raw: text, adValorem: null, kind: hasOperator ? 'compound' : 'specific' };
  }
  if (hasOperator) return { raw: text, adValorem: null, kind: 'compound' };
  return { raw: text, adValorem: null, kind: 'unparsed' };
}

/** True when the parsed rate carries a usable ad-valorem number. */
export function hasAdValorem(parsed) {
  return parsed?.adValorem !== null && parsed?.adValorem !== undefined && Number.isFinite(parsed.adValorem);
}
