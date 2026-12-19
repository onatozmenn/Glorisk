import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { TooltipRow, TooltipShell, TooltipTitle } from './ChartTooltip.jsx';
import { CHART } from '../lib/chartTheme.js';
import { formatCompactUsd } from '../lib/format.js';
import { ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../lib/riskModel.js';
import { worldTrade } from '../lib/tradeFlows.js';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { useI18n } from '../i18n.jsx';

const DEFINITIONS = [
  ...ECONOMIC_INDICATORS.map((definition) => ({ definition, pillar: 'economic' })),
  ...GOVERNANCE_INDICATORS.map((definition) => ({ definition, pillar: 'governance' })),
];

function RadarTooltip({ active, payload, label }) {
  const { locale } = useI18n();
  if (!active || !payload?.length) return null;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <TooltipShell>
      <TooltipTitle>{label}</TooltipTitle>
      {payload.map((entry) => (
        <TooltipRow
          key={entry.dataKey}
          color={entry.color ?? entry.payload?.color}
          label={entry.name}
          value={entry.value === null || entry.value === undefined ? '—' : number.format(entry.value)}
        />
      ))}
    </TooltipShell>
  );
}

function TradeTooltip({ active, payload }) {
  const { copy, locale } = useI18n();
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <TooltipShell>
      <TooltipTitle>{point.name}</TooltipTitle>
      <TooltipRow color={CHART.colors.exports} label={copy.trade.exports} value={formatCompactUsd(point.exports, locale)} />
      <TooltipRow color={CHART.colors.imports} label={copy.trade.imports} value={formatCompactUsd(point.imports, locale)} />
    </TooltipShell>
  );
}

