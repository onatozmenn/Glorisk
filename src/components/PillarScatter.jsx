import { useMemo } from 'react';
import { useI18n } from '../i18n.jsx';

const SIZE = { width: 500, height: 440, pad: 52 };
const TICKS = [0, 25, 50, 75, 100];

/**
 * Economic risk against governance risk, one dot per country. The shape of the
 * cloud is the argument: if the two pillars measured the same thing it would be
 * a diagonal line.
 */
export default function PillarScatter({ countries, highlighted = [], selectedId, onSelect }) {
  const { copy, countryName } = useI18n();
  const { width, height, pad } = SIZE;
  const plotted = useMemo(
    () =>
      countries.filter(
        (country) => country.economic?.usable && country.governance?.usable && country.band,
      ),
    [countries],
  );

  const x = (value) => pad + (value / 100) * (width - pad * 2);
  const y = (value) => height - pad - (value / 100) * (height - pad * 2);

  const labelled = plotted.filter((country) => highlighted.includes(country.id));

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block h-auto w-full max-w-[500px]"
        role="img"
        aria-label={copy.scatter.aria(plotted.length)}
      >
        {TICKS.map((tick) => (
          <g key={tick}>
            <line x1={x(tick)} y1={pad} x2={x(tick)} y2={height - pad} className="stroke-border" />
            <line x1={pad} y1={y(tick)} x2={width - pad} y2={y(tick)} className="stroke-border" />
            <text x={x(tick)} y={height - pad + 17} textAnchor="middle" className="fill-muted-foreground text-[10px]">
              {tick}
            </text>
            <text x={pad - 9} y={y(tick) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">
              {tick}
            </text>
          </g>
        ))}

        {plotted.map((country) => {
          const isHighlighted = highlighted.includes(country.id);
          const isSelected = country.id === selectedId;
          const cx = x(country.economic.score);
          const cy = y(country.governance.score);
          return (
            <g key={country.id}>
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 6 : isHighlighted ? 4.8 : 3.2}
                fill={country.band.color}
                fillOpacity={isHighlighted || isSelected ? 1 : 0.5}
                stroke={isSelected ? '#ffffff' : isHighlighted ? 'rgba(255,255,255,0.8)' : 'none'}
                strokeWidth={isSelected ? 1.75 : 1.25}
                className="pointer-events-none"
              />
              <circle
                cx={cx}
                cy={cy}
                r={10}
                fill="transparent"
                pointerEvents="all"
                className="cursor-pointer"
                onClick={() => onSelect?.(country.id)}
              >
                <title>{copy.scatter.point(countryName(country), Math.round(country.economic.score), Math.round(country.governance.score))}</title>
              </circle>
            </g>
          );
        })}

        {labelled.map((country) => (
          <text
            key={`label-${country.id}`}
            x={x(country.economic.score) + 9}
            y={y(country.governance.score) + 3.5}
            className="pointer-events-none hidden fill-foreground text-[11px] font-medium sm:block"
          >
            {countryName(country)}
          </text>
        ))}

        <text x={width / 2} y={height - 10} textAnchor="middle" className="fill-muted-foreground text-[10px] uppercase tracking-wider">
          {copy.scatter.economic}
        </text>
        <text
          x={16}
          y={height / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${height / 2})`}
          className="fill-muted-foreground text-[10px] uppercase tracking-wider"
        >
          {copy.scatter.governance}
        </text>
      </svg>
    </figure>
  );
}
