import { Suspense, lazy, useMemo } from 'react';
import { X } from 'lucide-react';

import Sparkline from './Sparkline.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog.jsx';
import { Button } from './ui/button.jsx';
import { formatCompactUsd, formatDate, formatDecimal, formatValue } from '../lib/format.js';
import { formatOutlookValue, outlookIndicator, outlookValue } from '../lib/outlook.js';
import { ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../lib/riskModel.js';
import { bilateralTrade, topPartners, worldTrade } from '../lib/tradeFlows.js';
import { useCountryTrades, useOutlook } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

const OUTLOOK_FLOW_KEYS = ['growth', 'inflation', 'unemployment', 'debt', 'fiscalBalance', 'currentAccount'];
const OUTLOOK_LEVEL_KEYS = ['gdp', 'gdpPerCapitaPpp', 'population'];
const OUTLOOK_KEYS = [...OUTLOOK_FLOW_KEYS, ...OUTLOOK_LEVEL_KEYS];
const CompareRiskRadar = lazy(() => import('./CompareCharts.jsx').then((module) => ({ default: module.CompareRiskRadar })));
const CompareTradeBars = lazy(() => import('./CompareCharts.jsx').then((module) => ({ default: module.CompareTradeBars })));

function signedUsd(value, locale) {
  if (value === null || value === undefined) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatCompactUsd(Math.abs(value), locale)}`;
}

function CompareCell({ children, className = '' }) {
  return <td className={`border-t border-border/60 py-2 pl-4 pr-3 align-top ${className}`}>{children}</td>;
}

function RowLabel({ children }) {
  return (
    <th
      scope="row"
      className="sticky left-0 z-10 w-36 min-w-[9rem] border-t border-border/60 bg-popover py-2 pr-3 text-left align-top text-[11px] font-normal leading-snug text-muted-foreground sm:w-44"
    >
      {children}
    </th>
  );
}

function CompareDialog({ countries, allCountries, generatedAt, onClose, onRemove }) {
  const { copy, countryName, bandLabel, confidence: confidenceText, indicator, locale } = useI18n();
  const ids = countries.map((country) => country.id);
  const { data: outlook } = useOutlook();
  const { status: tradesStatus, data: trades } = useCountryTrades(ids);
  const byId = useMemo(() => new Map(allCountries.map((country) => [country.id, country])), [allCountries]);
  const scoredCount = useMemo(() => allCountries.filter((country) => country.score !== null).length, [allCountries]);
  const originCountry = countries[0];
  const targetCountry = countries[1];
  const pairTrade = originCountry && targetCountry
    ? bilateralTrade(trades[originCountry.id], trades[targetCountry.id], originCountry.id, targetCountry.id)
    : null;

  const indicatorRows = useMemo(() => {
    const economic = ECONOMIC_INDICATORS.map((definition) => ({ pillar: 'economic', definition, text: indicator(definition) }));
    const governance = GOVERNANCE_INDICATORS.map((definition) => ({ pillar: 'governance', definition, text: indicator(definition) }));
    return [...economic, ...governance];
  }, [indicator]);

  const outlookRows = useMemo(() => {
    if (!outlook) return [];
    const forecastYear = outlook.forecastFrom;
    const baseYear = outlook.baseYear;
    return OUTLOOK_KEYS.map((key) => {
      const meta = outlookIndicator(outlook, key);
      const cells = countries.map((country) => {
        const forecast = outlookValue(outlook, country.id, key, forecastYear);
        const base = outlookValue(outlook, country.id, key, baseYear);
        const fallback = forecast === null && base === null ? outlookValue(outlook, country.id, key, forecastYear + 1) : null;
        return { forecast, base, fallback };
      });
      return { key, unit: meta?.unit, cells };
    }).filter((row) => row.cells.some((cell) => cell.forecast !== null || cell.base !== null || cell.fallback !== null));
  }, [outlook, countries]);

  const tradeRowsReady = tradesStatus === 'ready';

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent closeLabel={copy.compare.close} className="flex max-h-[92vh] w-full max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="text-lg font-semibold">{copy.compare.title}</DialogTitle>
          <p className="text-[11px] text-muted-foreground">{copy.compare.subtitle}</p>
        </DialogHeader>

        {countries.length < 2 ? (
          <div className="flex min-h-40 items-center justify-center px-5 py-8 text-sm text-muted-foreground">
            {copy.compare.needTwo}
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
            <p className="mb-2 text-[10px] text-muted-foreground sm:hidden">{copy.compare.horizontalHint}</p>
            <div className="mb-4 grid gap-3 lg:grid-cols-2">
              <Suspense fallback={<div className="h-[300px] rounded-lg border border-border" aria-hidden="true" />}>
                <CompareRiskRadar countries={countries} />
              </Suspense>
              <Suspense fallback={<div className="h-[300px] rounded-lg border border-border" aria-hidden="true" />}>
                <CompareTradeBars countries={countries} trades={trades} loading={tradesStatus === 'loading'} />
              </Suspense>
            </div>
            <table className="w-full min-w-[620px] border-separate border-spacing-0 text-left text-[12px]">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-36 min-w-[9rem] bg-popover pb-3 pr-3 align-bottom text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:w-44">
                    <span className="sr-only">{copy.compare.title}</span>
                  </th>
                  {countries.map((country) => (
                    <th key={country.id} className="border-l border-border/50 pb-3 pl-4 pr-3 align-bottom">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{countryName(country)}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span
                              className="inline-block rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-neutral-950"
                              style={{ backgroundColor: country.band?.color ?? '#52525b' }}
                            >
                              {country.band ? bandLabel(country.band) : copy.country.noData}
                            </span>
                            <span className="font-mono text-xs text-foreground">
                              {country.score === null ? '—' : Math.round(country.score)}
                              <span className="text-muted-foreground">/100</span>
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-start gap-1">
                          <Sparkline
                            points={country.trajectory}
                            color={country.band?.color}
                            width={44}
                            height={18}
                            ariaLabel={copy.ranking.trend(countryName(country))}
                          />
                          {onRemove && (
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => onRemove(country.id)}
                              aria-label={copy.compare.removeCountry(countryName(country))}
                              title={copy.compare.removeCountry(countryName(country))}
                              className="-mr-1 -mt-1 text-muted-foreground hover:text-foreground"
                            >
                              <X />
                            </Button>
                          )}
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th colSpan={countries.length + 1} className="pt-2 text-left text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {copy.compare.sections.pillars}
                  </th>
                </tr>
                <tr>
                  <RowLabel>{copy.compare.rows.rank}</RowLabel>
                  {countries.map((country) => (
                    <CompareCell key={country.id} className="border-l border-border/50 font-mono text-foreground/85">
                      {country.rank ? `#${country.rank} / ${scoredCount}` : '—'}
                    </CompareCell>
                  ))}
                </tr>
                <tr>
                  <RowLabel>{copy.compare.rows.confidence}</RowLabel>
                  {countries.map((country) => (
                    <CompareCell key={country.id} className="border-l border-border/50 text-foreground/85">
                      {confidenceText(country.confidence)[0]}
                    </CompareCell>
                  ))}
                </tr>
                {['economic', 'governance'].map((pillar) => (
                  <tr key={pillar}>
                    <RowLabel>{copy.compare.rows[pillar]}</RowLabel>
                    {countries.map((country) => {
                      const score = country[pillar]?.score ?? null;
                      const coverage = country[pillar]?.coverage ?? 0;
                      return (
                        <CompareCell key={country.id} className="border-l border-border/50">
                          <span className="font-mono text-foreground/90">{score === null ? '—' : `${formatDecimal(score, locale, 1)}/100`}</span>
                          <span className="mt-1 block h-1 w-20 overflow-hidden rounded-full bg-muted">
                            <span className="block h-full rounded-full bg-foreground/60" style={{ width: `${score === null ? 0 : Math.max(0, Math.min(100, score))}%` }} />
                          </span>
                          <span className="mt-1 block text-[10px] text-muted-foreground">{Math.round(coverage * 100)}%</span>
                        </CompareCell>
                      );
                    })}
                  </tr>
                ))}

                <tr>
                  <th colSpan={countries.length + 1} className="pt-5 text-left text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {copy.compare.sections.indicators}
                  </th>
                </tr>
                {indicatorRows.map(({ pillar, definition, text }) => (
                  <tr key={definition.key}>
                    <RowLabel>{text.label}</RowLabel>
                    {countries.map((country) => {
                      const component = country[pillar]?.components?.[definition.key] ?? null;
                      const raw = component === null
                        ? '—'
                        : pillar === 'governance'
                          ? `${formatDecimal(component.value, locale, 1)}/100`
                          : formatValue(component.value, text.unit, locale);
                      return (
                        <CompareCell key={country.id} className="border-l border-border/50">
                          <span className="font-mono text-foreground/90">{raw}</span>
                          {component && (
                            <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                              {component.year} · {copy.report.scoreColumn} {Math.round(component.score)}
                            </span>
                          )}
                        </CompareCell>
                      );
                    })}
                  </tr>
                ))}

                <tr>
                  <th colSpan={countries.length + 1} className="pt-5 text-left text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {copy.compare.sections.outlook}
                  </th>
                </tr>
                {outlookRows.length === 0 && (
                  <tr>
                    <td colSpan={countries.length + 1} className="border-t border-border/60 py-2 text-muted-foreground">
                      {copy.outlook.unavailable}
                    </td>
                  </tr>
                )}
                {outlookRows.map((row) => (
                  <tr key={row.key}>
                    <RowLabel>{copy.compare.rows[row.key] ?? copy.outlook.indicators[row.key]}</RowLabel>
                    {row.cells.map((cell, index) => {
                      const country = countries[index];
                      const value = cell.forecast ?? cell.fallback ?? cell.base;
                      return (
                        <CompareCell key={country.id} className="border-l border-border/50">
                          <span className="font-mono text-foreground/90">{formatOutlookValue(value, row.unit, locale)}</span>
                          {(cell.forecast !== null || cell.fallback !== null) && cell.base !== null && cell.forecast !== cell.base && (
                            <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                              {outlook.baseYear}: {formatOutlookValue(cell.base, row.unit, locale)}
                            </span>
                          )}
                        </CompareCell>
                      );
                    })}
                  </tr>
                ))}
                {outlook && (
                  <tr>
                    <td colSpan={countries.length + 1} className="pt-1 text-[10px] text-muted-foreground">
                      {copy.outlook.source(outlook.source.edition)} · {copy.outlook.note}
                    </td>
                  </tr>
                )}

                <tr>
                  <th colSpan={countries.length + 1} className="pt-5 text-left text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {copy.compare.sections.trade}
                  </th>
                </tr>
                {tradesStatus === 'loading' && (
                  <tr>
                    <td colSpan={countries.length + 1} className="border-t border-border/60 py-2 text-muted-foreground">
                      {copy.trade.loading}
                    </td>
                  </tr>
                )}
                {tradeRowsReady && (
                  <>
                    <tr>
                      <RowLabel>{copy.compare.rows.exportsWorld}</RowLabel>
                      {countries.map((country) => {
                        const trade = trades[country.id];
                        const world = trade ? worldTrade(trade) : null;
                        return (
                          <CompareCell key={country.id} className="border-l border-border/50">
                            <span className="font-mono text-foreground/90">{world ? formatCompactUsd(world.exports, locale) : '—'}</span>
                            {trade?.year && <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">{trade.year}</span>}
                          </CompareCell>
                        );
                      })}
                    </tr>
                    <tr>
                      <RowLabel>{copy.compare.rows.importsWorld}</RowLabel>
                      {countries.map((country) => {
                        const trade = trades[country.id];
                        const world = trade ? worldTrade(trade) : null;
                        return (
                          <CompareCell key={country.id} className="border-l border-border/50 font-mono text-foreground/90">
                            {world ? formatCompactUsd(world.imports, locale) : '—'}
                          </CompareCell>
                        );
                      })}
                    </tr>
                    <tr>
                      <RowLabel>{copy.compare.rows.balance}</RowLabel>
                      {countries.map((country) => {
                        const trade = trades[country.id];
                        const world = trade ? worldTrade(trade) : null;
                        const balance = world?.balance ?? null;
                        return (
                          <CompareCell key={country.id} className={`border-l border-border/50 font-mono ${balance > 0 ? 'text-emerald-400' : balance < 0 ? 'text-rose-400' : 'text-foreground/90'}`}>
                            {signedUsd(balance, locale)}
                          </CompareCell>
                        );
                      })}
                    </tr>
                    {['topExport', 'topImport'].map((rowKey) => (
                      <tr key={rowKey}>
                        <RowLabel>{copy.compare.rows[rowKey]}</RowLabel>
                        {countries.map((country) => {
                          const trade = trades[country.id];
                          const partner = topPartners(trade, rowKey === 'topExport' ? 'exports' : 'imports', 1)[0];
                          const partnerCountry = partner ? byId.get(partner.id) : null;
                          return (
                            <CompareCell key={country.id} className="border-l border-border/50">
                              {partner ? (
                                <>
                                  <span className="text-foreground/90">{partnerCountry ? countryName(partnerCountry) : partner.id}</span>
                                  <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">{formatCompactUsd(partner.value, locale)}</span>
                                </>
                              ) : (
                                '—'
                              )}
                            </CompareCell>
                          );
                        })}
                      </tr>
                    ))}
                    {pairTrade && (
                      <tr>
                        <RowLabel>{copy.trade.bilateral(countryName(originCountry), countryName(targetCountry))}</RowLabel>
                        <td colSpan={countries.length} className="border-l border-border/50 border-t border-border/60 py-2 pl-4 pr-3 align-top">
                          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
                            <span>
                              <span className="text-muted-foreground">{copy.trade.bilateralExports(countryName(originCountry), countryName(targetCountry))}: </span>
                              <span className="font-mono text-foreground/90">{formatCompactUsd(pairTrade.exports?.value, locale)}</span>
                              {pairTrade.exports?.basis === 'mirror' && (
                                <span className="ml-1 text-[10px] text-muted-foreground">({copy.report.tradeMirror(countryName(byId.get(pairTrade.exports.reporterId)))} )</span>
                              )}
                            </span>
                            <span>
                              <span className="text-muted-foreground">{copy.trade.bilateralImports(countryName(originCountry), countryName(targetCountry))}: </span>
                              <span className="font-mono text-foreground/90">{formatCompactUsd(pairTrade.imports?.value, locale)}</span>
                              {pairTrade.imports?.basis === 'mirror' && (
                                <span className="ml-1 text-[10px] text-muted-foreground">({copy.report.tradeMirror(countryName(byId.get(pairTrade.imports.reporterId)))} )</span>
                              )}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>

            <p className="mt-4 border-t border-border pt-3 text-[10px] leading-relaxed text-muted-foreground">
              {copy.compare.sources}
              {generatedAt ? ` · ${copy.report.generated(formatDate(generatedAt, locale))}` : ''}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function CompareModal({ open, ...props }) {
  if (!open) return null;
  return <CompareDialog {...props} />;
}
