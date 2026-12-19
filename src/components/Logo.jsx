/** Brand mark: a single geometric mark in the interface ink colour. */
export default function Logo({ size = 32, className }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <g fill="none" strokeWidth="5" strokeLinejoin="round">
        <path d="M32 5.5 58.5 32 32 58.5 5.5 32Z" stroke="currentColor" />
        <path d="M32 18 46 32 32 46 18 32Z" stroke="currentColor" opacity="0.4" />
      </g>
      <path d="M32 26.5 37.5 32 32 37.5 26.5 32Z" fill="currentColor" />
    </svg>
  );
}
