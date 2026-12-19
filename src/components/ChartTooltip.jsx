/** Small styled tooltip building blocks shared by every Recharts chart. */
export function TooltipShell({ children, className = '' }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className={`min-w-[8.5rem] rounded-lg border border-border bg-popover/95 px-2.5 py-2 text-[11px] shadow-xl backdrop-blur-md ${className}`}>
      {children}
    </div>
  );
}

export function TooltipTitle({ children }) {
  return <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{children}</p>;
}

export function TooltipRow({ color, label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 leading-relaxed">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {color && <span className="inline-block size-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
        {label}
      </span>
      <span className="font-mono text-foreground">{value}</span>
    </div>
  );
}
