"use client";
import { useEffect, useState } from "react";
import { checkRisk, Risk } from "./data";
import { nameKey, socialKey } from "./identity";
import { normalizePhone } from "./phone";

export type RiskInput = { raw: string; platform?: string; handle?: string; name?: string; wilaya?: string; commune?: string };

/** Live risk lookup (waits 500 ms after typing stops, so it does not burn your daily lookup limit). */
export function useRisk(i: RiskInput) {
  const phone = normalizePhone(i.raw);
  const social = socialKey(i.platform, i.handle);
  const nk = nameKey(i.name, i.wilaya, i.commune);
  const ready = !!(phone || social);
  const [risk, setRisk] = useState<Risk | null>(null);
  const [loading, setLoading] = useState(false);
  const [limited, setLimited] = useState(false);
  useEffect(() => {
    if (!ready) { setRisk(null); setLimited(false); return; }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      checkRisk({ phone, social, nameKey: nk })
        .then((r) => { if (alive) { setRisk(r); setLimited(false); } })
        .catch((e) => { if (alive) { setRisk(null); setLimited(/limit/i.test(String(e?.message))); } })
        .finally(() => alive && setLoading(false));
    }, 500);
    return () => { alive = false; clearTimeout(timer); };
  }, [phone, social, nk, ready]);
  return { phone, social, risk, loading, ready, limited };
}
