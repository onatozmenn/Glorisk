/**
 * EU member states in the ISO3 coding used by countries.json. This only picks
 * a sensible default tariff corridor and Access2Markets destination; it never
 * enters the profit arithmetic or a tariff rate.
 */
export const EU_MEMBER_ISO3 = Object.freeze([
  'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA',
  'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD',
  'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE',
]);

const EU_MEMBERS = new Set(EU_MEMBER_ISO3);

export const isEuMemberId = (id) => EU_MEMBERS.has(id);
