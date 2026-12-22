"use client";
import { useCallback, useEffect, useState } from "react";
import OrderForm from "@/components/OrderForm";
import { summarize } from "@/lib/analytics";
import { trackUrl } from "@/lib/carriers";
import { authHeaders, deleteOrder, listOrders, Order, setStatus, Status } from "@/lib/data";
import { Key, useLang } from "@/lib/i18n";
import { usePersisted } from "@/lib/usePersisted";

const pill: Record<Status, string> = {
  pending: "bg-slate-100 text-slate-700", confirmed: "bg-[#e3f1fb] text-[#0b5a8f]", delivered: "bg-[#e6f6ef] text-[#0b6b4b]",
  returned: "bg-[#fdecec] text-[#b42318]", cancelled: "bg-[#fff3dc] text-[#9a5b00]",
};
const REASONS = ["refused", "unreachable", "other"] as const;
const reasonKey = (r: string) => (r === "other" ? "otherReason" : r) as Key;
const isOpen = (s: Status) => s === "pending" || s === "confirmed";
const flagged = (o: Order) => o.risk_at_creation === "high" || o.risk_at_creation === "caution";

export default function Orders() {
  const { t } = useLang();
  const [orders, setOrders] = useState<Order[]>([]);
  const [q, setQ] = usePersisted("orders:q", ""); const [filter, setFilter] = usePersisted<Status | "all">("orders:filter", "all");
  const [editing, setEditing] = useState<Order | null>(null);
  const [askReturn, setAskReturn] = useState<string | null>(null);

  /** Ask the carrier about every open order that has a tracking code and update its status. */
  const sync = useCallback(async (list: Order[]) => {
    let changed = false;
    for (const o of list.filter((x) => isOpen(x.status) && x.tracking_code)) {
      try {
        const r = await fetch(`/api/track?code=${encodeURIComponent(o.tracking_code!)}&carrier=${o.carrier ?? "yalidine"}`, { headers: await authHeaders() });
        const j = await r.json();
        if (j.status === "delivered" || j.status === "returned") { await setStatus(o.id, j.status); changed = true; }
      } catch { /* offline or no keys: ignore */ }
    }
    return changed;
  }, []);
  const refresh = useCallback(async () => { try { setOrders(await listOrders()); } catch {} }, []);
  const refreshAndSync = useCallback(async () => {
    const list = await listOrders().catch(() => [] as Order[]);
    setOrders(list);
    if (await sync(list)) refresh();
  }, [sync, refresh]);
  useEffect(() => { refreshAndSync(); }, [refreshAndSync]);

  const mark = async (id: string, s: Status, reason?: string) => { await setStatus(id, s, reason); refresh(); };
  const remove = async (id: string) => { if (confirm(t("confirmDel"))) { await deleteOrder(id); refresh(); } };

  const st = summarize(orders);
  const shown = orders.filter((o) => (filter === "all" || o.status === filter) &&
    `${o.customer_name} ${o.phone_masked} ${o.wilaya ?? ""} ${o.commune ?? ""} ${o.tracking_code ?? ""} ${o.social_handle ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const act = "h-10 rounded-lg px-3 text-sm font-bold text-white";

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 pt-8 md:pt-14">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("orders")}</h1>
      <div className="card grid grid-cols-3 divide-x divide-[var(--line)] text-center">
        {[[t("total"), st.total, ""], [t("rate"), `${st.returnRate}%`, ""], [t("fees"), `${st.saved} DA`, "text-[#0f8a5f]"]].map(([l, v, c]) => (
          <div key={l as string} className="px-2 py-4"><p className={`text-xl font-extrabold md:text-2xl ${c}`}>{v}</p><p className="mt-0.5 text-xs font-medium text-slate-500">{l}</p>{l === t("fees") && <p className="mt-0.5 text-[11px] text-slate-400">{st.savedCount} {t("cancelledRisky")}{st.savedCount > 0 && st.saved === 0 ? ` · ${t("noFee")}` : ""}</p>}</div>
        ))}
      </div>
      {st.atRiskCount > 0 && (
        <p className="rounded-xl bg-[#fff3dc] px-4 py-2.5 text-sm font-semibold text-[#9a5b00]">
          {t("atRisk")}: {st.atRisk} DA ({st.atRiskCount}) · {t("callFirst")} / {t("cancel")}
        </p>
      )}
      <div className="flex gap-2">
        <input className="field" placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <button onClick={refreshAndSync} className="btn-ghost shrink-0 !h-12">{t("sync")}</button>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(["all", "pending", "confirmed", "delivered", "returned", "cancelled"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-bold ${filter === s ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-600"}`}>{t(s)}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="card py-12 text-center font-medium text-slate-500">{t("empty")}</p>}
      <ul className="space-y-3">
        {shown.map((o) => {
          const stale = isOpen(o.status) && (Date.now() - new Date(o.created_at).getTime()) / 864e5 >= 5;
          return (
            <li key={o.id} className={`card space-y-3 p-4 ${stale ? "!border-amber-400" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold leading-tight">{o.customer_name}</p>
                  <p className="text-sm font-semibold tracking-wide text-slate-500 [font-variant-numeric:tabular-nums]">{o.phone_masked}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${pill[o.status]}`}>{t(o.status)}</span>
              </div>
              <p className="text-sm text-slate-600">{[o.wilaya, o.commune, o.amount_dzd ? `${o.amount_dzd} DA` : "", o.delivery_type === "stop_desk" ? t("stopDesk") : o.delivery_type ? t("home") : "", o.social_handle ? `${o.social_platform}: ${o.social_handle}` : "", o.tracking_code].filter(Boolean).join("  ·  ")}</p>
              {stale && <span className="inline-block rounded-full bg-[#fff3dc] px-3 py-0.5 text-xs font-bold text-[#9a5b00]">{t("stale")}</span>}
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
                {isOpen(o.status) && (askReturn === o.id ? (
                  <div className="flex w-full flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">{t("reasonQ")}</span>
                    {REASONS.map((r) => <button key={r} onClick={() => { mark(o.id, "returned", r); setAskReturn(null); }} className={`${act} bg-[#c62828]`}>{t(reasonKey(r))}</button>)}
                    <button onClick={() => setAskReturn(null)} className="btn-ghost">{t("close")}</button>
                  </div>
                ) : (<>
                  {o.status === "pending" && <button onClick={() => mark(o.id, "confirmed")} className={`${act} bg-sky-700`}>{t("confirm")}</button>}
                  <button onClick={() => mark(o.id, "delivered")} className={`${act} bg-[#0f8a5f]`}>{t("delivered")}</button>
                  <button onClick={() => setAskReturn(o.id)} className={`${act} bg-[#c62828]`}>{t("returned")}</button>
                  <button onClick={() => mark(o.id, "cancelled")} className={`btn-ghost ${flagged(o) ? "!border-amber-400 !bg-[#fff3dc] !text-[#9a5b00]" : ""}`}>
                    {t("cancel")}{flagged(o) && o.shipping_fee_dzd ? ` (+${o.shipping_fee_dzd} DA)` : ""}
                  </button>
                </>))}
                {o.tracking_code && trackUrl(o.carrier) && (
                  <a href={trackUrl(o.carrier)} target="_blank" rel="noreferrer" onClick={() => navigator.clipboard?.writeText(o.tracking_code!)} className="btn-ghost grid place-items-center">{t("track")}</a>
                )}
                <a href={`tel:${o.phone}`} className="btn-ghost grid place-items-center">{t("call")}</a>
                <a href={`https://wa.me/213${o.phone?.slice(1)}`} target="_blank" rel="noreferrer" className="btn-ghost grid place-items-center">{t("whatsapp")}</a>
                <button onClick={() => setEditing(o)} className="btn-ghost md:ml-auto">{t("edit")}</button>
                <button onClick={() => remove(o.id)} className="btn-ghost !border-red-200 !text-red-700">{t("del")}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-[#0e1b2b]/60 p-4 backdrop-blur-sm">
          <div className="mx-auto max-w-xl rounded-2xl bg-[var(--bg)] p-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-extrabold">{t("edit")}</h2><button onClick={() => setEditing(null)} className="btn-ghost">{t("close")}</button></div>
            <OrderForm order={editing} onDone={() => { setEditing(null); refresh(); }} />
          </div>
        </div>
      )}
    </div>
  );
}
