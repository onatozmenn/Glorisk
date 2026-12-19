import { useMemo } from 'react';

import { formatDate } from '../lib/format.js';
import { formatOutlookValue, outlookValue } from '../lib/outlook.js';
import { SOURCE_BY_ID } from '../lib/sources.js';
import { useOutlook } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

const FLOW_KEYS = ['growth', 'inflation', 'unemployment', 'debt', 'fiscalBalance', 'currentAccount'];
const LEVEL_KEYS = ['gdp', 'gdpPerCapitaPpp', 'population'];

/**
 * IMF World Economic Outlook context for one country: latest year and the
 * next two WEO projections. Estimates are context only and never scored.
 */
export default function CountryOutlook({ iso3 }) {
  const { copy, locale } = useI18n();
  const { status, data: outlook } = useOutlook();

  const view = useMemo(() => {
    if (!outlook) return null;
    const years = [outlook.baseYear, outlook.forecastFrom, outlook.forecastFrom + 1];
    const rows = FLOW_KEYS.map((key) => ({
      key,
      label: copy.outlook.indicators[key],
      unit: outlook.indicators.find((indicator) => indicator.key === key)?.unit ?? '%',
      values: years.map((year) => outlookValue(outlook, iso3, key, year)),
    })).filter((row) => row.values.some((value) => value !== null));
    const levelYear = years.find((year) => LEVEL_KEYS.some((key) => outlookValue(outlook, iso3, key, year) !== null)) ?? years[0];
    const levels = LEVEL_KEYS.map((key) => ({
      key,
      label: copy.outlook.indicators[key],
      value: outlookValue(outlook, iso3, key, levelYear),
      unit: outlook.indicators.find((indicator) => indicator.key === key)?.unit,
    })).filter((row) => row.value !== null);
    return { years, rows, levelYear, levels };
  }, [outlook, iso3, copy]);

  const source = SOURCE_BY_ID.get('imf-weo');

  return (
    <section className="border-b border-border px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.outlook.title}</h3>
        {outlook?.source?.edition && (
          <a
            href={source?.url ?? outlook.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[10px] text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground"
          >
            {outlook.source.edition} ↗
          </a>
        )}
      </div>

      {status === 'loading' && <p className="mt-2 text-[11px] text-muted-foreground">{copy.outlook.loading}</p>}
      {status === 'error' && <p className="mt-2 text-[11px] text-muted-foreground">{copy.outlook.unavailable}</p>}

      {status === 'ready' && outlook && view && (
        <>
          {view.rows.length === 0 && view.levels.length === 0 ? (
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{copy.outlook.unavailable}</p>
          ) : (
            <>
              {view.rows.length > 0 && (
                <table className="mt-2 w-full text-[11px]">
                  <thead>
                    <tr className="text-[9px] uppercase tracking-wider text-muted-foreground">
                      <th className="pb-1 text-left font-medium" aria-label={copy.outlook.title} />
                      {view.years.map((year) => (
                        <th key={year} className="w-12 pb-1 text-right font-mono font-normal">{year}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row) => (
                      <tr key={row.key} className="border-t border-border/60">
                        <td className="py-1.5 pr-2 text-foreground/85">{row.label}</td>
                        {row.values.map((value, index) => (
                          <td key={index} className={`py-1.5 text-right font-mono ${value === null ? 'text-muted-foreground/50' : index === 0 ? 'text-foreground/80' : 'text-foreground'}`}>
                            {formatOutlookValue(value, row.unit, locale)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {view.levels.length > 0 && (
                <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-border pt-3">
                  {view.levels.map((row) => (
                    <div key={row.key} className="min-w-0">
                      <dt className="truncate text-[9px] uppercase tracking-wider text-muted-foreground" title={`${row.label} · ${view.levelYear}`}>
                        {row.label}
                      </dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-foreground">
                        {formatOutlookValue(row.value, row.unit, locale)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          )}
          <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
            {copy.outlook.source(outlook.source.edition)} · {copy.outlook.note}
            {outlook.source.retrievedAt ? ` · ${copy.outlook.retrieved(formatDate(outlook.source.retrievedAt, locale))}` : ''}
          </p>
        </>
      )}
    </section>
  );
}
