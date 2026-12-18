import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { Card } from './ui/card.jsx';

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
    <Card className="gap-3 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Users size={15} className="text-sky-400" />
        {copy.context.title}
      </h3>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-muted/60 p-3">
          <dt className="text-[11px] text-muted-foreground">{copy.context.inRegion(regionLabel(country.region))}</dt>
          <dd className="mt-0.5 text-sm text-foreground">
            {context.region ? (
              <span className="text-muted-foreground">{copy.context.riskiest(context.region.position, context.region.total)}</span>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className="rounded-lg bg-muted/60 p-3">
          <dt className="truncate text-[11px] text-muted-foreground">{country.incomeLevel ? incomeLabel(country.incomeLevel) : copy.context.incomeGroup}</dt>
          <dd className="mt-0.5 text-sm text-foreground">
            {context.income ? (
              <span className="text-muted-foreground">{copy.context.ofTotal(context.income.position, context.income.total)}</span>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{copy.context.closest}</p>
      <ul className="space-y-1">
        {context.neighbours.map((peer) => (
          <li key={peer.id}>
            <button
              type="button"
              onClick={() => onSelect(peer.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-muted/60"
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: peer.band.color }} />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{countryName(peer)}</span>
              <span className="truncate text-[11px] text-muted-foreground/70">{regionLabel(peer.region)}</span>
              <span className="w-8 shrink-0 text-right font-mono text-xs text-foreground/80">{Math.round(peer.score)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
