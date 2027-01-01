// Bloco 1 (pontos uteis Boris Cherny): verificacao ponta a ponta segura.
// Fixture 100% sintetica, sem rede, sem Drive, sem dados reais. Prova o
// caminho contratos -> fragmentos/sync simulada -> pos-jogo/video ->
// estatistica -> actualizacao/precache, com metas de performance.
// NAO prova Safari/iPad/Mac, OAuth/Picker, Drive/YouTube reais nem
// fluidez no aparelho: isso e a passagem acumulada da skill
// .claude/skills/verificacao-ponta-a-ponta/SKILL.md.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { HandballContracts as C } from "../app/js/00-contratos-dados.mjs";
import { buildFragments, buildManifest, validateManifest,
  diffFragments, assembleFragments, FRAGMENT_SCHEMA, FRAGMENT_VERSION }
  from "../app/js/13-fragmentos-drive.mjs";
import { emptyPostgameMetadata, applyPostgamePatch, mergePostgameMetadata,
  eventVideoWindow } from "../app/js/22-posjogo-sync.mjs";
import { xgOf, pointsOf } from "../app/js/01a-nucleo-estatistico.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const version = read("app/js/00b-versao.mjs")
  .match(/APP_VERSION="(v[^"]+)"/)[1];

// Metas: aparelho = aceitacao a medir em Safari; sintetico = tecto local.
export const PERFORMANCE_TARGETS = Object.freeze({
  deviceSecondOpenHojeMs: 3000,
  deviceTapVisibleMs: 200,
  deviceTabSwitchMs: 500,
  jsdomLiveRenderMedianMs: 80,
  jsdomLiveNodes: 1500,
  jsdomLiveHiddenNodes: 150,
  updateProbeMinIntervalMs: 15 * 60 * 1000,
  secondSyncChangedFragments: 0,
  appBytes: 2_864_000, jsBytes: 2_583_000, cssBytes: 246_000, // v8.175.0 analise de video +38KB consciente, CSS sem subida (antes v8.168.0 foco posse)
  precacheBytes: 2_853_000, indexBytes: 29_000,
  syntheticContractsMs: 1000, syntheticFragmentsMs: 2000,
  syntheticPostgameMs: 1000
});

let checks = 0;
const ok = (name, fn) => { fn(); checks++; console.log("ok - " + name); };
const timed = async (name, budgetMs, fn) => {
  const started = performance.now();
  const value = await fn();
  const ms = performance.now() - started;
  assert.ok(ms <= budgetMs, `${name}: ${ms.toFixed(1)}ms acima da meta ${budgetMs}ms`);
  checks++;
  console.log(`ok - ${name} (${ms.toFixed(1)}ms / meta ${budgetMs}ms)`);
  return value;
};

const event = { id: "e-sintetico-1", t: 600, parte: 1, equipa: "MinhaEquipa",
  numero: 7, jogadora: "Atleta A", resultado: "Golo", tipo: "Penetração",
  zona: "Centro", situacao: "Igualdade" };
const game = (id, extra = {}) => ({
  id, name: "Equipa A x Equipa B", date: "2026-12-24", season: "2026-27",
  escalao: "Sénior Feminino", teamName: "Equipa A", oppName: "Equipa B",
  competition: "Competicao Sintetica", jornada: "J01", finished: true,
  part: 2, clockElapsed: 1800, clockStart: null,
  createdAt: "2026-12-24T10:00:00.000Z",
  updatedAt: "2026-12-24T12:00:00.000Z",
  rosters: { MinhaEquipa: [[7, "Atleta A"]], "Adversário": [[9, "Atleta B"]] },
  events: [structuredClone(event)], ...extra
});
const store = {
  games: [game("jogo-sintetico"),
    game("jogo-teste-sintetico", { teste: true, finished: false,
      jornada: "TESTE", part: 1, clockElapsed: 600 })],
  current: "jogo-sintetico", minhaEquipa: "Equipa A", equipas: [],
  atletas: {}, treinos: [], fap: null, posjogo: emptyPostgameMetadata(),
  deletedGames: {}, deletedTreinos: {}, deletedAtletas: {}
};

