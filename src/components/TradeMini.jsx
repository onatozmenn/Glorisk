import { formatCompactUsd } from '../lib/format.js';
import { bilateralTrade } from '../lib/tradeFlows.js';
import { useBilateralTrade } from '../lib/useMarketData.js';
import { useI18n } from '../i18n.jsx';

/**
 * One-line bilateral goods trade readout for the simulator, loaded only when
 * it is rendered inside an open dialog.
 */
export default function TradeMini({ originId, targetId, originName, targetName }) {
  const { copy, locale } = useI18n();
  const { status, originTrade, targetTrade } = useBilateralTrade(originId, targetId);
  if (status !== 'ready') return null;
  const trade = bilateralTrade(originTrade, targetTrade, originId, targetId);
  if (!trade) return null;
  const years = [...new Set([trade.exports?.year, trade.imports?.year].filter(Boolean))].join(', ');
  return (
    <p className="border-t border-border pt-2 text-[11px] leading-relaxed text-muted-foreground">
      <span className="block text-[10px] font-medium uppercase tracking-wider">
        {copy.trade.bilateral(originName, targetName)}{years ? ` · ${years}` : ''}
      </span>
      <span>{copy.trade.exports}</span>{' '}
      <span className="font-mono text-foreground/85">{formatCompactUsd(trade.exports?.value, locale)}</span>
      {' · '}
      <span>{copy.trade.imports}</span>{' '}
      <span className="font-mono text-foreground/85">{formatCompactUsd(trade.imports?.value, locale)}</span>
      <span className="block text-[10px] text-muted-foreground/80">UN Comtrade · goods, current USD</span>
    </p>
  );
}
