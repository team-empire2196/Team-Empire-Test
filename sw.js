/* Team Empire service worker: network-first (fresh data whenever online), offline fallback from cache.
   VERSION + PRECACHE are rewritten by scripts/bump_sw.py - run it before EVERY release. */
/*BUMP:START*/
const VERSION = "tep-29-20261221-b7d8b393df12";
const PRECACHE = ["./", "app.js", "auth-config.js", "builddata.js", "cine.css", "cine.js", "config.json", "data/dashboard.json", "forms.js", "fx.js", "fx3d.js", "gl3d.js", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "index.html", "logo.png", "manifest.webmanifest", "media/jungle-poster-land.jpg", "media/jungle-poster-port.jpg", "media/pg/deer.jpg", "media/pg/dragon.jpg", "media/pg/fire.jpg", "media/pg/rain.jpg", "media/pg/regrow.jpg", "media/pg/tiger.jpg", "photos/20305689.jpg", "photos/20306594.jpg", "photos/20307666.jpg", "photos/20308242.jpg", "photos/20308468.jpg", "photos/20308582.jpg", "photos/20308668.jpg", "photos/20308673.jpg", "photos/20308880.jpg", "photos/20308894.jpg", "photos/20308896.jpg", "photos/20308978.jpg", "photos/20309402.jpg", "photos/20309403.jpg", "photos/20309615.jpg", "photos/20309628.jpg", "photos/20309669.jpg", "photos/20309676.jpg", "photos/20309745.jpg", "photos/20309748.jpg", "photos/20309751.jpg", "photos/20309752.jpg", "photos/20309779.jpg", "photos/20309865.jpg", "photos/20309919.jpg", "photos/20309928.jpg", "photos/20309930.jpg", "photos/20309940.jpg", "photos/20309974.jpg", "styles.css", "updater.js", "vendor/JSZIP-LICENSE.txt", "vendor/jszip.min.js", "xlsxreader.js"];
/*BUMP:END*/
const DATA_PATH = /\/data\/dashboard\.json$/;
const TIMEOUT_MS = 4500;
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(PRECACHE.map(async u => { try { await c.add(new Request(u, { cache: "reload" })); } catch (x) { /* one missing file must not break install */ } }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
function cacheKey(req) {            // the data file is fetched as dashboard.json?v=<time>: ignore that query string
  const u = new URL(req.url);
  if (DATA_PATH.test(u.pathname)) { u.search = ""; return new Request(u.toString()); }
  return req;
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Google Script, GitHub API, fonts: never touched
  if (/\/(apk|media)\//.test(url.pathname) && !/\.jpg$/.test(url.pathname)) return;   // big downloads/videos are never cached by the service worker (poster image is)                    // the APK download is never cached by the service worker
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
      const res = await fetch(req, { signal: ctl.signal, cache: "no-cache" }); clearTimeout(t);
      if (res && res.ok && res.type === "basic") cache.put(cacheKey(req), res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(cacheKey(req), { ignoreSearch: DATA_PATH.test(url.pathname) });
      if (hit) return hit;
      if (req.mode === "navigate") { const home = await cache.match("./") || await cache.match("index.html"); if (home) return home; }
      return new Response("Offline and not cached yet.", { status: 503, headers: { "Content-Type": "text/plain" } });
    }
  })());
});
