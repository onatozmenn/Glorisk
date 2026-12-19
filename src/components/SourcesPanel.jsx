import { ArrowUpRight } from 'lucide-react';

import { ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../lib/riskModel.js';
import { SOURCE_GROUPS, sourcesByGroup } from '../lib/sources.js';
import { formatDate } from '../lib/format.js';
import { useOutlook, useTradeIndex } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

function SourceStat({ label, value }) {
  return (
    <div className="min-w-0 border-t border-border pt-2.5">
      <span className="block truncate text-[9px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="mt-1 block font-mono text-lg leading-none text-foreground">{value}</span>
    </div>
  );
}

function SourceCard({ source, ctx, copy }) {
  const { indicator } = useI18n();
  const local = copy.sources.catalog[source.id] ?? {
    name: source.name,
    publisher: '',
    description: source.description,
  };
  const resolve = (value) => (typeof value === 'function' ? value(ctx) : value);
  const vintage = resolve(local.vintage);
  const coverage = resolve(local.coverage);
  const access = resolve(local.access);
  const codes = source.id === 'world-bank-wdi'
    ? ECONOMIC_INDICATORS
    : source.id === 'wgi'
      ? GOVERNANCE_INDICATORS
      : null;
  const retrievedAt = source.id === 'imf-weo'
    ? ctx.outlook?.source?.retrievedAt
    : source.id === 'un-comtrade'
      ? ctx.trade?.source?.retrievedAt
      : null;

  return (
    <li className="flex min-w-0 flex-col rounded-lg border border-border bg-muted/15 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${copy.sources.open}: ${local.name}`}
            className="group inline-flex items-start gap-1 text-[13px] font-medium leading-snug text-foreground underline decoration-border underline-offset-4 transition hover:decoration-foreground"
          >
            <span>{local.name}</span>
            <ArrowUpRight className="mt-0.5 size-3 shrink-0 text-muted-foreground transition group-hover:text-foreground" />
          </a>
          {local.publisher && (
            <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{local.publisher}</p>
          )}
        </div>
        {vintage && (
          <span className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[9px] leading-tight text-muted-foreground">
            {vintage}
          </span>
        )}
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{local.description}</p>

      {(coverage || access) && (
        <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border/60 pt-2 text-[10px] leading-snug">
          {coverage && (
            <>
              <dt className="text-muted-foreground/70">{copy.sources.coverage}</dt>
              <dd className="min-w-0 text-muted-foreground">{coverage}</dd>
            </>
          )}
          {access && (
            <>
              <dt className="text-muted-foreground/70">{copy.sources.access}</dt>
              <dd className="min-w-0 text-muted-foreground">{access}</dd>
            </>
          )}
        </dl>
      )}
      {retrievedAt && (
        <p className="mt-1.5 text-[9px] text-muted-foreground/70">{copy.sources.retrieved(formatDate(retrievedAt, ctx.locale))}</p>
      )}

      {codes && (
        <div className="mt-2.5 border-t border-border/60 pt-2">
          <p className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground/80">{copy.sources.codes}</p>
          <ul className="mt-1.5 grid gap-1">
            {codes.map((definition) => {
              const label = indicator(definition).label;
              const link = source.id === 'world-bank-wdi';
              return (
                <li key={definition.code} className="flex items-baseline justify-between gap-3 text-[10px] leading-snug">
                  <span className="min-w-0 text-muted-foreground">{label}</span>
                  {link ? (
                    <a
                      href={`https://data.worldbank.org/indicator/${definition.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${label} — ${definition.code}`}
                      className="shrink-0 font-mono text-[9px] text-muted-foreground underline decoration-border underline-offset-2 transition hover:text-foreground"
                    >
                      {definition.code}
                    </a>
                  ) : (
                    <span className="shrink-0 font-mono text-[9px] text-muted-foreground">{definition.code}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}

/**
 * Full provenance view: every external dataset with publisher, vintage,
 * coverage, access route and role, plus the indicator codes that feed the
 * score. Lives in its own tab (and ?view=sources) so the methodology text can
 * stay clean and short.
 */
export default function SourcesPanel({ meta }) {
  const { copy, locale } = useI18n();
  const { data: outlook } = useOutlook();
  const { data: trade } = useTradeIndex();

  const [from, to] = meta?.yearRange ?? [null, null];
  const vdemCount = Math.max(0, ...(meta?.validation?.convergent ?? []).map((check) => check.countries ?? 0));
  const ucdpCount = Math.max(0, ...(meta?.validation?.criterion ?? []).map((check) => check.countries ?? 0));
  const outlookEconomies = outlook?.countries ? Object.keys(outlook.countries).length : null;
  const outlookIndicators = outlook?.indicators?.length ?? null;
  const tradeReporters = Array.isArray(trade?.available) ? trade.available.length : trade?.reporters ?? null;

  const ctx = {
    locale,
    from,
    to,
    vdemCount,
    ucdpCount,
    outlook,
    outlookEconomies,
    outlookIndicators,
    trade,
    tradeReporters,
  };

  return (
    <div className="space-y-7">
      <section>
        <h3 className="text-base font-semibold text-foreground">{copy.sources.title}</h3>
        <p className="mt-1.5 max-w-[64ch] text-[12px] leading-relaxed text-muted-foreground">{copy.sources.intro}</p>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          <SourceStat label={copy.sources.stats.indicators} value={ECONOMIC_INDICATORS.length + GOVERNANCE_INDICATORS.length} />
          <SourceStat label={copy.sources.stats.countries} value={meta?.countryCount ?? '—'} />
          <SourceStat label={copy.sources.stats.outlook} value={outlookEconomies ?? '—'} />
          <SourceStat label={copy.sources.stats.trade} value={tradeReporters ?? '—'} />
        </div>
        {meta?.generatedAt && (
          <p className="mt-2.5 font-mono text-[10px] text-muted-foreground">
            {copy.sources.snapshot(formatDate(meta.generatedAt, locale))}
          </p>
        )}
      </section>

      {SOURCE_GROUPS.map((group) => {
        const sources = sourcesByGroup(group);
        if (sources.length === 0) return null;
        return (
          <section key={group}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
              <h4 className="text-[12px] font-semibold text-foreground">{copy.sources.groups[group]}</h4>
              <p className="text-[10px] leading-snug text-muted-foreground">{copy.sources.groupNotes[group]}</p>
            </div>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {sources.map((source) => (
                <SourceCard key={source.id} source={source} ctx={ctx} copy={copy} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
