"use client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import RiskBadge from "@/components/RiskBadge";
import { CARRIERS } from "@/lib/carriers";
import { addOrder, Delivery, Order, updateOrder } from "@/lib/data";
import { useRisk } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { PLATFORM_LABEL, PLATFORMS } from "@/lib/identity";
import { usePersisted } from "@/lib/usePersisted";

const WILAYAS = "Adrar|Chlef|Laghouat|Oum El Bouaghi|Batna|Béjaïa|Biskra|Béchar|Blida|Bouira|Tamanrasset|Tébessa|Tlemcen|Tiaret|Tizi Ouzou|Alger|Djelfa|Jijel|Sétif|Saïda|Skikda|Sidi Bel Abbès|Annaba|Guelma|Constantine|Médéa|Mostaganem|M'Sila|Mascara|Ouargla|Oran|El Bayadh|Illizi|Bordj Bou Arréridj|Boumerdès|El Tarf|Tindouf|Tissemsilt|El Oued|Khenchela|Souk Ahras|Tipaza|Mila|Aïn Defla|Naâma|Aïn Témouchent|Ghardaïa|Relizane|Timimoun|Bordj Badji Mokhtar|Ouled Djellal|Béni Abbès|In Salah|In Guezzam|Touggourt|Djanet|El M'Ghair|El Meniaa".split("|");

const EMPTY = { raw: "", name: "", platform: "instagram", handle: "", wilaya: "", commune: "", amount: "", fee: "",
  delivery: "" as Delivery | "", track: "", carrier: "yalidine" };
type Form = typeof EMPTY;
const fromOrder = (o: Order): Form => ({ raw: o.phone ?? "", name: o.customer_name, platform: o.social_platform ?? "instagram", handle: o.social_handle ?? "",
  wilaya: o.wilaya ?? "", commune: o.commune ?? "", amount: o.amount_dzd?.toString() ?? "", fee: o.shipping_fee_dzd?.toString() ?? "",
  delivery: o.delivery_type ?? "", track: o.tracking_code ?? "", carrier: o.carrier ?? "yalidine" });

/** Add page (no `order`; the draft is remembered while you browse elsewhere) and Edit popup (`order` given). */
export default function OrderForm({ order, onDone }: { order?: Order; onDone?: () => void }) {
  const { t } = useLang();
  const router = useRouter();
  const [draft, setDraft] = usePersisted<Form>("draft:add", EMPTY);
  const [edit, setEdit] = useState<Form>(() => (order ? fromOrder(order) : EMPTY));
  const f = order ? edit : draft;
  const setF = order ? setEdit : setDraft;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const [toast, setToast] = useState(""); const [busy, setBusy] = useState(false);
  const { phone, risk, loading, ready, limited } = useRisk({ raw: f.raw, platform: f.platform, handle: f.handle, name: f.name, wilaya: f.wilaya, commune: f.commune });

  /** "Call First": jump to Quick Check with this customer already filled in. */
  const goCheck = () => {
    try {
      localStorage.setItem("qc:raw", JSON.stringify(f.raw));
      localStorage.setItem("qc:social", JSON.stringify({ platform: f.platform, handle: f.handle }));
    } catch {}
    router.push("/");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!phone || !f.name.trim()) return;
    setBusy(true);
    const data = { phone, customer_name: f.name.trim(), wilaya: f.wilaya, commune: f.commune, amount_dzd: f.amount ? Number(f.amount) : null,
      shipping_fee_dzd: f.fee ? Number(f.fee) : null, delivery_type: f.delivery || null, tracking_code: f.track.trim() || null,
      carrier: f.track.trim() ? f.carrier : null, social_platform: f.handle.trim() ? f.platform : null, social_handle: f.handle.trim() || null };
    try {
      if (order) await updateOrder(order.id, data); else { await addOrder(data); setDraft(EMPTY); }
      setToast(t("saved"));
      onDone?.();
    } catch { setToast(t("error")); }
    setBusy(false);
    setTimeout(() => setToast(""), 2500);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <input className="field" inputMode="tel" required placeholder={`${t("phone")} *`} value={f.raw} onChange={set("raw")} />
      {f.raw && !phone && <p className="text-sm text-red-700">{t("invalid")}</p>}
      {limited ? <p className="text-sm font-medium text-red-700">{t("limit")}</p> : ready && <RiskBadge risk={risk} loading={loading} onCallFirst={goCheck} />}
      {risk && (risk.badge === "caution" || risk.badge === "high") && !f.fee && <p className="text-xs font-medium text-[#9a5b00]">{t("feeHint")}</p>}
      <input className="field" required placeholder={`${t("name")} *`} value={f.name} onChange={set("name")} />
      <div className="grid grid-cols-[8.5rem_1fr] gap-3">
        <select className="field" aria-label="Social network" value={f.platform} onChange={set("platform")}>
          {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
        </select>
        <input className="field" placeholder={t("handle")} value={f.handle} onChange={set("handle")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <input className="field" list="wilayas" placeholder={t("wilaya")} value={f.wilaya} onChange={set("wilaya")} />
        <input className="field" placeholder={t("commune")} value={f.commune} onChange={set("commune")} />
      </div>
      <datalist id="wilayas">{WILAYAS.map((w) => <option key={w} value={w} />)}</datalist>
      <details className="card p-4" open={!!order || !!(f.amount || f.fee || f.track || f.delivery)}>
        <summary className="cursor-pointer font-bold">{t("more")}</summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input className="field" type="number" min="0" inputMode="numeric" placeholder={t("amount")} value={f.amount} onChange={set("amount")} />
            <input className="field" type="number" min="0" inputMode="numeric" placeholder={t("shippingFee")} value={f.fee} onChange={set("fee")} />
          </div>
          <select className="field" value={f.delivery} onChange={set("delivery")}>
            <option value="">{t("delivery")}</option><option value="home">{t("home")}</option><option value="stop_desk">{t("stopDesk")}</option>
          </select>
          <div className="grid grid-cols-[9rem_1fr] gap-3">
            <select className="field" aria-label={t("carrier")} value={f.carrier} onChange={set("carrier")}>
              {CARRIERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <input className="field" placeholder={t("tracking")} value={f.track} onChange={set("track")} />
          </div>
        </div>
      </details>
      <button className="btn w-full" disabled={!phone || !f.name.trim() || busy}>{order ? t("update") : t("save")}</button>
      {toast && <div role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-xl bg-[#0e1b2b] px-4 py-3 text-center font-semibold text-white shadow-xl md:bottom-8">{toast}</div>}
    </form>
  );
}
