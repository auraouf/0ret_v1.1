import type { Order } from "./data";

// Assumptions (shown on the Analytics page): `amount` = what the customer pays on delivery, and you pay the
// courier fee on delivered AND returned orders. Orders cancelled before shipping cost nothing.
const n = (x?: number | null) => x ?? 0;
const flagged = (o: Order) => o.risk_at_creation === "high" || o.risk_at_creation === "caution";
const sum = (xs: Order[], k: "amount_dzd" | "shipping_fee_dzd") => xs.reduce((a, o) => a + n(o[k]), 0);

/** The date an order "happened": when it was closed, or created if still open. */
export const when = (o: Order) =>
  new Date(["delivered", "returned", "cancelled"].includes(o.status) ? o.status_at ?? o.created_at : o.created_at);

export function summarize(os: Order[]) {
  const by = (s: string) => os.filter((o) => o.status === s);
  const del = by("delivered"), ret = by("returned"), can = by("cancelled");
  const open = os.filter((o) => o.status === "pending" || o.status === "confirmed");
  const finished = del.length + ret.length;
  const collected = sum(del, "amount_dzd");
  const fees = sum(del, "shipping_fee_dzd") + sum(ret, "shipping_fee_dzd");
  return {
    total: os.length, delivered: del.length, returned: ret.length, open: open.length,
    deliveryRate: finished ? Math.round((del.length / finished) * 100) : 0,
    returnRate: finished ? Math.round((ret.length / finished) * 100) : 0,
    collected, fees, net: collected - fees,
    expected: sum(open, "amount_dzd"), lostToReturns: sum(ret, "shipping_fee_dzd"),
    avg: del.length ? Math.round(collected / del.length) : 0,
    // Saved = shipping fees of risky orders (Caution/High when added) that you cancelled instead of shipping.
    saved: sum(can.filter(flagged), "shipping_fee_dzd"), savedCount: can.filter(flagged).length,
    // At risk now = cash tied up in risky orders that are still open. Confirm them by phone or cancel.
    atRisk: sum(open.filter(flagged), "amount_dzd"), atRiskCount: open.filter(flagged).length,
  };
}

const dayKey = (d: Date) => d.toLocaleDateString("en-CA");
const weekKey = (d: Date) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dayKey(x); };

/** Cash in (delivered) vs courier fees (delivered + returned) per day or week. */
export function buckets(os: Order[], weekly: boolean) {
  const m = new Map<string, { key: string; collected: number; fees: number }>();
  for (const o of os.filter((x) => x.status === "delivered" || x.status === "returned")) {
    const d = when(o), key = weekly ? weekKey(d) : dayKey(d);
    const b = m.get(key) ?? { key, collected: 0, fees: 0 };
    if (o.status === "delivered") b.collected += n(o.amount_dzd);
    b.fees += n(o.shipping_fee_dzd);
    m.set(key, b);
  }
  return [...m.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Groups finished orders (delivered/returned) by any key: wilaya, carrier, risk badge, return reason... */
export function group(os: Order[], key: (o: Order) => string | null | undefined, only?: "returned") {
  const m = new Map<string, { name: string; finished: number; returned: number; fees: number }>();
  for (const o of os.filter((x) => (only ? x.status === only : x.status === "delivered" || x.status === "returned"))) {
    const k = key(o) || "—";
    const r = m.get(k) ?? { name: k, finished: 0, returned: 0, fees: 0 };
    r.finished++; if (o.status === "returned") r.returned++;
    r.fees += n(o.shipping_fee_dzd);
    m.set(k, r);
  }
  return [...m.values()].map((r) => ({ ...r, rate: Math.round((r.returned / r.finished) * 100) })).sort((a, b) => b.finished - a.finished);
}
