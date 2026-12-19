import { useI18n } from '../i18n.jsx';

const WIDTH = 640;
const HEIGHT = 118;
const PAD = { left: 28, right: 10, top: 10, bottom: 20 };

/**
 * Print-safe SVG trajectory for the report. Uses the country's published
 * composite trajectory (already in countries.json), so no chart runtime is
 * required in the PDF and the line stays vector-sharp.
 */
export default function ReportTrajectory({ points = [], label, ariaLabel }) {
  const { locale } = useI18n();
  if (!points || points.length < 2) return null;
  const years = points.map(([year]) => year);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const span = Math.max(1, maxYear - minYear);
  const x = (year) => PAD.left + ((year - minYear) / span) * (WIDTH - PAD.left - PAD.right);
  const y = (value) => PAD.top + (1 - Math.max(0, Math.min(100, value)) / 100) * (HEIGHT - PAD.top - PAD.bottom);
  const path = points.map(([year, value], index) => `${index === 0 ? 'M' : 'L'}${x(year).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const xTicks = [...new Set([minYear, Math.round((minYear + maxYear) / 2), maxYear])];

  return (
    <figure className="m-0 border-t border-neutral-200 pt-3">
      <figcaption className="mb-1 text-[10px] font-medium uppercase tracking-wider text-neutral-500">{label}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={ariaLabel ?? label}>
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#e5e5e5" strokeWidth="0.7" />
            <text x={PAD.left - 6} y={y(tick) + 3} textAnchor="end" fontSize="8" fill="#737373">{tick}</text>
          </g>
        ))}
        {xTicks.map((year) => (
          <text key={year} x={x(year)} y={HEIGHT - 5} textAnchor="middle" fontSize="8" fill="#737373">{year}</text>
        ))}
        <path d={path} fill="none" stroke="#171717" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={x(last[0])} cy={y(last[1])} r="2.6" fill="#171717" />
        <text x={x(last[0]) - 6} y={y(last[1]) - 6} textAnchor="end" fontSize="9" fill="#171717" fontWeight="600">
          {number.format(last[1])}
        </text>
      </svg>
    </figure>
  );
}
