import { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { TooltipRow, TooltipShell, TooltipTitle } from './ChartTooltip.jsx';
import { CHART } from '../lib/chartTheme.js';
import { formatPercentPoints } from '../lib/format.js';
import { computeProfit } from '../lib/profitModel.js';
import { useI18n } from '../i18n.jsx';

function CurveTooltip({ active, payload, money }) {
  const { copy, locale } = useI18n();
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <TooltipShell>
      <TooltipTitle>{`${formatPercentPoints(point.duty, locale)}%`}</TooltipTitle>
      <TooltipRow
        color={point.profit >= 0 ? CHART.colors.positive : CHART.colors.negative}
        label={copy.simulator.pretaxProfit}
        value={money.format(point.profit)}
      />
    </TooltipShell>
  );
}

/**
 * Continuous annual-profit curve across the 0-100% duty range with the
 * current assumption highlighted. Recharts supplies the responsive axis,
 * crosshair tooltip, keyboard accessibility layer and reference marker; the
 * area is split by profit sign so losses are immediately visible. A collapsible
 * table lists every plotted duty step for screen readers and exact lookup.
 */
export default function ProfitCurve({ inputs, currentDuty, currentProfit }) {
  const { copy, locale } = useI18n();
  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
    [locale],
  );
  const compactMoney = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }),
    [locale],
  );

  const data = useMemo(() => {
    const points = [];
    for (let step = 0; step <= 40; step += 1) {
      const duty = step * 2.5;
      const profit = computeProfit({ ...inputs, tariff: duty / 100 }).pretaxProfit;
      points.push({
        duty,
        profit,
        positive: Math.max(profit, 0),
        negative: Math.min(profit, 0),
      });
    }
    return points;
  }, [inputs]);

  const breakEvenDuty = useMemo(() => {
    for (let index = 0; index < data.length - 1; index += 1) {
      const a = data[index];
      const b = data[index + 1];
      if (a.profit === 0) return a.duty;
      if ((a.profit > 0 && b.profit < 0) || (a.profit < 0 && b.profit > 0)) {
        const ratio = a.profit / (a.profit - b.profit);
        return a.duty + (b.duty - a.duty) * ratio;
      }
    }
    return null;
  }, [data]);

  const profits = data.map((point) => point.profit);
  const lowest = Math.min(...profits);
  const highest = Math.max(...profits);
  const summary = copy.chartA11y.curve(
    formatPercentPoints(currentDuty, locale),
    money.format(currentProfit),
    money.format(lowest),
    money.format(highest),
    breakEvenDuty === null ? '' : copy.chartA11y.curveBreakEven(formatPercentPoints(breakEvenDuty, locale)),
  );

  return (
    <div>
      <div className="h-[156px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 10, right: 6, bottom: 2, left: -4 }}
            title={copy.simulator.sensitivity}
            desc={summary}
            aria-label={summary}
          >
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis
              type="number"
              dataKey="duty"
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(value) => `${value}%`}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 10 }}
              tickMargin={6}
            />
            <YAxis
              tickFormatter={(value) => compactMoney.format(value)}
              width={52}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART.axis, fontSize: 9 }}
            />
            <Tooltip
              content={<CurveTooltip money={money} />}
              cursor={CHART.cursor}
              wrapperStyle={{ outline: 'none' }}
            />
            <Area
              type="monotone"
              dataKey="positive"
              stroke="none"
              fill={CHART.colors.positive}
              fillOpacity={0.18}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="negative"
              stroke="none"
              fill={CHART.colors.negative}
              fillOpacity={0.2}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="profit"
              stroke={CHART.colors.composite}
              strokeWidth={1.8}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0 }}
              isAnimationActive={false}
            />
            <ReferenceLine y={0} stroke={CHART.reference} />
            <ReferenceLine x={currentDuty} stroke={CHART.colors.accent} strokeDasharray="3 4" />
            <ReferenceDot
              x={currentDuty}
              y={currentProfit}
              r={4}
              fill={CHART.colors.accent}
              stroke="#09090b"
              strokeWidth={2}
              ifOverflow="extendDomain"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 bg-foreground" />
          {copy.simulator.pretaxProfit}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-1.5 rounded-full bg-sky-400" />
          {copy.simulator.tariff} · {formatPercentPoints(currentDuty, locale)}%
        </span>
      </div>

      <details className="mt-1.5 text-[10px] text-muted-foreground">
        <summary className="cursor-pointer select-none py-0.5 hover:text-foreground">
          {copy.chartA11y.dataTable(data.length)}
        </summary>
        <div className="mt-1.5 max-h-40 overflow-auto rounded-md border border-border">
          <table className="w-full border-separate border-spacing-0 text-left text-[10px]">
            <thead className="sticky top-0 z-10 bg-popover">
              <tr>
                <th scope="col" className="px-2.5 py-1.5 font-medium text-muted-foreground">{copy.simulator.tariff}</th>
                <th scope="col" className="px-2.5 py-1.5 text-right font-medium text-muted-foreground">{copy.simulator.pretaxProfit}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.duty}>
                  <th scope="row" className="border-t border-border/50 px-2.5 py-1 font-mono font-normal text-foreground/75">
                    {formatPercentPoints(point.duty, locale)}%
                  </th>
                  <td className={`border-t border-border/50 px-2.5 py-1 text-right font-mono ${point.profit >= 0 ? 'text-foreground/75' : 'text-rose-400'}`}>
                    {money.format(point.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