await timed("contratos sinteticos jogo/evento/store", PERFORMANCE_TARGETS.syntheticContractsMs, () => {
  assert.equal(C.validateEvent(event).ok, true);
  assert.equal(C.validateGame(store.games[0]).ok, true);
  assert.equal(C.validateStoreMutation(store).ok, true);
  // TESTE continua marcado e fora da leitura de terminado/estatisticas.
  assert.equal(store.games[1].teste, true);
  assert.match(read("app/js/04d-jogo-terminado.mjs"),
    /Jogo TESTE não entra na leitura de jogo terminado nem nas estatísticas/);
  assert.match(read("app/js/09f-drive-derivados.mjs"),
    /syncGames\(\)\.filter\(g=>!g\.teste&&!g\.analiseVideo\)/);
});

ok("estatistica sintetica xG/pontos coerente", () => {
  assert.equal(xgOf(event), 0.544);
  assert.ok(pointsOf(event) > 0);
});

const built = await timed("fragmentos -> manifesto -> reconstrucao sintetica",
  PERFORMANCE_TARGETS.syntheticFragmentsMs, async () => {
    const first = await buildFragments(structuredClone(store), 1);
    const manifest = await buildManifest(first.fragments, 1, null,
      "2026-12-24T12:00:00.000Z",
      { deviceId: "aparelho-sintetico", deviceName: "Sintetico",
        role: "live", appVersion: version });
    assert.equal(await validateManifest(manifest), true);
    const byKey = Object.fromEntries(first.fragments.map(f => [f.key,
      { schema: FRAGMENT_SCHEMA, version: FRAGMENT_VERSION, kind: f.kind,
        key: f.key, revision: f.revision, checksum: f.checksum, data: f.data }]));
    const assembled = await assembleFragments(manifest, byKey);
    // TESTE é local (também no Mac Pós-jogo): não entra fragmentos/Drive.
    assert.deepEqual(assembled.games.map(g => g.id).sort(),
      ["jogo-sintetico"]);
    assert.ok(!first.fragments.some(f => f.key === "jogo:jogo-teste-sintetico"));
    assert.equal(assembled.games.find(g => g.id === "jogo-sintetico")
      .events[0].resultado, "Golo");
    return { first, manifest };
  });

await timed("segunda sincronizacao sintetica escreve 0 fragmentos",
  PERFORMANCE_TARGETS.syntheticFragmentsMs, async () => {
    const second = await buildFragments(structuredClone(store), 2);
    const diff = diffFragments(second.fragments, built.manifest);
    assert.equal(diff.changed.length,
      PERFORMANCE_TARGETS.secondSyncChangedFragments);
    assert.equal(diff.removed.length, 0);
    assert.equal(diff.unchanged.length, second.fragments.length);
  });

await timed("pos-jogo/video sintetico janela patch merge tombstone",
  PERFORMANCE_TARGETS.syntheticPostgameMs, () => {
    const meta = applyPostgamePatch({}, {
      videoOffsets: { 1: 120, 2: 3900 },
      videoOffsetDefined: { 1: true, 2: true }
    }, "2026-12-24T12:00:00.000Z");
    const window = eventVideoWindow(meta, event);
    assert.equal(window.eventSecond, 720);
    assert.ok(window.startSeconds < window.eventSecond);
    assert.ok(window.endSeconds > window.eventSecond);
    const local = { ...emptyPostgameMetadata(),
      games: { "jogo-sintetico": meta } };
    const remoteDeleted = { ...emptyPostgameMetadata(),
      deletedGames: { "jogo-sintetico": "2026-12-24T13:00:00.000Z" } };
    const merged = mergePostgameMetadata(local, remoteDeleted);
    assert.equal(merged.games["jogo-sintetico"], undefined);
    assert.equal(C.validatePostgameMetadata(merged).ok, true);
  });

