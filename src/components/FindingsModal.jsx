import { Suspense, lazy, useMemo } from 'react';

import { formatDecimal } from '../lib/format.js';
import { useI18n } from '../i18n.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog.jsx';

/** Countries whose profiles make the point without any explanation. */
const HIGHLIGHTED = ['RUS', 'GRC', 'CHN', 'USA'];
const PillarScatter = lazy(() => import('./PillarScatter.jsx'));

function CorrelationRow({ check }) {
  const { validationLabel, locale } = useI18n();
  const strength = Math.min(Math.abs(check.rho ?? 0), 1);
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="min-w-0 flex-1 truncate text-[13px] text-foreground/90">{validationLabel(check.label)}</span>
      <span className="hidden w-12 shrink-0 text-right font-mono text-[10px] text-muted-foreground sm:block">n={check.countries}</span>
      <span className="h-1 w-20 shrink-0 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-foreground/60" style={{ width: `${strength * 100}%` }} />
      </span>
      <span className="w-9 shrink-0 text-right font-mono text-[13px] text-foreground">
        {check.rho === null ? '—' : formatDecimal(check.rho, locale, 2)}
      </span>
    </li>
  );
}

export default function FindingsModal({ open, countries, meta, selectedId, onSelect, onClose }) {
  const { copy, countryName } = useI18n();

  const mirrors = useMemo(() => {
    const byId = new Map(countries.map((country) => [country.id, country]));
    return ['RUS', 'GRC'].map((id) => byId.get(id)).filter(Boolean);
  }, [countries]);

  const validation = meta?.validation;
  const betweenPillars = meta?.diagnostics?.betweenPillars;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent closeLabel={copy.findings.close} className="flex max-h-[90vh] w-full max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="text-lg font-semibold">{copy.findings.title}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-foreground/75">
          <section>
            <h3 className="mb-2 text-base font-semibold text-foreground">{copy.findings.mainTitle}</h3>
            <p>{copy.findings.mainBody(meta?.countryCount ?? 200, betweenPillars)}</p>
            <p className="mt-2">{copy.findings.cloud}</p>
          </section>

          <section className="border-y border-border py-4">
            <Suspense fallback={<div className="h-[300px] w-full sm:h-[400px]" aria-hidden="true" />}>
              <PillarScatter
                countries={countries}
                highlighted={HIGHLIGHTED}
                selectedId={selectedId}
                onSelect={(id) => {
                  onSelect(id);
                  onClose();
                }}
              />
            </Suspense>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">{copy.findings.scatterNote}</p>
          </section>

          {mirrors.length === 2 && (
            <section>
              <h3 className="mb-3 text-base font-semibold text-foreground">{copy.findings.oneNumber}</h3>
              <div className="grid gap-6 sm:grid-cols-2">
                {mirrors.map((country) => (
                  <div key={country.id} className="border-t border-border pt-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-foreground">{countryName(country)}</span>
                      <span className="font-mono text-lg text-foreground">{Math.round(country.score)}</span>
                    </div>
                    <dl className="mt-2 space-y-1 text-[12px]">
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">{copy.findings.economic}</dt>
                        <dd className="font-mono text-foreground/80">{Math.round(country.economic.score)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">{copy.findings.governance}</dt>
                        <dd className="font-mono text-foreground/80">{Math.round(country.governance.score)}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
              <p className="mt-4">{copy.findings.mirrors(countryName(mirrors[0]), countryName(mirrors[1]))}</p>
            </section>
          )}

          {validation && (
            <section>
              <h3 className="mb-1 text-base font-semibold text-foreground">{copy.findings.outside}</h3>
              <p className="mb-4 text-muted-foreground">
                {copy.findings.outsideBody} {copy.findings.validationMethod}
              </p>

              <h4 className="mb-1 text-[13px] font-semibold text-foreground">{copy.findings.institutions}</h4>
              <p className="mb-2 text-[12px] text-muted-foreground">{copy.findings.institutionsBody}</p>
              <ul className="mb-5 divide-y divide-border border-y border-border">
                {validation.convergent.map((check) => (
                  <CorrelationRow key={check.label} check={check} />
                ))}
              </ul>

              <h4 className="mb-1 text-[13px] font-semibold text-foreground">{copy.findings.outcome}</h4>
              <p className="mb-2 text-[12px] text-muted-foreground">{copy.findings.outcomeBody}</p>
              <ul className="divide-y divide-border border-y border-border">
                {validation.criterion.map((check) => (
                  <CorrelationRow key={check.label} check={check} />
                ))}
              </ul>

              <p className="mt-4">{copy.findings.conclusion}</p>
            </section>
          )}
        </div>

        <footer className="border-t border-border px-5 py-3 text-[10px] text-muted-foreground">
          {copy.findings.footer}
        </footer>
      </DialogContent>
    </Dialog>
  );
}
