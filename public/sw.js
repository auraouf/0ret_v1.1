// Keeps the app opening on weak connections: static files are cached; pages fall back to the last copy.
// API calls and Supabase (another origin) are never cached.
const CACHE = "retour-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
const put = (r, res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); return res; };
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/icons/")) {
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => put(r, res))));
  } else if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => put(r, res)).catch(() => caches.match(r).then((hit) => hit || caches.match("/"))));
  }
});
