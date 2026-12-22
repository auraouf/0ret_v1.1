import { NextRequest, NextResponse } from "next/server";
import { CARRIER_FIELDS } from "@/lib/carriers";
import { admin, encrypt, sellerId } from "@/lib/server/vault";
import { fetchStatusLabel, Fail } from "@/lib/server/tracking";

const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

/** GET: which couriers are connected (never returns the keys). */
export async function GET(req: NextRequest) {
  const id = await sellerId(req);
  if (!id) return err("sign in required", 401);
  const { data } = await admin().from("courier_credentials").select("carrier").eq("seller_id", id);
  return NextResponse.json({ connected: (data ?? []).map((r) => r.carrier) });
}

/** POST {carrier, credentials}: checks the keys, encrypts them, stores them. */
export async function POST(req: NextRequest) {
  const id = await sellerId(req);
  if (!id) return err("sign in required", 401);
  const { carrier, credentials } = await req.json();
  const fields = CARRIER_FIELDS[carrier];
  if (!fields) return err("unknown courier");
  const clean = Object.fromEntries(fields.map((f) => [f.key, String(credentials?.[f.key] ?? "").trim()]));
  if (Object.values(clean).some((v) => !v)) return err("Fill in every field");
  try { await fetchStatusLabel(carrier, "PROBE0000", clean); } // a fake code: only a 401/403 means bad keys
  catch (e) { if (e instanceof Fail && (e.upstream === 401 || e.upstream === 403)) return err("The courier rejected these keys. Check them and try again."); }
  let enc: string;
  try { enc = encrypt(clean); } catch { return err("Server setup incomplete: CREDENTIALS_KEY is missing", 500); }
  const { error } = await admin().from("courier_credentials").upsert({ seller_id: id, carrier, credentials_enc: enc, updated_at: new Date().toISOString() }, { onConflict: "seller_id,carrier" });
  return error ? err(error.message, 500) : NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const id = await sellerId(req);
  if (!id) return err("sign in required", 401);
  const carrier = req.nextUrl.searchParams.get("carrier") ?? "";
  await admin().from("courier_credentials").delete().eq("seller_id", id).eq("carrier", carrier);
  return NextResponse.json({ ok: true });
}
