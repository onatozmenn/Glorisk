import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Lightbulb, Search } from 'lucide-react';

import Sparkline from './Sparkline.jsx';
import { Button } from './ui/button.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select.jsx';
import { useI18n } from '../i18n.jsx';

const SEARCH_SHORTCUT = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

export default function RankingPanel({
  countries,
  selectedId,
  bandFilter,
  onSelect,
  onOpenSearch,
  onOpenFindings,
  pillarCorrelation,
}) {
  const { copy, regionLabel, countryName } = useI18n();
  const sorts = useMemo(() => ({
    riskiest: { label: copy.ranking.riskiest, compare: (a, b) => b.score - a.score, icon: ArrowDownWideNarrow },
    safest: { label: copy.ranking.safest, compare: (a, b) => a.score - b.score, icon: ArrowUpNarrowWide },
  }), [copy.ranking.riskiest, copy.ranking.safest]);
  const [sort, setSort] = useState('riskiest');
  const [region, setRegion] = useState('all');

  const regions = useMemo(
    () => [...new Set(countries.map((country) => country.region).filter(Boolean))].sort(),
    [countries],
  );

  const regionItems = useMemo(
    () => [{ value: 'all', label: copy.ranking.allRegions }, ...regions.map((name) => ({ value: name, label: regionLabel(name) }))],
    [regions, copy.ranking.allRegions, regionLabel],
  );

  const rows = useMemo(() => {
    return countries
      .filter((country) => country.score !== null)
      .filter((country) => region === 'all' || country.region === region)
      .filter((country) => bandFilter === 'all' || country.band?.id === bandFilter)
      .sort(sorts[sort].compare);
  }, [countries, region, bandFilter, sort, sorts]);

  const SortIcon = sorts[sort].icon;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-border p-4">
        <button
          type="button"
          onClick={onOpenFindings}
          className="group flex w-full items-start gap-2.5 rounded-lg border border-border px-3 py-2.5 text-left transition hover:border-foreground/20 hover:bg-muted/30"
        >
          <Lightbulb size={14} className="mt-0.5 shrink-0 text-muted-foreground transition group-hover:text-foreground" />
          <span className="min-w-0">
            <span className="block text-[12px] font-medium leading-snug text-foreground">
              {copy.ranking.finding}
              {pillarCorrelation !== undefined && pillarCorrelation !== null && (
                <span className="font-mono text-muted-foreground"> (r {pillarCorrelation})</span>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {copy.ranking.seeData}
            </span>
          </span>
        </button>

        <Button
          variant="outline"
          onClick={onOpenSearch}
          className="w-full justify-between border-border bg-transparent font-normal text-muted-foreground hover:bg-muted/40 dark:bg-transparent dark:hover:bg-muted/40"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5" />
            {copy.ranking.search}
          </span>
          <kbd className="rounded border border-border px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground">{SEARCH_SHORTCUT}</kbd>
        </Button>

        <div className="flex gap-2">
          <Select value={region} onValueChange={setRegion} items={regionItems}>
            <SelectTrigger className="min-w-0 flex-1" aria-label={copy.ranking.regionFilter}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {regionItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setSort(sort === 'riskiest' ? 'safest' : 'riskiest')}
            title={sorts[sort].label}
            aria-label={copy.ranking.sortedBy(sorts[sort].label)}
          >
            <SortIcon />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" role="listbox" aria-label={copy.ranking.aria}>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">{copy.ranking.empty}</p>}
        {rows.map((country) => {
          const isSelected = country.id === selectedId;
          return (
            <button
              key={country.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onSelect(country.id)}
              className={`flex w-full items-center gap-3 border-l-2 px-4 py-2.5 text-left transition ${
                isSelected ? 'border-l-foreground bg-muted/50' : 'border-l-transparent hover:bg-muted/30'
              }`}
            >
              <span className="w-7 shrink-0 font-mono text-[11px] text-muted-foreground">#{country.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm text-foreground">{countryName(country)}</span>
                  {country.confidence === 'low' && (
                    <span title={copy.ranking.limited} className="shrink-0 text-[10px] text-amber-400">
                      ●
                    </span>
                  )}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">{regionLabel(country.region)}</span>
              </span>
              <Sparkline
                points={country.trajectory}
                color={country.band.color}
                width={44}
                height={16}
                ariaLabel={copy.ranking.trend(countryName(country))}
              />
              <span
                className="w-8 shrink-0 rounded px-1 py-0.5 text-center font-mono text-[11px] font-semibold text-neutral-950"
                style={{ backgroundColor: country.band.color }}
              >
                {Math.round(country.score)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
