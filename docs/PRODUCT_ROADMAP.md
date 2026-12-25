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
  document that fills what the dataset knows and marks the rest as gaps.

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
| Bilateral Trade Relations | trade between origin and target | UN Comtrade | planned |
| Trade Agreements | FTA, investment and tax treaties | WTO, UNCTAD | planned |
| Customs & Tariffs | duty rates, surcharges, rules of origin | USITC HTS, Access2Markets, WTO | planned |
| Tax Intelligence | corporate tax, sales tax, withholding | OECD, national tax authorities | planned |
| Investment Regulations | foreign-investor restrictions | UNCTAD, OECD | planned |
| Political Risk | diplomatic tension, sanction likelihood | Glorisk risk data + external sources | partial |
| Sector Analysis | market size, competition, growth | industry + national statistics | planned |
| Market Entry Costs | setup, logistics, operation costs | simulator inputs + official fees | partial |
| Financial Projections | profit, ROI, break-even | profit model | **done** |
| Scenario Analysis | effect of duty, FX and cost changes | profit model scenario overrides | **done (duty)** |

## Data sources in scope

WTO (trade policy and tariffs) · UN Comtrade (bilateral volumes) · USITC
(US product-level duties) · EU Access2Markets (EU trade conditions) · UNCTAD
(investment agreements) · OECD (tax and investment policy) · World Bank
(macro, already wired) · IMF (forecasts) · national tax institutions (current
rules).

## Deliverables and pricing to test

- General risk map: **free**.
- Single investment report: **$29**.
- Institutional/per-company report: custom.

Payment needs a backend; the app is static today. Until then, the report is
generated in the browser and exported through print-to-PDF.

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

**Phase 4** - accounts, payment and server-side report generation; the AI
interpretation layer, kept strictly on top of verified data.

**Phase 5** - institutional plans: company-specific reports, saved scenarios,
team access.

## Open questions

- Which corridor first, and is the HS 6-digit level enough or is 10-digit
  national granularity needed?
- Licensing and update cadence of each tariff source.
- State-level data: which sources are credible and free, and how much of the
  product depends on them?
- Backend or no backend: how far can the static architecture carry the paid
  report before a server is unavoidable?
- Legal framing: the existing "not an investment advisory" limitation
  probably needs review once reports are sold.
