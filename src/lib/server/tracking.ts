export class Fail extends Error {
  constructor(public code: number, msg: string, public upstream?: number) { super(msg); }
}
type Creds = Record<string, string>;

/** Asks the courier for a parcel's status text. Yalidine goes direct; other couriers go through dzship. */
export async function fetchStatusLabel(carrier: string, code: string, creds: Creds): Promise<string> {
  if (carrier === "yalidine" && creds.apiId && creds.apiToken) {
    const base = process.env.YALIDINE_BASE_URL ?? "https://api.yalidine.app/v1";
    const r = await fetch(`${base}/parcels/${encodeURIComponent(code)}`, {
      headers: { "X-API-ID": creds.apiId, "X-API-TOKEN": creds.apiToken }, cache: "no-store" });
    if (!r.ok) throw new Fail(502, `Yalidine answered ${r.status}`, r.status);
    const j = await r.json();
    const parcel = Array.isArray(j.data) ? j.data[0] : j.data ?? j;
    return String(parcel?.last_status ?? "");
  }
  const r = await fetch("https://freeship.dzbuild.com/v1/track", {
    method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ courier: carrier, credentials: creds, trackingNumber: code }),
  });
  if (!r.ok) throw new Fail(502, `dzship answered ${r.status}`, r.status);
  const j = await r.json();
  const last = Array.isArray(j.events) ? j.events[0] : null;
  return String(j.status ?? last?.status ?? last?.label ?? "");
}

/** Local demo only (mock mode): read keys from .env.local instead of the database. */
export function envCreds(carrier: string): Creds | undefined {
  if (carrier === "yalidine" && process.env.YALIDINE_API_ID && process.env.YALIDINE_API_TOKEN)
    return { apiId: process.env.YALIDINE_API_ID, apiToken: process.env.YALIDINE_API_TOKEN };
  try { return JSON.parse(process.env.DZSHIP_CREDENTIALS || "{}")[carrier]; } catch { return undefined; }
}
