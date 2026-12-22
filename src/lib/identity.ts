// Extra ways to recognise a customer besides the phone number. Everything is normalised the
// same way everywhere, then hashed inside Postgres (see supabase/migration_v4.sql).
export const PLATFORMS = ["instagram", "facebook", "tiktok", "other"] as const;
export const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", other: "Other" };

const strip = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "@John.Doe", "instagram.com/john.doe/?hl=fr" -> "john.doe" */
export function normHandle(raw: string): string {
  let s = strip(raw.trim()).replace(/^https?:\/\/(www\.|m\.)?/, "").replace(/^[a-z]+\.com\//, "");
  s = s.split(/[/?#]/)[0].replace(/^@/, "");
  return s.replace(/[^\p{L}\p{N}._]/gu, "");
}
export function socialKey(platform?: string | null, handle?: string | null): string | null {
  const h = normHandle(handle ?? "");
  return h.length >= 3 ? `${platform || "other"}:${h}` : null;
}
/** A name only counts as an identifier together with wilaya + commune (names alone are too common). */
export function nameKey(name?: string | null, wilaya?: string | null, commune?: string | null): string | null {
  const clean = (s?: string | null) => strip(s ?? "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  const n = clean(name), w = clean(wilaya), c = clean(commune);
  return n.includes(" ") && w && c ? `${n}|${w}|${c}` : null;
}
