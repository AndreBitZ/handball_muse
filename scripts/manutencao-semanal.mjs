// Bloco 3 (pontos uteis Boris Cherny): manutencao semanal segura.
// Codigo morto, fuzz deterministico, testes instaveis, bundle, docs,
// revisao automatica e metas de optimizacao. So le e mede: nunca apaga
// codigo, nunca publica, nunca toca em dados reais/rede.
// Uso: node scripts/manutencao-semanal.mjs [--fuzz N] [--instaveis]
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { HandballContracts as C } from "../app/js/00-contratos-dados.mjs";
import { xgOf, pointsOf, RESULTS, SITUACOES } from "../app/js/01a-nucleo-estatistico.mjs";
import { buildFragments, buildManifest, diffFragments, canonicalJson }
  from "../app/js/13-fragmentos-drive.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const version = read("app/js/00b-versao.mjs").match(/APP_VERSION="(v[^"]+)"/)[1];
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.name === "__pycache__" || e.name === "node_modules" ? [] :
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const rel = f => path.relative(root, f);

// Metas de optimizacao: falhar meta = optimizar medido antes/depois,
// nunca baixar a meta nem publicar alteracao arriscada sem prova.
export const OPTIMIZATION_TARGETS = Object.freeze({
  appBytes: 2_778_000, jsBytes: 2_497_000, cssBytes: 245_000, // destino baliza v8.160.0 +45 KB consciente (componente partilhado 6 vistas)
  precacheBytes: 2_767_000, indexBytes: 29_000,
  maxModuleBytes: 60_000,       // nenhum modulo acima disto
  jsHeadroomMinBytes: 0,        // margem reportada; crescer exige remover
  ciCompleteP90Minutes: 5,      // qualidade completa em CI
  localQuickSeconds: 60,        // suite rapida local
  fuzzIterations: 2000, fuzzSeed: 20261224,
  flakyRepeats: 3,              // repeticoes p/ detectar instabilidade
  secondSyncChangedFragments: 0
});

let checks = 0;
const ok = (name, detail = "") => {
  checks++; console.log(`ok - ${name}${detail ? " · " + detail : ""}`);
};

// 1) Bundle e optimizacao -------------------------------------------------
{
  const appFiles = walk(path.join(root, "app"));
  const jsFiles = walk(path.join(root, "app/js"));
  const bytes = files => files.reduce((n, f) => n + fs.statSync(f).size, 0);
  const sw = read("app/sw.js");
  const listed = [...sw.split("];")[0].matchAll(/"(\.\/[^"]+)"/g)].map(m => m[1]);
  const unique = new Map();
  for (const entry of listed) {
    const name = entry.slice(2).split("?")[0] || "index.html";
    unique.set(name, fs.statSync(path.join(root, "app", name)).size);
  }
  const measured = {
    appBytes: bytes(appFiles), jsBytes: bytes(jsFiles),
    cssBytes: fs.statSync(path.join(root, "app/css/app.css")).size,
    precacheBytes: [...unique.values()].reduce((a, b) => a + b, 0),
    indexBytes: fs.statSync(path.join(root, "app/index.html")).size
  };
  for (const key of ["appBytes", "jsBytes", "cssBytes", "precacheBytes", "indexBytes"]) {
    const max = OPTIMIZATION_TARGETS[key];
    console.log(`bundle ${key}: ${measured[key]} / ${max} bytes ` +
      `(margem ${max - measured[key]})`);
    assert.ok(measured[key] <= max, `${key} acima da meta de optimizacao`);
  }
  const largest = jsFiles.map(f => [rel(f), fs.statSync(f).size])
    .sort((a, b) => b[1] - a[1]).slice(0, 5);
  for (const [name, size] of largest) {
    console.log(`modulo grande: ${name} ${size} bytes`);
    assert.ok(size <= OPTIMIZATION_TARGETS.maxModuleBytes,
      `${name} acima de ${OPTIMIZATION_TARGETS.maxModuleBytes} bytes`);
  }
  ok("bundle dentro das metas", `${version} · precache ${unique.size} ficheiros`);
}

// 2) Codigo morto: candidatos reportados, nunca apagados aqui ------------
{
  const appJs = walk(path.join(root, "app/js")).filter(f => /\.m?js$/.test(f));
  const corpus = new Map();
  for (const f of [...appJs, ...walk(path.join(root, "scripts")),
      ...fs.readdirSync(root).filter(n => /^teste-.*\.(js|mjs)$/.test(n))
        .map(n => path.join(root, n)),
      path.join(root, "app/index.html")])
    corpus.set(f, fs.readFileSync(f, "utf8"));
  const deadExports = [];
  for (const file of appJs) {
    const text = corpus.get(file);
    const names = new Set();
    for (const m of text.matchAll(/export\s+(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g))
      names.add(m[1]);
    for (const m of text.matchAll(/export\s*\{([^}]+)\}/g))
      for (const part of m[1].split(","))
        names.add(part.trim().split(/\s+as\s+/).pop());
    for (const name of names) {
      if (!name || name === "api" || name.startsWith("Handball")) continue;
      const word = new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`, "g");
      const usedOutside = [...corpus].some(([f, t]) => f !== file && word.test(t));
      // Usado dentro do proprio modulo nao e codigo morto: no maximo o
      // export e desnecessario. Candidato a morto = sem uso nenhum.
      const usedInside = (text.match(word) || []).length > 1;
      if (!usedOutside && !usedInside) deadExports.push(`${rel(file)}:${name}`);
    }
  }
  console.log(`codigo morto candidato (exports sem referencia externa): ` +
    `${deadExports.length} — rever a mao, registo dinamico pode usar`);
  for (const item of deadExports.slice(0, 20)) console.log("  candidato: " + item);
  const css = read("app/css/app.css");
  const markup = [...corpus.values()].join("\n");
  const classes = [...new Set([...css.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m => m[1]))];
  // Classes geradas por sufixo dinamico (relTone-${tom}) contam como usadas.
  const deadClasses = classes.filter(c => !markup.includes(c) &&
    !(c.includes("-") && markup.includes(c.slice(0, c.lastIndexOf("-") + 1) + "${")));
  console.log(`classes CSS sem referencia em JS/HTML: ${deadClasses.length}` +
    (deadClasses.length ? " — " + deadClasses.slice(0, 20).join(", ") : ""));
  ok("codigo morto reportado sem apagar nada",
    `${deadExports.length} exports · ${deadClasses.length} classes CSS`);
}

// 3) Fuzz deterministico de contratos/nucleo/fragmentos ------------------
{
  const arg = process.argv.indexOf("--fuzz");
  const iterations = arg >= 0 ? Number(process.argv[arg + 1]) || 0
    : OPTIMIZATION_TARGETS.fuzzIterations;
  let state = OPTIMIZATION_TARGETS.fuzzSeed >>> 0;
  const rand = () => { // mulberry32: mesma seed, mesmo fuzz, reproduzivel
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = list => list[Math.floor(rand() * list.length)];
  const junk = depth => {
    const kinds = depth > 2 ? 6 : 9;
    switch (Math.floor(rand() * kinds)) {
      case 0: return null;
      case 1: return rand() < 0.5;
      case 2: return (rand() - 0.5) * 1e6;
      case 3: return pick(["", "Golo", "MinhaEquipa", "x".repeat(50),
        "2026-12-24", "Igualdade", "Penetração", "Centro", "<script>"]);
      case 4: return [junk(depth + 1), junk(depth + 1)];
      case 5: return undefined;
      default: {
        const obj = {};
        for (const key of ["id", "t", "parte", "equipa", "numero", "resultado",
            "tipo", "zona", "situacao", "games", "events", "finished"])
          if (rand() < 0.4) obj[key] = junk(depth + 1);
        return obj;
      }
    }
  };
  const validators = [C.validateEvent, C.validateGame, C.validateAthlete,
    C.validateTraining, C.validateStore, C.validateStoreMutation,
    C.validateSyncManifest, C.validateSyncFragment,
    C.validatePostgameMetadata, C.validateDatabaseEnvelope];
  let rejected = 0;
  for (let i = 0; i < iterations; i++) {
    const value = junk(0);
    for (const validate of validators) {
      const result = validate(structuredClone(value)); // nunca pode lancar
      assert.equal(typeof result?.ok, "boolean",
        "validador sem {ok:boolean} no fuzz iteracao " + i);
      if (!result.ok) rejected++;
    }
    const ev = { resultado: pick(RESULTS), tipo: pick(["Penetração", "9m",
        "Ponta", "Pivot", "CA1", "7m", "BA", "6m"]),
      zona: pick(["Esq", "Centro", "Dir"]), situacao: pick(SITUACOES),
      equipa: "MinhaEquipa", t: Math.floor(rand() * 3600) };
    const xg = xgOf(ev);
    assert.ok(xg === null || (xg > 0 && xg <= 1), "xG fora de 0-1 no fuzz");
    assert.ok(Number.isFinite(pointsOf(ev, Math.floor(rand() * 3))),
      "pontos nao finitos no fuzz");
    const roundtrip = JSON.parse(canonicalJson({ b: i, a: [ev.resultado, xg] }));
    assert.equal(roundtrip.b, i);
  }
  // Fragmentos: store sintetica aleatoria, segunda sync escreve 0.
  for (let i = 0; i < 25; i++) {
    const games = Array.from({ length: 1 + Math.floor(rand() * 4) }, (_, g) => ({
      id: `fuzz-${i}-${g}`, name: "Equipa A x Equipa B", date: "2026-12-24",
      season: "2026-27", escalao: "Sénior Feminino", teamName: "Equipa A",
      oppName: "Equipa B", competition: "Sintetica", jornada: "J01",
      finished: true, part: 2, clockElapsed: 3600, clockStart: null,
      createdAt: "2026-12-24T10:00:00.000Z",
      updatedAt: "2026-12-24T12:00:00.000Z",
      rosters: { MinhaEquipa: [[7, "Atleta A"]], "Adversário": [[9, "Atleta B"]] },
      events: Array.from({ length: Math.floor(rand() * 20) }, (_, e) => ({
        id: `e-${g}-${e}`, t: Math.floor(rand() * 3600), parte: 1,
        equipa: "MinhaEquipa", numero: 7, jogadora: "Atleta A",
        resultado: pick(RESULTS), tipo: "Penetração", zona: "Centro",
        situacao: pick(SITUACOES) }))
    }));
    const store = { games, current: games[0].id, minhaEquipa: "Equipa A",
      equipas: [], atletas: {}, treinos: [], fap: null, posjogo: {},
      deletedGames: {}, deletedTreinos: {}, deletedAtletas: {} };
    const first = await buildFragments(structuredClone(store), 1);
    const manifest = await buildManifest(first.fragments, 1, null,
      "2026-12-24T12:00:00.000Z",
      { deviceId: "fuzz", deviceName: "Fuzz", role: "live", appVersion: version });
    const second = await buildFragments(structuredClone(store), 2);
    assert.equal(diffFragments(second.fragments, manifest).changed.length,
      OPTIMIZATION_TARGETS.secondSyncChangedFragments,
      "segunda sync fuzz escreveu fragmentos");
  }
  ok("fuzz deterministico sem lancamentos",
    `${iterations} iteracoes seed ${OPTIMIZATION_TARGETS.fuzzSeed} · ` +
    `${rejected} rejeicoes de contrato · fragmentos idempotentes`);
}

// 4) Revisao automatica estatica ------------------------------------------
{
  const appText = walk(path.join(root, "app"))
    .filter(f => /\.(m?js|html|css)$/.test(f))
    .map(f => [rel(f), fs.readFileSync(f, "utf8")]);
  const hard = [
    [/\beval\s*\(/, "eval"],
    [/new Function\s*\(/, "new Function"],
    [/nvapi-[A-Za-z0-9]/, "chave Nvidia no codigo"],
    [/AIza[0-9A-Za-z_-]{10,}/, "chave Google no codigo"],
    [/BEGIN (RSA |EC )?PRIVATE KEY/, "chave privada no codigo"]
  ];
  for (const [pattern, label] of hard)
    for (const [name, text] of appText)
      assert.ok(!pattern.test(text), `revisao automatica: ${label} em ${name}`);
  const count = pattern => appText.reduce((n, [, t]) =>
    n + (t.match(pattern) || []).length, 0);
  console.log(`revisao: console.log=${count(/console\.log/g)} ` +
    `TODO/FIXME=${count(/TODO|FIXME/g)} innerHTML=${count(/innerHTML/g)} ` +
    `(reportado, nao falha: uso legitimo existe e e revisto a mao)`);
  ok("revisao automatica sem eval/segredos no codigo servido");
}

// 5) Docs frescos ----------------------------------------------------------
{
  const required = ["docs/PRODUCT.md", "docs/DESIGN.md", "docs/SECURITY.md",
    "docs/verificacao-ponta-a-ponta.md", "docs/manutencao-semanal.md",
    "docs/modulos.md", "README.md"];
  for (const doc of required)
    assert.ok(fs.existsSync(path.join(root, doc)), "doc em falta: " + doc);
  const readme = read("README.md");
  for (const doc of required.filter(d => d.startsWith("docs/")))
    assert.ok(readme.includes(doc), "README sem ligacao para " + doc);
  const stale = required.filter(doc => {
    const found = read(doc).match(/v8\.\d+\.\d+/g) || [];
    return found.some(v => v !== version);
  });
  console.log("docs com versao antiga citada (rever): " +
    (stale.length ? stale.join(", ") : "nenhum"));
  ok("docs obrigatorios presentes e ligados no README");
}

// 6) Testes instaveis (so com --instaveis; semanal/CI agendado) -----------
if (process.argv.includes("--instaveis")) {
  const suites = ["teste-contratos.mjs", "teste-nucleo-puro.mjs",
    "scripts/verificacao-ponta-a-ponta.mjs"];
  for (const suite of suites) {
    const runs = [];
    for (let i = 0; i < OPTIMIZATION_TARGETS.flakyRepeats; i++) {
      const started = Date.now();
      const run = spawnSync(process.execPath, [suite],
        { cwd: root, stdio: "pipe", timeout: 120_000 });
      runs.push({ status: run.status, ms: Date.now() - started });
    }
    const statuses = new Set(runs.map(r => r.status));
    console.log(`instavel? ${suite}: ` +
      runs.map(r => `${r.status}/${r.ms}ms`).join(" "));
    assert.equal(statuses.size, 1, `${suite} instavel: resultados divergem`);
    assert.equal(runs[0].status, 0, `${suite} falha de forma consistente`);
  }
  ok("testes repetidos sem instabilidade",
    `${OPTIMIZATION_TARGETS.flakyRepeats}x contratos/nucleo/ponta-a-ponta`);
}

console.log(`manutencao semanal OK · ${version} · ${checks} verificacoes · ` +
  "sem apagar/publicar nada · aparelho/CI remoto por provar");
