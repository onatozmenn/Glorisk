import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, TriangleAlert } from 'lucide-react';

import { loadEuTariffs, loadHts } from '../lib/dataClient.js';
import { parseDutyRate, parseEuDutyRate } from '../lib/dutyRate.js';
import { formatDate, normalise } from '../lib/format.js';
import { useI18n } from '../i18n.jsx';
import { Input } from './ui/input.jsx';

const MAX_RESULTS = 6;
const REGIMES = ['us', 'eu'];
const LOOKUP_HOME = 'https://trade.ec.europa.eu/access-to-markets/en/home';
const LOOKUP_RESULTS = 'https://trade.ec.europa.eu/access-to-markets/en/results';

const STYLES = {
  dark: {
    label: 'text-muted-foreground',
    icon: 'text-muted-foreground',
    input: '',
    muted: 'text-muted-foreground',
    error: 'text-rose-400',
    toggleGroup: 'border-border',
    toggleActive: 'bg-sky-400/15 text-sky-300',
    toggleIdle: 'text-muted-foreground hover:text-foreground',
    list: 'border-border',
    option: 'hover:bg-muted/60',
    optionCode: 'text-muted-foreground',
    optionDesc: 'text-foreground/90',
    optionRate: 'text-foreground',
    caveat: 'border-amber-500/20 bg-amber-500/5 text-amber-200/90',
    caveatMeta: 'text-amber-200/70',
    link: 'text-sky-300',
    card: 'border-border bg-card',
    badge: 'border-border text-foreground',
    clear: 'text-muted-foreground hover:text-foreground',
    desc: 'text-muted-foreground',
    meta: 'text-muted-foreground/80',
    note: 'border-amber-500/20 bg-amber-500/5 text-amber-200/90',
    applied: 'text-muted-foreground/80',
    warn: 'text-amber-200/80',
    source: 'text-muted-foreground/60',
  },
  light: {
    label: 'text-neutral-500',
    icon: 'text-neutral-400',
    input: 'border-neutral-300 bg-white text-neutral-900 placeholder:text-neutral-400 dark:border-neutral-300 dark:bg-white dark:text-neutral-900 dark:placeholder:text-neutral-400',
    muted: 'text-neutral-500',
    error: 'text-rose-700',
    toggleGroup: 'border-neutral-300',
    toggleActive: 'bg-sky-50 text-sky-900',
    toggleIdle: 'text-neutral-500 hover:text-neutral-900',
    list: 'border-neutral-300 bg-white',
    option: 'hover:bg-neutral-100',
    optionCode: 'text-neutral-500',
    optionDesc: 'text-neutral-800',
    optionRate: 'text-neutral-900',
    caveat: 'border-amber-300 bg-amber-50 text-amber-900',
    caveatMeta: 'text-amber-800',
    link: 'text-sky-700',
    card: 'border-neutral-300 bg-neutral-50',
    badge: 'border-neutral-300 text-neutral-900',
    clear: 'text-neutral-500 hover:text-neutral-900',
    desc: 'text-neutral-600',
    meta: 'text-neutral-500',
    note: 'border-amber-300 bg-amber-50 text-amber-900',
    applied: 'text-neutral-500',
    warn: 'text-amber-700',
    source: 'text-neutral-400',
  },
};

/**
 * Searches a tariff schedule by code or keyword and reports the chosen line.
 * `regime` is 'us' (USITC HTS) or 'eu' (Combined Nomenclature 2026); each
 * dataset is fetched lazily and cached by dataClient. `value` is
 * { regime, code, description, general, units, note, parsed, retrievedAt }
 * or null; `applied` says whether the parent's duty slider currently equals
 * the line's ad-valorem rate, so the check mark never lies after a manual
 * slider move. The 'light' variant is for the report paper.
 */