ok("actualizacao segura rodapé JS precache anti-loop", () => {
  const index = read("app/index.html");
  const boot = read("app/js/10-main-boot.mjs");
  const watcher = read("app/js/atualizar.js");
  const sw = read("app/sw.js");
  assert.equal(read("app/versao.txt").trim(), version,
    "versao.txt divergente da versao JS");
  assert.match(index, new RegExp(`id="appVersion"[^>]*>[^<]*${version.replaceAll(".", "\\.")}`));
  assert.match(boot, /appVersion.*ASSET_VERSION.*\(JS\)/s);
  for (const needle of ["600000", "1800000", "7200000", "21600000",
      "86400000", "nextProbeAt = now + 60000",
      "versao.txt", "Nova actualização", "Actualizar agora",
      "__hmForceUpdate", "__hmNotifyUpdate"])
    assert.ok(watcher.includes(needle), "atualizar.js sem guarda " + needle);
  assert.ok(!watcher.includes('fetch("index.html"'),
    "sonda nao pode ler index.html da cache antiga");
  assert.ok(sw.includes("/versao.txt") && !sw.includes("./versao.txt"),
    "versao.txt so rede, fora do precache");
  assert.ok(boot.includes("waitInstalling") &&
    boot.includes("window.__hmCheckSwUpdate=checkSwUpdate") &&
    boot.includes("window.__hmForceUpdate=forceUpdate") &&
    boot.includes("manualTarget=published") &&
    boot.includes("HM_VERSION"),
    "boot espera precache, expoe forca e confirma SW activo");
  assert.ok(!watcher.includes("caches.delete"),
    "vigilante nao pode apagar caches em loop");
  const listed = [...sw.split("];")[0].matchAll(/"(\.\/[^"]+)"/g)]
    .map(m => m[1]);
  assert.ok(listed.length > 50, "precache demasiado pequeno");
  for (const entry of listed) {
    const rel = entry.slice(2).split("?")[0] || "index.html";
    assert.ok(fs.existsSync(path.join(root, "app", rel)),
      "precache inexistente: " + entry);
    if (entry.includes("?v="))
      assert.ok(entry.endsWith("?v=" + version),
        "precache versao divergente: " + entry);
  }
});

await timed("update desde v8.119.0 marcador rede nao cache antiga", 1000, async () => {
  // SW novo avaliado com mocks: cache antiga tem index v8.119.0, rede
  // tem marcador novo. versao.txt e sonda index no-store tem de vir da
  // rede; navegacao normal continua cache-first offline.
  const handlers = {};
  const oldIndex = new Response("v8.119.0", { status: 200 });
  const sandbox = {
    console, URL, Response, Promise, Date, setTimeout,
    location: { origin: "https://example.test" },
    registration: { active: {} },
    skipWaiting: async () => {}, clients: { claim: async () => {} },
    addEventListener: (name, fn) => { handlers[name] = fn; },
    caches: {
      open: async () => ({ match: async () => oldIndex, put: async () => {},
        keys: async () => [], delete: async () => true }),
      match: async () => oldIndex, keys: async () => ["muse-andebol-v8.119.0"],
      delete: async () => true },
    fetch: async (req) => new Response(
      String(req.url || req).includes("versao.txt") ? version : "rede",
      { status: 200 }) };
  sandbox.self = sandbox;
  vm.runInNewContext(read("app/sw.js"), sandbox);
  const ask = async (url, cache, mode = "cors") => {
    let promised;
    handlers.fetch({ request: { url, method: "GET", cache, mode },
      respondWith: p => { promised = p; } });
    return (await promised).text(); };
  assert.equal(await ask("https://example.test/app/versao.txt", "no-store"),
    version, "marcador tem de vir da rede, nao da cache v8.119.0");
  assert.equal(await ask("https://example.test/app/index.html", "no-store"),
    "rede", "sonda index explicita tem de furar cache antiga");
  assert.equal(await ask("https://example.test/app/", "default", "navigate"),
    "v8.119.0", "navegacao normal continua cache-first offline");
});