/** Radar of indicator risk scores computed across every compared country. */
export function CompareRiskRadar({ countries }) {
  const { copy, countryName, indicator } = useI18n();
  const compact = !useMediaQuery('(min-width: 640px)');
  const rows = useMemo(
    () =>
      DEFINITIONS.filter(({ definition, pillar }) =>
        countries.every((country) => country[pillar]?.components?.[definition.key]?.score !== null
          && country[pillar]?.components?.[definition.key]?.score !== undefined),
      ).map(({ definition, pillar }) => {
        const fullLabel = indicator(definition).label;
        const row = {
          label: fullLabel,
          shortLabel: copy.compare.charts.short[definition.key] ?? fullLabel,
        };
        for (const country of countries) {
          row[country.id] = Math.round(country[pillar].components[definition.key].score);
        }
        return row;
      }),
    [countries, indicator, copy.compare.charts.short],
  );

  if (rows.length < 3) return null;

  const names = countries.map((country) => countryName(country)).join(', ');
  const summary = copy.chartA11y.radar(names, rows.length);

  return (
    <section className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{copy.compare.charts.radar}</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {countries.map((country, index) => (
            <span key={country.id} className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span className="inline-block h-0.5 w-2.5" style={{ backgroundColor: CHART.compare[index % CHART.compare.length] }} />
              {countryName(country)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-2 h-[230px] w-full sm:h-[270px]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart
            data={rows}
            outerRadius={compact ? '50%' : '68%'}
            margin={{ top: 8, right: compact ? 26 : 24, bottom: 8, left: compact ? 26 : 24 }}
            title={copy.compare.charts.radar}
            desc={summary}
            aria-label={summary}
          >
            <PolarGrid stroke={CHART.grid} />
            <PolarAngleAxis
              dataKey={compact ? 'shortLabel' : 'label'}
              tick={{ fill: CHART.axis, fontSize: compact ? 8 : 9 }}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip content={<RadarTooltip />} wrapperStyle={{ outline: 'none' }} />
            {countries.map((country, index) => {
              const color = CHART.compare[index % CHART.compare.length];
              return (
                <Radar
                  key={country.id}
                  name={countryName(country)}
                  dataKey={country.id}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.12}
                  strokeWidth={1.6}
                  isAnimationActive={false}
                />
              );
            })}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-1 text-[10px] text-muted-foreground">
        <summary className="cursor-pointer select-none py-0.5 hover:text-foreground">
          {copy.chartA11y.dataTable(rows.length)}
        </summary>
        <div className="mt-1.5 max-h-52 overflow-auto rounded-md border border-border">
          <table className="w-full border-separate border-spacing-0 text-left text-[10px]">
            <thead className="sticky top-0 z-10 bg-popover">
              <tr>
                <th scope="col" className="px-2.5 py-1.5 font-medium text-muted-foreground">{copy.chartA11y.indicator}</th>
                {countries.map((country) => (
                  <th key={country.id} scope="col" className="px-2 py-1.5 text-right font-medium text-muted-foreground">
                    {countryName(country)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="border-t border-border/50 px-2.5 py-1 text-left font-normal text-foreground/80">{row.label}</th>
                  {countries.map((country) => (
                    <td key={country.id} className="border-t border-border/50 px-2 py-1 text-right font-mono text-foreground/75">
                      {row[country.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{copy.compare.charts.radarNote}</p>
    </section>
  );
}

/** Grouped bar chart of goods exports and imports for the compared countries. */
export function CompareTradeBars({ countries, trades, loading = false }) {
  const { copy, countryName, locale } = useI18n();
  const data = useMemo(
    () =>
      countries
        .map((country) => {
          const world = worldTrade(trades?.[country.id]);
          if (!world) return null;
          return {
            name: countryName(country),
            shortName: countryName(country).length > 12 ? `${countryName(country).slice(0, 11)}…` : countryName(country),
            exports: world.exports ?? 0,
            imports: world.imports ?? 0,
          };
        })
        .filter(Boolean),
    [countries, trades, countryName],
  );

  if (!loading && data.length === 0) return null;

  const compactMoney = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
  const names = countries.map((country) => countryName(country)).join(', ');
  const summary = copy.chartA11y.tradeBars(names);

  return (
    <section className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{copy.compare.charts.trade}</h3>
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: CHART.colors.exports }} />
            {copy.trade.exports}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: CHART.colors.imports }} />
            {copy.trade.imports}
          </span>
        </div>
      </div>
      {loading ? (
        <div className="flex h-[230px] items-center justify-center text-[11px] text-muted-foreground sm:h-[270px]">{copy.trade.loading}</div>
      ) : (
        <>
          <div className="mt-2 h-[230px] w-full sm:h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 10, right: 8, bottom: 0, left: 0 }}
                barGap={4}
                title={copy.compare.charts.trade}
                desc={summary}
                aria-label={summary}
              >
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: CHART.axis, fontSize: 10 }}
                  tickMargin={8}
                  interval={0}
                />
                <YAxis
                  tickFormatter={(value) => compactMoney.format(value)}
                  width={54}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: CHART.axisDim, fontSize: 9 }}
                />
                <Tooltip content={<TradeTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} wrapperStyle={{ outline: 'none' }} />
                <Bar dataKey="exports" fill={CHART.colors.exports} radius={[3, 3, 0, 0]} barSize={18} isAnimationActive={false} />
                <Bar dataKey="imports" fill={CHART.colors.imports} radius={[3, 3, 0, 0]} barSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-1 text-[10px] text-muted-foreground">
            <summary className="cursor-pointer select-none py-0.5 hover:text-foreground">
              {copy.chartA11y.dataTable(data.length)}
            </summary>
            <div className="mt-1.5 overflow-auto rounded-md border border-border">
              <table className="w-full border-separate border-spacing-0 text-left text-[10px]">
                <thead className="bg-popover">
                  <tr>
                    <th scope="col" className="px-2.5 py-1.5 font-medium text-muted-foreground">{copy.chartA11y.country}</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right font-medium text-muted-foreground">{copy.trade.exports}</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right font-medium text-muted-foreground">{copy.trade.imports}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((point) => (
                    <tr key={point.name}>
                      <th scope="row" className="border-t border-border/50 px-2.5 py-1 text-left font-normal text-foreground/80">{point.name}</th>
                      <td className="border-t border-border/50 px-2.5 py-1 text-right font-mono text-foreground/75">{formatCompactUsd(point.exports, locale)}</td>
                      <td className="border-t border-border/50 px-2.5 py-1 text-right font-mono text-foreground/75">{formatCompactUsd(point.imports, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
