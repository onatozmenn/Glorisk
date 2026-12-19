import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { TooltipRow, TooltipShell, TooltipTitle } from './ChartTooltip.jsx';
import { CHART } from '../lib/chartTheme.js';
import { buildTrendSeries } from '../lib/trend.js';
import { useI18n } from '../i18n.jsx';

const SERIES = [
  { key: 'composite', color: CHART.colors.composite, width: 2.1, labelKey: 'composite' },
  { key: 'economic', color: CHART.colors.economic, width: 1.35, labelKey: 'economic' },
  { key: 'governance', color: CHART.colors.governance, width: 1.35, labelKey: 'governance' },
];

function TrendTooltip({ active, payload, label }) {
  const { copy, locale } = useI18n();
  if (!active || !payload?.length) return null;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const byKey = new Map(payload.map((entry) => [entry.dataKey, entry.value]));
  return (
    <TooltipShell>
      <TooltipTitle>{label}</TooltipTitle>
      {SERIES.map((item) => {
        const value = byKey.get(item.key);
        if (value === null || value === undefined) return null;
        return (
          <TooltipRow
            key={item.key}
            color={item.color}
            label={copy.country[item.labelKey]}
            value={number.format(value)}
          />
        );
      })}
    </TooltipShell>
  );
}

/**
 * Composite, economic and governance trajectories reconstructed from raw
 * indicator history and the published reference distributions. Recharts drives
 * the interactive line chart: crosshair, shared tooltip, responsive sizing and
 * keyboard navigation through its accessibility layer. A collapsible table
 * mirrors every plotted value for screen readers and exact lookup.
 */
export default function TrendChart({ history, references, weights, fromYear, toYear }) {
  const { copy, locale } = useI18n();
  const raw = useMemo(
    () => buildTrendSeries({ history, references, weights, fromYear, toYear }),
    [history, references, weights, fromYear, toYear],
  );
  const series = useMemo(() => {
    const hasValue = (point) => point.composite !== null || point.economic !== null || point.governance !== null;
    const first = raw.findIndex(hasValue);
    let last = raw.length - 1;
    while (last >= 0 && !hasValue(raw[last])) last -= 1;
    return first === -1 || last < first ? [] : raw.slice(first, last + 1);
  }, [raw]);

  if (series.length === 0) return null;
  const minYear = series[0].year;
  const maxYear = series[series.length - 1].year;
  const latest = series[series.length - 1];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const fmt = (value) => (value === null ? '—' : number.format(value));
  const summary = copy.chartA11y.trend(
    minYear,
    maxYear,
    latest.year,
    fmt(latest.composite),
    fmt(latest.economic),
    fmt(latest.governance),
  );

  return (
    <div className="mt-3 max-w-[420px]">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          {SERIES.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-3" style={{ backgroundColor: item.color }} />
              {copy.country[item.labelKey]}
            </span>
          ))}
        </div>
        <span className="font-mono text-[10px] text-foreground/80">
          {latest.year} · {fmt(latest.composite)} / {fmt(latest.economic)} / {fmt(latest.governance)}
        </span>
      </div>

      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={series}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            title={copy.country.trajectory}
            desc={summary}
            aria-label={summary}
          >
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis
              dataKey="year"
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 10 }}
              minTickGap={18}
              tickMargin={6}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 9 }}
              width={30}
            />
            <Tooltip
              content={<TrendTooltip />}
              cursor={CHART.cursor}
              wrapperStyle={{ outline: 'none' }}
            />
            {SERIES.map((item) => (
              <Line
                key={item.key}
                type="monotone"
                dataKey={item.key}
                stroke={item.color}
                strokeWidth={item.width}
                dot={series.length < 3 ? { r: 2.8, strokeWidth: 0, fill: item.color } : false}
                activeDot={{ r: 3, strokeWidth: 0 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-1.5 text-[10px] text-muted-foreground">
        <summary className="cursor-pointer select-none py-0.5 hover:text-foreground">
          {copy.chartA11y.dataTable(series.length)}
        </summary>
        <div className="mt-1.5 max-h-44 overflow-auto rounded-md border border-border">
          <table className="w-full border-separate border-spacing-0 text-left text-[10px]">
            <thead className="sticky top-0 z-10 bg-popover">
              <tr>
                <th scope="col" className="px-2 py-1.5 font-medium text-muted-foreground">{copy.chartA11y.year}</th>
                {SERIES.map((item) => (
                  <th key={item.key} scope="col" className="px-2 py-1.5 text-right font-medium text-muted-foreground">
                    {copy.map.metrics[item.key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.year} className="border-t border-border/50">
                  <th scope="row" className="border-t border-border/50 px-2 py-1 font-mono font-normal text-foreground/80">{point.year}</th>
                  {SERIES.map((item) => (
                    <td key={item.key} className="border-t border-border/50 px-2 py-1 text-right font-mono text-foreground/75">
                      {fmt(point[item.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
