// Arquitectura etapa 7: qualidade reproduzivel local e CI, sem dependencias
// alem de jsdom (dev). Comportamento da app nao muda: so mede e corre suites.
// Uso: node scripts/qualidade.mjs [--rapido|--completo|--so-orcamentos]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv.includes("--completo") ? "completo"
  : process.argv.includes("--so-orcamentos") ? "orcamentos" : "rapido";

// Orcamentos v8.179.0: +4 KB consciente print/PDF directo Clube/atleta/campeonato/jogo/Ao vivo
// Antes v8.177.0: +5 KB consciente print/PDF A4 dedicado
// (CSS print cartoes empilhados/quebras/rodape + botoes print
// Campeonatos/Analise video; sem dados/sync/live).
// Antes v8.176.0: +28 KB consciente cartoes analise etapa 3
// design (modulo partilhado lazy 48 comparacao Count/Share, heat map
// central modos/cobertura, fluxo degraus, eventos-evidencia, zonas;
// Relatorios/Campeonatos/Analise video, Ao vivo sem importar; CSS
// +5 KB so tokens kick*; mapa scouting morto removido; margem curta).
// Antes v8.175.0: +16 KB consciente selector jogos calendario/
// popup dia/nao-duplicacao analise video (CSS +2 KB); antes v8.173.0
// +38 KB consciente analise de video de duas
// adversarias (modulo lazy 47: criar/abrir, YouTube+controlos, ancoras
// das metades/relogio, pausar-ao-registar, terminar com cortes/
// estatisticas/tendencias/relatorio, consulta iPad; Recolha/Ao vivo,
// posjogo/cortes, tendencias e sync reutilizados, sem dados embutidos,
// sem dependencias, CSS sem subida; margem volta curta).
// Antes v8.168.0: +32 KB consciente foco posse/popup adversaria
// (posse registada inicio/fim/duracao/resultado/situacao + estatisticas
// total/media por situacao/resultado em live/terminado/equipa/perfil/
// relatorios/FAQ, sem modulo novo nem dados embutidos; margem curta).
// Antes v8.160.0: +45 KB consciente destino na baliza completo
// (picker 3x3/postes/fora + consulta heatmap partilhada por
// Ao vivo, terminado, equipa, atleta/GR, relatorios e Campeonatos,
// num so componente em 01b; sem modulo novo, sem dependencias,
// sem dados embutidos; margem volta curta).
// Antes v8.159.0: +12 KB consciente contratos efeitos Blood
// (declaracao 46 accoes + guarda runtime rollback; sem dependencias).
// Antes v8.158.0: Clubes/tombstones + adopcao descendente Mac sem
// subir tectos (helper partilhado + trim comentarios; margem JS curta).
// Antes v8.155.0: subida consciente ~90 KB sincronizacao inteligente
// por ascendencia (46/46b registos/conflitos + integracao Drive/UI;
// sem dados embutidos, margem volta curta). Antes v8.143.0: ~27 KB layout plantel/perfil
// (cards foto, KPI/radar/carga/notas; motores/dados reutilizados, sem
// modulo novo nem dados embutidos; margem volta curta). Antes v8.142.0:
// +13 KB plantel multi-escalao na equipa;
// antes v8.141.0 subida consciente de ~86 KB para Base de dados
// sob controlo de Andre (nucleo+UI lazy 44/45 fora do arranque/Ao vivo,
// registo manual/tombstones eager pequeno em 38b; margem volta curta).
// Antes v8.139.0: subida consciente de 27 KB para Campeonatos
// (modulo lazy 43 fora do arranque/Ao vivo, motores reutilizados,
// sem codigo morto novo; margem volta a ficar curta). Antes: etapa 1
// de gestao (dominio eager pequeno + UI lazy + CSS), depois da descida
// v8.133.0 apos arquivar acesso
// MP4 local/Nvidia/POC/tracking; ficam ~62-66 KB de margem, nao
// os ~330-375 KB libertados, para a margem nao voltar a evaporar.
// Crescimento acima disto
// exige decisao consciente (partir modulo/remover morto), nao passa calado.
// Render Ao vivo (200 eventos, 16+16) continua medido em teste-app.js:
// mediana <80ms JSDOM, nos <1500, escondidos <150. JSDOM nao e Safari.
const BUDGETS = {
  appBytes: 2_990_000,       // video 2 ecras/popup fixo v8.182.0 +25 KB consciente
  jsBytes: 2_695_000,        // janela destacada BroadcastChannel/storage v8.182.0
  cssBytes: 265_000,         // popup video tokens slate/amber v8.182.0
  precacheBytes: 2_980_000,  // video destacado html/js no precache v8.182.0
  indexBytes: 29_000         // arquivo Nvidia/MP4 v8.133.0
};
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.name === "__pycache__" ? [] :
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const bytes = files => files.reduce((n, f) => n + fs.statSync(f).size, 0);

