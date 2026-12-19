import { useMemo, useState } from 'react';

import { DEFAULT_INPUTS, ENTRY_MODES, MAX_TARIFF, computeProfit, tariffSensitivity, validateInputs } from '../lib/profitModel.js';
import { formatDecimal, formatPercentPoints } from '../lib/format.js';
import { isEuMemberId } from '../lib/tariffRegimes.js';
import { useI18n } from '../i18n.jsx';
import HsCodePicker from './HsCodePicker.jsx';
import TradeMini from './TradeMini.jsx';
import { Button } from './ui/button.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog.jsx';
import { Input } from './ui/input.jsx';
import { Label } from './ui/label.jsx';
import { RadioGroup, RadioGroupItem } from './ui/radio-group.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select.jsx';
import { Slider } from './ui/slider.jsx';

function Field({ id, label, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function Stat({ label, value, sub, tone = 'default' }) {
  const toneClass = { default: 'text-foreground', positive: 'text-emerald-400', negative: 'text-rose-400' }[tone];
  return (
    <div className="border-t border-border pt-2.5">
      <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={`mt-1 block font-mono text-lg leading-tight ${toneClass}`}>{value}</span>
      {sub && <span className="mt-0.5 block text-[10px] text-muted-foreground">{sub}</span>}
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
    <div className="space-y-2" role="img" aria-label={copy.simulator.sensitivity}>
      {bars.map((bar) => (
        <div key={bar.tariff} className="grid grid-cols-[2.5rem_1fr_5rem] items-center gap-2">
          <span className="font-mono text-[10px] text-muted-foreground">{formatPercentPoints(bar.tariff * 100, locale)}%</span>
          <div className="h-1 rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${bar.pretaxProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
              style={{ width: `${Math.max(2, (Math.abs(bar.pretaxProfit) / max) * 100)}%` }}
            />
          </div>
          <span className="text-right font-mono text-[10px] text-foreground/80">{money.format(bar.pretaxProfit)}</span>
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

  const firstId = countries[0]?.id ?? '';
  const [origin, setOrigin] = useState(countries.some((country) => country.id === 'TUR') ? 'TUR' : firstId);
  const [target, setTarget] = useState(defaultTargetId ?? (countries.some((country) => country.id === 'USA') ? 'USA' : firstId));
  const [sector, setSector] = useState('');
  const [entryMode, setEntryMode] = useState(ENTRY_MODES[0].id);
  const [hsLine, setHsLine] = useState(null);
  const [form, setForm] = useState({ ...DEFAULT_INPUTS });
  const [regimeOverride, setRegimeOverride] = useState(null);

  const targetIsEu = isEuMemberId(target);
  const defaultRegime = targetIsEu ? 'eu' : 'us';
  const regime = regimeOverride && regimeOverride.targetIsEu === targetIsEu ? regimeOverride.regime : defaultRegime;
  const activeHsLine = hsLine && (hsLine.regime ?? 'us') === regime ? hsLine : null;

  const result = useMemo(() => computeProfit(form), [form]);
  const problems = useMemo(() => validateInputs(form), [form]);
  const countryItems = useMemo(
    () => [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b), locale)).map((country) => ({ value: country.id, label: countryName(country) })),
    [countries, countryName, locale],
  );

  const targetCountry = countries.find((country) => country.id === target);
  const originCountry = countries.find((country) => country.id === origin);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const money2 = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  const setField = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));
  const duty = Number(form.tariff || 0) * 100;
  const dutyText = formatPercentPoints(duty, locale);

  const onHsChange = (line) => {
    setHsLine(line);
    const rate = line?.parsed?.adValorem;
    // The model caps duty at 100%; a line above that is shown in the picker
    // but never silently clamped into the slider and arithmetic.
    if (rate !== null && rate !== undefined && rate <= MAX_TARIFF) {
      setForm((previous) => ({ ...previous, tariff: rate }));
    }
  };
  const hsApplied =
    Boolean(activeHsLine) && activeHsLine.parsed.adValorem !== null && activeHsLine.parsed.adValorem !== undefined &&
    Math.abs(Number(form.tariff) - activeHsLine.parsed.adValorem) < 1e-9;

  // Crossing the US/EU boundary switches the default tariff corridor and
  // drops any line picked from the other schedule; an explicit regime toggle
  // is remembered for the current corridor only.
  const onTargetChange = (nextTarget) => {
    if (isEuMemberId(nextTarget) !== targetIsEu) {
      setRegimeOverride(null);
      setHsLine(null);
    }
    setTarget(nextTarget);
  };
  const onRegimeChange = (nextRegime) => {
    setRegimeOverride({ targetIsEu, regime: nextRegime });
    setHsLine(null);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent closeLabel={copy.simulator.close} className="flex max-h-[88vh] w-full max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="text-lg font-semibold">{copy.simulator.title}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="grid gap-8 md:grid-cols-2">
            {/* Left: what the move is */}
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-foreground">{copy.simulator.setup}</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.simulator.origin}</Label>
                    <Select value={origin} onValueChange={setOrigin} items={countryItems}>
                      <SelectTrigger className="w-full" aria-label={copy.simulator.origin}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {countryItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.simulator.target}</Label>
                    <Select value={target} onValueChange={onTargetChange} items={countryItems}>
                      <SelectTrigger className="w-full" aria-label={copy.simulator.target}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {countryItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {targetCountry && typeof targetCountry.score === 'number' && (
                  <p className="text-[11px] text-muted-foreground">
                    {copy.simulator.targetRisk(countryName(targetCountry), Math.round(targetCountry.score))}
                  </p>
                )}
                {originCountry && targetCountry && origin !== target && (
                  <TradeMini
                    originId={origin}
                    targetId={target}
                    originName={countryName(originCountry)}
                    targetName={countryName(targetCountry)}
                  />
                )}
                <Field id="sector" label={copy.simulator.sector}>
                  <Input id="sector" type="text" value={sector} onChange={(event) => setSector(event.target.value)} placeholder={copy.simulator.sectorPlaceholder} />
                </Field>
                <HsCodePicker
                  value={activeHsLine}
                  onChange={onHsChange}
                  applied={hsApplied}
                  regime={regime}
                  onRegimeChange={onRegimeChange}
                  originIso2={originCountry?.iso2 ?? ''}
                  destinationIso2={targetIsEu ? targetCountry?.iso2 ?? '' : ''}
                />
                <fieldset>
                  <legend className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.simulator.entryModel}</legend>
                  <RadioGroup value={entryMode} onValueChange={setEntryMode} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {ENTRY_MODES.map((mode) => (
                      <Label
                        key={mode.id}
                        htmlFor={`entry-${mode.id}`}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-normal transition ${
                          entryMode === mode.id
                            ? 'border-foreground/40 bg-muted/60 text-foreground'
                            : 'border-border text-muted-foreground hover:border-foreground/20 hover:text-foreground'
                        }`}
                      >
                        <RadioGroupItem id={`entry-${mode.id}`} value={mode.id} />
                        {copy.simulator.entryModes[mode.id]}
                      </Label>
                    ))}
                  </RadioGroup>
                </fieldset>
                <Field id="investment" label={copy.simulator.budget}>
                  <Input id="investment" type="number" min="0" step="1000" value={form.investment} onChange={setField('investment')} />
                </Field>
                <p className="text-[11px] text-muted-foreground/80">{copy.simulator.setupNote}</p>
              </section>

              <section className="space-y-3 border-t border-border pt-5">
                <h3 className="text-[13px] font-semibold text-foreground">{copy.simulator.calculator}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="product-cost" label={copy.simulator.productCost}>
                    <Input id="product-cost" type="number" min="0" step="0.5" value={form.productCost} onChange={setField('productCost')} />
                  </Field>
                  <Field id="sale-price" label={copy.simulator.salePrice}>
                    <Input id="sale-price" type="number" min="0" step="0.5" value={form.salePrice} onChange={setField('salePrice')} />
                  </Field>
                  <Field id="annual-units" label={copy.simulator.annualUnits}>
                    <Input id="annual-units" type="number" min="0" step="100" value={form.annualUnits} onChange={setField('annualUnits')} />
                  </Field>
                  <Field id="unit-logistics" label={copy.simulator.unitLogistics}>
                    <Input id="unit-logistics" type="number" min="0" step="0.5" value={form.unitLogistics} onChange={setField('unitLogistics')} />
                  </Field>
                </div>
                <Field id="annual-operating" label={copy.simulator.annualOperating}>
                  <Input id="annual-operating" type="number" min="0" step="1000" value={form.annualOperating} onChange={setField('annualOperating')} />
                </Field>
                <div>
                  <div className="mb-2 flex items-baseline justify-between">
                    <Label htmlFor="tariff" className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {copy.simulator.tariff}
                    </Label>
                    <span className="font-mono text-xs text-foreground/80">{dutyText}%</span>
                  </div>
                  <Slider
                    id="tariff"
                    value={[duty]}
                    onValueChange={(next) => setForm((previous) => ({ ...previous, tariff: (Array.isArray(next) ? next[0] : next) / 100 }))}
                    min={0}
                    max={100}
                    step={0.1}
                    aria-label={copy.simulator.tariff}
                    aria-valuetext={`${dutyText}%`}
                  />
                </div>
                {problems.length > 0 && (
                  <p className="border-l-2 border-amber-500/60 pl-3 text-[11px] leading-relaxed text-muted-foreground">
                    {copy.simulator.incomplete}
                  </p>
                )}
              </section>
            </div>

            {/* Right: what it yields */}
            <div className="space-y-6">
              <section className="space-y-4">
                <h3 className="text-[13px] font-semibold text-foreground">{copy.simulator.results}</h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-4">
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
                    <Stat label={copy.simulator.payback} value={copy.simulator.paybackValue(formatDecimal(result.paybackYears, locale, 1))} />
                  )}
                  <Stat
                    label={copy.simulator.breakEven}
                    value={result.breakEvenUnits === null ? '—' : copy.simulator.breakEvenValue(result.breakEvenUnits)}
                    sub={result.breakEvenUnits === null ? copy.simulator.notAvailable : undefined}
                  />
                </div>
                {onOpenReport && (
                  <Button
                    variant="outline"
                    onClick={onOpenReport}
                    className="w-full border-border bg-transparent hover:bg-muted/40 dark:bg-transparent dark:hover:bg-muted/40"
                  >
                    {copy.simulator.openReport}
                  </Button>
                )}
              </section>

              <section className="space-y-3 border-t border-border pt-5">
                <h3 className="text-[13px] font-semibold text-foreground">{copy.simulator.sensitivity}</h3>
                <SensitivityBars inputs={form} />
              </section>

              <p className="border-l-2 border-amber-500/60 pl-3 text-[11px] leading-relaxed text-muted-foreground">
                {copy.simulator.disclaimer}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
