"use client";
import type { Badge, Risk } from "@/lib/data";
import { useLang } from "@/lib/i18n";

// One bold colour per verdict so the answer reads in a glance.
const look: Record<Badge, { bg: string; fg: string; mark: string }> = {
  new: { bg: "#1e293b", fg: "#fff", mark: "?" },
  reliable: { bg: "#0f8a5f", fg: "#fff", mark: "✓" },
  caution: { bg: "#f5a524", fg: "#2a1a00", mark: "!" },
  high: { bg: "#c62828", fg: "#fff", mark: "✕" },
};

/** Shows ONLY the verdict and aggregate counts: never who reported, names or addresses. */
export default function RiskBadge({ risk, loading, onCallFirst }: { risk: Risk | null; loading?: boolean; onCallFirst?: () => void }) {
  const { t } = useLang();
  if (loading || !risk) return <div className="h-28 animate-pulse rounded-2xl bg-slate-200" aria-label={t("checking")} />;
  const s = look[risk.badge];
  return (
    <div role="status" style={{ background: s.bg, color: s.fg }} className="flex items-center gap-4 rounded-2xl p-5 shadow-sm">
      <span style={{ borderColor: s.fg }} className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 text-3xl font-extrabold leading-none">{s.mark}</span>
      <div className="min-w-0">
        <p className="text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{t(risk.badge)}</p>
        <p className="mt-0.5 text-sm font-medium opacity-90">{risk.returns90} {t("ret90")} · {risk.delivered} {t("deliveredN")}</p>
        {(risk.badge === "caution" || risk.badge === "high") && (
          onCallFirst ? (
            <button type="button" onClick={onCallFirst} style={{ background: s.fg, color: s.bg }} className="mt-2 inline-block rounded-full px-4 py-1.5 text-sm font-bold shadow-sm transition-transform active:scale-95">{t("callFirst")} →</button>
          ) : (
            <p style={{ background: s.fg, color: s.bg }} className="mt-2 inline-block rounded-full px-3 py-0.5 text-sm font-bold">{t("callFirst")}</p>
          )
        )}
      </div>
    </div>
  );
}
