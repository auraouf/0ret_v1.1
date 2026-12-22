"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CARRIER_FIELDS, CARRIERS } from "@/lib/carriers";
import { authHeaders, supabase, USE_MOCK_DATA } from "@/lib/data";
import { useLang } from "@/lib/i18n";

const ASK_COURIER = "Bonjour, je souhaite activer l'accès API sur mon compte vendeur (identifiants API / token) pour suivre mes colis automatiquement. Merci de me les fournir ou de m'indiquer où les générer.";

export default function Settings() {
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [connected, setConnected] = useState<string[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    setEmail(data.user?.email ?? "");
    const r = await fetch("/api/courier", { headers: await authHeaders() });
    if (r.ok) setConnected((await r.json()).connected);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (carrier: string) => {
    const credentials = Object.fromEntries(CARRIER_FIELDS[carrier].map((f) => [f.key, vals[`${carrier}.${f.key}`] ?? ""]));
    const r = await fetch("/api/courier", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ carrier, credentials }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, text: t("keysSaved") } : { ok: false, text: j.error ?? "Error" });
    if (r.ok) { setVals({}); load(); }
  };
  const disconnect = async (carrier: string) => {
    await fetch(`/api/courier?carrier=${carrier}`, { method: "DELETE", headers: await authHeaders() });
    load();
  };
  const deleteAccount = async () => {
    if (!confirm(t("delAccountConfirm"))) return;
    const { error } = await supabase!.rpc("delete_my_account");
    if (error) setMsg({ ok: false, text: error.message }); else await supabase!.auth.signOut();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pt-8 md:pt-14">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("settings")}</h1>
      {USE_MOCK_DATA && <p className="card p-4 text-sm font-medium text-slate-600">{t("demoNote")}</p>}

      {!USE_MOCK_DATA && (<>
        <section className="card space-y-3 p-4">
          <h2 className="font-extrabold">{t("account")}</h2>
          <p className="text-sm text-slate-600">{t("signedInAs")} <b>{email}</b></p>
          <button onClick={() => supabase!.auth.signOut()} className="btn-ghost">{t("signOut")}</button>
        </section>

        <section className="space-y-3">
          <div><h2 className="text-xl font-extrabold">{t("courierTitle")}</h2><p className="mt-1 text-sm text-slate-600">{t("courierHelp")}</p></div>
          {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm font-medium ${msg.ok ? "bg-[#e6f6ef] text-[#0b6b4b]" : "bg-[#fdecec] text-[#b42318]"}`}>{msg.text}</p>}
          {CARRIERS.map(([key, label]) => {
            const on = connected.includes(key);
            return (
              <div key={key} className="card space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{label}</p>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${on ? "bg-[#e6f6ef] text-[#0b6b4b]" : "bg-slate-100 text-slate-600"}`}>{on ? t("connected") : t("notConnected")}</span>
                </div>
                {on ? <button onClick={() => disconnect(key)} className="btn-ghost">{t("disconnect")}</button> : (<>
                  {CARRIER_FIELDS[key].map((f) => (
                    <input key={f.key} className="field" type="password" autoComplete="off" placeholder={f.label}
                      value={vals[`${key}.${f.key}`] ?? ""} onChange={(e) => setVals({ ...vals, [`${key}.${f.key}`]: e.target.value })} />
                  ))}
                  <button onClick={() => save(key)} className="btn w-full">{t("connect")}</button>
                </>)}
              </div>
            );
          })}
          <details className="card p-4 text-sm">
            <summary className="cursor-pointer font-bold">{t("whereKeys")}</summary>
            <p className="mt-2 text-slate-600">{t("whereKeysText")}</p>
            <p className="mt-2 rounded-lg bg-slate-50 p-3 text-slate-700">{ASK_COURIER}</p>
            <button onClick={async () => { await navigator.clipboard.writeText(ASK_COURIER); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="btn-ghost mt-2">{copied ? t("copied") : t("copyAsk")}</button>
          </details>
        </section>

        <section className="card space-y-3 p-4">
          <button onClick={deleteAccount} className="btn-ghost !border-red-200 !text-red-700">{t("delAccount")}</button>
        </section>
      </>)}

      <p className="flex gap-4 pb-4 text-sm font-semibold text-brand">
        <Link href="/terms" className="underline">{t("termsL")}</Link><Link href="/privacy" className="underline">{t("privacyL")}</Link>
      </p>
    </div>
  );
}
