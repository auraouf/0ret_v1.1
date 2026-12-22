// Carriers selectable per order. `key` is the dzship courier key (see freeship.dzbuild.com/docs).
export const CARRIERS: [key: string, label: string][] = [
  ["yalidine", "Yalidine / Guepex"], ["zrexpressnew", "ZR Express"], ["noest", "NOEST"],
  ["osenexpress", "Osen Express"], ["dhd", "DHD (Ecotrack)"],
];

/** Each courier's own public tracking page (opened by the Track button).
 *  Only addresses I could verify are filled in. For the others the Track button stays hidden:
 *  open the courier's tracking page in your browser, copy its address, and paste it here. */
const TRACK_URLS: Record<string, string> = {
  yalidine: "https://yalidine.com/suivre-un-colis/",
  zrexpressnew: "https://zrexpress.net/",   // official site; its tracking box is on the page
  noest: "",
  osenexpress: "",
  dhd: "",
};
export const trackUrl = (carrier?: string | null) => TRACK_URLS[carrier ?? "yalidine"] || "";

/** What each courier asks for when you connect it (Settings -> Connect my courier). */
export const CARRIER_FIELDS: Record<string, { key: string; label: string }[]> = {
  yalidine: [{ key: "apiId", label: "API ID" }, { key: "apiToken", label: "API token" }],
  zrexpressnew: [{ key: "apiKey", label: "API key" }, { key: "tenantId", label: "Tenant ID" }],
  noest: [{ key: "apiToken", label: "API token" }, { key: "guid", label: "GUID" }],
  osenexpress: [{ key: "token", label: "Token" }],
  dhd: [{ key: "token", label: "Token" }],
};
