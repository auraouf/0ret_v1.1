import { NextRequest, NextResponse } from "next/server";
import { mapStatus } from "@/lib/trackStatus";
import { admin, decrypt, sellerId } from "@/lib/server/vault";
import { envCreds, fetchStatusLabel, Fail } from "@/lib/server/tracking";

const MOCK = process.env.NEXT_PUBLIC_USE_MOCK_DATA !== "false";

/** GET /api/track?code=...&carrier=yalidine -> { label, status }
 *  Uses the keys the LOGGED-IN seller saved in Settings (encrypted in the database). */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim();
  const carrier = (req.nextUrl.searchParams.get("carrier") || "yalidine").trim();
  if (!code) return NextResponse.json({ error: "missing code" }, { status: 400 });
  try {
    let creds;
    if (MOCK) creds = envCreds(carrier);
    else {
      const id = await sellerId(req);
      if (!id) return NextResponse.json({ error: "sign in required" }, { status: 401 });
      const { data } = await admin().from("courier_credentials").select("credentials_enc").eq("seller_id", id).eq("carrier", carrier).maybeSingle();
      if (data) creds = decrypt(data.credentials_enc);
    }
    if (!creds) return NextResponse.json({ error: "Courier not connected (Settings)" }, { status: 501 });
    const label = await fetchStatusLabel(carrier, code, creds);
    return NextResponse.json({ label, status: mapStatus(label) });
  } catch (e) {
    const f = e instanceof Fail ? e : new Fail(502, "tracking failed");
    return NextResponse.json({ error: f.message }, { status: f.code });
  }
}
