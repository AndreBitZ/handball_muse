// muse_andebol — offline primeiro, mas actualizações chegam logo com rede.
// HTML: rede primeiro, cache como recurso. Restantes ficheiros: cache primeiro.
const CACHE = "muse-andebol-v5.9.0";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./css/app.css",
  "./js/main.mjs", "./js/00-contratos-dados.mjs", "./js/01-utils-xg.mjs", "./js/02-store-migracao.js", "./js/03-live-core.js", "./js/12-etapa4-posses.mjs",
  "./js/04-jogos-equipas-perfis.js", "./js/05-relatorios-fap.js", "./js/06-live-render.js", "./js/06b-live-leitura.js",
  "./js/07-export-drive-config.js", "./js/08-tabs-consulta.js", "./js/08b-consulta-abas.js", "./js/09-drive.js", "./js/09b-drive-merge-sync.js",
  "./js/11-etapa3-treino-voz.js", "./js/10-main-boot.js"];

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
  const isPage = e.request.mode === "navigate" || /\.(html|js|mjs|css)(\?|$)/.test(e.request.url);
  if (isPage) {
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request.mode === "navigate" ? "./index.html" : e.request, copy));
      return res;
    }).catch(() => e.request.mode==="navigate" ? caches.match("./index.html") : caches.match(e.request,{ignoreSearch:true})));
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
