// muse_andebol — offline primeiro, mas actualizações chegam logo com rede.
// v8.26.0 performance: JS/CSS versionados sao cache-first (a query ?v=
// muda a cada versao, por isso cache antiga nunca serve codigo novo);
// HTML navega rede-primeiro com prazo curto e cai para cache se a rede
// demorar, para o primeiro ecra nao ficar preso a 27 pedidos no-store.
const VERSION = "v8.26.0";
const CACHE = "muse-andebol-" + VERSION;
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./css/app.css", "./js/main.mjs", "./js/atualizar.js", "./js/contexto.mjs", "./js/00-contratos-dados.mjs", "./js/01-utils-xg.mjs", "./js/01b-campo-oficial.mjs", "./js/02-store-migracao.mjs", "./js/02b-armazenamento-local.mjs", "./js/03-live-core.mjs", "./js/04-jogos-equipas-perfis.mjs", "./js/06-live-render.mjs", "./js/06b-live-leitura.mjs", "./js/07-export-drive-config.mjs", "./js/08-tabs-consulta.mjs", "./js/08b-consulta-abas.mjs", "./js/09-drive.mjs", "./js/09b-drive-merge-sync.mjs", "./js/11b-etapa3-voz.mjs", "./js/10-main-boot.mjs", "./js/12-etapa4-posses.mjs", "./js/13-fragmentos-drive.mjs", "./js/14-fase4-core.mjs", "./js/16-etapa8-decisao.mjs", "./js/17-pacote-prioritario.mjs", "./js/17b-pacote-ui.mjs", "./js/18-posicoes-zerozero.mjs"];

self.addEventListener("install", e => {
  // allSettled: um ficheiro a falhar durante a propagacao do Pages nao
  // pode abortar a instalacao inteira e deixar o SW antigo a mandar.
  // Query de versao distingue a chave CDN/HTTP sem mudar o ficheiro servido.
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FILES.map(async f => {
    const r=await fetch(f+(f.includes("?")?"&":"?")+"v="+VERSION,{cache:"no-store"});
    if(r.ok) await c.put(f,r);
  }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "fotos-fpa").map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  const isAsset = /\.(js|mjs|css)(\?|$)/.test(e.request.url);
  if (isAsset) {
    // Cache-first exacto por versao: sem rede no arranque normal.
    e.respondWith(caches.match(e.request,{ignoreSearch:false}).then(hit => hit ||
      fetch(e.request).then(res => {
        if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
        return res;
      })));
    return;
  }
  if (e.request.mode === "navigate") {
    const fresh=new URL(e.request.url);
    if(!fresh.searchParams.has("atualizar")) fresh.searchParams.set("v",VERSION);
    const network=fetch(fresh.href,{cache:"no-store"}).then(res => {
      if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put("./index.html",copy));}
      return res;
    });
    // Rede primeiro, mas nao prender o primeiro ecra: se demorar >1200ms
    // e houver cache, serve cache; o vigilante de actualizacao trata do resto.
    e.respondWith(Promise.race([
      network,
      new Promise(resolve=>setTimeout(()=>resolve(null),1200))
    ]).then(res=>res||caches.match("./index.html").then(hit=>hit||network))
      .catch(()=>caches.match("./index.html")));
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
