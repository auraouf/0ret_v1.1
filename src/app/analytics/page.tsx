"use client";
import { useEffect, useState } from "react";
import { buckets, group, summarize, when } from "@/lib/analytics";
import { CARRIERS } from "@/lib/carriers";
import { listOrders, Order } from "@/lib/data";
import { Key, useLang } from "@/lib/i18n";
import { usePersisted } from "@/lib/usePersisted";

const PERIODS = [["p7", 7], ["p30", 30], ["p90", 90], ["pAll", 0]] as const;
const da = (x: number) => `${x.toLocaleString("fr-FR")} DA`;
const carrierName = (k?: string | null) => CARRIERS.find(([key]) => key === k)?.[1] ?? "—";

function Kpi({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return <div className="card p-4"><p className={`text-xl font-extrabold md:text-2xl ${tone}`}>{value}</p><p className="mt-0.5 text-xs font-medium text-slate-500">{label}</p></div>;
}

function Table({ title, rows, name, t }: { title: string; rows: ReturnType<typeof group>; name?: (n: string) => string; t: (k: Key) => string }) {
  if (!rows.length) return null;
  return (
    <section className="card overflow-x-auto p-4">
      <h2 className="mb-2 font-extrabold">{title}</h2>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 font-semibold" /><th className="font-semibold">{t("ordersCol")}</th><th className="font-semibold">{t("returnsCol")}</th><th className="font-semibold">%</th><th className="text-right font-semibold">{t("feesPaid")}</th></tr></thead>
        <tbody>{rows.slice(0, 6).map((r) => (
          <tr key={r.name} className="border-t border-[var(--line)]">
            <td className="py-2 font-semibold">{name ? name(r.name) : r.name}</td><td>{r.finished}</td><td>{r.returned}</td>
            <td className={r.rate >= 30 ? "font-bold text-[#c62828]" : ""}>{r.rate}%</td><td className="text-right [font-variant-numeric:tabular-nums]">{da(r.fees)}</td>
          </tr>))}</tbody>
      </table>
    </section>
  );
}

export default function Analytics() {
  const { t } = useLang();
  const [orders, setOrders] = useState<Order[]>([]);
  const [days, setDays] = usePersisted("analytics:days", 30);
  useEffect(() => { listOrders().then(setOrders).catch(() => {}); }, []);

  const since = days ? Date.now() - days * 864e5 : 0;
  const os = orders.filter((o) => when(o).getTime() >= since);
  const s = summarize(os);
  const data = buckets(os, days === 0 || days >= 90);
  const max = Math.max(1, ...data.flatMap((d) => [d.collected, d.fees]));
  const known = ["new", "reliable", "caution", "high"];

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pt-8 md:pt-14">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("analytics")}</h1>
      <div className="flex gap-2 overflow-x-auto">
        {PERIODS.map(([k, d]) => (
          <button key={k} onClick={() => setDays(d)} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-bold ${days === d ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-600"}`}>{t(k)}</button>
        ))}
      </div>
      {os.length === 0 ? <p className="card py-12 text-center font-medium text-slate-500">{t("noData")}</p> : (<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label={t("collected")} value={da(s.collected)} tone="text-[#0f8a5f]" />
          <Kpi label={t("feesPaid")} value={da(s.fees)} tone="text-[#c62828]" />
          <Kpi label={t("net")} value={da(s.net)} tone={s.net >= 0 ? "text-[#0f8a5f]" : "text-[#c62828]"} />
          <Kpi label={t("expected")} value={da(s.expected)} />
          <Kpi label={t("deliveryRate")} value={`${s.deliveryRate}%`} />
          <Kpi label={t("rate")} value={`${s.returnRate}%`} tone={s.returnRate >= 30 ? "text-[#c62828]" : ""} />
          <Kpi label={t("avg")} value={da(s.avg)} />
          <Kpi label={t("lost")} value={da(s.lostToReturns)} tone="text-[#c62828]" />
          <Kpi label={t("fees")} value={da(s.saved)} tone="text-[#0f8a5f]" />
          <Kpi label={t("atRisk")} value={da(s.atRisk)} tone={s.atRisk ? "text-[#9a5b00]" : ""} />
        </div>

        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-extrabold">{t("cashFlow")}</h2>
            <p className="flex gap-3 text-xs font-semibold text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0f8a5f]" />{t("legendIn")}</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#c62828]" />{t("legendOut")}</span></p>
          </div>
          {data.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{t("noData")}</p> : (
            <div className="flex h-44 items-end gap-2 overflow-x-auto pb-6">
              {data.map((d) => (
                <div key={d.key} title={`${d.key}: +${da(d.collected)} / -${da(d.fees)}`} className="relative flex h-full min-w-[34px] flex-1 items-end justify-center gap-1">
                  <div className="w-3 rounded-t bg-[#0f8a5f]" style={{ height: `${(d.collected / max) * 100}%` }} />
                  <div className="w-3 rounded-t bg-[#c62828]" style={{ height: `${(d.fees / max) * 100}%` }} />
                  <span className="absolute -bottom-5 text-[10px] text-slate-500">{d.key.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <Table title={t("byWilaya")} rows={group(os, (o) => o.wilaya)} t={t} />
          <Table title={t("byCarrier")} rows={group(os, (o) => carrierName(o.carrier))} t={t} />
          <Table title={t("reasons")} rows={group(os, (o) => o.return_reason, "returned")} name={(n) => (n === "—" ? n : t((n === "other" ? "otherReason" : n) as Key))} t={t} />
          <Table title={t("confirmCheck")} rows={group(os, (o) => (o.confirmed ? "yes" : "no"))} name={(n) => t(n === "yes" ? "confirmedCall" : "notConfirmed")} t={t} />
          <Table title={t("flagCheck")} rows={group(os, (o) => o.risk_at_creation)} name={(n) => (known.includes(n) ? t(n as Key) : n)} t={t} />
        </div>
        <p className="px-1 pb-4 text-xs text-slate-500">{t("assumptions")}</p>
      </>)}
    </div>
  );
}
