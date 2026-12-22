import { createClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/** Server-only Supabase client with the secret service key (bypasses RLS). Never expose this key. */
export const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

/** Who is calling? Reads the seller's login token from the Authorization header. */
export async function sellerId(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user?.id ?? null;
}

// Courier keys are encrypted (AES-256-GCM) before they touch the database.
const key = () => {
  const k = Buffer.from(process.env.CREDENTIALS_KEY ?? "", "hex");
  if (k.length !== 32) throw new Error("CREDENTIALS_KEY must be 64 hex characters");
  return k;
};
export function encrypt(obj: object): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}
export function decrypt(s: string): Record<string, string> {
  const [iv, tag, data] = s.split(".").map((x) => Buffer.from(x, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(data), d.final()]).toString("utf8"));
}
