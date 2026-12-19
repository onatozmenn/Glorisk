import { useMemo } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { TooltipRow, TooltipShell, TooltipTitle } from './ChartTooltip.jsx';
import { CHART } from '../lib/chartTheme.js';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { useI18n } from '../i18n.jsx';

const TICKS = [0, 25, 50, 75, 100];

function plainAxisLabel(label) {
  return String(label ?? '').replace(/\s*→\s*$/, '');
}

function ScatterTooltip({ active, payload }) {
  const { copy, locale } = useI18n();
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <TooltipShell>
      <TooltipTitle>{point.name}</TooltipTitle>
      <TooltipRow color={CHART.colors.economic} label={copy.country.economic} value={number.format(point.economic)} />
      <TooltipRow color={CHART.colors.governance} label={copy.country.governance} value={number.format(point.governance)} />
      {typeof point.composite === 'number' && (
        <TooltipRow color={point.color} label={copy.country.composite} value={number.format(point.composite)} />
      )}
    </TooltipShell>
  );
}

function PointShape({ cx, cy, payload, onSelect, showLabels }) {
  if (cx === null || cx === undefined || cy === null || cy === undefined || !payload) return null;
  const radius = payload.selected ? 6 : payload.highlighted ? 5 : 3.3;
  return (
    <g className="cursor-pointer" onClick={() => onSelect?.(payload.id)}>
      {payload.selected && (
        <circle cx={cx} cy={cy} r={radius + 3.5} fill="none" stroke="#ffffff" strokeOpacity={0.28} strokeWidth={1} />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill={payload.color}
        fillOpacity={payload.highlighted || payload.selected ? 1 : 0.52}
        stroke={payload.selected ? '#ffffff' : payload.highlighted ? 'rgba(255,255,255,0.82)' : 'none'}
        strokeWidth={payload.selected ? 1.8 : 1.25}
      />
      {payload.highlighted && showLabels && (
        <text x={cx + 9} y={cy + 3.5} className="pointer-events-none fill-foreground text-[11px] font-medium">
          {payload.name}
        </text>
      )}
    </g>
  );
}

/**
 * Economic risk against governance risk, one dot per country. Recharts powers
 * the interactive scatter (point tooltip, click to select, keyboard
 * accessibility layer) while the shape keeps the minimal palette and
 * highlights the four reference cases. A collapsible table lists every point
 * and offers the same selection action from the keyboard.
 */
export default function PillarScatter({ countries, highlighted = [], selectedId, onSelect }) {
  const { copy, countryName, locale } = useI18n();
  const showLabels = useMediaQuery('(min-width: 640px)');

  const data = useMemo(
    () =>
      countries
        .filter((country) => country.economic?.usable && country.governance?.usable && country.band)
        .map((country) => ({
          id: country.id,
          name: countryName(country),
          iso2: country.iso2,
          economic: Number(country.economic.score.toFixed(1)),
          governance: Number(country.governance.score.toFixed(1)),
          composite: country.score === null || country.score === undefined ? null : Number(country.score.toFixed(1)),
          color: country.band.color,
          highlighted: highlighted.includes(country.id),
          selected: country.id === selectedId,
        })),
    [countries, highlighted, selectedId, countryName],
  );

  const tableRows = useMemo(
    () => [...data].sort((a, b) => a.name.localeCompare(b.name, locale)),
    [data, locale],
  );
  const summary = copy.chartA11y.scatter(data.length);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  return (
    <figure className="m-0">
      <div className="h-[300px] w-full sm:h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart
            margin={{ top: 16, right: 24, bottom: 32, left: 0 }}
            title={copy.scatter.aria(data.length)}
            desc={summary}
            aria-label={summary}
          >
            <CartesianGrid stroke={CHART.grid} strokeDasharray="2 4" />
            <XAxis
              type="number"
              dataKey="economic"
              name={copy.country.economic}
              domain={[0, 100]}
              ticks={TICKS}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              tick={{ fill: CHART.axis, fontSize: 10 }}
              tickMargin={7}
              label={{
                value: copy.scatter.economic,
                position: 'insideBottom',
                offset: -20,
                style: { fill: CHART.axis, fontSize: 10 },
              }}
            />
            <YAxis
              type="number"
              dataKey="governance"
              name={copy.country.governance}
              domain={[0, 100]}
              ticks={TICKS}
              width={38}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              tick={{ fill: CHART.axis, fontSize: 10 }}
              tickMargin={6}
              label={{
                value: plainAxisLabel(copy.scatter.governance),
                angle: -90,
                position: 'insideLeft',
                offset: 8,
                style: { fill: CHART.axis, fontSize: 10, textAnchor: 'middle' },
              }}
            />
            <ReferenceLine x={50} stroke={CHART.reference} strokeDasharray="2 4" />
            <ReferenceLine y={50} stroke={CHART.reference} strokeDasharray="2 4" />
            <Tooltip
              content={<ScatterTooltip />}
              cursor={{ strokeDasharray: '3 3', stroke: CHART.reference }}
              wrapperStyle={{ outline: 'none' }}
            />
            <Scatter
              data={data}
              isAnimationActive={false}
              shape={(props) => <PointShape {...props} onSelect={onSelect} showLabels={showLabels} />}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-2 text-[11px] text-muted-foreground">
        <summary className="cursor-pointer select-none py-0.5 hover:text-foreground">
          {copy.chartA11y.dataTable(tableRows.length)}
        </summary>
        <div className="mt-1.5 max-h-56 overflow-auto rounded-md border border-border">
          <table className="w-full border-separate border-spacing-0 text-left text-[11px]">
            <thead className="sticky top-0 z-10 bg-popover">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium text-muted-foreground">{copy.chartA11y.country}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium text-muted-foreground">{copy.map.metrics.economic}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium text-muted-foreground">{copy.map.metrics.governance}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium text-muted-foreground">{copy.map.metrics.composite}</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="border-t border-border/50 px-3 py-1 text-left font-normal">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(row.id)}
                        aria-label={copy.overview.selectCountry(row.name)}
                        className="max-w-full truncate text-left text-foreground/85 underline decoration-border underline-offset-2 hover:text-foreground"
                      >
                        {row.name}
                      </button>
                    ) : (
                      <span className="text-foreground/85">{row.name}</span>
                    )}
                  </th>
                  <td className="border-t border-border/50 px-2 py-1 text-right font-mono text-foreground/75">{number.format(row.economic)}</td>
                  <td className="border-t border-border/50 px-2 py-1 text-right font-mono text-foreground/75">{number.format(row.governance)}</td>
                  <td className="border-t border-border/50 px-3 py-1 text-right font-mono text-foreground/75">
                    {typeof row.composite === 'number' ? number.format(row.composite) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
