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
 * crosshair tooltip and reference marker; the area is split by profit sign so
 * losses are immediately visible.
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

  return (
    <div className="h-[156px] w-full" role="img" aria-label={copy.simulator.sensitivity}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 6, bottom: 2, left: -4 }}>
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
  );
}
