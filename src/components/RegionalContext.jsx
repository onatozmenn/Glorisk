import { useMemo } from 'react';
import { useI18n } from '../i18n.jsx';

/**
 * Puts a score in context: how the country ranks inside its World Bank region
 * and income group, and which countries sit immediately either side of it.
 * Derived from data that is always present, unlike any live feed.
 */
export default function RegionalContext({ country, countries, onSelect }) {
  const { copy, regionLabel, incomeLabel, countryName } = useI18n();
  const context = useMemo(() => {
    if (country.score === null) return null;

    const rankWithin = (pool) => {
      const sorted = pool.filter((entry) => entry.score !== null).sort((a, b) => b.score - a.score);
      const position = sorted.findIndex((entry) => entry.id === country.id);
      return position === -1 ? null : { position: position + 1, total: sorted.length, sorted };
    };

    const region = rankWithin(countries.filter((entry) => entry.region === country.region));
    const income = country.incomeLevel
      ? rankWithin(countries.filter((entry) => entry.incomeLevel === country.incomeLevel))
      : null;

    const global = countries
      .filter((entry) => entry.score !== null)
      .sort((a, b) => Math.abs(a.score - country.score) - Math.abs(b.score - country.score))
      .filter((entry) => entry.id !== country.id)
      .slice(0, 3);

    return { region, income, neighbours: global };
  }, [country, countries]);

  if (!context) return null;

  return (
    <section className="px-4 py-4">
      <h3 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.context.title}</h3>

      <dl className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <dt className="truncate text-[11px] text-muted-foreground">{copy.context.inRegion(regionLabel(country.region))}</dt>
          <dd className="mt-0.5 text-[13px] text-foreground">
            {context.region ? (
              copy.context.riskiest(context.region.position, context.region.total)
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div>
          <dt className="truncate text-[11px] text-muted-foreground">{country.incomeLevel ? incomeLabel(country.incomeLevel) : copy.context.incomeGroup}</dt>
          <dd className="mt-0.5 text-[13px] text-foreground">
            {context.income ? (
              copy.context.ofTotal(context.income.position, context.income.total)
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.context.closest}</p>
      <ul className="mt-1">
        {context.neighbours.map((peer) => (
          <li key={peer.id}>
            <button
              type="button"
              onClick={() => onSelect(peer.id)}
              className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition hover:bg-muted/40"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: peer.band.color }} />
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground/90">{countryName(peer)}</span>
              <span className="truncate text-[10px] text-muted-foreground">{regionLabel(peer.region)}</span>
              <span className="w-6 shrink-0 text-right font-mono text-[11px] text-muted-foreground">{Math.round(peer.score)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
