import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

import { normalise } from '../lib/format.js';
import { useI18n } from '../i18n.jsx';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog.jsx';
import { Input } from './ui/input.jsx';

/** Command-palette style country search. Mounted only while open. */
export default function SearchPalette({ countries, onSelect, onClose }) {
  const { copy, countryName } = useI18n();
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const term = normalise(query.trim());
    if (!term) {
      return [...countries]
        .filter((country) => country.score !== null)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);
    }
    // Prefix matches win over matches buried in the middle of a name.
    return countries
      .filter((country) => country.searchKey.includes(term) || normalise(countryName(country)).includes(term))
      .map((country) => ({ country, rank: country.searchKey.startsWith(term) || normalise(countryName(country)).startsWith(term) ? 0 : 1 }))
      .sort((a, b) => a.rank - b.rank || (b.country.score ?? 0) - (a.country.score ?? 0))
      .slice(0, 8)
      .map((entry) => entry.country);
  }, [countries, query, countryName]);

  useEffect(() => {
    listRef.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [highlighted, results]);

  const commit = (country) => {
    if (!country) return;
    onSelect(country.id);
    onClose();
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((index) => (index + 1) % Math.max(results.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((index) => (index - 1 + results.length) % Math.max(results.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      commit(results[highlighted]);
    }
  };

  const activeCountry = results[highlighted];
  const activeId = activeCountry ? `search-option-${activeCountry.id}` : undefined;

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-w-[calc(100%-1.5rem)] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">{copy.search.dialog}</DialogTitle>

        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search size={16} className="shrink-0 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlighted(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="search-results"
            aria-activedescendant={activeId}
            autoComplete="off"
            spellCheck={false}
            placeholder={copy.search.placeholder}
            aria-label={copy.search.input}
            className="h-11 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {results.length === 0 ? copy.search.empty(query) : copy.search.resultsCount(results.length)}
        </p>

        <ul id="search-results" ref={listRef} className="max-h-80 overflow-y-auto py-1.5" role="listbox" aria-label={copy.search.results}>
          {results.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">{copy.search.empty(query)}</li>}
          {results.map((country, index) => (
            <li key={country.id} role="presentation">
              <button
                id={`search-option-${country.id}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === highlighted}
                data-highlighted={index === highlighted}
                onMouseEnter={() => setHighlighted(index)}
                onClick={() => commit(country)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition ${
                  index === highlighted ? 'bg-muted/70' : ''
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: country.band?.color ?? '#52525b' }} />
                  <span className="truncate text-sm text-foreground">{countryName(country)}</span>
                  <span className="font-mono text-[10px] text-muted-foreground/80">{country.id}</span>
                </span>
                <span className="font-mono text-sm text-muted-foreground">{country.score === null ? '—' : Math.round(country.score)}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
          <span><kbd className="rounded border border-border px-1 font-mono">↑</kbd> <kbd className="rounded border border-border px-1 font-mono">↓</kbd> {copy.search.navigate}</span>
          <span><kbd className="rounded border border-border px-1 font-mono">↵</kbd> {copy.search.select}</span>
          <span><kbd className="rounded border border-border px-1 font-mono">esc</kbd> {copy.search.closeShort}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
