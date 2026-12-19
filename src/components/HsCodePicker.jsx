import { useMemo, useState } from 'react';
import { Check, Search, TriangleAlert } from 'lucide-react';

import { loadHts } from '../lib/dataClient.js';
import { parseDutyRate } from '../lib/dutyRate.js';
import { formatDate } from '../lib/format.js';
import { useI18n } from '../i18n.jsx';
import { Badge } from './ui/badge.jsx';
import { Button } from './ui/button.jsx';
import { Input } from './ui/input.jsx';

const MAX_RESULTS = 6;

/**
 * Searches the US tariff lines by code or keyword and reports the chosen
 * line. The dataset (~2 MB) is fetched the first time the field is used, not
 * at page load. `value` is { code, description, general, parsed } or null;
 * `applied` says whether the parent's duty slider currently equals the line's
 * ad-valorem rate, so the check mark never lies after a manual slider move.
 */
export default function HsCodePicker({ value, onChange, applied = false, id = 'hs-code', className = '' }) {
  const { copy, locale } = useI18n();
  const [dataset, setDataset] = useState(null);
  const [status, setStatus] = useState('idle');
  const [query, setQuery] = useState('');

  const load = () => {
    if (dataset || status === 'loading') return;
    setStatus('loading');
    loadHts()
      .then((data) => {
        setDataset(data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  };

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!dataset || term.length < 2) return [];
    const codeTerm = term.replace(/[^0-9.]/g, '');
    return dataset.entries
      .filter(([code, description]) => (codeTerm.length >= 2 && code.startsWith(codeTerm)) || description.toLowerCase().includes(term))
      .slice(0, MAX_RESULTS);
  }, [dataset, query]);

  const pick = (line) => {
    const [code, description, general] = line;
    onChange({ code, description, general, parsed: parseDutyRate(general) });
    setQuery('');
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="print:hidden">
        <label htmlFor={id} className="mb-1 block text-[11px] uppercase tracking-wider text-muted-foreground">
          {copy.hs.label}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={id}
            value={query}
            onFocus={load}
            onChange={(event) => {
              load();
              setQuery(event.target.value);
            }}
            placeholder={copy.hs.placeholder}
            className="pl-8"
          />
        </div>
        {status === 'loading' && <p className="mt-1 text-[11px] text-muted-foreground">{copy.hs.loading}</p>}
        {status === 'error' && <p className="mt-1 text-[11px] text-rose-400">{copy.hs.error}</p>}
        {status === 'ready' && query.trim().length >= 2 && results.length === 0 && (
          <p className="mt-1 text-[11px] text-muted-foreground">{copy.hs.noResults}</p>
        )}
        {results.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-lg border border-border">
            {results.map(([code, description, general]) => (
              <li key={code}>
                <button
                  type="button"
                  onClick={() => pick([code, description, general])}
                  className="flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left transition hover:bg-muted/60"
                >
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{code}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-foreground/90">{description}</span>
                  <span className="shrink-0 font-mono text-[11px] text-foreground">{general}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {value && (
        <div className="rounded-lg border border-border bg-card p-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xs text-foreground">{value.code}</span>
            <span className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">{value.general}</Badge>
              <Button variant="ghost" size="xs" onClick={() => onChange(null)} className="print:hidden">
                {copy.hs.clear}
              </Button>
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{value.description}</p>
          <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground/80">
            {applied ? (
              <>
                <Check className="size-3 text-emerald-400" /> {copy.hs.applied}
              </>
            ) : (
              <>
                <TriangleAlert className="size-3 text-amber-400" /> {copy.hs.notApplied}
              </>
            )}
          </p>
          {dataset && (
            <p className="mt-0.5 text-[10px] text-muted-foreground/60">
              {copy.hs.source(formatDate(dataset.generatedAt, locale))}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
