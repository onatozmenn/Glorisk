import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';

import {
  DEFAULT_INPUTS,
  ENTRY_MODES,
  compareScenarios,
  computeProfit,
  tariffSensitivity,
} from '../lib/profitModel.js';
import { ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../lib/riskModel.js';
import { formatDate, formatValue } from '../lib/format.js';
import { useI18n } from '../i18n.jsx';

const PAPER = 'mx-auto w-full max-w-3xl bg-white text-neutral-900 print:max-w-none';

function Section({ number, title, children }) {
  return (
    <section className="border-t border-neutral-200 px-8 py-5 print:break-inside-avoid">
      <h2 className="flex items-baseline gap-2 text-[13px] font-semibold uppercase tracking-wider text-neutral-900">
        <span className="font-mono text-neutral-400">{number}</span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-neutral-700">{children}</div>
    </section>
  );
}

function Figure({ label, value, sub, tone = 'text-neutral-900' }) {
  return (
    <div className="rounded-md border border-neutral-200 px-3 py-2">
      <span className="block text-[10px] uppercase tracking-wider text-neutral-500">{label}</span>
      <span className={`mt-0.5 block font-mono text-lg ${tone}`}>{value}</span>
      {sub && <span className="block text-[10px] text-neutral-500">{sub}</span>}
    </div>
  );
}

/** The cover line chart: real sensitivity output, not decoration. */
function CoverChart({ bars }) {
  const profits = bars.map((bar) => bar.pretaxProfit);
  const max = Math.max(...profits, 1);
  const min = Math.min(...profits, 0);
  const span = Math.max(max - min, 1);
  const path = profits
    .map((profit, index) => `${index === 0 ? 'M' : 'L'} ${(index / (profits.length - 1)) * 276 + 2} ${38 - ((profit - min) / span) * 34}`)
    .join(' ');
  return (
    <svg viewBox="0 0 280 40" aria-hidden="true" className="h-12 w-full text-sky-300">
      {[8, 21, 34].map((y) => (
        <line key={y} x1="0" x2="280" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.15" />
      ))}
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IndicatorTable({ title, definitions, pillar }) {
  const { indicator, copy, locale } = useI18n();
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold text-neutral-800">{title}</h4>
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
            <th className="py-1 font-normal">{copy.report.indicatorColumn}</th>
            <th className="py-1 text-right font-normal">{copy.report.valueColumn}</th>
            <th className="py-1 text-right font-normal">{copy.report.scoreColumn}</th>
          </tr>
        </thead>
        <tbody>
          {definitions.map((definition) => {
            const text = indicator(definition);
            const component = pillar?.components?.[definition.key];
            const score = component?.score ?? null;
            return (
              <tr key={definition.key} className="border-b border-neutral-100">
                <td className="py-1.5 pr-2 text-neutral-700">{text.label}</td>
                <td className="py-1.5 text-right font-mono text-neutral-600">
                  {component?.value === undefined || component?.value === null
                    ? '—'
                    : `${formatValue(component.value, text.unit, locale)} · ${component.year ?? ''}`}
                </td>
                <td className="py-1.5 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-200">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-sky-500 to-rose-500"
                        style={{ width: `${score ?? 0}%` }}
                      />
                    </span>
                    <span className="w-6 font-mono text-neutral-700">{score === null ? '—' : Math.round(score)}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A printable cross-border investment report assembled from the published
 * risk dataset and the simulator's unit economics.
 *
 * The rule carried over from the rest of the project: every line is either
 * computed from data the project actually has, or an explicit, attributed gap
 * - never a plausible-looking placeholder. Trade volumes, tariff lines and
 * tax rules are gaps until their sources are wired into the pipeline.
 */
export default function InvestmentReport({ open, countries = [], selectedId = null, generatedAt, onClose }) {
  const { copy, countryName, bandLabel, confidence: confidenceText, regionLabel, incomeLabel, indicator, locale } = useI18n();
  const closeRef = useRef(null);

  const firstId = countries[0]?.id ?? '';
  const [origin, setOrigin] = useState(countries.some((country) => country.id === 'TUR') ? 'TUR' : firstId);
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

  const target = useMemo(
    () => countries.find((country) => country.id === selectedId) ?? countries.find((country) => country.id === 'USA') ?? countries[0],
    [countries, selectedId],
  );
  const originCountry = countries.find((country) => country.id === origin);
  const result = useMemo(() => computeProfit(form), [form]);
  const bars = useMemo(() => tariffSensitivity(form), [form]);
  const scenario = useMemo(
    () =>
      compareScenarios(form, {
        best: { tariff: 0 },
        base: {},
        worst: { tariff: 1 },
      }),
    [form],
  );

  if (!open || !target) return null;

  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const dutyPercent = Math.round(Number(form.tariff || 0) * 100);
  const targetName = countryName(target);
  const originName = originCountry ? countryName(originCountry) : '';
  const sectorName = sector.trim() || copy.report.noSector;
  const confidence = confidenceText(target.confidence);
  const governanceComponent = (key) => target.governance?.components?.[key];
  const weakest = [
    ...GOVERNANCE_INDICATORS.map((definition) => ({ definition, score: target.governance?.components?.[definition.key]?.score ?? null })),
    ...ECONOMIC_INDICATORS.map((definition) => ({ definition, score: target.economic?.components?.[definition.key]?.score ?? null })),
  ]
    .filter((item) => item.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const controlClass =
    'rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-xs text-white outline-none focus:border-sky-400/60';

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-3">
          <h2 id="report-title" className="mr-auto text-lg font-semibold text-white">
            {copy.report.title}
          </h2>
          <label className="sr-only" htmlFor="report-origin">{copy.report.origin}</label>
          <select id="report-origin" value={origin} onChange={(event) => setOrigin(event.target.value)} className={controlClass}>
            {countries.map((country) => (
              <option key={country.id} value={country.id}>{countryName(country)}</option>
            ))}
          </select>
          <input
            type="text"
            value={sector}
            onChange={(event) => setSector(event.target.value)}
            placeholder={copy.simulator.sectorPlaceholder}
            aria-label={copy.report.sectorLabel}
            className={`${controlClass} w-40`}
          />
          <div className="flex items-center gap-2 rounded-md border border-white/10 px-2 py-1">
            <label htmlFor="report-duty" className="text-[10px] uppercase tracking-wider text-neutral-500">{copy.report.duty}</label>
            <input
              id="report-duty"
              type="range"
              min={0}
              max={100}
              step={1}
              value={dutyPercent}
              onChange={(event) => setForm((previous) => ({ ...previous, tariff: Number(event.target.value) / 100 }))}
              className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
            />
            <span className="w-8 font-mono text-xs text-neutral-300">{dutyPercent}%</span>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            title={copy.report.printHint}
            className="flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/25"
          >
            <Printer size={14} /> {copy.report.print}
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.report.close}
            className="rounded-full p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-neutral-900 p-4 print:overflow-visible print:bg-white print:p-0">
          <article id="report-paper" className={PAPER}>
            {/* Cover */}
            <div className="bg-[#0c1a2e] px-8 py-7 text-white">
              <div className="flex items-center justify-between text-[11px] tracking-[0.2em]">
                <span className="font-bold">GLORISK</span>
                <span className="text-sky-200/70">INTELLIGENCE</span>
              </div>
              <div className="my-4 border-t border-white/20" />
              <p className="text-[10px] uppercase tracking-[0.2em] text-sky-300">{copy.report.subtitle}</p>
              <h1 className="mt-2 max-w-md text-2xl font-bold leading-tight">{copy.report.assessment(targetName)}</h1>
              <p className="mt-2 text-sm text-sky-100">{copy.report.prepared(originName, sectorName)}</p>
              <div className="mt-5">
                <CoverChart bars={bars} />
              </div>
              <p className="mt-3 text-[9px] uppercase tracking-[0.2em] text-sky-200/60">
                {copy.report.confidential} · {formatDate(generatedAt ?? new Date().toISOString(), locale)}
              </p>
            </div>

            {/* 01 Executive summary */}
            <Section number="01" title={copy.report.sections.summary}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Figure label={copy.report.compositeRisk} value={target.score === null ? '—' : `${Math.round(target.score)}/100`} sub={target.band ? bandLabel(target.band) : undefined} />
                <Figure label={copy.report.rankLabel} value={target.rank ? copy.report.rankValue(target.rank, countries.filter((country) => country.score !== null).length) : '—'} />
                <Figure
                  label={copy.report.pretaxProfit}
                  value={money.format(result.pretaxProfit)}
                  tone={result.pretaxProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}
                />
                <Figure label={copy.report.margin} value={result.margin === null ? '—' : percent.format(result.margin)} />
              </div>
              <p>{target.score !== null ? copy.report.execRisk(targetName, Math.round(target.score), target.band ? bandLabel(target.band) : '', target.rank, countries.filter((country) => country.score !== null).length) : copy.report.execNoRisk(targetName)}</p>
              <p>{copy.report.execFinance(dutyPercent, money.format(result.pretaxProfit), money.format(result.annualRevenue), result.margin === null ? '—' : percent.format(result.margin))}</p>
              <p className="text-[11px] text-neutral-500">{copy.report.execNote}</p>
            </Section>

            {/* 02 Trade & diplomacy */}
            <Section number="02" title={copy.report.sections.trade}>
              <p>{copy.report.regionLine(regionLabel(target.region), target.incomeLevel ? incomeLabel(target.incomeLevel) : '—')}</p>
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                {copy.report.dataGap('UN Comtrade · WTO')}
              </p>
            </Section>

            {/* 03 Tariffs, tax, regulation */}
            <Section number="03" title={copy.report.sections.tariffs}>
              <p>
                {copy.report.dutyUsed}: <strong className="font-mono">{dutyPercent}%</strong>. {copy.report.dutyUsedNote}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Figure
                  label={copy.report.regulatoryQuality}
                  value={governanceComponent('regulation')?.score === undefined || governanceComponent('regulation')?.score === null ? '—' : `${Math.round(governanceComponent('regulation').score)}/100`}
                  sub={copy.report.riskScaleNote}
                />
                <Figure
                  label={copy.report.ruleOfLaw}
                  value={governanceComponent('ruleOfLaw')?.score === undefined || governanceComponent('ruleOfLaw')?.score === null ? '—' : `${Math.round(governanceComponent('ruleOfLaw').score)}/100`}
                  sub={copy.report.riskScaleNote}
                />
              </div>
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                {copy.report.dataGap('USITC HTS · Access2Markets · WTO')}
              </p>
            </Section>

            {/* 04 Sector-specific risk */}
            <Section number="04" title={copy.report.sections.sector}>
              <p>{copy.report.coverageLine(
                Math.round((target.economic?.coverage ?? 0) * 100),
                Math.round((target.governance?.coverage ?? 0) * 100),
                confidence[0],
              )}</p>
              <IndicatorTable title={copy.country.economic} definitions={ECONOMIC_INDICATORS} pillar={target.economic} />
              <IndicatorTable title={copy.country.governance} definitions={GOVERNANCE_INDICATORS} pillar={target.governance} />
              {weakest.length > 0 && <p>{copy.report.weakest(weakest.map((item) => indicator(item.definition).label).join(', '))}</p>}
            </Section>

            {/* 05 Financial projections */}
            <Section number="05" title={copy.report.sections.financials}>
              <table className="w-full text-[12px]">
                <tbody>
                  {[
                    ['revenue', money.format(result.annualRevenue)],
                    ['landed', money.format(result.annualLandedCost)],
                    ['operating', money.format(result.inputs.annualOperating)],
                    ['profit', money.format(result.pretaxProfit)],
                    ['margin', result.margin === null ? '—' : percent.format(result.margin)],
                    ['investment', money.format(result.inputs.investment)],
                    ['roi', result.roi === null ? '—' : percent.format(result.roi)],
                    ['payback', result.paybackYears === null ? '—' : copy.report.years(result.paybackYears.toFixed(1))],
                    ['breakEven', result.breakEvenUnits === null ? copy.report.notAvailable : copy.report.units(result.breakEvenUnits)],
                  ].map(([key, value]) => (
                    <tr key={key} className="border-b border-neutral-100">
                      <th className="py-1 pr-2 text-left font-normal text-neutral-600">{copy.report.financialRows[key]}</th>
                      <td className="py-1 text-right font-mono text-neutral-800">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div>
                <h4 className="mb-1 text-xs font-semibold text-neutral-800">{copy.report.sensitivityTable}</h4>
                <table className="w-full text-[12px]">
                  <tbody>
                    {bars.map((bar) => (
                      <tr key={bar.tariff} className="border-b border-neutral-100">
                        <td className="w-14 py-1 font-mono text-neutral-600">{Math.round(bar.tariff * 100)}%</td>
                        <td className="py-1">
                          <span className="block h-1.5 rounded-full bg-neutral-200">
                            <span
                              className={`block h-full rounded-full ${bar.pretaxProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{ width: `${Math.max(2, (Math.abs(bar.pretaxProfit) / Math.max(...bars.map((item) => Math.abs(item.pretaxProfit)), 1)) * 100)}%` }}
                            />
                          </span>
                        </td>
                        <td className="w-24 py-1 text-right font-mono text-neutral-800">{money.format(bar.pretaxProfit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            {/* 06 Scenarios */}
            <Section number="06" title={copy.report.sections.scenarios}>
              <div className="grid grid-cols-3 gap-2">
                {['best', 'base', 'worst'].map((name) => (
                  <div key={name} className="rounded-md border border-neutral-200 p-2">
                    <span className="block text-[10px] uppercase tracking-wider text-neutral-500">{copy.report[name]}</span>
                    <span className="block text-[11px] text-neutral-500">{copy.report.dutyScenario(Math.round(scenario[name].inputs.tariff * 100))}</span>
                    <span className={`mt-1 block font-mono text-sm ${scenario[name].pretaxProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {money.format(scenario[name].pretaxProfit)}
                    </span>
                    <span className="block text-[10px] text-neutral-500">
                      {scenario[name].margin === null ? '—' : percent.format(scenario[name].margin)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-neutral-500">{copy.report.scenarioNote}</p>
            </Section>

            {/* 07 Entry strategy */}
            <Section number="07" title={copy.report.sections.strategy}>
              <p>{copy.report.entryModel}: <strong>{copy.simulator.entryModes[entryMode]}</strong></p>
              <fieldset className="flex flex-wrap gap-1.5 print:hidden">
                {ENTRY_MODES.map((mode) => (
                  <label
                    key={mode.id}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] ${
                      entryMode === mode.id ? 'border-sky-600 bg-sky-50 text-sky-900' : 'border-neutral-200 text-neutral-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-entry-mode"
                      value={mode.id}
                      checked={entryMode === mode.id}
                      onChange={() => setEntryMode(mode.id)}
                      className="mr-1 accent-sky-600"
                    />
                    {copy.simulator.entryModes[mode.id]}
                  </label>
                ))}
              </fieldset>
              <div>
                <h4 className="mb-1 text-xs font-semibold text-neutral-800">{copy.report.checklist}</h4>
                <ul className="list-disc space-y-0.5 pl-5 text-[12px]">
                  {copy.report.checklistItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </Section>

            {/* 08 Sources & methodology */}
            <Section number="08" title={copy.report.sections.sources}>
              <ul className="list-disc space-y-0.5 pl-5 text-[12px]">
                <li>{copy.report.sourcesData}</li>
                <li>{copy.report.sourcesModel}</li>
                <li>{copy.report.sourcesValidation}</li>
              </ul>
              <p className="text-[11px] text-neutral-500">{copy.report.generated(formatDate(generatedAt ?? new Date().toISOString(), locale))}</p>
              <p className="rounded-md border border-neutral-300 bg-neutral-100 px-3 py-2 text-[11px] text-neutral-600">{copy.report.disclaimer}</p>
            </Section>
          </article>
        </div>
      </div>
    </div>
  );
}