export default function HsCodePicker({
  value,
  onChange,
  applied = false,
  id = 'hs-code',
  className = '',
  regime = 'us',
  onRegimeChange,
  originIso2 = '',
  destinationIso2 = '',
  variant = 'dark',
}) {
  const { copy, locale } = useI18n();
  const styles = variant === 'light' ? STYLES.light : STYLES.dark;
  const [datasets, setDatasets] = useState({});
  const [statuses, setStatuses] = useState({});
  const [query, setQuery] = useState('');
  const inFlight = useRef(new Set());

  const dataset = datasets[regime] ?? null;
  const status = dataset ? 'ready' : statuses[regime] ?? (regime === 'eu' ? 'loading' : 'idle');

  const beginLoad = useCallback(
    (targetRegime) => {
      if (datasets[targetRegime] || inFlight.current.has(targetRegime)) return;
      inFlight.current.add(targetRegime);
      const loader = targetRegime === 'eu' ? loadEuTariffs : loadHts;
      loader()
        .then((data) => {
          inFlight.current.delete(targetRegime);
          setDatasets((previous) => ({ ...previous, [targetRegime]: data }));
          setStatuses((previous) => ({ ...previous, [targetRegime]: 'ready' }));
        })
        .catch(() => {
          inFlight.current.delete(targetRegime);
          setStatuses((previous) => ({ ...previous, [targetRegime]: 'error' }));
        });
    },
    [datasets],
  );

  // The EU corridor shows its caveat and source date as soon as it is active,
  // so its schedule loads without waiting for a keystroke. The US schedule
  // stays on-demand, fetched on first focus as before.
  useEffect(() => {
    if (regime === 'eu' && !datasets.eu && statuses.eu !== 'error') beginLoad('eu');
  }, [regime, datasets.eu, statuses.eu, beginLoad]);

  const load = () => {
    if (datasets[regime] || inFlight.current.has(regime)) return;
    setStatuses((previous) => ({ ...previous, [regime]: 'loading' }));
    beginLoad(regime);
  };

  const results = useMemo(() => {
    const term = normalise(query.trim());
    if (!dataset || term.length < 2) return [];
    const digits = term.replace(/[^0-9]/g, '');
    return dataset.entries
      .filter(([code, description]) => (digits.length >= 2 && code.replace(/\D/g, '').startsWith(digits)) || normalise(description).includes(term))
      .slice(0, MAX_RESULTS);
  }, [dataset, query]);

  const switchRegime = (next) => {
    if (next === regime) return;
    setQuery('');
    onChange(null);
    onRegimeChange?.(next);
  };

  const pick = (line) => {
    const [code, description, rateRaw, units = '', note = ''] = line;
    const parsed = regime === 'eu' ? parseEuDutyRate(rateRaw) : parseDutyRate(rateRaw);
    onChange({
      regime,
      code,
      description,
      general: rateRaw,
      units: units ?? '',
      note: note ?? '',
      parsed,
      retrievedAt: dataset?.generatedAt ?? null,
      lookupUrl: dataset?.source?.lookup?.url ?? '',
      lookupHome: dataset?.source?.lookup?.home ?? '',
    });
    setQuery('');
  };

  const valueRegime = value?.regime ?? 'us';
  const selectedRetrievedAt = value
    ? value.retrievedAt ?? (valueRegime === regime ? dataset?.generatedAt ?? null : null)
    : null;
  const selectedSourceDate = selectedRetrievedAt ? formatDate(selectedRetrievedAt, locale) : null;
  const euRetrievedAt = value?.regime === 'eu' && value.retrievedAt ? value.retrievedAt : dataset?.generatedAt ?? null;
  const euSourceDate = euRetrievedAt ? formatDate(euRetrievedAt, locale) : null;

  const lookupTemplate = dataset?.source?.lookup?.url ?? (value?.regime === 'eu' ? value.lookupUrl : '');
  const lookupHome = dataset?.source?.lookup?.home || (value?.regime === 'eu' ? value.lookupHome : '') || LOOKUP_HOME;
  const lookupHref = (() => {
    if (!value?.code || !originIso2 || !destinationIso2) return lookupHome || LOOKUP_HOME;
    const template = lookupTemplate || `${LOOKUP_RESULTS}?product={code}&origin={origin}&destination={destination}`;
    return template
      .replace('{code}', encodeURIComponent(value.code))
      .replace('{origin}', encodeURIComponent(originIso2))
      .replace('{destination}', encodeURIComponent(destinationIso2));
  })();

  const notAppliedText = (line) => {
    const kind = line.parsed?.kind;
    if (kind === 'specific' || kind === 'compound') return copy.hs.notApplied;
    if (line.note || kind === 'note') return copy.hs.notAppliedNote;
    return copy.hs.notAppliedOther;
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="print:hidden">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={id} className={`text-[11px] uppercase tracking-wider ${styles.label}`}>
            {copy.hs.label}
          </label>
          <div role="group" aria-label={copy.hs.regimeLabel} className={`inline-flex rounded-lg border p-0.5 ${styles.toggleGroup}`}>
            {REGIMES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={regime === item}
                onClick={() => switchRegime(item)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition ${
                  regime === item ? styles.toggleActive : styles.toggleIdle
                }`}
              >
                {copy.hs.regimes[item]}
              </button>
            ))}
          </div>
        </div>
        <div className="relative">
          <Search className={`pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 ${styles.icon}`} />
          <Input
            id={id}
            value={query}
            onFocus={load}
            onChange={(event) => {
              load();
              setQuery(event.target.value);
            }}
            placeholder={copy.hs.placeholder}
            className={`pl-8 ${styles.input}`}
          />
        </div>
        {status === 'loading' && <p className={`mt-1 text-[11px] ${styles.muted}`}>{copy.hs.loading}</p>}
        {status === 'error' && <p className={`mt-1 text-[11px] ${styles.error}`}>{copy.hs.error}</p>}
        {status === 'ready' && query.trim().length >= 2 && results.length === 0 && (
          <p className={`mt-1 text-[11px] ${styles.muted}`}>{copy.hs.noResults}</p>
        )}
        {results.length > 0 && (
          <ul className={`mt-1 overflow-hidden rounded-lg border ${styles.list}`}>
            {results.map((line) => {
              const [code, description, rateRaw] = line;
              const hasNote = regime === 'eu' && Boolean(line[4]);
              return (
                <li key={code}>
                  <button
                    type="button"
                    onClick={() => pick(line)}
                    className={`flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left transition ${styles.option}`}
                  >
                    <span className={`shrink-0 font-mono text-[11px] ${styles.optionCode}`}>{code}</span>
                    <span className={`min-w-0 flex-1 truncate text-xs ${styles.optionDesc}`}>{description}</span>
                    <span className={`shrink-0 font-mono text-[11px] ${styles.optionRate}`}>
                      {rateRaw || (hasNote ? copy.hs.footnoteBadge : '—')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {regime === 'eu' && (
        <div className={`rounded-lg border p-2.5 text-[10px] leading-relaxed ${styles.caveat}`}>
          <p>{copy.hs.euCaveat}</p>
          {euSourceDate && <p className={`mt-1 ${styles.caveatMeta}`}>{copy.hs.sourceEu(euSourceDate)}</p>}
          <a
            href={lookupHref}
            target="_blank"
            rel="noreferrer"
            className={`mt-1 inline-block font-medium underline-offset-2 hover:underline ${styles.link}`}
          >
            {copy.hs.lookup}
          </a>
        </div>
      )}

      {value && (
        <div className={`rounded-lg border p-2.5 ${styles.card}`}>
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-xs">{value.code}</span>
            <span className="flex items-center gap-2">
              <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${styles.badge}`}>
                {value.general || copy.hs.footnoteBadge}
              </span>
              <button
                type="button"
                onClick={() => onChange(null)}
                className={`text-[10px] underline-offset-2 transition hover:underline print:hidden ${styles.clear}`}
              >
                {copy.hs.clear}
              </button>
            </span>
          </div>
          <p className={`mt-0.5 text-[11px] ${styles.desc}`}>{value.description}</p>
          {value.units && (
            <p className={`mt-0.5 text-[10px] ${styles.meta}`}>
              {copy.hs.unit}: <span className="font-mono">{value.units}</span>
            </p>
          )}
          {value.note && (
            <div className={`mt-1.5 rounded-md border p-2 text-[10px] leading-relaxed ${styles.note}`}>
              <span className="font-semibold uppercase tracking-wide">{copy.hs.noteLabel}</span>
              {value.note.split(' | ').map((part, index) => (
                <span key={index} className="mt-0.5 block">
                  {part}
                </span>
              ))}
            </div>
          )}
          <p className={`mt-1 flex items-center gap-1 text-[10px] ${applied ? styles.applied : styles.warn}`}>
            {applied ? (
              <>
                <Check className="size-3" /> {copy.hs.applied}
              </>
            ) : (
              <>
                <TriangleAlert className="size-3" /> {notAppliedText(value)}
              </>
            )}
          </p>
          {selectedSourceDate && (
            <p className={`mt-0.5 text-[10px] ${styles.source}`}>
              {valueRegime === 'eu' ? copy.hs.sourceEu(selectedSourceDate) : copy.hs.sourceUs(selectedSourceDate)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
