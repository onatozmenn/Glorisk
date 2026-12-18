import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

import { DEFAULT_INPUTS, ENTRY_MODES, computeProfit, tariffSensitivity, validateInputs } from '../lib/profitModel.js';
import { useI18n } from '../i18n.jsx';

const INPUT_CLASS =
  'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-sky-400/60 focus:bg-white/[0.05]';

function Field({ id, label, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function Stat({ label, value, sub, tone = 'default' }) {
  const toneClass = { default: 'text-white', positive: 'text-emerald-400', negative: 'text-rose-400' }[tone];
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <span className="block text-[11px] text-neutral-500">{label}</span>
      <span className={`mt-0.5 block font-mono text-lg ${toneClass}`}>{value}</span>
      {sub && <span className="mt-0.5 block text-[11px] text-neutral-500">{sub}</span>}
    </div>
  );
}

/**
 * Annual profit at each duty rate in the grid. Bars are scaled to the largest
 * absolute profit so a loss is as visible as a gain, and coloured by sign.
 */
function SensitivityBars({ inputs }) {
  const { copy, locale } = useI18n();
  const bars = useMemo(() => tariffSensitivity(inputs), [inputs]);
  const max = Math.max(...bars.map((bar) => Math.abs(bar.pretaxProfit)), 1);
  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
    [locale],
  );

  return (
    <div className="space-y-1.5" role="img" aria-label={copy.simulator.sensitivity}>
      {bars.map((bar) => (
        <div key={bar.tariff} className="grid grid-cols-[2.75rem_1fr_5.5rem] items-center gap-2">
          <span className="font-mono text-[11px] text-neutral-400">{Math.round(bar.tariff * 100)}%</span>
          <div className="h-2 rounded-full bg-white/5">
            <div
              className={`h-full rounded-full ${bar.pretaxProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
              style={{ width: `${Math.max(2, (Math.abs(bar.pretaxProfit) / max) * 100)}%` }}
            />
          </div>
          <span className="text-right font-mono text-[11px] text-neutral-300">{money.format(bar.pretaxProfit)}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Market-entry simulator: the setup of a cross-border move on the left, the
 * unit economics on the right. The country list comes from the risk dataset
 * so the target's composite score can sit next to the choice; the duty rate
 * is a slider because it is a hypothetical until it is read from an official
 * source, and the disclaimer says so.
 */
export default function SimulatorModal({ open, countries = [], defaultTargetId = null, onOpenReport, onClose }) {
  const { copy, countryName, locale } = useI18n();
  const closeRef = useRef(null);

  const firstId = countries[0]?.id ?? '';
  const [origin, setOrigin] = useState(countries.some((country) => country.id === 'TUR') ? 'TUR' : firstId);
  const [target, setTarget] = useState(defaultTargetId ?? (countries.some((country) => country.id === 'USA') ? 'USA' : firstId));
  const [sector, setSector] = useState('');
  const [entryMode, setEntryMode] = useState(ENTRY_MODES[0].id);
  const [form, setForm] = useState({ ...DEFAULT_INPUTS });

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const result = useMemo(() => computeProfit(form), [form]);
  const problems = useMemo(() => validateInputs(form), [form]);

  if (!open) return null;

  const sorted = [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b), locale));
  const targetCountry = countries.find((country) => country.id === target);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const money2 = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  const setField = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="simulator-title"
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id="simulator-title" className="text-lg font-semibold text-white">
            {copy.simulator.title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.simulator.close}
            className="rounded-full p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Left: what the move is */}
            <div className="space-y-5">
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-white">{copy.simulator.setup}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="origin-country" label={copy.simulator.origin}>
                    <select id="origin-country" value={origin} onChange={(event) => setOrigin(event.target.value)} className={INPUT_CLASS}>
                      {sorted.map((country) => (
                        <option key={country.id} value={country.id}>{countryName(country)}</option>
                      ))}
                    </select>
                  </Field>
                  <Field id="target-country" label={copy.simulator.target}>
                    <select id="target-country" value={target} onChange={(event) => setTarget(event.target.value)} className={INPUT_CLASS}>
                      {sorted.map((country) => (
                        <option key={country.id} value={country.id}>{countryName(country)}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                {targetCountry && typeof targetCountry.score === 'number' && (
                  <p className="text-[11px] text-neutral-500">
                    {copy.simulator.targetRisk(countryName(targetCountry), Math.round(targetCountry.score))}
                  </p>
                )}
                <Field id="sector" label={copy.simulator.sector}>
                  <input id="sector" type="text" value={sector} onChange={(event) => setSector(event.target.value)} placeholder={copy.simulator.sectorPlaceholder} className={INPUT_CLASS} />
                </Field>
                <fieldset>
                  <legend className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-500">{copy.simulator.entryModel}</legend>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ENTRY_MODES.map((mode) => (
                      <label
                        key={mode.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          entryMode === mode.id
                            ? 'border-sky-400/50 bg-sky-400/10 text-white'
                            : 'border-white/10 text-neutral-400 hover:border-white/25'
                        }`}
                      >
                        <input type="radio" name="entry-mode" value={mode.id} checked={entryMode === mode.id} onChange={() => setEntryMode(mode.id)} className="accent-sky-500" />
                        {copy.simulator.entryModes[mode.id]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field id="investment" label={copy.simulator.budget}>
                  <input id="investment" type="number" min="0" step="1000" value={form.investment} onChange={setField('investment')} className={INPUT_CLASS} />
                </Field>
                <p className="text-[11px] text-neutral-600">{copy.simulator.setupNote}</p>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-white">{copy.simulator.calculator}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="product-cost" label={copy.simulator.productCost}>
                    <input id="product-cost" type="number" min="0" step="0.5" value={form.productCost} onChange={setField('productCost')} className={INPUT_CLASS} />
                  </Field>
                  <Field id="sale-price" label={copy.simulator.salePrice}>
                    <input id="sale-price" type="number" min="0" step="0.5" value={form.salePrice} onChange={setField('salePrice')} className={INPUT_CLASS} />
                  </Field>
                  <Field id="annual-units" label={copy.simulator.annualUnits}>
                    <input id="annual-units" type="number" min="0" step="100" value={form.annualUnits} onChange={setField('annualUnits')} className={INPUT_CLASS} />
                  </Field>
                  <Field id="unit-logistics" label={copy.simulator.unitLogistics}>
                    <input id="unit-logistics" type="number" min="0" step="0.5" value={form.unitLogistics} onChange={setField('unitLogistics')} className={INPUT_CLASS} />
                  </Field>
                </div>
                <Field id="annual-operating" label={copy.simulator.annualOperating}>
                  <input id="annual-operating" type="number" min="0" step="1000" value={form.annualOperating} onChange={setField('annualOperating')} className={INPUT_CLASS} />
                </Field>
                <div>
                  <div className="mb-1 flex items-baseline justify-between">
                    <label htmlFor="tariff" className="text-[11px] uppercase tracking-wider text-neutral-500">
                      {copy.simulator.tariff}
                    </label>
                    <span className="font-mono text-xs text-neutral-300">{Math.round(Number(form.tariff || 0) * 100)}%</span>
                  </div>
                  <input
                    id="tariff"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(Number(form.tariff || 0) * 100)}
                    onChange={(event) => setForm((previous) => ({ ...previous, tariff: Number(event.target.value) / 100 }))}
                    className="h-1 w-full cursor-pointer appearance-none rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
                  />
                </div>
                {problems.length > 0 && (
                  <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200/90">
                    {copy.simulator.incomplete}
                  </p>
                )}
              </section>
            </div>

            {/* Right: what it yields */}
            <div className="space-y-5">
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-white">{copy.simulator.results}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <Stat label={copy.simulator.entryUnitCost} value={money2.format(result.entryUnitCost)} />
                  <Stat label={copy.simulator.annualRevenue} value={money.format(result.annualRevenue)} />
                  <Stat
                    label={copy.simulator.pretaxProfit}
                    value={money.format(result.pretaxProfit)}
                    tone={result.pretaxProfit >= 0 ? 'positive' : 'negative'}
                  />
                  <Stat
                    label={copy.simulator.margin}
                    value={result.margin === null ? '—' : percent.format(result.margin)}
                    tone={result.margin === null ? 'default' : result.margin >= 0 ? 'positive' : 'negative'}
                  />
                  {result.roi !== null && (
                    <Stat label={copy.simulator.roi} value={percent.format(result.roi)} tone={result.roi >= 0 ? 'positive' : 'negative'} />
                  )}
                  {result.paybackYears !== null && (
                    <Stat label={copy.simulator.payback} value={copy.simulator.paybackValue(result.paybackYears)} />
                  )}
                  <Stat
                    label={copy.simulator.breakEven}
                    value={result.breakEvenUnits === null ? '—' : copy.simulator.breakEvenValue(result.breakEvenUnits)}
                    sub={result.breakEvenUnits === null ? copy.simulator.notAvailable : undefined}
                  />
                </div>
                {onOpenReport && (
                  <button
                    type="button"
                    onClick={onOpenReport}
                    className="w-full rounded-lg border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-xs font-medium text-sky-300 transition hover:bg-sky-400/20"
                  >
                    {copy.simulator.openReport}
                  </button>
                )}
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-white">{copy.simulator.sensitivity}</h3>
                <SensitivityBars inputs={form} />
              </section>

              <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-amber-200/90">
                {copy.simulator.disclaimer}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
