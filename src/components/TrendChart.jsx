import { useMemo, useState } from 'react';

import { buildTrendSeries } from '../lib/trend.js';
import { useI18n } from '../i18n.jsx';

const WIDTH = 320;
const HEIGHT = 132;
const PAD = { left: 24, right: 8, top: 8, bottom: 20 };
const SERIES = [
  { key: 'composite', color: '#fafafa', width: 2.25, labelKey: 'composite', emphasis: true },
  { key: 'economic', color: '#38bdf8', width: 1.25, labelKey: 'economic' },
  { key: 'governance', color: '#a78bfa', width: 1.25, labelKey: 'governance' },
];

function linePath(points, x, y) {
  let path = '';
  let moving = true;
  for (const point of points) {
    if (point.value === null || !Number.isFinite(point.value)) {
      moving = true;
      continue;
    }
    path += `${moving ? 'M' : 'L'}${x(point.year).toFixed(1)},${y(point.value).toFixed(1)}`;
    moving = false;
  }
  return path;
}

/**
 * Composite, economic and governance trajectories reconstructed from the raw
 * indicator history and the published reference distributions. Hovering reads
 * out any year; the three lines use the pillar colours sparingly on a neutral
 * canvas.
 */
export default function TrendChart({ history, references, weights, fromYear, toYear }) {
  const { copy, locale } = useI18n();
  const [hover, setHover] = useState(null);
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

  const years = series.map((point) => point.year);
  if (years.length === 0) return null;

  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const span = Math.max(1, maxYear - minYear);
  const x = (year) => PAD.left + ((year - minYear) / span) * (WIDTH - PAD.left - PAD.right);
  const y = (value) => PAD.top + (1 - Math.max(0, Math.min(100, value)) / 100) * (HEIGHT - PAD.top - PAD.bottom);
  const active = hover === null ? series[series.length - 1] : series[Math.min(hover, series.length - 1)];
  const activeYear = active?.year;
  const gridTicks = [0, 50, 100];
  const xTicks = [...new Set([minYear, Math.round((minYear + maxYear) / 2), maxYear])];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

  const onPointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    const yearAtX = minYear + ratio * span;
    const nearest = series.reduce((best, point, index) =>
      Math.abs(point.year - yearAtX) < Math.abs(series[best].year - yearAtX) ? index : best, 0);
    setHover(nearest);
  };

  const valueText = (value) => (value === null ? '—' : number.format(value));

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
          {activeYear} · {valueText(active.composite)} / {valueText(active.economic)} / {valueText(active.governance)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full touch-pan-y select-none overflow-visible"
        role="img"
        aria-label={copy.country.trajectoryAria(minYear, maxYear)}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHover(null)}
      >
        {gridTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-border" />
            <text x={PAD.left - 5} y={y(tick) + 3} textAnchor="end" className="fill-muted-foreground text-[8px]">
              {tick}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text key={tick} x={x(tick)} y={HEIGHT - 5} textAnchor="middle" className="fill-muted-foreground text-[8px]">
            {tick}
          </text>
        ))}

        {active && (
          <line
            x1={x(active.year)}
            x2={x(active.year)}
            y1={PAD.top}
            y2={HEIGHT - PAD.bottom}
            className="stroke-foreground/20"
          />
        )}

        {SERIES.map((item) => (
          <path
            key={item.key}
            d={linePath(series.map((point) => ({ year: point.year, value: point[item.key] })), x, y)}
            fill="none"
            stroke={item.color}
            strokeWidth={item.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {SERIES.map((item) => {
          if (!active || active[item.key] === null) return null;
          return (
            <circle
              key={item.key}
              cx={x(active.year)}
              cy={y(active[item.key])}
              r={item.emphasis ? 2.8 : 2}
              fill={item.color}
            />
          );
        })}
      </svg>
    </div>
  );
}
