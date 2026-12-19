import { useMemo } from 'react';

import { formatCompactUsd, formatDate, formatPercentPoints } from '../lib/format.js';
import { topPartners, worldTrade } from '../lib/tradeFlows.js';
import { SOURCE_BY_ID } from '../lib/sources.js';
import { useCountryTrade, useTradeIndex } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

function PartnerList({ title, flow, trade, worldTotal, byId, onSelect, copy, locale }) {
  const partners = topPartners(trade, flow, 4);
  if (partners.length === 0) return null;
  const total = flow === 'exports' ? worldTotal?.exports : worldTotal?.imports;
  return (
    <div className="mt-3">
      <p className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
      <ul className="mt-1 space-y-0.5">
        {partners.map((partner) => {
          const country = byId.get(partner.id);
          const name = country ? copy.countryName(country) : partner.id;
          const share = total ? Math.min(100, (partner.value / total) * 100) : null;
          return (
            <li key={partner.id}>
              <button
                type="button"
                onClick={() => country && onSelect(country.id)}
                disabled={!country}
                className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left transition enabled:hover:bg-muted/40 disabled:cursor-default"
              >
                <span className="min-w-0 flex-1 truncate text-[12px] text-foreground/90">{name}</span>
                {share !== null && (
                  <span className="hidden w-9 text-right font-mono text-[9px] text-muted-foreground sm:block">
                    {formatPercentPoints(share, locale, 1)}%
                  </span>
                )}
                <span className="w-16 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
                  {formatCompactUsd(partner.value, locale)}
                </span>
              </button>
              {share !== null && (
                <span className="ml-1 block h-px w-[calc(100%-0.5rem)] bg-muted">
                  <span className="block h-full bg-foreground/35" style={{ width: `${share}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * UN Comtrade goods-trade profile for one reporter: world totals, balance and
 * its largest export markets / import sources. Every row carries the
 * reporter's latest available year and links to the partner.
 */
export default function CountryTrade({ iso3, countries, onSelect }) {
  const { copy, locale, countryName } = useI18n();
  const { status, data: trade } = useCountryTrade(iso3);
  const { data: index } = useTradeIndex();
  const byId = useMemo(() => new Map(countries.map((country) => [country.id, country])), [countries]);
  const world = trade ? worldTrade(trade) : null;
  const source = SOURCE_BY_ID.get('un-comtrade');

  const signed = (value) => {
    if (value === null || value === undefined) return '—';
    const sign = value > 0 ? '+' : value < 0 ? '−' : '';
    return `${sign}${formatCompactUsd(Math.abs(value), locale)}`;
  };

  return (
    <section className="border-b border-border px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.trade.title}</h3>
        {trade?.year && <span className="font-mono text-[10px] text-muted-foreground">{trade.year}</span>}
      </div>

      {status === 'loading' && <p className="mt-2 text-[11px] text-muted-foreground">{copy.trade.loading}</p>}
      {(status === 'missing' || status === 'error') && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{copy.trade.unavailable}</p>
      )}

      {status === 'ready' && trade && world && (
        <>
          <dl className="mt-2 grid grid-cols-3 gap-x-3 border-t border-border pt-2.5">
            <div>
              <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">{copy.trade.exports}</dt>
              <dd className="mt-0.5 font-mono text-[12px] text-foreground">{formatCompactUsd(world.exports, locale)}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">{copy.trade.imports}</dt>
              <dd className="mt-0.5 font-mono text-[12px] text-foreground">{formatCompactUsd(world.imports, locale)}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-wider text-muted-foreground">{copy.trade.balance}</dt>
              <dd className={`mt-0.5 font-mono text-[12px] ${world.balance > 0 ? 'text-emerald-400' : world.balance < 0 ? 'text-rose-400' : 'text-foreground'}`}>
                {signed(world.balance)}
              </dd>
            </div>
          </dl>

          <PartnerList
            title={copy.trade.topExports}
            flow="exports"
            trade={trade}
            worldTotal={world}
            byId={byId}
            onSelect={onSelect}
            copy={{ ...copy, countryName }}
            locale={locale}
          />
          <PartnerList
            title={copy.trade.topImports}
            flow="imports"
            trade={trade}
            worldTotal={world}
            byId={byId}
            onSelect={onSelect}
            copy={{ ...copy, countryName }}
            locale={locale}
          />
        </>
      )}

      <p className="mt-3 text-[10px] leading-snug text-muted-foreground">
        {copy.trade.sourceNote}
        {index?.source?.retrievedAt ? ` · ${copy.trade.retrieved(formatDate(index.source.retrievedAt, locale))}` : ''}{' '}
        <a
          href={index?.source?.url ?? source?.url ?? 'https://comtradeplus.un.org/'}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-border underline-offset-2 hover:text-foreground"
        >
          UN Comtrade ↗
        </a>
      </p>
    </section>
  );
}