await timed("update desde v8.121.0 recuperacao raiz e precache retry", 1000, async () => {
  const recovery = read("atualizar.html");
  for (const needle of ['fetch("app/versao.txt?hm=" + Date.now(), { cache: "no-store" })',
      "data-recovery-version", "freshRecovery", 'fetch("app/sw.js", { cache: "reload" })',,
      'register("app/sw.js"', 'scope: "app/"', "HM_SKIP_WAITING",
      "localState()", "idbReadLocal()", "emergência antiga reparada", "manualUntil", "HM_VERSION",
      "service worker activo continua anterior"])
    assert.ok(recovery.includes(needle), "recuperacao raiz sem " + needle);
  for (const forbidden of ["caches.delete", "localStorage.clear",
      "indexedDB.deleteDatabase", "serviceWorker.unregister"])
    assert.ok(!recovery.includes(forbidden), "recuperacao apaga dados: " + forbidden);
  assert.ok(read("app/js/10-main-boot.mjs").includes("manualUntil=now+600000"),
    "intencao manual tem de persistir entre reloads");
  // SW novo: um ficheiro falha uma vez (propagacao Pages) e entra no
  // retry; instalacao completa em vez de ficar na versao antiga.
  const handlers = {}; let puts = 0, failedOnce = false;
  const sandbox = {
    console, URL, Response, Promise, Date,
    setTimeout: (fn) => { fn(); return 0; },
    location: { origin: "https://example.test" },
    registration: { active: {} },
    skipWaiting: async () => {}, clients: { claim: async () => {} },
    addEventListener: (name, fn) => { handlers[name] = fn; },
    caches: {
      open: async () => ({ match: async () => null,
        put: async () => { puts++; }, keys: async () => [],
        delete: async () => true }),
      match: async () => null, keys: async () => [], delete: async () => true },
    fetch: async (req) => {
      const url = String(req && req.url || req);
      if (!failedOnce && url.includes("38-organizacao-equipas")) {
        failedOnce = true; return new Response("a propagar", { status: 404 });
      }
      return new Response("ok", { status: 200 });
    } };
  sandbox.self = sandbox;
  vm.runInNewContext(read("app/sw.js"), sandbox);
  let installed;
  handlers.install({ waitUntil: p => { installed = p; } });
  await installed;
  assert.ok(failedOnce && puts > 50,
    "precache retry tem de completar apos falha transitória: puts=" + puts);
});

await timed("update cache anterior retida nao serve index antigo", 1000, async () => {
  // 28 Dez Mac: recuperacao abriu, continuou antigo e so Esvaziar
  // caches resolveu. Causa provavel no codigo: navegacao usava
  // caches.match global e a cache anterior retida ganhava ao index
  // novo. Navegacao le so a cache propria; asset lazy exacto antigo
  // continua acessivel para pagina antiga ainda aberta.
  const handlers = {};
  const prev = version.replace(/\.(\d+)$/, (_, n) => "." + (+n - 1));
  const ownIndex = new Response(version, { status: 200 });
  const oldIndex = new Response(prev, { status: 200 });
  const oldLazy = new Response("lazy-" + prev, { status: 200 });
  const sandbox = {
    console, URL, Response, Promise, Date, setTimeout,
    location: { origin: "https://example.test" },
    registration: { active: {} }, skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (n, fn) => { handlers[n] = fn; },
    caches: {
      open: async name => ({ match: async req =>
          name.endsWith(version) && String(req.url || req).includes("index.html")
            ? ownIndex.clone() : null,
        put: async () => {}, keys: async () => [], delete: async () => true }),
      match: async req => String(req.url || req).includes("lazy")
        ? oldLazy.clone() : oldIndex.clone(),
      keys: async () => ["muse-andebol-" + prev, "muse-andebol-" + version],
      delete: async () => true },
    fetch: async () => { throw new Error("offline"); } };
  sandbox.self = sandbox;
  vm.runInNewContext(read("app/sw.js"), sandbox);
  const ask = async (url, mode = "cors") => {
    let promised;
    handlers.fetch({ request: { url, method: "GET", cache: "default", mode },
      respondWith: p => { promised = p; } });
    return (await promised).text(); };
  assert.equal(await ask("https://example.test/app/?atualizar=" + version, "navigate"),
    version, "navegacao offline usa index da cache propria, nao anterior");
  assert.equal(await ask("https://example.test/app/js/lazy.mjs?v=" + prev),
    "lazy-" + prev, "lazy exacto antigo continua para pagina antiga");
});

