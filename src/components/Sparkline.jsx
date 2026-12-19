/** Compact SVG sparkline with soft area fill, used for indicator histories and rankings. */
export default function Sparkline({ points, color = '#38bdf8', width = 96, height = 28, ariaLabel }) {
  if (!points || points.length < 2) {
    return <div className="text-xs text-neutral-600" style={{ width, height }} aria-hidden="true" />;
  }

  const values = points.map(([, value]) => value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (points.length - 1);
  const yFor = (value) => height - ((value - min) / span) * (height - 4) - 2;

  const coords = points.map(([, value], index) => [index * step, yFor(value)]);
  const path = coords
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const [lastX, lastY] = coords[coords.length - 1];
  const area = `${path} L${width.toFixed(1)},${height} L0,${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} className="overflow-visible">
      <path d={area} fill={color} fillOpacity="0.12" />
      <path d={path} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="2.5" fill={color} />
    </svg>
  );
}
