import { Suspense, lazy, useEffect, useState } from 'react';
import { FileText, GitCompare, X } from 'lucide-react';

import Sparkline from './Sparkline.jsx';
import CountryOutlook from './CountryOutlook.jsx';
import CountryTrade from './CountryTrade.jsx';
import RegionalContext from './RegionalContext.jsx';
import { loadHistory } from '../lib/dataClient.js';
import { formatDecimal, formatValue } from '../lib/format.js';
import { CONFIDENCE_LEVELS, ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS, RISK_BANDS } from '../lib/riskModel.js';
import { useI18n } from '../i18n.jsx';
import { Button } from './ui/button.jsx';

const TrendChart = lazy(() => import('./TrendChart.jsx'));

const CONFIDENCE_STYLE = {
  high: 'border-emerald-500/60',
  medium: 'border-amber-500/60',
  low: 'border-rose-500/60',
};

function IndicatorRow({ definition, component, history, isGovernance }) {
  const { copy, indicator, locale } = useI18n();
  const text = indicator(definition);
  const score = component?.score ?? null;
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-foreground/90" title={`${text.description} · ${definition.source ?? ''}`}>
          {text.label}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="font-mono text-[13px] text-foreground">
            {isGovernance
              ? component?.value === undefined || component?.value === null
                ? '—'
                : `${formatDecimal(component.value, locale, 1)}/100`
              : formatValue(component?.value, text.unit, locale)}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">{component?.year ?? copy.country.notAvailable}</span>
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-foreground/60"
            style={{ width: `${score ?? 0}%`, opacity: score === null ? 0.15 : 1 }}
          />
        </div>
        <Sparkline points={history} color="#71717a" width={40} height={14} ariaLabel={copy.country.history(text.label)} />
        <span className="w-6 text-right font-mono text-[10px] text-muted-foreground">{score === null ? '—' : Math.round(score)}</span>
      </div>
    </li>
  );
}

function Pillar({ title, pillar, definitions, history, isGovernance }) {
  const { copy } = useI18n();
  return (
    <section className="border-b border-border px-4 py-4">
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{title}</h3>
        <span className="font-mono text-base text-foreground">
          {pillar?.usable && pillar.score !== null ? Math.round(pillar.score) : '—'}
          <span className="text-[11px] text-muted-foreground">/100</span>
        </span>
      </header>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {copy.country.coverage(Math.round((pillar?.coverage ?? 0) * 100))}
        {!pillar?.usable && copy.country.excluded}
      </p>
      <ul className="mt-2 divide-y divide-border/70">
        {definitions.map((definition) => (
          <IndicatorRow
            key={definition.key}
            definition={definition}
            component={pillar?.components?.[definition.key]}
            history={history?.[definition.key]}
            isGovernance={isGovernance}
          />
        ))}
      </ul>
    </section>
  );
}

