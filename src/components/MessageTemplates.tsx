"use client";
import { useState } from "react";
import type { Delivery } from "@/lib/data";
import { useLang } from "@/lib/i18n";
import { MsgLang, templates } from "@/lib/messages";
import { usePersisted } from "@/lib/usePersisted";

const tabs: [MsgLang, string][] = [["darija", "Darija"], ["fr", "Français"], ["ar", "العربية"]];

export default function MessageTemplates({ phone }: { phone: string }) {
  const { t } = useLang();
  const [tab, setTab] = usePersisted<MsgLang>("qc:tab", "darija");
  const [product, setProduct] = usePersisted("qc:product", ""); const [price, setPrice] = usePersisted("qc:price", "");
  const [delivery, setDelivery] = usePersisted<Delivery>("qc:delivery", "home");
  const [copied, setCopied] = useState(false);
  const text = templates[tab]({ product, price, delivery });
  const wa = `https://wa.me/213${phone.slice(1)}?text=${encodeURIComponent(text)}`;
  const sms = `sms:${phone}?body=${encodeURIComponent(text)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); } catch {} setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const link = "grid h-12 place-items-center rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-90";
  return (
    <section className="card space-y-4 p-4 md:p-5">
      <div className="flex rounded-xl bg-slate-100 p-1">
        {tabs.map(([l, label]) => (
          <button key={l} onClick={() => setTab(l)} className={`flex-1 rounded-lg py-2 text-sm font-bold transition-colors ${tab === l ? "bg-white shadow-sm" : "text-slate-500"}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <input className="field" placeholder={t("product")} value={product} onChange={(e) => setProduct(e.target.value)} />
        <input className="field" inputMode="numeric" placeholder={t("price")} value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <select className="field" value={delivery} onChange={(e) => setDelivery(e.target.value as Delivery)}>
        <option value="home">{t("home")}</option><option value="stop_desk">{t("stopDesk")}</option>
      </select>
      <p dir={tab === "fr" ? "ltr" : "rtl"} className="whitespace-pre-wrap rounded-xl border border-[var(--line)] bg-slate-50 p-4 text-[15px] leading-relaxed">{text}</p>
      <button onClick={copy} className="btn w-full">{copied ? `✓ ${t("copied")}` : t("copy")}</button>
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${phone}`} className={`${link} bg-slate-800`}>{t("call")}</a>
        <a href={sms} onClick={copy} className={`${link} bg-sky-700`}>{t("sms")}</a>
        <a href={wa} target="_blank" rel="noreferrer" onClick={copy} className={`${link} bg-[#1fa855]`}>{t("whatsapp")}</a>
      </div>
    </section>
  );
}
