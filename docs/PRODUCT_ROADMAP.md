# Product roadmap: from risk map to a cross-border decision service

The world map answers "how risky is this country". The product the team is
building answers a harder question: **"where should I take my product, and how
much will I make there?"** This document records that direction, what already
exists, and what each step still needs.

## What exists today

- The country risk map: two pillars, twelve indicators, percentile scoring,
  external validation, published methodology.
- The market-entry simulator (`?view=simulator`): unit economics with a duty
  slider, landed cost, margin, ROI, payback, break-even, duty sensitivity.
- The investment report template (`?view=report`): an eight-section printable
  document with IMF WEO outlook and bilateral UN Comtrade goods trade, filling
  what the dataset knows and marking the rest as gaps.
- Country comparison (`?view=compare&cmp=DEU,TUR`), three-line risk trajectory
  charts and map layers for composite, economic and governance risk.
- Tariff lookup for US HTS and EU Combined Nomenclature 2026 with source dates
  and official verification links.

## The principle that does not bend

Deciding a real duty rate needs the **HS code (GTİP), the origin and the
destination** - in the US even the state can matter. Therefore:

1. The user supplies the product's HS code; a sector dropdown alone is not
   enough.
2. The model never invents a tax rate. AI may interpret verified official
   data; the arithmetic runs in a separate, tested engine.
3. Every figure shows its **source and update date**.

The repository already enforces the spirit of this: `verify.mjs` refuses to
publish a broken dataset, `meta.json` carries source metadata, and the report
template renders an attributed gap instead of a plausible-looking number.

## Analysis modules

| Module | What it answers | Data needed | Status |
| --- | --- | --- | --- |
| Bilateral Trade Relations | trade between origin and target | UN Comtrade | **done (goods)** |
| Macro Outlook | growth, inflation, debt, fiscal and external projections | IMF World Economic Outlook | **done (context only)** |
| Trade Agreements | FTA, investment and tax treaties | WTO, UNCTAD | planned |
| Customs & Tariffs | duty rates, surcharges, rules of origin | USITC HTS, EUR-Lex CN 2026, Access2Markets / TARIC | **done (US & EU conventional)** |
| Tax Intelligence | corporate tax, sales tax, withholding | OECD, national tax authorities | planned |
| Investment Regulations | foreign-investor restrictions | UNCTAD, OECD | planned |
| Political Risk | diplomatic tension, sanction likelihood | Glorisk risk data + external sources | partial |
| Sector Analysis | market size, competition, growth | industry + national statistics | planned |
| Market Entry Costs | setup, logistics, operation costs | simulator inputs + official fees | partial |
| Financial Projections | profit, ROI, break-even | profit model | **done** |
| Scenario Analysis | effect of duty, FX and cost changes | profit model scenario overrides | **done (duty)** |

## Data sources in scope

WTO (trade policy and tariffs) · UN Comtrade (bilateral goods trade) · IMF
World Economic Outlook (macro projections) · USITC (US product-level duties) ·
EUR-Lex CN 2026 (EU conventional duties) · EU Access2Markets (verification) ·
UNCTAD (investment agreements) · OECD (tax and investment policy) · World Bank
(macro, governance, already wired) · national tax institutions (current rules).

## Deliverables to test

- General risk map: free.
- Single investment report: generated in the browser and exported through print-to-PDF.

## Competitive landscape

Business Reading Room, Market Access Map (macmap), JHC Ecosystem, Trade AI
Advisor (TAIA). Several are strong at single lookups (a tariff line, a market
access condition). The differentiator here is the **decision layer**: ranking
markets for one company, simulating its economics, and packaging the result as
a report - not another lookup table.

## Phases

**Phase 0 (done)** - the risk map, the methodology, the findings view.

**Phase 1 (done in this series)** - the profit model, the simulator, the
report template.

**Phase 2** - one real corridor end to end (start with Türkiye → United
States): HS-code level duty lookup from USITC HTS, a tariff dataset built by
the ETL with source and date per figure, and `verify.mjs` rules that reject a
tariff entry without them.

**Phase 3** - trade agreements and tax intelligence for the same corridor;
state-level indicators (competitor counts, demand proxies) with documented
sources.

**Phase 4** - server-side report generation; the AI interpretation layer,
kept strictly on top of verified data.

**Phase 5** - institutional plans: company-specific reports, saved scenarios,
team access.

## Open questions

- Which corridor first, and is the HS 6-digit level enough or is 10-digit
  national granularity needed?
- Licensing and update cadence of each tariff source.
- State-level data: which sources are credible and free, and how much of the
  product depends on them?
- Backend or no backend: how far can the static architecture carry the report
  before a server is unavoidable?
- Legal framing: the existing "not an investment advisory" limitation
  probably needs review before reports are shared externally.