function budgets() {
  const appFiles = walk(path.join(root, "app"));
  const jsFiles = walk(path.join(root, "app/js"));
  const sw = fs.readFileSync(path.join(root, "app/sw.js"), "utf8");
  const version = fs.readFileSync(path.join(root, "app/js/00b-versao.mjs"), "utf8")
    .match(/APP_VERSION="(v[^"]+)"/)[1];
  const listed = [...sw.split("];")[0].matchAll(/"(\.\/[^"]+)"/g)].map(m => m[1]);
  const unique = new Map();
  for (const entry of listed) {
    const rel = entry.slice(2).split("?")[0] || "index.html";
    const file = path.join(root, "app", rel);
    if (!fs.existsSync(file)) throw new Error("precache aponta para ficheiro inexistente: " + entry);
    if (entry.includes("?v=") && !entry.endsWith("?v=" + version))
      throw new Error("precache com versao divergente: " + entry);
    unique.set(rel, fs.statSync(file).size);
  }
  const measured = {
    appBytes: bytes(appFiles), jsBytes: bytes(jsFiles),
    cssBytes: fs.statSync(path.join(root, "app/css/app.css")).size,
    precacheBytes: [...unique.values()].reduce((a, b) => a + b, 0),
    indexBytes: fs.statSync(path.join(root, "app/index.html")).size
  };
  for (const [key, max] of Object.entries(BUDGETS)) {
    console.log(`orcamento ${key}: ${measured[key]} / ${max} bytes`);
    if (measured[key] > max)
      throw new Error(`${key} ${measured[key]} acima do orcamento ${max}`);
  }
  // CI/testes portateis: nenhum teste pode depender do caminho desta maquina.
  for (const name of ["teste-app.js", "teste-drive.js", "teste-fragmentos.js"]) {
    const text = fs.readFileSync(path.join(root, name), "utf8");
    if (text.includes("/home/hatch") || text.includes(".testdeps"))
      throw new Error(name + " com caminho local fixo; usar loadJsdom() do harness");
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  if (!pkg.devDependencies?.jsdom || !pkg.devDependencies?.typescript || !pkg.scripts?.qualidade || !pkg.scripts?.tipos)
    throw new Error("package.json sem jsdom/scripts de qualidade");
  const workflow = fs.readFileSync(path.join(root, ".github/workflows/verificar.yml"), "utf8");
  for (const needle of ["actions/checkout", "actions/setup-node", "npm install", "qualidade.mjs --completo"])
    if (!workflow.includes(needle)) throw new Error("workflow CI sem: " + needle);
  console.log(`orcamentos OK · ${version} · precache ${unique.size} ficheiros unicos`);
}

const SUITES = {
  rapido: [
    ["verificar", "scripts/verificar.mjs", 60_000],
    ["movimento-d3motion", "scripts/teste-movimento.mjs", 60_000],
    ["tipos-jsdoc", "scripts/tipos.mjs", 120_000],
    ["contratos", "teste-contratos.mjs", 60_000],
    ["nucleo-puro", "teste-nucleo-puro.mjs", 60_000],
    ["sync-inteligente", "teste-sync-inteligente.mjs", 60_000],
    ["propriedades-sync", "teste-propriedades-sync.mjs", 120_000],
    ["core", "teste-core.mjs", 180_000],
    ["ponta-a-ponta", "scripts/verificacao-ponta-a-ponta.mjs", 60_000]
  ],
  completo: [
    ["verificar", "scripts/verificar.mjs", 60_000],
    ["movimento-d3motion", "scripts/teste-movimento.mjs", 60_000],
    ["tipos-jsdoc", "scripts/tipos.mjs", 120_000],
    ["contratos", "teste-contratos.mjs", 60_000],
    ["nucleo-puro", "teste-nucleo-puro.mjs", 60_000],
    ["core", "teste-core.mjs", 180_000],
    ["render-app", "teste-app.js", 240_000],
    ["sync-inteligente", "teste-sync-inteligente.mjs", 60_000],
    ["propriedades-sync", "teste-propriedades-sync.mjs", 120_000],
    ["sync-fragmentos", "teste-fragmentos.js", 240_000],
    ["sync-drive", "teste-drive.js", 240_000],
    ["ponta-a-ponta", "scripts/verificacao-ponta-a-ponta.mjs", 60_000],
    ["manutencao-semanal", "scripts/manutencao-semanal.mjs", 120_000]
  ]
};

budgets();
if (mode !== "orcamentos") {
  for (const [name, file, timeout] of SUITES[mode]) {
    const started = Date.now();
    console.log(`\n== ${name}: node ${file}`);
    const run = spawnSync(process.execPath, [file], {
      cwd: root, stdio: "inherit", timeout,
      env: { ...process.env, HM_TEST_TIMEOUT_MS: String(timeout) }
    });
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    if (run.error?.code === "ETIMEDOUT")
      throw new Error(`${name} excedeu timeout ${timeout}ms`);
    if (run.status !== 0) throw new Error(`${name} falhou (exit ${run.status}, ${secs}s)`);
    console.log(`== ${name} OK em ${secs}s`);
  }
}
console.log(`\nqualidade ${mode} OK`);
