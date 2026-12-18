import { useI18n } from '../i18n.jsx';
import { Slider } from './ui/slider.jsx';

/**
 * Lets the reader decide how much the economic and governance pillars matter.
 * The value is the share (0-100) given to the economic pillar.
 */
export default function WeightControl({ value, onChange }) {
  const { copy } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-[11px] uppercase tracking-wider text-muted-foreground lg:block">
        {copy.weight.blend}
      </span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-sky-400">{value}% {copy.weight.eco}</span>
        <Slider
          value={[value]}
          onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
          min={0}
          max={100}
          step={5}
          aria-label={copy.weight.label}
          aria-valuetext={copy.weight.value(value, 100 - value)}
          className="w-28 [&_[data-slot=slider-range]]:bg-gradient-to-r [&_[data-slot=slider-range]]:from-sky-500 [&_[data-slot=slider-range]]:to-violet-500"
        />
        <span className="font-mono text-[11px] text-violet-400">{100 - value}% {copy.weight.gov}</span>
      </div>
    </div>
  );
}
