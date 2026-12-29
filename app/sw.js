// muse_andebol — offline primeiro, mas actualizações chegam logo com rede.
// v8.45.0: precache EXACTO das URLs pedidas pela app (?v=v8.147.0 em
// JS/CSS, incluindo lazy 05/11/14c/15b e worker 14b). Guardar sem query e
// servir com ignoreSearch:false era um miss garantido offline. O bump de
// versao faz-se por sed global de v8.45.0, por isso as strings ficam
// literais. Se um ficheiro do precache falhar, a instalacao falha e a
// cache antiga continua a servir: nunca activar uma versao incompleta.
const VERSION = "v8.147.0";
const CACHE = "muse-andebol-" + VERSION;
const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=v8.147.0",
  "./icon.svg?v=v8.147.0",
  "./icon.svg",
  "./css/app.css?v=v8.147.0",
  "./js/atualizar.js?v=v8.147.0",
  "./js/main.mjs?v=v8.147.0",
  "./js/contexto.mjs?v=v8.147.0",
  "./js/00-contratos-dados.mjs?v=v8.147.0",
  "./js/00b-versao.mjs?v=v8.147.0",
  "./js/00c-estado-central.mjs?v=v8.147.0",
  "./js/00d-componentes-ui.mjs?v=v8.147.0",
  "./js/00e-adaptadores.mjs?v=v8.147.0",
  "./js/00f-ecra-escalao.mjs?v=v8.147.0",
  "./js/00g-carregamento-lazy.mjs?v=v8.147.0",
  "./js/00h-contratos-gestao.mjs?v=v8.147.0",
  "./js/01a-nucleo-estatistico.mjs?v=v8.147.0",
  "./js/01-utils-xg.mjs?v=v8.147.0",
  "./js/01b-campo-oficial.mjs?v=v8.147.0",
  "./js/02-store-migracao.mjs?v=v8.147.0",
  "./js/02b-armazenamento-local.mjs?v=v8.147.0",
  "./js/03-live-core.mjs?v=v8.147.0",
  "./js/04-jogos-equipas-perfis.mjs?v=v8.147.0",
  "./js/04a-jogos.mjs?v=v8.147.0",
  "./js/04b-perfil-atleta.mjs?v=v8.147.0",
  "./js/04c-perfil-equipa.mjs?v=v8.147.0",
  "./js/04d-jogo-terminado.mjs?v=v8.147.0",
  "./js/04e-perfil-gestao.mjs?v=v8.147.0",
  "./js/06c-live-resumo.mjs?v=v8.147.0",
  "./js/06d-live-individual.mjs?v=v8.147.0",
  "./js/06e-live-eventos.mjs?v=v8.147.0",
  "./js/06f-live-mapas-plusminus.mjs?v=v8.147.0",
  "./js/06g-live-render.mjs?v=v8.147.0",
  "./js/07a-exportacao.mjs?v=v8.147.0",
  "./js/07b-drive-config.mjs?v=v8.147.0",
  "./js/07c-video-base-cortes.mjs?v=v8.147.0",
  "./js/07d-video-exportacao.mjs?v=v8.147.0",
  "./js/07h-video-consulta.mjs?v=v8.147.0",
  "./js/07i-video-revisao-bind.mjs?v=v8.147.0",
  "./js/08a-equipas-catalogo.mjs?v=v8.147.0",
  "./js/08c-definicoes.mjs?v=v8.147.0",
  "./js/08e-criar-hoje.mjs?v=v8.147.0",
  "./js/08f-consulta-jogos-equipas.mjs?v=v8.147.0",
  "./js/08g-navegacao.mjs?v=v8.147.0",
  "./js/09d-drive-inspeccao.mjs?v=v8.147.0",
  "./js/09e-drive-merge.mjs?v=v8.147.0",
  "./js/09f-drive-derivados.mjs?v=v8.147.0",
  "./js/09g-drive-fragmentos.mjs?v=v8.147.0",
  "./js/09h-drive-sync.mjs?v=v8.147.0",
  "./js/09i-drive-definicoes.mjs?v=v8.147.0",
  "./js/09j-drive-ui-restauro.mjs?v=v8.147.0",
  "./js/09k-drive-ligacao-ficheiros.mjs?v=v8.147.0",
  "./js/05-relatorios-fap.mjs?v=v8.147.0",
  "./js/06-live-render.mjs?v=v8.147.0",
  "./js/06b-live-leitura.mjs?v=v8.147.0",
  "./js/07-export-drive-config.mjs?v=v8.147.0",
  "./js/08-tabs-consulta.mjs?v=v8.147.0",
  "./js/08b-consulta-abas.mjs?v=v8.147.0",
  "./js/09-drive.mjs?v=v8.147.0",
  "./js/09b-drive-merge-sync.mjs?v=v8.147.0",
  "./js/10-main-boot.mjs?v=v8.147.0",
  "./js/11-etapa3-treino.mjs?v=v8.147.0",
  "./js/11b-etapa3-voz.mjs?v=v8.147.0",
  "./js/12-etapa4-posses.mjs?v=v8.147.0",
  "./js/13-fragmentos-drive.mjs?v=v8.147.0",
  "./js/14-fase4-core.mjs?v=v8.147.0",
  "./js/14b-fase4-worker.mjs?v=v8.147.0",
  "./js/14c-fase4-ui.mjs?v=v8.147.0",
  "./js/16-etapa8-decisao.mjs?v=v8.147.0",
  "./js/17-pacote-prioritario.mjs?v=v8.147.0",
  "./js/17b-pacote-ui.mjs?v=v8.147.0",
  "./js/18-identidade-posicoes.mjs?v=v8.147.0",
  "./js/19-plus-minus.mjs?v=v8.147.0",
  "./js/20-seguranca-aparelhos.mjs?v=v8.147.0",
  "./js/21-bloqueio-local.mjs?v=v8.147.0",
  "./js/22a-posjogo-base.mjs?v=v8.147.0",
  "./js/22b-posjogo-analise.mjs?v=v8.147.0",
  "./js/22c-posjogo-metadados.mjs?v=v8.147.0",
  "./js/22d-posjogo-ambito.mjs?v=v8.147.0",
  "./js/22-posjogo-sync.mjs?v=v8.147.0",
  "./js/23-onboarding-google.mjs?v=v8.147.0",
  "./js/24-cortes-automaticos.mjs?v=v8.147.0",
  "./js/25-revisao-cortes.mjs?v=v8.147.0",
  "./js/26-exportacao-cortes.mjs?v=v8.147.0",
  "./js/27-consulta-cortes.mjs?v=v8.147.0",
  "./js/31-video-abas-nvidia.mjs?v=v8.147.0",
  "./js/32-playbook.mjs?v=v8.147.0",
  "./js/33-playbook-eficacia.mjs?v=v8.147.0",
  "./js/34-playbook-tendencias.mjs?v=v8.147.0",
  "./js/35-coach-os.mjs?v=v8.147.0",
  "./js/36-recuperacao.mjs?v=v8.147.0",
  "./js/37-coach-os-cobertura.mjs?v=v8.147.0",
  "./js/38b-organizacao-manual.mjs?v=v8.147.0",
  "./js/38-organizacao-equipas.mjs?v=v8.147.0",
  "./js/39-gestao.mjs?v=v8.147.0",
  "./js/39b-gestao-relatorios.mjs?v=v8.147.0",
  "./js/39d-minhas-equipas.mjs?v=v8.147.0",
  "./js/39c-gestao-csv.mjs?v=v8.147.0",
  "./js/40-gestao-ui.mjs?v=v8.147.0",
  "./js/41a-gestao-modulos-base.mjs?v=v8.147.0",
  "./js/41b-gestao-biblioteca-quadro.mjs?v=v8.147.0",
  "./js/41c-gestao-operacao-relatorios.mjs?v=v8.147.0",
  "./js/41-gestao-modulos-ui.mjs?v=v8.147.0",
  "./js/42-minhas-equipas-ui.mjs?v=v8.147.0",
  "./js/43-campeonatos.mjs?v=v8.147.0",
  "./js/44-base-dados.mjs?v=v8.147.0",
  "./js/45-base-dados-ui.mjs?v=v8.147.0",
  "./js/46-sync-inteligente.mjs?v=v8.147.0",
  "./js/46b-sync-conflitos.mjs?v=v8.147.0"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const failed = [];
    // Precache sem rajada: maximo 6 pedidos em paralelo e cache HTTP
    // normal nos assets versionados (URL unica por versao). no-store em
    // ~90 ficheiros a cada versao ajudou a bater no rate limit do Pages.
    let next = 0;
    const fetchPrecache = async f => {
      // Uma falha transitória/propagação Pages num de ~100 ficheiros
      // fazia a instalação inteira cair e o aparelho ficava na versão
      // antiga. Três tentativas por ficheiro, retry sem cache HTTP.
      let lastError;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(f, { cache: attempt === 0 &&
            f.includes("?v=") ? "default" : "reload" });
          if (!res.ok) throw new Error(res.status + " " + f);
          return res;
        } catch (err) {
          lastError = err;
          if (attempt < 2)
            await new Promise(resolve => setTimeout(resolve, attempt ? 1500 : 500));
        }
      }
      throw lastError;
    };
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (next < FILES.length) {
        const f = FILES[next++];
        try { await cache.put(f, await fetchPrecache(f)); }
        catch (err) { failed.push(f); }
      }
    }));
    if (failed.length)
      throw new Error("Precache incompleto (" + failed.join(", ") +
        "); versao anterior mantida.");
    // Prioridade 3: nao activar por cima de uma pagina com jogo activo.
    // A pagina pede SKIP_WAITING so sem jogo activo e depois de a
    // gravacao local confirmar; ate la esta versao fica em espera.
    if (!self.registration.active) await self.skipWaiting();
  })());
});
self.addEventListener("message", e => {
  if (e.data && e.data.type === "HM_SKIP_WAITING") self.skipWaiting();
  if (e.data && e.data.type === "HM_VERSION" && e.ports && e.ports[0])
    e.ports[0].postMessage({ type: "HM_VERSION", version: VERSION });
});
function cacheVersion(key) {
  const m = /^muse-andebol-v(\d+)\.(\d+)\.(\d+)$/.exec(key || "");
  return m ? [+m[1], +m[2], +m[3]] : null;
}
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // Reter a cache imediatamente anterior: uma pagina antiga ainda
    // aberta (jogo activo noutro separador) continua a conseguir ler
    // os seus modulos lazy exactos. So caches mais antigas sao limpas.
    const previous = keys.filter(k => k !== CACHE && cacheVersion(k))
      .sort((a, b) => {
        const x = cacheVersion(a), y = cacheVersion(b);
        return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
      })[0];
    await Promise.all(keys.filter(k =>
      k !== CACHE && k !== previous && k !== "fotos-fpa")
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

function offlineResponse(request) {
  if (request.mode === "navigate") {
    return new Response(
      "<!DOCTYPE html><html lang=\"pt\"><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<title>muse_andebol — sem ligação</title>" +
      "<body style=\"font-family:system-ui;padding:24px\">" +
      "<h1>Sem ligação e sem cópia offline completa</h1>" +
      "<p>Nada foi apagado neste aparelho. Volta a ligar a rede e tenta outra vez.</p>" +
      "<button onclick=\"location.reload()\" style=\"padding:14px 20px;font-size:16px\">Tentar outra vez</button>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  return new Response("Offline: recurso nao esta na cache desta versao.",
    { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  // Fotos FPA (cross-origin): cache propria; offline devolve erro explicito
  // para o fallback de imagem da app actuar, nunca uma promessa rejeitada.
  if (url.href.includes("si.fpa.pt/blob/obj_anexo/FOTO_CIPA/")) {
    e.respondWith((async () => {
      const cache = await caches.open("fotos-fpa");
      const hit = await cache.match(e.request);
      const hitAt = hit ? Date.parse(hit.headers.get("date") || "") || 0 : 0;
      if (hit && (!hitAt || Date.now() - hitAt < 30 * 86400000)) return hit;
      if (hit) await cache.delete(e.request);
      try {
        const res = await fetch(e.request);
        if (res.ok) {
          await cache.put(e.request, res.clone());
          const keys = await cache.keys();
          // Limite duro no proprio SW: nao depende da app abrir/renderizar.
          for (let i = 0; i < keys.length - 320; i++) await cache.delete(keys[i]);
        }
        return res;
      } catch (err) { return offlineResponse(e.request); }
    })());
    return;
  }
  if (url.origin !== self.location.origin || e.request.method !== "GET") return;
  // Marcador de versao e sonda explicita do HTML: SO rede, nunca cache.
  // Sem isto a sonda lia o index.html precacheado da versao antiga e
  // nunca detectava a nova (aparelho preso em v8.119.0, 25 Dez 2026).
  // Nao gravar na cache: HTML novo na cache antiga misturava versoes.
  if (url.pathname.endsWith("/versao.txt") ||
      (url.pathname.endsWith("/index.html") &&
       (e.request.cache === "no-cache" || e.request.cache === "no-store"))) {
    e.respondWith(fetch(e.request, { cache: "no-store" })
      .catch(() => offlineResponse(e.request)));
    return;
  }
  const isAsset = /\.(js|mjs|css)(\?|$)/.test(url.pathname + url.search);
  if (isAsset) {
    // Cache-first exacto por versao: sem rede no arranque normal. Miss +
    // offline = 503 explicito (o chamador lazy mostra erro e retry);
    // nunca servir HTML nem codigo de outra versao no lugar do modulo.
    e.respondWith((async () => {
      const own = await caches.open(CACHE);
      const hit = await own.match(e.request, { ignoreSearch: false }) ||
        await caches.match(e.request, { ignoreSearch: false });
      if (hit) return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok) own.put(e.request, res.clone());
        return res;
      } catch (err) { return offlineResponse(e.request); }
    })());
    return;
  }
  if (e.request.mode === "navigate") {
    // Cache-first SO da cache desta versao: caches.match global podia
    // devolver index.html antigo da cache anterior retida (28 Dez:
    // recuperacao instalava novo e abria HTML velho ate Esvaziar caches).
    e.respondWith((async () => {
      const own = await caches.open(CACHE);
      const hit = await own.match("./index.html");
      if (hit) return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok) own.put("./index.html", res.clone());
        return res;
      } catch (err) { return offlineResponse(e.request); }
    })());
    return;
  }
  e.respondWith((async () => {
    const own = await caches.open(CACHE);
    const hit = await own.match(e.request, { ignoreSearch: false }) ||
      await caches.match(e.request, { ignoreSearch: false });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok) own.put(e.request, res.clone());
      return res;
    } catch (err) { return offlineResponse(e.request); }
  })());
});
