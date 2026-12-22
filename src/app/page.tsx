"use client";
import MessageTemplates from "@/components/MessageTemplates";
import RiskBadge from "@/components/RiskBadge";
import { MOCK_HINTS, MOCK_SOCIAL, USE_MOCK_DATA } from "@/lib/data";
import { useRisk } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { PLATFORM_LABEL, PLATFORMS } from "@/lib/identity";
import { usePersisted } from "@/lib/usePersisted";

export default function QuickCheck() {
  const { t } = useLang();
  // Remembered between pages: leave and come back and your search is still here.
  const [raw, setRaw] = usePersisted("qc:raw", "");
  const [soc, setSoc] = usePersisted("qc:social", { platform: "instagram", handle: "" });
  const { phone, risk, loading, ready, limited } = useRisk({ raw, platform: soc.platform, handle: soc.handle });
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pt-8 md:pt-16">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{t("check")}</h1>
      <input className="field h-16 border-2 text-center text-2xl font-bold tracking-wide [font-variant-numeric:tabular-nums]" inputMode="tel" autoFocus
        placeholder="0550 12 34 56" value={raw} onChange={(e) => setRaw(e.target.value)} aria-label={t("phone")} />
      {raw && !phone && <p className="text-center text-sm font-medium text-red-700">{t("invalid")}</p>}
      <details className="card px-4 py-3" open={!!soc.handle}>
        <summary className="cursor-pointer text-sm font-bold">{t("socialCheck")}</summary>
        <div className="mt-3 grid grid-cols-[8.5rem_1fr] gap-3">
          <select className="field" value={soc.platform} onChange={(e) => setSoc({ ...soc, platform: e.target.value })}>
            {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
          </select>
          <input className="field" placeholder={t("handle")} value={soc.handle} onChange={(e) => setSoc({ ...soc, handle: e.target.value })} />
        </div>
      </details>
      {limited ? <p className="text-center text-sm font-medium text-red-700">{t("limit")}</p> : ready && <RiskBadge risk={risk} loading={loading} />}
      {phone && <MessageTemplates phone={phone} />}
      {USE_MOCK_DATA && !ready && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-sm text-slate-500">
          <span>{t("demo")}:</span>
          {MOCK_HINTS.map((n) => <button key={n} onClick={() => setRaw(n)} className="rounded-full border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50">{n}</button>)}
          <button onClick={() => setSoc({ platform: "instagram", handle: MOCK_SOCIAL })} className="rounded-full border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50">@{MOCK_SOCIAL}</button>
        </div>
      )}
    </div>
  );
}