/** Remounted per country by the parent, so the loader starts from a clean slate. */
export default function CountryPanel({
  country,
  countries,
  meta,
  weights,
  thresholds = null,
  onSelect,
  onClose,
  onOpenReport,
  inCompare = false,
  compareDisabled = false,
  onToggleCompare,
}) {
  const { copy, bandLabel, confidence: confidenceText, regionLabel, incomeLabel, countryName, locale } = useI18n();
  const localizedName = countryName(country);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadHistory(country.id)
      .then((data) => !cancelled && setHistory(data))
      .catch(() => !cancelled && setHistory({}));
    return () => {
      cancelled = true;
    };
  }, [country.id]);

  const confidence = CONFIDENCE_LEVELS[country.confidence];
  const localizedConfidence = confidenceText(country.confidence);
  const trend = country.trajectory?.length > 1
    ? country.trajectory[country.trajectory.length - 1][1] - country.trajectory[0][1]
    : null;

  return (
    <aside className="flex h-full flex-col bg-background" aria-label={copy.country.detail(localizedName)}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-foreground">{localizedName}</h2>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {regionLabel(country.region)}
            {country.incomeLevel ? ` · ${incomeLabel(country.incomeLevel)}` : ''}
          </p>
        </div>
        <div className="flex items-center">
          {onOpenReport && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onOpenReport}
              aria-label={copy.country.openReport}
              title={copy.country.openReport}
              className="text-muted-foreground hover:text-foreground"
            >
              <FileText />
            </Button>
          )}
          {onToggleCompare && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onToggleCompare(country.id)}
              disabled={!inCompare && compareDisabled}
              aria-label={inCompare ? copy.compare.removeCountry(localizedName) : copy.compare.addCountry(localizedName)}
              title={!inCompare && compareDisabled ? copy.compare.tooMany : inCompare ? copy.compare.removeCountry(localizedName) : copy.compare.addCountry(localizedName)}
              className={`text-muted-foreground hover:text-foreground ${inCompare ? 'bg-muted text-foreground' : ''}`}
            >
              <GitCompare />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={copy.country.close} className="-mr-1 text-muted-foreground hover:text-foreground">
            <X />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="space-y-4 border-b border-border px-4 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.country.composite}</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-4xl font-semibold tracking-tight text-foreground">
                  {country.score === null ? '—' : Math.round(country.score)}
                </span>
                <span className="text-xs text-muted-foreground">/100</span>
              </p>
            </div>
            <div className="text-right">
              <span
                className="inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-950"
                style={{ backgroundColor: country.band?.color ?? '#52525b' }}
              >
                {country.band ? bandLabel(country.band) : copy.country.noData}
              </span>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {copy.country.rank(country.rank, country.percentileNow)}
              </p>
            </div>
          </div>

          {thresholds && typeof country.score === 'number' && (
            <div aria-hidden="true">
              <div className="relative h-1 w-full">
                <div className="flex h-1 w-full overflow-hidden rounded-full">
                  {RISK_BANDS.map((band, index) => {
                    const lower = index === 0 ? 0 : thresholds[index - 1];
                    const upper = index === RISK_BANDS.length - 1 ? 100 : thresholds[index];
                    return (
                      <span
                        key={band.id}
                        className="block h-full opacity-85"
                        style={{ width: `${Math.max(0, upper - lower)}%`, backgroundColor: band.color }}
                      />
                    );
                  })}
                </div>
                <span
                  className="absolute top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-2 ring-background"
                  style={{ left: `${Math.max(0, Math.min(100, country.score))}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.country.trajectory}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">
                {trend === null ? (
                  copy.country.noTrajectory
                ) : (
                  <>
                    <span className={trend > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      {trend > 0 ? '+' : ''}
                      {formatDecimal(trend, locale, 1)} {copy.country.points}
                    </span>{' '}
                    {copy.country.since} {country.trajectory[0][0]}
                  </>
                )}
              </span>
            </div>
            {history && meta?.references && meta?.yearRange ? (
              <div className="max-w-[420px]">
                <Suspense fallback={<div className="h-[168px] w-full" aria-hidden="true" />}>
                  <TrendChart
                    history={history}
                    references={meta.references}
                    weights={weights}
                    fromYear={meta.yearRange[0]}
                    toYear={meta.yearRange[1]}
                  />
                </Suspense>
              </div>
            ) : (
              <div className="h-[132px] max-w-[420px]" aria-hidden="true" />
            )}
          </div>

          <p className={`border-l-2 pl-2.5 text-[11px] leading-relaxed text-muted-foreground ${CONFIDENCE_STYLE[country.confidence]}`}>
            <strong className="font-medium text-foreground/90">{localizedConfidence[0] || confidence?.label}</strong> — {localizedConfidence[1] || confidence?.description}
          </p>
        </section>

        <Pillar title={copy.country.economic} pillar={country.economic} definitions={ECONOMIC_INDICATORS} history={history} />
        <Pillar title={copy.country.governance} pillar={country.governance} definitions={GOVERNANCE_INDICATORS} history={history} isGovernance />

        <CountryOutlook iso3={country.id} />
        <CountryTrade iso3={country.id} countries={countries} onSelect={onSelect} />

        <RegionalContext country={country} countries={countries} onSelect={onSelect} />
      </div>
    </aside>
  );
}
