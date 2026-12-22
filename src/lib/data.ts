import { createClient } from "@supabase/supabase-js";
import { nameKey, socialKey } from "./identity";
import { hashPhone, maskPhone } from "./phone";

/** Flip in .env.local: NEXT_PUBLIC_USE_MOCK_DATA=false to use Supabase. */
export const USE_MOCK_DATA = process.env.NEXT_PUBLIC_USE_MOCK_DATA !== "false";
export const supabase = USE_MOCK_DATA
  ? null
  : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export type Badge = "new" | "reliable" | "caution" | "high";
export type Status = "pending" | "confirmed" | "delivered" | "returned" | "cancelled";
export type Delivery = "home" | "stop_desk";
export type Risk = { badge: Badge; returns90: number; delivered: number };
export type Ident = { phone?: string | null; social?: string | null; nameKey?: string | null };
export type NewOrder = {
  phone: string; customer_name: string; wilaya?: string | null; commune?: string | null;
  amount_dzd?: number | null; shipping_fee_dzd?: number | null; delivery_type?: Delivery | null;
  tracking_code?: string | null; carrier?: string | null; social_platform?: string | null; social_handle?: string | null;
};
export type Order = Omit<NewOrder, "phone"> & {
  id: string; phone: string; phone_masked: string; status: Status; risk_at_creation: Badge; created_at: string;
  phone_hash?: string; social_hash?: string; name_hash?: string;
  status_at?: string | null; return_reason?: string | null; confirmed?: boolean | null;
};

// ---------------- Mock store (localStorage + fake data) ----------------
const KEY = "retour-orders", SALT = "mock-salt";
// d = delivered, r = returns in 90 days, s = distinct sellers who reported returns.
// Keys: a phone, "s:platform:handle" for social accounts, "n:name|wilaya|commune" for names.
const SEED: Record<string, { d: number; r: number; s: number }> = {
  "0550123456": { d: 0, r: 3, s: 3 },                // High Return Risk
  "0661234567": { d: 8, r: 0, s: 4 },                // Reliable
  "0770112233": { d: 2, r: 1, s: 1 },                // Caution (mixed)
  "0555000111": { d: 0, r: 2, s: 1 },                // Caution (2 returns but ONE seller)
  "s:instagram:bad.buyer": { d: 0, r: 3, s: 2 },     // High, found by Instagram even with a new phone number
};
export const MOCK_HINTS = ["0550123456", "0661234567", "0770112233", "0555000111"];
export const MOCK_SOCIAL = "bad.buyer";
const load = (): Order[] => JSON.parse(localStorage.getItem(KEY) || "[]");
const save = (o: Order[]) => localStorage.setItem(KEY, JSON.stringify(o));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`); // randomUUID is missing on http://LAN-IP

// Same rules as risk_for() in the SQL
const badgeFrom = (d: number, r: number, s: number): Badge =>
  r >= 2 && s >= 2 ? "high" : r >= 1 ? "caution" : d >= 1 ? "reliable" : "new";

const keysOf = (id: Ident) =>
  [id.phone, id.social && `s:${id.social}`, id.nameKey && `n:${id.nameKey}`].filter(Boolean) as string[];

async function mockRisk(id: Ident): Promise<Risk> {
  const keys = keysOf(id);
  const hashes = await Promise.all(keys.map((k) => hashPhone(k, SALT)));
  let d = 0, r = 0, s = 0;
  for (const k of keys) { const e = SEED[k]; if (e) { d += e.d; r += e.r; s = Math.max(s, e.s); } }
  const mine = load().filter((o) => [o.phone_hash, o.social_hash, o.name_hash].some((h) => h && hashes.includes(h)));
  const mr = mine.filter((o) => o.status === "returned").length;
  d += mine.filter((o) => o.status === "delivered").length;
  r += mr;
  if (mr) s += 1;
  return { badge: badgeFrom(d, r, s), returns90: r, delivered: d };
}

const identOf = (o: NewOrder): Ident => ({ phone: o.phone, social: socialKey(o.social_platform, o.social_handle), nameKey: nameKey(o.customer_name, o.wilaya, o.commune) });
async function mockHashes(o: NewOrder) {
  const id = identOf(o), [p, s, n] = [id.phone, id.social && `s:${id.social}`, id.nameKey && `n:${id.nameKey}`];
  return { phone_hash: p ? await hashPhone(p, SALT) : undefined, social_hash: s ? await hashPhone(s, SALT) : undefined, name_hash: n ? await hashPhone(n, SALT) : undefined };
}

// ---------------- Public API (same for mock and Supabase) ----------------
export async function checkRisk(id: Ident): Promise<Risk> {
  if (USE_MOCK_DATA) return mockRisk(id);
  const { data, error } = await supabase!.rpc("check_risk", { p_phone: id.phone ?? null, p_social: id.social ?? null, p_namekey: id.nameKey ?? null });
  if (error) throw error;
  return data as Risk;
}

const rpcArgs = (o: NewOrder) => ({
  p_phone: o.phone, p_name: o.customer_name, p_wilaya: o.wilaya || null, p_commune: o.commune || null,
  p_amount: o.amount_dzd ?? null, p_fee: o.shipping_fee_dzd ?? null, p_delivery: o.delivery_type || null,
  p_tracking: o.tracking_code || null, p_carrier: o.carrier || null,
  p_platform: o.social_platform || null, p_handle: o.social_handle || null,
  p_social: identOf(o).social ?? null, p_namekey: identOf(o).nameKey ?? null,
});

export async function addOrder(o: NewOrder): Promise<void> {
  if (USE_MOCK_DATA) {
    const risk = await mockRisk(identOf(o));
    save([{ ...o, id: uid(), phone_masked: maskPhone(o.phone), ...(await mockHashes(o)),
      status: "pending", risk_at_creation: risk.badge, created_at: new Date().toISOString() }, ...load()]);
    return;
  }
  const { error } = await supabase!.rpc("add_order", rpcArgs(o));
  if (error) throw error;
}

export async function updateOrder(id: string, o: NewOrder): Promise<void> {
  if (USE_MOCK_DATA) {
    const h = await mockHashes(o);
    return save(load().map((x) => (x.id === id ? { ...x, ...o, phone_masked: maskPhone(o.phone), ...h } : x)));
  }
  const { error } = await supabase!.rpc("update_order", { p_id: id, ...rpcArgs(o) });
  if (error) throw error;
}

export async function deleteOrder(id: string): Promise<void> {
  if (USE_MOCK_DATA) return save(load().filter((o) => o.id !== id));
  const { error } = await supabase!.rpc("delete_order", { p_id: id });
  if (error) throw error;
}

export async function listOrders(): Promise<Order[]> {
  if (USE_MOCK_DATA) return load();
  const { data, error } = await supabase!.from("orders").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data as Order[];
}

export async function setStatus(id: string, status: Status, reason?: string): Promise<void> {
  const return_reason = status === "returned" ? reason ?? null : null;
  if (USE_MOCK_DATA) return save(load().map((o) => (o.id === id ? { ...o, status, return_reason, status_at: new Date().toISOString(), confirmed: status === "confirmed" ? true : o.confirmed } : o)));
  const { error } = await supabase!.from("orders").update({ status, return_reason, ...(status === "confirmed" ? { confirmed: true } : {}) }).eq("id", id);
  if (error) throw error;
}

/** Login token for our own API routes (/api/track, /api/courier). Empty in mock mode. */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
