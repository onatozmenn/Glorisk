import { RISK_BANDS } from '../lib/riskModel.js';
import { MAP_METRICS } from '../lib/metricView.js';
import { useI18n } from '../i18n.jsx';

/**
 * Map legend + band filter + metric switch: the map layer can show the
 * composite score or either pillar. Colours stay on the data marks only.
 */
export default function Legend({
  activeBand,
  thresholds,
  onSelect,
  scoredCount,
  totalCount,
  metric = 'composite',
  onMetricChange,
}) {
  const { copy, bandLabel } = useI18n();
  const rangeFor = (index) => {
    const lower = index === 0 ? 0 : Math.round(thresholds[index - 1]);
    const upper = index === RISK_BANDS.length - 1 ? 100 : Math.round(thresholds[index]);
    return `${lower}-${upper}`;
  };

  return (
    <div className="@container pointer-events-auto w-[264px] max-w-full rounded-lg border border-border bg-background/90 p-2 backdrop-blur-md sm:w-[400px] sm:p-2.5">
      {onMetricChange && (
        <div className="mb-2 flex items-center gap-0.5 border-b border-border/70 pb-1.5" role="group" aria-label={copy.map.metricLabel}>
          {MAP_METRICS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={metric === item}
              onClick={() => onMetricChange(item)}
              className={`rounded px-1.5 py-0.5 text-[10px] transition ${
                metric === item ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {copy.map.metrics[item]}
            </button>
          ))}
        </div>
      )}
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {metric === 'composite' ? copy.legend.score : copy.country[metric]}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">{copy.legend.scored(scoredCount, totalCount)}</span>
      </div>
      <div className="grid grid-cols-5 gap-0.5" role="group" aria-label={copy.legend.filter}>
        {RISK_BANDS.map((band, index) => {
          const isActive = activeBand === band.id;
          return (
            <button
              key={band.id}
              type="button"
              onClick={() => onSelect(isActive ? 'all' : band.id)}
              aria-pressed={isActive}
              title={copy.legend.title(bandLabel(band), rangeFor(index))}
              className={`flex min-w-0 flex-col gap-1 rounded-md px-0.5 pb-1 pt-0.5 text-left transition sm:px-1 ${
                isActive ? 'bg-muted' : 'hover:bg-muted/50'
              }`}
            >
              <span className="block h-1 w-full rounded-full" style={{ backgroundColor: band.color }} />
              <span className={`truncate text-[10px] leading-none ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                <span className="@min-[360px]:hidden">{copy.legend.shortBands[band.id]}</span>
                <span className="hidden @min-[360px]:inline">{bandLabel(band)}</span>
              </span>
              <span className="font-mono text-[9px] leading-none text-muted-foreground/80">{rangeFor(index)}</span>
            </button>
          );
        })}
      </div>
      {activeBand !== 'all' && (
        <button
          type="button"
          onClick={() => onSelect('all')}
          className="mt-1.5 text-[10px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          {copy.legend.clear}
        </button>
      )}
    </div>
  );
}
