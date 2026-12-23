/** The 0ret mark: a zero (zero returns) with a check inside. Same drawing as src/app/icon.svg. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0a7a5a" />
      <ellipse cx="32" cy="32" rx="12.5" ry="17" fill="none" stroke="#fff" strokeWidth="5.5" />
      <path d="M26 32.5l4.4 4.6L38.5 27" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ className = "text-xl" }: { className?: string }) {
  return <span className={`font-extrabold tracking-tight ${className}`}><span className="text-brand">0</span>ret</span>;
}
