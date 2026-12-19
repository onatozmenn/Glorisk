import { useI18n } from '../i18n.jsx';
import { Slider } from './ui/slider.jsx';

/**
 * Lets the reader decide how much the economic and governance pillars matter.
 * The value is the share (0-100) given to the economic pillar.
 */
export default function WeightControl({ value, onChange, className = '' }) {
  const { copy } = useI18n();
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>
      <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
        {copy.weight.eco} <span className="font-mono text-foreground/80">{value}%</span>
      </span>
      <Slider
        value={[value]}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
        min={0}
        max={100}
        step={5}
        aria-label={copy.weight.label}
        aria-valuetext={copy.weight.value(value, 100 - value)}
        className="min-w-16 flex-1"
      />
      <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
        {copy.weight.gov} <span className="font-mono text-foreground/80">{100 - value}%</span>
      </span>
    </div>
  );
}
