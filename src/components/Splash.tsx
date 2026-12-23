import { Logo, Wordmark } from "./Logo";

/** Loading screen: shown on first load and while pages open. */
export default function Splash({ compact = false }: { compact?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className={`grid place-items-center bg-[var(--bg)] ${compact ? "min-h-[60vh]" : "min-h-screen"}`}>
      <div className="flex flex-col items-center gap-5">
        <div className="splash-logo"><Logo size={76} /></div>
        <Wordmark className="text-4xl" />
        <div className="h-1 w-32 overflow-hidden rounded-full bg-slate-200"><div className="splash-bar h-full w-1/2 rounded-full bg-brand" /></div>
      </div>
    </div>
  );
}
