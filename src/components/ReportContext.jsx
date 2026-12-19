import { formatCompactUsd } from '../lib/format.js';
import { formatOutlookValue, outlookIndicator, outlookValue } from '../lib/outlook.js';
import { bilateralTrade } from '../lib/tradeFlows.js';
import { useBilateralTrade, useOutlook } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

const OUTLOOK_KEYS = ['growth', 'inflation', 'debt', 'currentAccount'];

function ContextFigure({ label, value, sub, tone = 'text-neutral-900' }) {
  return (
    <div className="border-t border-neutral-200 pt-2">
      <span className="block text-[10px] font-medium uppercase tracking-wider text-neutral-500">{label}</span>
      <span className={`mt-1 block font-mono text-lg leading-tight tracking-tight ${tone}`}>{value}</span>
      {sub && <span className="mt-0.5 block text-[10px] leading-snug text-neutral-500">{sub}</span>}
    </div>
  );
}

function signedUsd(value, locale) {
  if (value === null || value === undefined) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatCompactUsd(Math.abs(value), locale)}`;
}

/** Section 02 body: region, IMF WEO outlook, bilateral UN Comtrade goods trade. */
export function ReportOutlookTrade({ originCountry, targetCountry, originName, targetName }) {
  const { copy, countryName, regionLabel, incomeLabel, locale } = useI18n();
  const { data: outlook } = useOutlook();
  const originId = originCountry?.id ?? '';
  const targetId = targetCountry?.id ?? '';
  const { originTrade, targetTrade } = useBilateralTrade(originId, targetId);
  const trade = bilateralTrade(originTrade, targetTrade, originId, targetId);
  const sameCountry = originId && targetId && originId === targetId;

  const forecastYear = outlook?.forecastFrom ?? null;
  const baseYear = outlook?.baseYear ?? null;
  const outlookFigures = outlook && forecastYear
    ? OUTLOOK_KEYS.map((key) => {
      const meta = outlookIndicator(outlook, key);
      const forecast = outlookValue(outlook, targetId, key, forecastYear);
      const base = baseYear ? outlookValue(outlook, targetId, key, baseYear) : null;
      return {
        key,
        label: copy.outlook.indicators[key],
        unit: meta?.unit,
        forecast,
        base,
      };
    }).filter((figure) => figure.forecast !== null || figure.base !== null)
    : [];

  const reporterName = (id) => {
    if (id === originId) return originName;
    if (id === targetId) return targetName;
    const country = [originCountry, targetCountry].find((item) => item?.id === id);
    return country ? countryName(country) : id;
  };
  const basisSub = (flow) => {
    if (!flow) return '';
    return flow.basis === 'mirror'
      ? copy.trade.mirrorBy(reporterName(flow.reporterId), flow.year)
      : copy.trade.reportedBy(reporterName(flow.reporterId), flow.year);
  };
  const tradeYears = [...new Set([trade?.exports?.year, trade?.imports?.year].filter(Boolean))].join(', ');

  return (
    <>
      <p>{copy.report.regionLine(regionLabel(targetCountry.region), targetCountry.incomeLevel ? incomeLabel(targetCountry.incomeLevel) : '—')}</p>

      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-700">{copy.report.outlookTitle}</h3>
        {outlookFigures.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            {outlookFigures.map((figure) => (
              <ContextFigure
                key={figure.key}
                label={`${figure.label} · ${forecastYear}`}
                value={formatOutlookValue(figure.forecast ?? figure.base, figure.unit, locale)}
                sub={figure.forecast !== null && figure.base !== null
                  ? `${baseYear}: ${formatOutlookValue(figure.base, figure.unit, locale)}`
                  : undefined}
              />
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-neutral-600">{copy.report.outlookUnavailable}</p>
        )}
        {outlook?.source?.edition && (
          <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">{copy.report.outlookSource(outlook.source.edition)}</p>
        )}
      </div>

      {originCountry && targetCountry && (
        <div>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-700">
            {copy.report.tradeTitle(originName, targetName)}
          </h3>
          {sameCountry ? (
            <p className="border-l-2 border-amber-500 pl-3 text-[12px] text-neutral-700">{copy.report.tradeUnavailable}</p>
          ) : trade ? (
            <>
              <div className="grid grid-cols-3 gap-4">
                <ContextFigure
                  label={copy.report.tradeExports(originName, targetName)}
                  value={formatCompactUsd(trade.exports?.value, locale)}
                  sub={basisSub(trade.exports)}
                />
                <ContextFigure
                  label={copy.report.tradeImports(originName, targetName)}
                  value={formatCompactUsd(trade.imports?.value, locale)}
                  sub={basisSub(trade.imports)}
                />
                <ContextFigure
                  label={copy.report.tradeBalance}
                  value={signedUsd(trade.balance, locale)}
                  tone={trade.balance > 0 ? 'text-emerald-700' : trade.balance < 0 ? 'text-rose-700' : 'text-neutral-900'}
                />
              </div>
              {tradeYears && (
                <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">{copy.report.tradeSource(tradeYears)}</p>
              )}
            </>
          ) : (
            <p className="border-l-2 border-amber-500 pl-3 text-[12px] text-neutral-700">{copy.report.tradeUnavailable}</p>
          )}
        </div>
      )}

      <p className="border-l-2 border-amber-500 pl-3 text-[12px] text-neutral-700">{copy.report.agreementsGap}</p>
    </>
  );
}

/** Dynamic source lines for Section 08 that depend on the loaded datasets. */
export function ReportContextSources() {
  const { copy } = useI18n();
  const { data: outlook } = useOutlook();
  return (
    <>
      <li>{copy.report.sourcesOutlook(outlook?.source?.edition ?? 'IMF WEO')}</li>
      <li>{copy.report.sourcesTrade}</li>
    </>
  );
}