await timed("update aviso visivel e botao forca sem auto-reload", 1000, async () => {
  // Transicao tipo v8.126.0 -> publicada seguinte: sonda rede detecta,
  // mostra notificacao com Actualizar agora e nao instala/recarrega
  // sozinha; clique chama a forca com o alvo. Jogo activo adia.
  const next = version.replace(/\.(\d+)$/, (_, n) => "." + (+n + 1));
  const makeEl = id => ({ id, children: [], style: {}, dataset: {},
    hidden: false, disabled: false, textContent: "", className: "",
    classList: { add() {} },
    setAttribute() {}, appendChild(c) { this.children.push(c); return c; },
    insertBefore(c) { this.children.push(c); return c; } });
  const runWatcher = async active => {
    const els = { appVersion: makeEl("appVersion"),
      updateBtn: makeEl("updateBtn"), bootStatus: makeEl("bootStatus"),
      localLockOverlay: makeEl("localLockOverlay") };
    els.appVersion.textContent = "muse_andebol app \u00b7 " + version + " (JS)";
    els.bootStatus.parentNode = makeEl("main");
    const timers = [], storage = new Map();
    if (active) storage.set("muse_andebol_v2", JSON.stringify(
      { activeGame: { id: "g1", finished: false, events: [{}] } }));
    let forced = "";
    const sandbox = { console, JSON, Date, Promise, encodeURIComponent,
      navigator: { onLine: true },
      location: { pathname: "/app/", hash: "", assign() {}, replace() {} },
      localStorage: { getItem: k => storage.get(k) || null,
        setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
      sessionStorage: { removeItem() {} },
      document: { body: makeEl("body"), visibilityState: "visible",
        getElementById: id => els[id] || null,
        createElement: () => makeEl(""),
        addEventListener() {} },
      fetch: async () => new Response(next, { status: 200 }),
      setTimeout: fn => { timers.push(fn); return timers.length; } };
    sandbox.window = sandbox;
    sandbox.window.addEventListener = () => {};
    sandbox.window.__hmForceUpdate = target => { forced = target; };
    vm.runInNewContext(read("app/js/atualizar.js"), sandbox);
    for (const fn of timers.splice(0)) fn();
    await new Promise(r => setTimeout(r, 20));
    const box = els.bootStatus.parentNode.children[0];
    assert.ok(box && box.children[0].textContent.includes("Nova actualização " + next),
      "notificacao visivel da nova versao");
    assert.equal(forced, "", "detectar nao forca nem recarrega sozinho");
    const action = box.children[1];
    if (active) {
      assert.equal(action.disabled, true, "jogo activo adia actualizacao");
      assert.ok(action.textContent.includes("após o jogo"));
    } else {
      assert.equal(action.textContent, "Actualizar agora");
      action.onclick();
      assert.equal(forced, next, "clique forca a versao publicada");
      assert.ok(els.updateBtn.textContent.includes(next));
    }
  };
  await runWatcher(false);
  await runWatcher(true);
  // SW responde a propria versao: manual/recuperacao confirmam activo.
  const handlers = {}; let replied = "";
  const sandbox = { console, URL, Response, Promise, Date, setTimeout,
    location: { origin: "https://example.test" },
    registration: { active: {} }, skipWaiting: async () => {},
    clients: { claim: async () => {} },
    addEventListener: (n, fn) => { handlers[n] = fn; },
    caches: { open: async () => ({ match: async () => null, put: async () => {},
      keys: async () => [], delete: async () => true }),
      match: async () => null, keys: async () => [], delete: async () => true },
    fetch: async () => new Response("ok", { status: 200 }) };
  sandbox.self = sandbox;
  vm.runInNewContext(read("app/sw.js"), sandbox);
  handlers.message({ data: { type: "HM_VERSION" },
    ports: [{ postMessage: m => { replied = m.version; } }] });
  assert.equal(replied, version, "SW confirma a versao activa");
});

await timed("update recuperacao confirma IndexedDB stale real falha", 1000, async () => {
  // Rota desde v8.128.0 com botao bloqueado: recuperacao nova nao
  // confia so na emergencia. Stale repara e instala; jogo activo real
  // no IndexedDB, emergencia mais recente e leitura falhada adiam com
  // causa especifica, sem limpar cache/dados.
  const script = read("atualizar.html").match(/<script>([\s\S]*)<\/script>/)[1];
  class Channel {
    constructor() {
      this.port1 = { onmessage: null };
      this.port2 = { onmessage: null };
      this.port1.postMessage = m => this.port2.onmessage && this.port2.onmessage({ data: m });
      this.port2.postMessage = m => this.port1.onmessage && this.port1.onmessage({ data: m });
    }
  }
  const runRecovery = async ({ emergency, meta, games, idbFails }) => {
    const storage = new Map();
    if (emergency) storage.set("muse_andebol_v2", JSON.stringify(emergency));
    const status = { textContent: "" }, retry = { hidden: true, onclick: null };
    let replaced = "";
    const worker = { state: "activated", addEventListener() {},
      postMessage(data, ports) { ports[0].postMessage({ version }); } };
    const reg = { active: worker, waiting: null, installing: null,
      update: async () => {} };
    const indexedDB = { open() {
      const req = {};
      setTimeout(() => {
        if (idbFails) { req.error = new Error("bloqueado"); req.onerror(); return; }
        req.result = {
          objectStoreNames: { contains: () => true }, close() {},
          transaction() {
            const tx = { objectStore(name) {
              return name === "meta" ? { get: () => ({ result: meta }) }
                : { getAll: () => ({ result: games }) };
            } };
            setTimeout(() => tx.oncomplete(), 0);
            return tx;
          } };
        req.onsuccess();
      }, 0);
      return req;
    } };
    const sandbox = { console, JSON, Date, Promise, setTimeout, clearTimeout,
      encodeURIComponent, MessageChannel: Channel, indexedDB,
      document: { getElementById: id => id === "status" ? status : retry },
      localStorage: { getItem: k => storage.get(k) || null,
        setItem: (k, v) => storage.set(k, v) },
      sessionStorage: { getItem: () => null, setItem() {} },
      navigator: { serviceWorker: { register: async () => reg } },
      location: { replace: url => { replaced = url; } },
      fetch: async url => new Response(
        String(url).includes("versao.txt") ? version
        : String(url).includes("atualizar.html")
          ? `<main data-recovery-version="${version}">`
          : `VERSION = "${version}"`, { status: 200 }) };
    sandbox.window = sandbox;
    vm.runInNewContext(script, sandbox);
    await new Promise(r => setTimeout(r, 80));
    return { status: status.textContent, replaced,
      emergency: JSON.parse(storage.get("muse_andebol_v2") || "null") };
  };
  const stale = await runRecovery({
    emergency: { schema: "handball_muse_emergency", localRevision: 4,
      settings: { activeGameId: "g1", localRevision: 4 },
      activeGame: { id: "g1", finished: false } },
    meta: { localRevision: 5, activeGameId: null, deletedGames: {} },
    games: [{ id: "g1", finished: true }] });
  assert.ok(stale.replaced.includes("app/?atualizar="),
    "stale instala sem limpar cache: " + stale.status);
  assert.equal(stale.emergency.activeGame, null, "emergencia stale reparada");
  const real = await runRecovery({
    emergency: null,
    meta: { localRevision: 5, activeGameId: "g1", deletedGames: {} },
    games: [{ id: "g1", finished: false }] });
  assert.equal(real.replaced, "");
  assert.ok(real.status.includes("jogo activo por terminar no IndexedDB"), real.status);
  const newer = await runRecovery({
    emergency: { schema: "handball_muse_emergency", localRevision: 6,
      settings: { activeGameId: "g1" }, activeGame: { id: "g1", finished: false } },
    meta: { localRevision: 5, activeGameId: null, deletedGames: {} },
    games: [{ id: "g1", finished: true }] });
  assert.equal(newer.replaced, "");
  assert.ok(newer.status.includes("emergência mais recente"), newer.status);
  const failed = await runRecovery({ emergency: null, meta: null, games: [],
    idbFails: true });
  assert.equal(failed.replaced, "");
  assert.ok(failed.status.includes("não consegui confirmar a gravação local"), failed.status);
  const boot = read("app/js/10-main-boot.mjs");
  const store = read("app/js/02-store-migracao.mjs");
  assert.ok(store.includes("sem-alteracoes-indexeddb-confirmado") &&
    store.includes("retries++>=2"), "flush sem alteracoes/retry");
  assert.ok(boot.includes("emergencia-stale-reparada") &&
    !boot.includes("gravação local por confirmar ou jogo activo"),
    "causas separadas no botao");
});

ok("video YouTube por abas sem avancado e proximo passo presentes", () => {
  const tabs = read("app/js/31-video-abas-nvidia.mjs");
  for (const label of ["Vídeo", "Cortes", "Rever", "Exportar"])
    assert.ok(tabs.includes(`label: "${label}"`), "aba video em falta: " + label);
  assert.match(tabs, /Próximo passo|videoNext|nextStep/);
});

ok("metas performance tamanho dentro dos tectos", () => {
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap(e => e.name === "__pycache__" ? []
      : e.isDirectory() ? walk(path.join(dir, e.name))
      : [path.join(dir, e.name)]);
  const bytes = files => files.reduce((n, f) => n + fs.statSync(f).size, 0);
  const measured = {
    appBytes: bytes(walk(path.join(root, "app"))),
    jsBytes: bytes(walk(path.join(root, "app/js"))),
    cssBytes: fs.statSync(path.join(root, "app/css/app.css")).size,
    indexBytes: fs.statSync(path.join(root, "app/index.html")).size
  };
  for (const [key, value] of Object.entries(measured)) {
    assert.ok(value <= PERFORMANCE_TARGETS[key],
      `${key} ${value} acima da meta ${PERFORMANCE_TARGETS[key]}`);
    console.log(`meta ${key}: ${value} / ${PERFORMANCE_TARGETS[key]} bytes`);
  }
  console.log("metas aparelho a medir em Safari: segunda abertura Hoje <=" +
    PERFORMANCE_TARGETS.deviceSecondOpenHojeMs + "ms, toque <=" +
    PERFORMANCE_TARGETS.deviceTapVisibleMs + "ms, aba <=" +
    PERFORMANCE_TARGETS.deviceTabSwitchMs + "ms");
});

console.log(`verificacao ponta a ponta sintetica OK · ${version} · ${checks} verificacoes · sem rede/dados reais · Safari/iPad/Mac por provar no aparelho`);
