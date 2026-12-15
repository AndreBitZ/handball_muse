// muse_andebol — offline primeiro, mas actualizações chegam logo com rede.
// HTML: rede primeiro, cache como recurso. Restantes ficheiros: cache primeiro.
const CACHE = "muse-andebol-v2.4.0";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  const isPage = e.request.mode === "navigate" || e.request.url.endsWith(".html");
  if (isPage) {
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put("./index.html", copy));
      return res;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(
    caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }))
  );
});

self.addEventListener('fetch',e=>{if(e.request.url.includes('si.fpa.pt/blob/obj_anexo/FOTO_CIPA/')){e.respondWith(caches.open('fotos-fpa').then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const res=await fetch(e.request);if(res.ok)c.put(e.request,res.clone());return res;}));}});
