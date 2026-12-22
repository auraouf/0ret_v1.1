/** Returns a clean 10-digit Algerian mobile (05/06/07...) or null if invalid. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/[\s\-().]/g, "");
  if (d.startsWith("+213")) d = "0" + d.slice(4);
  else if (d.startsWith("00213")) d = "0" + d.slice(5);
  else if (d.startsWith("213") && d.length === 12) d = "0" + d.slice(3);
  return /^0[567]\d{8}$/.test(d) ? d : null;
}

/** 0550123456 -> "0550 ** ** 56" (safe to display and store). */
export const maskPhone = (p: string) => `${p.slice(0, 4)} ** ** ${p.slice(8)}`;

/** SHA-256 hex. Falls back to plain text when the browser blocks crypto.subtle (http on a LAN IP):
 *  that only happens in mock mode with fake numbers. Real hashing runs inside Postgres (schema.sql). */
export async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) return text;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Salted hash of the normalized number. Keep the salt secret and server-side in production. */
export const hashPhone = (phone: string, salt: string) => sha256Hex(salt + phone);
