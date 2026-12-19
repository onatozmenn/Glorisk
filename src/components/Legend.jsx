import { RISK_BANDS } from '../lib/riskModel.js';
import { useI18n } from '../i18n.jsx';

/**
 * Map legend that doubles as the band filter: one row, band colours only on
 * the marks, no additional chrome. Selecting a band dims every country outside
 * it instead of hiding the geometry, so the world stays legible.
 */
export default function Legend({ activeBand, thresholds, onSelect, scoredCount, totalCount }) {
  const { copy, bandLabel } = useI18n();
  const rangeFor = (index) => {
    const lower = index === 0 ? 0 : Math.round(thresholds[index - 1]);
    const upper = index === RISK_BANDS.length - 1 ? 100 : Math.round(thresholds[index]);
    return `${lower}-${upper}`;
  };

  return (
    <div className="pointer-events-auto w-[264px] max-w-[calc(100vw-5rem)] rounded-lg border border-border bg-background/90 p-2 backdrop-blur-md sm:w-[360px] sm:max-w-none sm:p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.legend.score}</span>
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
                <span className="sm:hidden">{copy.legend.shortBands[band.id]}</span>
                <span className="hidden sm:inline">{bandLabel(band)}</span>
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
