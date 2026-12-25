// Bloco 1 (pontos uteis Boris Cherny): verificacao ponta a ponta segura.
// Fixture 100% sintetica, sem rede, sem Drive, sem dados reais. Prova o
// caminho contratos -> fragmentos/sync simulada -> pos-jogo/video ->
// estatistica -> actualizacao/precache, com metas de performance.
// NAO prova Safari/iPad/Mac, OAuth/Picker, Drive/YouTube/MP4 reais nem
// fluidez no aparelho: isso e a passagem acumulada da skill
// .claude/skills/verificacao-ponta-a-ponta/SKILL.md.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
  updateProbeMinIntervalMs: 6 * 60 * 60 * 1000,
  secondSyncChangedFragments: 0,
  appBytes: 2_345_000, jsBytes: 2_070_000, cssBytes: 226_000, // glass premium v8.121.0
  precacheBytes: 2_320_000, indexBytes: 32_000,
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
    /syncGames\(\)\.filter\(g=>!g\.teste\)/);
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
    assert.deepEqual(assembled.games.map(g => g.id).sort(),
      ["jogo-sintetico", "jogo-teste-sintetico"]);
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
  assert.match(index, new RegExp(`id="appVersion"[^>]*>[^<]*${version.replaceAll(".", "\\.")}`));
  assert.match(boot, /appVersion.*ASSET_VERSION.*\(JS\)/s);
  for (const needle of ["600000", "1800000", "7200000", "21600000",
      "86400000", "nextProbeAt = now + 21600000"])
    assert.ok(watcher.includes(needle), "atualizar.js sem guarda " + needle);
  assert.ok(!watcher.includes("caches.delete"),
    "vigilante nao pode apagar caches em loop");
  const sw = read("app/sw.js");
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

ok("video por abas e proximo passo presentes", () => {
  const tabs = read("app/js/31-video-abas-nvidia.mjs");
  for (const label of ["Vídeo", "Cortes", "Rever", "Exportar", "Avançado"])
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
