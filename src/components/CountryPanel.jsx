import { useEffect, useState } from 'react';
import { Info, X } from 'lucide-react';

import Sparkline from './Sparkline.jsx';
import RegionalContext from './RegionalContext.jsx';
import { loadHistory } from '../lib/dataClient.js';
import { formatValue } from '../lib/format.js';
import { CONFIDENCE_LEVELS, ECONOMIC_INDICATORS, GOVERNANCE_INDICATORS } from '../lib/riskModel.js';
import { useI18n } from '../i18n.jsx';
import { Badge } from './ui/badge.jsx';
import { Button } from './ui/button.jsx';
import { Card } from './ui/card.jsx';

const CONFIDENCE_STYLE = {
  high: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
  medium: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
  low: 'border-rose-500/20 bg-rose-500/10 text-rose-300',
};

function IndicatorRow({ definition, component, history, isGovernance }) {
  const { copy, indicator, locale } = useI18n();
  const text = indicator(definition);
  const score = component?.score ?? null;
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-1.5 text-sm text-foreground" title={text.description}>
          {text.label}
          <Info size={11} className="text-muted-foreground/60" />
        </span>
        <span className="flex items-baseline gap-2">
          <span className="font-mono text-sm text-foreground">
            {isGovernance
              ? component?.value === undefined || component?.value === null
                ? '—'
                : `${component.value.toFixed(1)}/100`
              : formatValue(component?.value, text.unit, locale)}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">{component?.year ?? copy.country.notAvailable}</span>
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-rose-500 transition-[width] duration-500"
            style={{ width: `${score ?? 0}%`, opacity: score === null ? 0.15 : 1 }}
          />
        </div>
        <Sparkline points={history} color="#71717a" width={40} height={14} ariaLabel={copy.country.history(text.label)} />
        <span className="w-8 text-right font-mono text-[11px] text-muted-foreground">{score === null ? '—' : Math.round(score)}</span>
      </div>
    </li>
  );
}

function Pillar({ title, pillar, definitions, history, isGovernance }) {
  const { copy } = useI18n();
  return (
    <Card className="gap-2 p-4">
      <header className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="font-mono text-lg text-foreground">
          {pillar?.usable && pillar.score !== null ? Math.round(pillar.score) : '—'}
          <span className="text-xs text-muted-foreground">/100</span>
        </span>
      </header>
      <p className="text-[11px] text-muted-foreground">
        {copy.country.coverage(Math.round((pillar?.coverage ?? 0) * 100))}
        {!pillar?.usable && copy.country.excluded}
      </p>
      <ul className="divide-y divide-border">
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
    </Card>
  );
}

/** Remounted per country by the parent, so the loader starts from a clean slate. */
export default function CountryPanel({ country, countries, onSelect, onClose }) {
  const { copy, bandLabel, confidence: confidenceText, regionLabel, incomeLabel, countryName } = useI18n();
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
      <header className="flex items-start justify-between gap-3 border-b border-border p-4">
        <div className="flex min-w-0 items-center gap-3">
          {country.iso2 && (
            <img
              src={`https://flagcdn.com/w40/${country.iso2.toLowerCase()}.png`}
              alt=""
              width={32}
              height={24}
              loading="lazy"
              className="h-6 w-8 shrink-0 rounded object-cover ring-1 ring-border"
            />
          )}
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-foreground">{localizedName}</h2>
            <p className="truncate text-[11px] text-muted-foreground">
              {regionLabel(country.region)}
              {country.incomeLevel ? ` · ${incomeLabel(country.incomeLevel)}` : ''}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={copy.country.close}>
          <X />
        </Button>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <Card className="gap-3 p-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{copy.country.composite}</p>
              <p className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-foreground">{country.score === null ? '—' : Math.round(country.score)}</span>
                <span className="text-sm text-muted-foreground/70">/100</span>
              </p>
            </div>
            <div className="text-right">
              <Badge
                className="border-0 font-semibold text-neutral-950"
                style={{ backgroundColor: country.band?.color ?? '#52525b' }}
              >
                {country.band ? bandLabel(country.band) : copy.country.noData}
              </Badge>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {copy.country.rank(country.rank, country.percentileNow)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-t border-border pt-3">
            <Sparkline points={country.trajectory} color={country.band?.color} width={140} height={32} ariaLabel={copy.country.trajectory} />
            <div className="text-[11px] leading-tight text-muted-foreground">
              {trend === null ? (
                copy.country.noTrajectory
              ) : (
                <>
                  <span className={trend > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                    {trend > 0 ? '+' : ''}
                    {trend.toFixed(1)} {copy.country.points}
                  </span>{' '}
                  {copy.country.since} {country.trajectory[0][0]}
                </>
              )}
            </div>
          </div>

          <p className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${CONFIDENCE_STYLE[country.confidence]}`}>
            <strong>{localizedConfidence[0] || confidence?.label}</strong> — {localizedConfidence[1] || confidence?.description}
          </p>
        </Card>

        <Pillar title={copy.country.economic} pillar={country.economic} definitions={ECONOMIC_INDICATORS} history={history} />
        <Pillar title={copy.country.governance} pillar={country.governance} definitions={GOVERNANCE_INDICATORS} history={history} isGovernance />

        <RegionalContext country={country} countries={countries} onSelect={onSelect} />
      </div>
    </aside>
  );
}
