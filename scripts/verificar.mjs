// Verificação leve sem dependências: sintaxe, versão única, padrões
// innerHTML perigosos conhecidos e tecto de crescimento dos módulos.
// Não substitui testes core/app nem prova no aparelho.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const jsFiles = [...walk(path.join(root, "app/js")), path.join(root, "app/sw.js"),
  path.join(root, "teste-core.mjs"), path.join(root, "teste-app.js"),
  path.join(root, "teste-drive.js"), path.join(root, "teste-fragmentos.js"), path.join(root, "teste-nucleo-puro.mjs"), path.join(root, "teste-contratos.mjs"),
  path.join(root, "teste-propriedades-sync.mjs"),
  path.join(root, "teste-harness.js"), path.join(root, "scripts/verificar.mjs"),
  path.join(root, "scripts/qualidade.mjs"),
  path.join(root, "scripts/verificacao-ponta-a-ponta.mjs")];
for (const file of jsFiles) execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });

const versionSource = fs.readFileSync(path.join(root, "app/js/00b-versao.mjs"), "utf8");
const version = versionSource.match(/APP_VERSION="(v[^"]+)"/)?.[1];
if (!version) throw new Error("APP_VERSION não encontrada");
const versionFiles = [...jsFiles, path.join(root, "app/index.html"),
  path.join(root, "teste-app.js"), path.join(root, "teste-drive.js"),
  path.join(root, "teste-fragmentos.js")];
for (const file of versionFiles) {
  const text = fs.readFileSync(file, "utf8");
  const found = [...text.matchAll(/(?:\?v=|(?:APP_VERSION|ASSET_VERSION|VERSION)\s*=\s*\"|id="appVersion"[^>]*>[^<]*?)(v8\.\d+\.\d+)/g)].map(m => m[1]);
  const stale = [...new Set(found.filter(v => v !== version))];
  if (stale.length) throw new Error(`${path.relative(root, file)} tem versão antiga ${stale.join(",")} (actual ${version})`);
}

const forbidden = [
  /innerHTML\s*=\s*['"][^'"]*['"]\s*\+\s*(mensagem|texto)\b/,
  /innerHTML\s*=\s*`[^`]*\$\{(mensagem|texto)\}/,
  /\beval\s*\(/,
  /new Function\s*\(/
];
for (const file of walk(path.join(root, "app/js"))) {
  const text = fs.readFileSync(file, "utf8");
  for (const pattern of forbidden)
    if (pattern.test(text)) throw new Error(`Padrão proibido ${pattern} em ${path.relative(root, file)}`);
}

// Etapa 4 + bloco C: nenhum modulo acima de 60 KB, sem excepcao para
// pos-jogo. 22a-22d e 09j/09k sao os submodulos; entradas so registam.
for (const file of walk(path.join(root, "app/js"))) {
  const name = path.basename(file);
  if (name === "atualizar.js") continue;
  const size = fs.statSync(file).size;
  if (size > 60000) throw new Error(`${name} tem ${size} bytes, acima do tecto 60000; partir por dominio`);
}
// Arquitectura etapa 2: fronteira do núcleo puro. Estatística/xG/rating,
// posses, agregados e Plus/Minus não podem voltar a importar interface,
// contexto global, DOM, storage ou rede. A apresentação importa o núcleo;
// nunca o contrário.
const pureFiles = ["00b-versao.mjs", "00c-estado-central.mjs", "01a-nucleo-estatistico.mjs",
  "12-etapa4-posses.mjs", "14-fase4-core.mjs", "19-plus-minus.mjs"];
const pureForbidden = /\b(document|localStorage|sessionStorage|navigator|caches)\b|fetch\s*\(|01-utils-xg|contexto\.mjs/;
for (const name of pureFiles) {
  const text = fs.readFileSync(path.join(root, "app/js", name), "utf8");
  if (pureForbidden.test(text))
    throw new Error(`${name} atravessou a fronteira do núcleo puro`);
}

// Arquitectura etapa 3: estado central e a fonte unica; navegacao e
// render passam por accoes nomeadas/scheduler, nao por escrita directa
// da aba nem desenho de vistas escondidas no setTab.
{
  const contexto = fs.readFileSync(path.join(root, "app/js/contexto.mjs"), "utf8");
  const abas = fs.readFileSync(path.join(root, "app/js/08g-navegacao.mjs"), "utf8");
  const live = fs.readFileSync(path.join(root, "app/js/06g-live-render.mjs"), "utf8");
  if (!contexto.includes("createCentralState") || !contexto.includes("createRenderScheduler") ||
      !contexto.includes("centralAccessor"))
    throw new Error("contexto.mjs sem estado central/scheduler da etapa 3");
  if (!abas.includes("TAB_CHANGED") || !abas.includes("ctx.requestRender(tab)") ||
      !abas.includes("flushVisibleRender"))
    throw new Error("08b sem accao de navegacao/render visivel da etapa 3");
  if (!live.includes("LIVE_VIEW_CHANGED") || !live.includes('ctx.requestRender("live")'))
    throw new Error("06b sem accao live-view/render visivel da etapa 3");
}

// Arquitectura etapa 4: dominios Ao vivo/Equipas/Perfil/Video/Drive/
// Definicoes, registo congelado por dominio e entradas historicas pequenas.
{
  const contexto = fs.readFileSync(path.join(root, "app/js/contexto.mjs"), "utf8");
  if (contexto.includes("Object.assign(ctx, api)") ||
      !contexto.includes("ctx.domains[dom][name] = frozen") ||
      !contexto.includes('"ao-vivo": {}'))
    throw new Error("contexto.mjs sem registo por dominio da etapa 4");
  const entries = ["04-jogos-equipas-perfis.mjs","06b-live-leitura.mjs","07-export-drive-config.mjs",
    "08-tabs-consulta.mjs","08b-consulta-abas.mjs","09b-drive-merge-sync.mjs",
    "09-drive.mjs","22-posjogo-sync.mjs"];
  for (const name of entries) {
    const size = fs.statSync(path.join(root, "app/js", name)).size;
    if (size > 6000) throw new Error(`${name} deixou de ser entrada pequena (${size} bytes)`);
    const text = fs.readFileSync(path.join(root, "app/js", name), "utf8");
    if (name !== "22-posjogo-sync.mjs" && !text.includes("registerEntry("))
      throw new Error(`${name} sem registerEntry do bloco C`);
  }
  if (fs.statSync(path.join(root, "app/js/contexto.mjs")).size > 16000)
    throw new Error("contexto.mjs voltou a crescer acima de 16000 bytes (bloco C)");
  if (!contexto.includes("registerEntry") || contexto.includes("function ensureLazy") ||
      contexto.includes("function captureFormState") || contexto.includes("function normalizeEscalao"))
    throw new Error("contexto.mjs sem reducao bloco C (ecra/lazy fora, registerEntry dentro)");
  const sw = fs.readFileSync(path.join(root, "app/sw.js"), "utf8");
  const main = fs.readFileSync(path.join(root, "app/js/main.mjs"), "utf8");
  for (const name of ["04b-perfil-atleta.mjs","06g-live-render.mjs","07i-video-revisao-bind.mjs",
      "08c-definicoes.mjs","09h-drive-sync.mjs","00f-ecra-escalao.mjs",
      "00g-carregamento-lazy.mjs","09j-drive-ui-restauro.mjs",
      "09k-drive-ligacao-ficheiros.mjs","22a-posjogo-base.mjs",
      "22b-posjogo-analise.mjs","22c-posjogo-metadados.mjs",
      "22d-posjogo-ambito.mjs"]) {
    if (!sw.includes(name) || !main.includes(name))
      throw new Error(`${name} fora do precache/EAGER da etapa 4`);
  }
}

// Arquitectura etapa 5: componentes hm-* reutilizaveis, tokens
// semanticos/cor/espaco, dialogo opaco e CSS morto fora. O tecto trava
// regressao para o tamanho historico sem fingir que CSS acabou.
{
  const css = fs.readFileSync(path.join(root, "app/css/app.css"), "utf8");
  const cssBytes = Buffer.byteLength(css);
  // v8.160.0: +7 KB destino na baliza (picker/consulta partilhada).
  // v8.168.0: +2 KB consciente faixa posse/popup opaco adversaria.
  // v8.176.0: +5 KB consciente classes kick* cartoes analise etapa3,
  // v8.179.0: +4 KB consciente print/PDF A4 dedicado (cartoes
  // empilhados, quebras, rodape/paginas, sem controlos).
  // so tokens semanticos (ratchet hex nao sobe).
  // v8.183.0: +1 KB consciente D3motion (tokens movimento, assinaturas
  // troca, dialogo/popup estatico Ao vivo; sem paleta/hex novo).
  if (cssBytes > 264000)
    throw new Error(`app.css tem ${cssBytes} bytes, acima do tecto 264000 (D3motion v8.183.0); remover CSS morto/duplicado`);
  for (const needle of ["Redesign etapa 5: auditoria visual","--hm-primary-fill:#12647c",".perfilOverlay{z-index:1200}","width:44px;min-height:44px"])
    if (!css.includes(needle)) throw new Error(`redesign etapa5 em falta: ${needle}`);
  for (const token of ["--hm-color-surface:var(--hm-surface)",
      "--hm-color-primary:var(--hm-primary)", "--hm-space-4:16px",
      "--hm-control-min:44px", "--hm-control-lg:52px",
      "--hm-dialog-backdrop:rgba(2,6,23,.78)", "--hm-map-max:520px"])
    if (!css.includes(token)) throw new Error(`token etapa5 em falta: ${token}`);
  for (const selector of [".hm-btn", ".hm-btn-primary", ".hm-card",
      ".hm-tabs", ".hm-tab", ".hm-tab-panel", ".hm-chip", ".hm-map",
      ".hm-dialog-overlay", ".hm-dialog-card", ".hm-toast"])
    if (!css.includes(selector)) throw new Error(`componente CSS em falta: ${selector}`);
  for (const dead of [".teamBtn", ".fotoMini", ".relTopo", ".relScore",
      ".videoSteps", ".videoAdvanced", ".liveTopSide", ".liveReadingCol",
      ".tcZoneLayout", ".tcCourtCard", ".tcDimGrid", ".tcPartsGrid",
      ".tcGkLayout", ".tcGkRing", ".zoneLabel"])
    if (css.includes(dead)) throw new Error(`CSS morto voltou: ${dead}`);
  const defined = new Set([...css.matchAll(/(--hm-[\w-]+)\s*:/g)].map(m => m[1]));
  const usedNoFallback = new Set([...css.matchAll(/var\((--hm-[\w-]+)\)/g)].map(m => m[1]));
  const undefinedVars = [...usedNoFallback].filter(name => !defined.has(name));
  if (undefinedVars.length)
    throw new Error(`variaveis CSS sem definicao: ${undefinedVars.join(",")}`);
  const ui = fs.readFileSync(path.join(root, "app/js/00d-componentes-ui.mjs"), "utf8");
  if (/\b(document|localStorage|fetch)\b|contexto\.mjs|01a-nucleo/.test(
      ui.replace(/mountConfirmDialog[\s\S]*$/, "")))
    throw new Error("componentes de string atravessaram fronteira de apresentacao");
  for (const [file, needle] of [
      ["app/js/main.mjs", "00d-componentes-ui.mjs"],
      ["app/sw.js", "00d-componentes-ui.mjs"],
      ["app/js/01-utils-xg.mjs", "mountConfirmDialog"],
      ["app/js/01b-campo-oficial.mjs", "uiMapShell"],
      ["app/js/31-video-abas-nvidia.mjs", "uiTabs"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem componente etapa5 ${needle}`);
  }
}

// Arquitectura etapa 6: adaptadores Drive/FAP/YouTube isolados; Nvidia arquivada fora do acesso.
// Endpoints, hosts, scripts externos e formatos de URL de fornecedor so
// vivem em 00e-adaptadores.mjs; o resto pede operacoes ao adaptador.
// CSP (index.html) e service worker sao fronteiras de
// plataforma nomeadas, nao modulos da app.
{
  const adapter = fs.readFileSync(path.join(root, "app/js/00e-adaptadores.mjs"), "utf8");
  for (const needle of ["CloudFilesAdapter", "OfficialDataAdapter", "HostedVideoAdapter",
      "HandballAdapters"])
    if (!adapter.includes(needle)) throw new Error(`adaptador em falta: ${needle}`);
  if (/\b(document|localStorage|sessionStorage|navigator|caches)\b|contexto\.mjs/.test(adapter))
    throw new Error("00e-adaptadores atravessou fronteira (DOM/storage/contexto)");
  const providerLiteral = /googleapis\.com\/(drive|upload|auth)|accounts\.google\.com|apis\.google\.com|127\.0\.0\.1:8765|localhost:8765|youtube\.com\/watch|youtube-nocookie|drive\.google\.com|docs\.google\.com|(^|[^a-z])fpa\.pt|application\/vnd\.google-apps|apps\.googleusercontent\.com|\bgoogle\.(accounts|picker)\b|\bgapi\b/;
  const providerFunction = /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|export\s+const\s+([A-Z][A-Z0-9_]*)\b/g;
  for (const file of walk(path.join(root, "app/js"))) {
    if (path.basename(file) === "00e-adaptadores.mjs") continue;
    const text = fs.readFileSync(file, "utf8");
    if (providerLiteral.test(text))
      throw new Error(`${path.relative(root, file)} conhece endpoint/host/protocolo de fornecedor fora do adaptador blocoE`);
    for (const m of text.matchAll(providerFunction)) {
      const name = m[1] || m[2] || m[3] || "";
      if (/google|drive|youtube|nvidia|fap/i.test(name))
        throw new Error(`${path.relative(root, file)} expoe funcao de fornecedor ${name} fora do adaptador blocoE`);
    }
  }
  for (const needle of ["cloud: CloudFilesAdapter", "official: OfficialDataAdapter",
      "hostedVideo: HostedVideoAdapter",
      "validateCollection", "createTokenClient", "isPlayerOrigin"])
    if (!adapter.includes(needle)) throw new Error(`adaptador blocoE sem ${needle}`);
  for (const [file, needle] of [
      ["app/js/main.mjs", "00e-adaptadores.mjs"],
      ["app/sw.js", "00e-adaptadores.mjs"],
      ["app/js/09k-drive-ligacao-ficheiros.mjs", "CloudFilesAdapter"],
      ["app/js/01-utils-xg.mjs", "OfficialDataAdapter"],
      ["app/js/22a-posjogo-base.mjs", "HostedVideoAdapter"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem adaptador etapa6 ${needle}`);
  }
}



// Video avancado arquivado 28 Dez 2026: so YouTube no acesso activo.
// Metadados antigos continuam normalizados/sincronizados, mas modulos,
// precache e entradas Avancado/MP4/Nvidia/POC/tracking nao voltam.
{
  const archived = ["07e-video-analise-local.mjs","07f-video-nvidia.mjs",
    "07g-video-tracking.mjs","09c-nvidia-definicoes.mjs",
    "15-fase5-core.mjs","15b-fase5-ui.mjs","28-analise-local-mp4.mjs",
    "29-poc-nvidia.mjs","30-tracking-poc.mjs"];
  for (const name of archived) {
    if (fs.existsSync(path.join(root, "app/js", name)))
      throw new Error(name + " voltou a app activa; acesso avancado arquivado");
    if (!fs.existsSync(path.join(root,
      "arquivo/video-avancado-2026-12-28/app-js", name)))
      throw new Error(name + " em falta no arquivo video avancado");
  }
  if (fs.existsSync(path.join(root, "app/nvidia-local.py")))
    throw new Error("ajudante Nvidia voltou a app activa");
  const active = [path.join(root, "app/index.html"), path.join(root, "app/sw.js"),
    ...walk(path.join(root, "app/js"))].map(f => fs.readFileSync(f, "utf8")).join("\n");
  for (const needle of ["nvidiaSettingsCard",'id="nvidiaApiKey"',"nvidiaBridgeBtn",
      "videoLocalFile","localVideoPlayer","data-local-clip",
      "clipExportIndividualBtn","clipExportTrainingBtn","fase5File",
      'label: "Avançado"',"AiHelperAdapter","127.0.0.1:8765"])
    if (active.includes(needle))
      throw new Error("acesso video avancado voltou: " + needle);
  const tabs = fs.readFileSync(path.join(root,
    "app/js/31-video-abas-nvidia.mjs"), "utf8");
  for (const label of ["Vídeo","Cortes","Rever","Exportar"])
    if (!tabs.includes(`label: "${label}"`))
      throw new Error("aba YouTube em falta: " + label);
  const archive = fs.readFileSync(path.join(root,
    "arquivo/video-avancado-2026-12-28/README.md"), "utf8");
  if (!archive.includes("só com YouTube") ||
      !archive.includes("sem apagar dados"))
    throw new Error("arquivo video avancado sem decisao registada");
}

// Arquitectura etapa A: mutacoes internas eventos/planteis/campo/minutos
// por accoes centrais transaccionais com contratos em tempo real.
{
  const central = fs.readFileSync(path.join(root, "app/js/00c-estado-central.mjs"), "utf8");
  const contexto = fs.readFileSync(path.join(root, "app/js/contexto.mjs"), "utf8");
  const contratos = fs.readFileSync(path.join(root, "app/js/00-contratos-dados.mjs"), "utf8");
  for (const needle of ["EVENT_ADDED", "EVENT_UPDATED", "EVENT_REMOVED",
      "ROSTER_REPLACED", "COURT_CHANGED", "MINUTES_TICKED",
      "LINEUP_STINTS_CHANGED", "lastMutation"])
    if (!central.includes(needle)) throw new Error(`estado central etapaA sem ${needle}`);
  for (const needle of ["mutateGame", "validateGameMutation", "validateCourtState",
      "Object.assign(game, snapshot)"])
    if (!contexto.includes(needle)) throw new Error(`contexto etapaA sem ${needle}`);
  for (const needle of ["validateRealtimeEvent", "validateRoster",
      "validateCourtState", "validateGameMutation"])
    if (!contratos.includes(needle)) throw new Error(`contratos etapaA sem ${needle}`);
  const liveFiles = ["03-live-core.mjs", "06-live-render.mjs",
    "06e-live-eventos.mjs", "06g-live-render.mjs",
    "08a-equipas-catalogo.mjs", "10-main-boot.mjs"];
  for (const name of liveFiles) {
    const text = fs.readFileSync(path.join(root, "app/js", name), "utf8");
    if (!text.includes("ctx.mutateGame(ctx.domainActions."))
      throw new Error(`${name} sem mutacao central etapaA`);
    if (/ctx\.game\.events\.(push|splice|pop)\b|ctx\.game\.(?:rosters|onCourtByTeam)(?:\.[A-Za-zÀ-ÿ]+|\[[^\]\n]+\])\s*=(?![=>])/.test(text))
      throw new Error(`${name} voltou a mutar eventos/plantel/campo fora da accao central`);
  }
}

// Arquitectura etapa B: restantes mutacoes nucleares (relogio/ciclo,
// store, atletas, sync/migracao/reconciliacao/importacao, pos-jogo,
// treinos/preferencias) por accoes nomeadas e contratos transaccionais.
{
  const central=fs.readFileSync(path.join(root,"app/js/00c-estado-central.mjs"),"utf8");
  const contexto=fs.readFileSync(path.join(root,"app/js/contexto.mjs"),"utf8");
  const contratos=fs.readFileSync(path.join(root,"app/js/00-contratos-dados.mjs"),"utf8");
  for(const needle of ["CLOCK_CHANGED","GAME_LIFECYCLE_CHANGED","GAME_ADDED",
      "GAME_REMOVED","STORE_ADOPTED","STORE_MIGRATED","STORE_SYNC_MERGED",
      "STORE_IMPORTED","STORE_RESTORED","ATHLETE_UPDATED","ATHLETE_REMOVED",
      "RECONCILIATION_APPLIED","RECONCILIATION_UNDONE","POSTGAME_UPDATED",
      "POSTGAME_MERGED","TRAINING_UPDATED","PREFERENCES_UPDATED"])
    if(!central.includes(needle))throw new Error(`estado central etapaB sem ${needle}`);
  for(const needle of ["mutateStore","replaceStore","erros NOVOS",
      "restoreObjectInPlace"])
    if(!contexto.includes(needle))throw new Error(`contexto etapaB sem ${needle}`);
  for(const needle of ["validateClockLifecycle","validateReconciliationState",
      "validateAthleteMutation","validatePostgameMutation",
      "validateStoreMutation"])
    if(!contratos.includes(needle))throw new Error(`contratos etapaB sem ${needle}`);
  const routed={
    "02-store-migracao.mjs":["STORE_MIGRATED","STORE_ADOPTED","GAME_REMOVED","ATHLETE_REMOVED"],
    "04b-perfil-atleta.mjs":["ATHLETE_UPDATED"],
    "06g-live-render.mjs":["CLOCK_CHANGED","GAME_LIFECYCLE_CHANGED","GAME_ADDED"],
    "07i-video-revisao-bind.mjs":["POSTGAME_UPDATED","STORE_IMPORTED"],
    "08g-navegacao.mjs":["CLOCK_CHANGED","GAME_LIFECYCLE_CHANGED"],
    "09j-drive-ui-restauro.mjs":["STORE_IMPORTED","STORE_RESTORED"],
    "09d-drive-inspeccao.mjs":["STORE_SYNC_MERGED"],
    "09e-drive-merge.mjs":["ATHLETE_UPDATED","STORE_SYNC_MERGED"],
    "09g-drive-fragmentos.mjs":["STORE_SYNC_MERGED"],
    "10-main-boot.mjs":["CLOCK_CHANGED"],
    "17b-pacote-ui.mjs":["RECONCILIATION_APPLIED","RECONCILIATION_UNDONE"]
  };
  for(const [name,actions] of Object.entries(routed)){
    const text=fs.readFileSync(path.join(root,"app/js",name),"utf8");
    for(const action of actions)
      if(!text.includes("ctx.domainActions."+action))
        throw new Error(`${name} sem accao etapaB ${action}`);
  }
  // Nenhum modulo volta a atribuir directamente campos nucleares da
  // store/jogo: mutator recebe store/g e escreve dentro da transaccao.
  for(const name of jsFiles.filter(f=>String(f).includes("/app/js/"))){
    const text=fs.readFileSync(path.isAbsolute(name)?name:path.join(root,"app/js",name),"utf8");
    if(/ctx\.(?:store|game)\.[A-Za-z_$][\w$]*(?:\[[^\]\n]+\])?(?:\.[A-Za-z_$][\w$]*)?\s*(?:\+|-)?=(?![=>])/.test(text))
      throw new Error(`${name} voltou a mutar store/jogo fora da accao central etapaB`);
    if(/ctx\.(?:store|game)\.[A-Za-z_$][\w$]*\.(?:push|splice|pop|shift|unshift)\s*\(/.test(text))
      throw new Error(`${name} voltou a mutar lista nuclear fora da accao central etapaB`);
  }
}

// Arquitectura bloco D: componentes hm-* unicos em todas as
// superficies. Todo o <button> nasce hm-btn (templates, HTML estatico
// e DOM), abas hm-tab, cartoes hm-card/hm-card-pad, chips hm-chip,
// mapas hm-map, dialogo/toast hm-dialog-*/hm-toast. Aliases legados
// (card/primary/chip/tabBtn/tabPanel/innerTabs/shotZoneMap/appToast/
// appConfirm*) nao voltam a templates, logica nem CSS.
{
  const legacyClass = /class="[^"\n]{0,160}?(?:^|[\s"])(?:card|primary|chip|tabBtn|tabPanel|innerTabs|shotZoneMap|appToast|appConfirmOverlay|appConfirmCard)(?![\w-])/;
  const legacyLogic = /classList\.(?:toggle|add|remove)\("(?:primary|card|chip|tabBtn)"\)|querySelector(?:All)?\("\.(?:tabBtn|appConfirmOverlay|appToast)"\)/;
  const surfaces = [...walk(path.join(root, "app/js")),
    path.join(root, "app/index.html")];
  for (const file of surfaces) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    if (legacyClass.test(text) || legacyLogic.test(text))
      throw new Error(`${rel} voltou a alias legado de componente blocoD`);
    for (const m of text.matchAll(/<button\b[^>]*>/g)) {
      if (rel.endsWith("00d-componentes-ui.mjs")) continue;
      if (!/\bhm-btn(?![\w-])/.test(m[0]))
        throw new Error(`${rel} tem <button> sem hm-btn blocoD: ${m[0].slice(0, 90)}`);
    }
    if (/createElement\("button"\)/.test(text) &&
        !/className\s*=\s*(?:UI_CLASSES\.button|"hm-btn")/.test(text))
      throw new Error(`${rel} cria botao DOM sem hm-btn blocoD`);
  }
  const css = fs.readFileSync(path.join(root, "app/css/app.css"), "utf8");
  if (/\.(?:card|primary|chip|tabBtn|tabPanel|innerTabs|shotZoneMap|appToast|appConfirmOverlay|appConfirmCard)(?![\w-])/.test(css))
    throw new Error("app.css voltou a alias legado de componente blocoD");
  const ui = fs.readFileSync(path.join(root, "app/js/00d-componentes-ui.mjs"), "utf8");
  for (const needle of ["bodyHtml", "genericAttrs", "cardPad", "tabNav",
      "safeTag"])
    if (!ui.includes(needle))
      throw new Error(`componentes blocoD sem ${needle}`);
}


// Arquitectura bloco F: tipos JSDoc de toda a app (ecras/DOM + sw) e
// cartoes variantes sobre o componente comum hm-card.
{
  const tsconfig = JSON.parse(fs.readFileSync(path.join(root, "tsconfig.json"), "utf8"));
  for (const inc of ["app/js/**/*.mjs", "app/js/*.js", "app/sw.js", "tipos/globais.d.ts"])
    if (!tsconfig.include.includes(inc))
      throw new Error(`tsconfig blocoF sem include ${inc} (tipos nao cobrem a app inteira)`);
  if (!tsconfig.compilerOptions.lib.includes("DOM.Iterable"))
    throw new Error("tsconfig blocoF sem lib DOM.Iterable");
  const tipos = fs.readFileSync(path.join(root, "scripts/tipos.mjs"), "utf8");
  for (const needle of ["mkdtempSync", "app/js", "globais.d.ts"])
    if (!tipos.includes(needle))
      throw new Error(`scripts/tipos.mjs blocoF sem sombra ${needle}`);
  const surfaces = [...walk(path.join(root, "app/js")),
    path.join(root, "app/index.html")];
  for (const file of surfaces) {
    const text = fs.readFileSync(file, "utf8");
    for (const m of text.matchAll(/class="([^"\n]*)"/g)) {
      const toks = m[1].split(/\s+/);
      const variant = toks.find(t => /^[A-Za-z][A-Za-z0-9]*Card$/.test(t) && t !== "teamCards");
      if (variant && !toks.includes("hm-card"))
        throw new Error(`${path.relative(root, file)} cartao variante ${variant} sem hm-card blocoF`);
    }
  }
  const css = fs.readFileSync(path.join(root, "app/css/app.css"), "utf8");
  if (!css.includes(".hm-card{min-width:0}"))
    throw new Error("app.css sem componente comum estrutural hm-card blocoF");
}

console.log(`verificar OK · ${version} · ${jsFiles.length} ficheiros JS · módulos dentro do tecto · núcleo puro isolado · estado central etapa 3 · dominios etapa 4 · componentes/CSS etapa 5 · adaptadores etapa 6 · qualidade etapa 7 · mutacoes etapas A/B/C · componentes unicos bloco D · fornecedores/tipos bloco E · tipos app inteira/cartoes bloco F · ponta-a-ponta bloco1 · docs produto/design/seguranca bloco2 · manutencao semanal bloco3 · redesign etapa5 · premium etapa2 · destino baliza`);

// Bloco 1 Boris Cherny: verificacao ponta a ponta segura nao pode sair
// da rotina. Skill + doc + script sintetico + integracao na qualidade.
{
  const skill = fs.readFileSync(path.join(root,
    ".claude/skills/verificacao-ponta-a-ponta/SKILL.md"), "utf8");
  const doc = fs.readFileSync(path.join(root,
    "docs/verificacao-ponta-a-ponta.md"), "utf8");
  const script = fs.readFileSync(path.join(root,
    "scripts/verificacao-ponta-a-ponta.mjs"), "utf8");
  const qualidade = fs.readFileSync(path.join(root, "scripts/qualidade.mjs"), "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const needle of ["Safari", "TESTE", "0 fragmentos", "Vídeo/Cortes/Rever/Exportar",
      "Metas de performance", "Nunca apagar dados do Safari"])
    if (!skill.includes(needle)) throw new Error("skill ponta-a-ponta sem " + needle);
  for (const needle of ["verificar:ponta-a-ponta", "segunda sincronização",
      "Metas de performance", "Não prova Safari"])
    if (!doc.includes(needle)) throw new Error("doc ponta-a-ponta sem " + needle);
  for (const needle of ["PERFORMANCE_TARGETS", "buildFragments", "diffFragments",
      "eventVideoWindow", "secondSyncChangedFragments", "sem rede/dados reais"])
    if (!script.includes(needle)) throw new Error("script ponta-a-ponta sem " + needle);
  if ((qualidade.match(/verificacao-ponta-a-ponta\.mjs/g) || []).length < 2)
    throw new Error("qualidade sem ponta-a-ponta no rapido e completo");
  if (!pkg.scripts?.["verificar:ponta-a-ponta"])
    throw new Error("package.json sem verificar:ponta-a-ponta");
}


// Bloco 2 Boris Cherny: principios de produto, design e seguranca com
// modelo de ameaca vivem no repo e nao podem sair nem esvaziar.
{
  const product = fs.readFileSync(path.join(root, "docs/PRODUCT.md"), "utf8");
  const design = fs.readFileSync(path.join(root, "docs/DESIGN.md"), "utf8");
  const security = fs.readFileSync(path.join(root, "docs/SECURITY.md"), "utf8");
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  for (const needle of ["Não é uma app só do Lusitano", "Confronto sempre",
      "Nada inventado", "Dados obtidos", "TESTE não contamina",
      "Vídeo só pós-jogo", "Publicado não é visto"])
    if (!product.includes(needle)) throw new Error("PRODUCT.md bloco2 sem " + needle);
  for (const needle of ["Um só dashboard", "Campo sempre normal",
      "Bloco Sofrido e Roubo Sofrido", "Popups e toasts são opacos",
      "Hoje é o fim de semana", "foto pequena fixa"])
    if (!design.includes(needle)) throw new Error("DESIGN.md bloco2 sem " + needle);
  for (const needle of ["Modelo de ameaça", "CIPA", "menores",
      "base paralela", "compare-and-swap", "sem PIN por decisão do André",
      "Nunca mandar apagar dados do Safari", "Nunca rodar a chave Google"])
    if (!security.includes(needle)) throw new Error("SECURITY.md bloco2 sem " + needle);
  for (const needle of ["docs/PRODUCT.md", "docs/DESIGN.md", "docs/SECURITY.md"])
    if (!readme.includes(needle)) throw new Error("README sem ligacao bloco2 " + needle);
}


// Redesign etapa 1: shell lateral recolhivel + inferior, entradas
// Calendario/Video directas e bloqueio Ao vivo em toda a navegacao.
{
  const index=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
  const nav=fs.readFileSync(path.join(root,"app/js/08g-navegacao.mjs"),"utf8");
  const css=fs.readFileSync(path.join(root,"app/css/app.css"),"utf8");
  const tabs=fs.readFileSync(path.join(root,"app/js/08a-equipas-catalogo.mjs"),"utf8");
  for(const needle of ['id="sidebarToggle"','id="navPrimary"','id="navSecondary"','id="navTools"','id="panel-calendario"','id="panel-analise-video"','id="panel-video"','id="panel-playbook"','id="panel-campeonatos"','id="panel-definicoes"','id="panel-faq"','>Principal<','>Sistema Treinador<','>Ferramentas<','navToolsWrap'])
    if(!index.includes(needle))throw new Error("shell redesign sem "+needle);
  if(!(index.indexOf('id="panel-video"')<index.indexOf('id="panel-playbook"')&&
      index.indexOf('id="panel-playbook"')<index.indexOf('id="panel-relatorios"')))
    throw new Error("panel-playbook fora da ordem Video>Playbook>Relatorios");
  if(!(index.indexOf('id="panel-definicoes"')<index.indexOf('id="panel-faq"')))
    throw new Error("panel-faq fora da ordem Definicoes>FAQ");
  const faq=fs.readFileSync(path.join(root,"app/js/08h-faq.mjs"),"utf8");
  const analise=fs.readFileSync(path.join(root,"app/js/47-analise-video.mjs"),"utf8")+
    fs.readFileSync(path.join(root,"app/js/47a-video-janela.mjs"),"utf8")+
    fs.readFileSync(path.join(root,"app/js/video-destacado.mjs"),"utf8");
  for(const needle of ['"calendario","Calendário"','"analise-video","Análise de vídeo","wide"','"campeonatos","Campeonatos"','"video","Vídeo"','"playbook","Playbook","wide"','"relatorios","Relatórios"',
      '"definicoes","Definições"','"treino","Treino/Foco"','hm_sidebar_collapsed','renderCalendarTab','renderVideoTab',
      'btn.disabled=liveLocked?tab!=="live":analysisLocked?tab!=="analise-video":tab==="live"',
      'TABS.forEach(t=>{const p=$("panel-"+t)','renderCampeonatosTab',
      '["definicoes","Definições"],["faq","FAQ"]','["analise-video","Análise de vídeo"]',
      'isAnalysisLocked','activeAnalysisGame'])
    if(!nav.includes(needle))throw new Error("navegacao redesign sem "+needle);
  for(const needle of ['renderFaqTab','id="faqSearchInput"','Análise de vídeo de adversárias ou da tua equipa'])
    if(!faq.includes(needle))throw new Error("FAQ sem "+needle);
  for(const needle of ['renderAnaliseVideoTab','avPlay','avBack','avFwd','avRate',
      'avPauseRegister','avResume','avFinish','videoSegundo','analiseClockPartSec',
      'avDetach','avPopup','avNormal','video-destacado.html','BroadcastChannel','hm-av-video-bus-v1','clampAvPopupGeometry'])
    if(!analise.includes(needle))throw new Error("analise video sem "+needle);
  if(!(nav.indexOf('["live","Ao vivo"]')<nav.indexOf('["analise-video","Análise de vídeo","wide"]')&&
      nav.indexOf('["analise-video","Análise de vídeo","wide"]')<nav.indexOf('["jogos","Jogos"]')))
    throw new Error("Analise de video fora da ordem Principal Ao vivo>Analise>Jogos");
  if(!(nav.indexOf('["video","Vídeo","wide"]')<nav.indexOf('["playbook","Playbook","wide"]')&&
      nav.indexOf('["playbook","Playbook","wide"]')<nav.indexOf('["relatorios","Relatórios","wide"]')))
    throw new Error("Playbook fora da ordem Principal Video>Playbook>Relatorios");
  for(const needle of ['@media (orientation:landscape) and (min-width:900px)',
      'body.sidebar-collapsed','.navWideOnly','.navNarrowOnly','.navIcon',
      '.navBrand,.navGroupLabel,#navSecondary,.navToolsWrap{display:none}',
      '.navToolsWrap{display:grid;gap:2px;margin-top:auto'])
    if(!css.includes(needle))throw new Error("CSS redesign sem "+needle);
  if(!tabs.includes('"analise-video","jogos"')||!tabs.includes('"video","playbook","relatorios"')||!tabs.includes('"campeonatos"'))
    throw new Error("TABS sem calendario/video/playbook/relatorios redesign");
}

// Premium etapa 1 (24 Dez 2026): Andre aprovou a barra lateral e
// rejeitou a perda visual do minimalismo plano ("mais premium, por
// cards, por cores"). Sistema de cores/cards/hierarquia/contraste em
// Hoje, Calendario, Jogos e Equipas; gradiente so em hero/sidebar/
// cabecalho/estado, cor semantica, comportamento intacto.
{
  const css=fs.readFileSync(path.join(root,"app/css/app.css"),"utf8");
  for(const needle of ["Premium etapa 1 (24 Dez 2026)","--hm-bg:#dce8e3",
      "--hm-bg:#17242e","--hm-radius-lg:18px","--hm-radius-xl:24px",
      "--hm-font:Inter,system-ui",".screenHero{position:relative;overflow:hidden",
      "linear-gradient(128deg,#0a1f3d 0%,#12335f 58%,#1557a8 100%)",
      ".heroStat:first-child{padding-left:14px}",
      "#panel-inicio .dashCard{position:relative",
      ".calendarWhen{background:linear-gradient(150deg,#12335f,#1557a8)",
      "#panel-jogos .gamesGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))",
      "#panel-jogos .gameCard{position:relative",
      ".teamSourceSection:nth-of-type(1){background:var(--hm-primary-soft)}",
      ".teamSourceSection:nth-of-type(2){background:var(--hm-accent-soft)}",
      'grid-template-areas:"foto num nome" "foto num pos"',
      "background:linear-gradient(180deg,#0a1f3d 0%,#12335f 70%,#1557a8 135%)",
      ".pagePro>.hm-card-pad{background:var(--hm-surface)"])
    if(!css.includes(needle))throw new Error("premium etapa1 sem "+needle);
  const gradients=(css.match(/linear-gradient|radial-gradient/g)||[]).length;
  if(gradients>80)throw new Error("gradientes a mais no premium etapa1+glass: "+gradients);
  if(css.includes(".pagePro>.hm-card-pad{border:0;background:transparent"))
    throw new Error("superficie plana etapa3 voltou ao premium etapa1");
  const index=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
  const hoje=fs.readFileSync(path.join(root,"app/js/08e-criar-hoje.mjs"),"utf8");
  const consulta=fs.readFileSync(path.join(root,"app/js/08f-consulta-jogos-equipas.mjs"),"utf8");
  for(const id of ["panel-inicio","panel-calendario","panel-jogos","panel-equipas"])
    if(!index.includes('class="hm-tab-panel pagePro" id="'+id+'"'))
      throw new Error("painel premium etapa1 sem pagePro: "+id);
  if(!hoje.includes('class="diagBox"')||!hoje.includes("Diagnóstico da base e sincronização"))
    throw new Error("Hoje premium etapa1 sem diagnostico recolhido");
  if(!consulta.includes('class="pageHead"')||!consulta.includes("<h2>Clubes</h2>"))
    throw new Error("Clubes premium etapa1 sem cabecalho pageHead");
  if(consulta.includes("Clubes, equipas e plantéis")||consulta.includes("Plantel único"))
    throw new Error("Clubes voltou a mostrar seccao/plantel fora da pagina da equipa");
  if(!consulta.includes('vsBarHtml("Remates",sA.shots,sB.shots)'))
    throw new Error("Jogos premium etapa1: barra Remates sem denominador das duas equipas");
}

// Premium etapa 2 (24 Dez 2026): Ao vivo, terminado, Relatorios,
// Video e Definicoes em cards elevados com cor semantica e hierarquia,
// mesmo sistema da etapa 1; layout, controlos e toque intactos. O
// plano da redesign etapa 4 fica substituido nestas superficies.
{
  const css=fs.readFileSync(path.join(root,"app/css/app.css"),"utf8");
  for(const needle of ["Premium etapa 2 (24 Dez 2026)",
      "#panel-live .hm-card-pad{border-radius:18px;box-shadow:var(--hm-shadow-md)",
      ".liveRosterAway{background:linear-gradient(180deg,var(--hm-away-soft)",
      ".liveRosterHome{background:linear-gradient(180deg,var(--hm-primary-soft)",
      ".res.golo{background:linear-gradient(150deg,#16a34a,#15803d)",
      ".gameScoreHero{position:relative;overflow:hidden;border-radius:20px",
      ".relHubHero,.relHero,.videoHero{position:relative;overflow:hidden;border-radius:20px",
      ".videoNext{background:linear-gradient(120deg,var(--hm-primary-soft)",
      ".clipConsultItem{background:var(--hm-surface);border:1px solid var(--hm-border);border-left:5px solid #6d28d9",
      "#panel-definicoes .hm-card-pad{background:var(--hm-surface);border:1px solid var(--hm-border);border-radius:18px",
      ".relKpi{background:var(--hm-surface);border:1px solid var(--hm-border)"])
    if(!css.includes(needle))throw new Error("premium etapa2 sem "+needle);
  const gradients=(css.match(/linear-gradient|radial-gradient/g)||[]).length;
  if(gradients>80)throw new Error("gradientes a mais no premium etapa2+glass: "+gradients);
}

// Destino na baliza v8.160.0: componente partilhado unico propagado a
// Ao vivo Mapas, terminado, equipa, atleta/GR, relatorios e Campeonatos.
{
  const readJs=n=>fs.readFileSync(path.join(root,"app/js",n),"utf8");
  const court=readJs("01b-campo-oficial.mjs");
  for(const needle of ["GOAL_CELLS","goalDestinoSvg","destinoStats",
      "goalConsultHtml","mountGoalConsult","normalizeGoalZonePrefs",
      "trajectoriaSvg","Cobertura do destino"])
    if(!court.includes(needle))throw new Error("destino baliza sem "+needle);
  for(const [file,needle] of [["06f-live-mapas-plusminus.mjs","liveGoalConsult"],
      ["04d-jogo-terminado.mjs","finishedGoalConsult"],
      ["04c-perfil-equipa.mjs","teamGoalConsult"],
      ["04b-perfil-atleta.mjs","athleteGoalConsult"],
      ["05-relatorios-fap.mjs","scoutGoalConsult"],
      ["43-campeonatos.mjs","champGoalConsult"],
      ["06-live-render.mjs","goalOutcomeToggle"],
      ["07a-exportacao.mjs","destino_baliza"],
      ["06e-live-eventos.mjs","editDestino"],
      ["08c-definicoes.mjs","goalZoneMode"]])
    if(!readJs(file).includes(needle))
      throw new Error("destino baliza nao propagado: "+file+" sem "+needle);
}

// Arquitectura etapa 7: qualidade/CI/orcamentos nao podem regredir para
// suites soltas ou caminhos locais. O runner e a fonte unica local+CI.
{
  const qualidade = fs.readFileSync(path.join(root, "scripts/qualidade.mjs"), "utf8");
  for (const needle of ["teste-contratos.mjs", "teste-app.js", "teste-fragmentos.js",
      "teste-drive.js", "BUDGETS", "precacheBytes"])
    if (!qualidade.includes(needle)) throw new Error("qualidade etapa7 sem " + needle);
  const workflow = fs.readFileSync(path.join(root, ".github/workflows/verificar.yml"), "utf8");
  if (!workflow.includes("qualidade.mjs --completo"))
    throw new Error("workflow CI nao corre qualidade completa etapa7");
}

// Bloco 3 Boris Cherny: manutencao semanal nao pode sair da rotina.
// Script + doc + skill + qualidade completo + CI agendado, sem apagar
// codigo morto nem publicar alteracoes arriscadas sem prova.
{
  const script = fs.readFileSync(path.join(root,
    "scripts/manutencao-semanal.mjs"), "utf8");
  const doc = fs.readFileSync(path.join(root,
    "docs/manutencao-semanal.md"), "utf8");
  const skill = fs.readFileSync(path.join(root,
    ".claude/skills/manutencao-semanal/SKILL.md"), "utf8");
  const qualidade = fs.readFileSync(path.join(root, "scripts/qualidade.mjs"), "utf8");
  const workflow = fs.readFileSync(path.join(root,
    ".github/workflows/verificar.yml"), "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  for (const needle of ["OPTIMIZATION_TARGETS", "fuzzSeed", "codigo morto candidato",
      "--instaveis", "revisao automatica", "nunca apaga"])
    if (!script.includes(needle)) throw new Error("manutencao bloco3 sem " + needle);
  for (const needle of ["npm run manutencao", "nunca apagados pela rotina",
      "Metas de optimização", "sem publicar alterações arriscadas",
      "permissão GitHub workflows"])
    if (!doc.includes(needle)) throw new Error("doc manutencao bloco3 sem " + needle);
  for (const needle of ["manutencao:instaveis", "nunca apagado pela rotina",
      "seed fixa"])
    if (!skill.includes(needle)) throw new Error("skill manutencao bloco3 sem " + needle);
  if (!qualidade.includes("manutencao-semanal.mjs"))
    throw new Error("qualidade completo sem manutencao bloco3");
  for (const needle of ["schedule", "workflow_dispatch",
      "manutencao-semanal.mjs --instaveis", "contents: read"])
    if (!workflow.includes(needle)) throw new Error("workflow bloco3 sem " + needle);
  if (!pkg.scripts?.manutencao || !pkg.scripts?.["manutencao:instaveis"])
    throw new Error("package.json sem scripts manutencao bloco3");
  if (!readme.includes("docs/manutencao-semanal.md"))
    throw new Error("README sem ligacao manutencao bloco3");
}

// Playbook etapa 1 + menu Principal (v8.158.0): biblioteca nomeada por
// ambito, CRUD na vista propria (Definicoes so toggle/atalho, sem
// duplicacao), fragmento Drive proprio e picker ao vivo filtrado. Sem
// dados embutidos: modulo puro nasce vazio e nao conhece equipas/jogadas.
{
  const playbook = fs.readFileSync(path.join(root, "app/js/32-playbook.mjs"), "utf8");
  for (const needle of ["emptyPlaybook", "playValidationErrors", "mergePlaybook",
      "playOptionsForGame", "deletedPlays", "ofensiva", "defensiva"])
    if (!playbook.includes(needle)) throw new Error("playbook etapa1 sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(playbook))
    throw new Error("32-playbook atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "32-playbook.mjs"],
      ["app/sw.js", "32-playbook.mjs"],
      ["app/js/08c-definicoes.mjs", "playbookSaveBtn"],
      ["app/js/08c-definicoes.mjs", "PLAYBOOK_UPDATED"],
      ["app/js/08c-definicoes.mjs", "renderPlaybookTab"],
      ["app/js/08c-definicoes.mjs", 'registerViewRenderer("playbook",renderPlaybookTab)'],
      ["app/js/08c-definicoes.mjs", "playbookOpenBtn"],
      ["app/js/08c-definicoes.mjs", 'setTab("playbook")'],
      ["app/js/06-live-render.mjs", "playOptionsForGame"],
      ["app/js/03-live-core.mjs", "jogadaVarianteId"],
      ["app/js/13-fragmentos-drive.mjs", 'kind: "playbook"'],
      ["app/js/09e-drive-merge.mjs", "mergePlaybook"],
      ["app/js/22d-posjogo-ambito.mjs", '"playbook"'],
      ["teste-contratos.mjs", "playbook etapa1"],
      ["teste-fragmentos.js", "playbook delta"],
      ["teste-app.js", "playbook CRUD"],
      ["teste-app.js", "playbook menu Principal"],
      ["teste-app.js", "playbook Definicoes so toggle e atalho"],
      ["teste-app.js", "playbook bloqueado com jogo activo"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem playbook etapa1 ${needle}`);
  }
  const defs = fs.readFileSync(path.join(root, "app/js/08c-definicoes.mjs"), "utf8");
  if ((defs.match(/\$\{playbookHtml\(\)\}/g) || []).length !== 1 ||
      defs.includes("bindPlaybook();\n  tryCallModule"))
    throw new Error("Playbook duplicado nas Definicoes: biblioteca so na vista propria");
}

// Playbook etapa 2: jogada->posse->evento->corte, eficacia confrontada
// com denominadores; corte herda jogada e consulta filtra por jogada.
{
  for (const [file, needle] of [
      ["app/js/33-playbook-eficacia.mjs", "playbookGameStats"],
      ["app/js/33-playbook-eficacia.mjs", "possesLigadas"],
      ["app/js/main.mjs", "33-playbook-eficacia.mjs"],
      ["app/sw.js", "33-playbook-eficacia.mjs"],
      ["app/js/04d-jogo-terminado.mjs", "playbookStatsHtml"],
      ["app/js/06c-live-resumo.mjs", "playbookStatsHtml"],
      ["app/js/24-cortes-automaticos.mjs", "playLabel"],
      ["app/js/22a-posjogo-base.mjs", '"jogadas"'],
      ["app/js/27-consulta-cortes.mjs", "f.play"],
      ["app/js/07h-video-consulta.mjs", "clipConsultPlay"],
      ["app/js/26-exportacao-cortes.mjs", "jogada_id"],
      ["teste-contratos.mjs", "playbook etapa2"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem playbook etapa2 ${needle}`);
  }
}

// Playbook etapa 3: tendencias adversaria (sistema/zona/atleta/jogada/
// momento) com amostras/denominadores, playlists video por jogada e
// tendencia no scouting e na consulta; TESTE fora, rejeitados fora.
{
  const tendencias = fs.readFileSync(path.join(root,
    "app/js/34-playbook-tendencias.mjs"), "utf8");
  for (const needle of ["opponentTendencies", "tendencyPlaylists",
      "TENDENCY_SAMPLE", "Sistema sem registo", "amostra"])
    if (!tendencias.includes(needle))
      throw new Error("playbook etapa3 sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(tendencias))
    throw new Error("34-playbook-tendencias atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "34-playbook-tendencias.mjs"],
      ["app/sw.js", "34-playbook-tendencias.mjs"],
      ["app/js/05-relatorios-fap.mjs", "opponentTendenciesHtml"],
      ["app/js/05-relatorios-fap.mjs", "opponentTendenciesText"],
      ["app/js/07h-video-consulta.mjs", "data-tendency-play"],
      ["app/js/07h-video-consulta.mjs", "Playlists por jogada e tendência"],
      ["teste-contratos.mjs", "playbook etapa3"],
      ["teste-app.js", "playbook etapa3 playlists"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem playbook etapa3 ${needle}`);
  }
}

// Coach OS etapa 1: vista propria em Ferramentas, fora do Hoje, senior/Sub18 separados, proximo
// jogo/contagem, semana treinos, carga minutos/risco registado,
// prioridades adversaria e estado equipa. Sem score inventado.
{
  const coach = fs.readFileSync(path.join(root, "app/js/35-coach-os.mjs"), "utf8");
  for (const needle of ["coachOs", "coachOsHtml", "COACH_OS_LIMITS",
      "Sénior Feminino", "Sub18 Feminino", "Semana de treinos",
      "Carga 14 dias", "Prioridades da adversária", "Não é diagnóstico"])
    if (!coach.includes(needle)) throw new Error("coach os etapa1 sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(coach))
    throw new Error("35-coach-os atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "35-coach-os.mjs"],
      ["app/sw.js", "35-coach-os.mjs"],
      ["app/js/08e-criar-hoje.mjs", "coachOsHtml(ctx.store"],
      ["app/css/app.css", ".coachOsCard"],
      ["teste-contratos.mjs", "coach os etapa1"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem coach os etapa1 ${needle}`);
  }
}

// Coach OS etapa 2: recuperacao manual sono/dor/disponibilidade/prontidao,
// registo rapido por escalao, fragmento Drive proprio, sem score/diagnostico.
{
  const recovery = fs.readFileSync(path.join(root, "app/js/36-recuperacao.mjs"), "utf8");
  for (const needle of ["emptyRecovery", "upsertRecoveryRecord",
      "removeRecoveryRecord", "mergeRecovery", "recoverySummary",
      "recoveryAthleteOptions", "nunca score"])
    if (!recovery.includes(needle)) throw new Error("coach os etapa2 sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(recovery))
    throw new Error("36-recuperacao atravessou fronteira pura");
  if (/recoveryScore|scoreRecuperacao|diagnosticoAutomatico/.test(recovery))
    throw new Error("36-recuperacao criou score/diagnostico proibido");
  for (const [file, needle] of [
      ["app/js/main.mjs", "36-recuperacao.mjs"],
      ["app/sw.js", "36-recuperacao.mjs"],
      ["app/js/35-coach-os.mjs", "Recuperação manual"],
      ["app/js/08h-faq.mjs", "sem score mágico nem diagnóstico"],
      ["app/js/08e-criar-hoje.mjs", "data-recovery-save"],
      ["app/js/08e-criar-hoje.mjs", "RECOVERY_UPDATED"],
      ["app/js/13-fragmentos-drive.mjs", 'kind: "recuperacao"'],
      ["app/js/09e-drive-merge.mjs", "mergeRecovery"],
      ["app/js/22d-posjogo-ambito.mjs", '"recuperacao"'],
      ["app/css/app.css", ".coachOsRecovery"],
      ["teste-contratos.mjs", "coach os etapa2"],
      ["teste-fragmentos.js", "recuperacao delta"],
      ["teste-app.js", "coach os etapa2 registo rapido"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem coach os etapa2 ${needle}`);
  }
}

// Coach OS cobertura e entrevista: ligacoes/cobertura/faltas/totais antes
// de decidir; entrevista so o que os dados nao sabem, fragmento proprio,
// sem fonte de saude externa nem dados inventados.
{
  const coverage = fs.readFileSync(path.join(root, "app/js/37-coach-os-cobertura.mjs"), "utf8");
  for (const needle of ["emptyCoachOsPrefs", "normalizeCoachOsPrefs",
      "mergeCoachOsPrefs", "updateCoachOsPrefs", "toggleCoachHabit",
      "coachCoverage", "coachCoverageHtml", "Validação de totais",
      "Faltas visíveis", "Entrevista Coach OS"])
    if (!coverage.includes(needle)) throw new Error("coach os cobertura sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(coverage))
    throw new Error("37-coach-os-cobertura atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "37-coach-os-cobertura.mjs"],
      ["app/sw.js", "37-coach-os-cobertura.mjs"],
      ["app/js/08e-criar-hoje.mjs", "coachCoverageHtml"],
      ["app/js/08e-criar-hoje.mjs", "data-coach-interview-save"],
      ["app/js/08e-criar-hoje.mjs", "COACH_OS_UPDATED"],
      ["app/js/35-coach-os.mjs", "Objectivo e hábitos"],
      ["app/js/13-fragmentos-drive.mjs", 'kind: "coachos"'],
      ["app/js/09e-drive-merge.mjs", "mergeCoachOsPrefs"],
      ["app/js/22d-posjogo-ambito.mjs", '"coachos"'],
      ["app/css/app.css", ".coachCoverage"],
      ["teste-contratos.mjs", "coach os cobertura"],
      ["teste-fragmentos.js", "coachos delta"],
      ["teste-app.js", "coach os cobertura entrevista"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem coach os cobertura ${needle}`);
  }
}


// Organizacao Pais/Epoca/Clube/Equipa/Competicoes/Fases (26 Dez 2026):
// escalao atributo da equipa, campeonato/Taca participacoes da mesma
// equipa, atleta global CIPA, rendimento separado, carga somada, Drive
// pais/epoca/clube/equipa/competicao/fase-zona/Jogos, fragmento proprio.
{
  const org = fs.readFileSync(path.join(root, "app/js/38-organizacao-equipas.mjs"), "utf8") +
    fs.readFileSync(path.join(root, "app/js/38a-etapas-competicao.mjs"), "utf8");
  for (const needle of ["deriveOrganization", "applyOrganization",
      "mergeOrganization", "membershipsForAthlete", "physicalLoad",
      "cloudGamePathParts", "migrationPreserved", "DEFAULT_COUNTRY",
      "parseCompetition", "participationsForTeam", "competitionForGame",
      "TACA-PORTUGAL", "TACA_ELIMINATORIAS", "normalizeCupRound",
      "Eliminatória por definir", "Fase/Zona por definir",
      "1.ª eliminatória", "16 avos de final", "Meias-finais"])
    if (!org.includes(needle)) throw new Error("organizacao equipas sem " + needle);
  if (/\b(document|localStorage|fetch|contexto\.mjs)\b/.test(org))
    throw new Error("38-organizacao-equipas atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "38-organizacao-equipas.mjs"],
      ["app/sw.js", "38-organizacao-equipas.mjs"],
      ["app/sw.js", "38a-etapas-competicao.mjs"],
      ["app/js/02-store-migracao.mjs", "applyOrganization(store)"],
      ["app/js/13-fragmentos-drive.mjs", 'kind: "organizacao"'],
      ["app/js/09e-drive-merge.mjs", "mergeOrganization"],
      ["app/js/09e-drive-merge.mjs", "canonicalizeDatabaseDomains"],
      ["app/js/22d-posjogo-ambito.mjs", 'organizacao: "organizacao por equipas"'],
      ["app/js/35-coach-os.mjs", "coachOsPhysical"],
      ["app/js/08g-navegacao.mjs", "calendarCountry"],
      ["app/js/08g-navegacao.mjs", "calendarCompetition"],
      ["app/js/08g-navegacao.mjs", "calendarPhase"],
      ["app/js/08a-equipas-catalogo.mjs", "Country"],
      ["app/js/08a-equipas-catalogo.mjs", "Phase"],
      ["app/js/08e-criar-hoje.mjs", "createCountry"],
      ["app/js/08e-criar-hoje.mjs", "createPhase"],
      ["app/js/08f-consulta-jogos-equipas.mjs", "participationsForTeam"],
      ["docs/estrutura-drive.md", "País → Época → Clube → Equipa do escalão → Competições → Fase/Zona no campeonato ou Eliminatória na Taça → Jogos"],
      ["app/js/43-campeonatos.mjs", "Todas as eliminatórias"],
      ["app/js/08h-faq.mjs", "1.ª eliminatória, 2.ª eliminatória, 16 avos de final"],
      ["app/js/44-base-dados.mjs", "Fases/Zonas e eliminatórias"],
      ["teste-contratos.mjs", "organizacao pais competicoes fases"],
      ["teste-app.js", "organizacao pais competicoes fases"],
      ["app/js/08f-consulta-jogos-equipas.mjs", "<h2>Clubes</h2>"],
      ["app/js/04b-perfil-atleta.mjs", "athleteOrganization"],
      ["app/js/05-relatorios-fap.mjs", "teamLabel"],
      ["app/css/app.css", ".agendaGrid"],
      ["teste-contratos.mjs", "organizacao clube equipas"],
      ["teste-fragmentos.js", "organizacao delta"]]) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes(needle))
      throw new Error(`${file} sem organizacao equipas ${needle}`);
  }
  const scope = fs.readFileSync(path.join(root, "app/js/22d-posjogo-ambito.mjs"), "utf8");
  if (/POSTGAME_WRITABLE_KINDS[^;]*"organizacao"/.test(scope))
    throw new Error("Mac pos-jogo nao pode escrever organizacao derivada");
}

// Glass premium (25 Dez 2026): referencia slate/teal/sage/mint/cream/
// amber do Andre. Aurora subtil, sidebar capsula, cards fumados opacos
// em todas as superficies, blur limitado, popups opacos, contraste e
// transparencia reduzida respeitados. Comportamento intacto.
{
  const css = fs.readFileSync(path.join(root, "app/css/app.css"), "utf8");
  for (const needle of ["Glass premium (25 Dez 2026)",
      "--hm-slate:#263746", "--hm-teal:#167a7a", "--hm-sage:#8fb8a8",
      "--hm-mint:#dff3e4", "--hm-cream:#fff8e7", "--hm-amber:#f2b544",
      "--hm-opaque:#fffdf6", "--hm-opaque:#273a46",
      "radial-gradient(900px 520px at 88% -8%,rgba(22,122,122,.28)",
      ".hm-dialog-card,.hm-toast,.perfilCard{background:var(--hm-opaque)",
      "#tabNav{left:10px;right:10px", "border-radius:28px",
      ".coachOsCard,.coachOsMini", ".calendarRow", ".liveRosterHome",
      "#panel-relatorios .relHubCard", "#panel-video .videoCard",
      "#panel-definicoes .hm-card-pad",
      "@media (prefers-reduced-transparency:reduce)",
      "@media (prefers-contrast:more)"])
    if (!css.includes(needle)) throw new Error("glass premium sem " + needle);
  const blurs = (css.match(/backdrop-filter/g) || []).length;
  if (blurs > 16) throw new Error("blur a mais no glass premium: " + blurs);
  // Foto André 25 Dez: valores minutos/confiança/contribuição brancos
  // sobre células claras e gradiente só nos intervalos ("I" gigantes).
  for (const needle of [".finishedMinutesBand{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;background:none;color:var(--hm-text)}",
      ".finishedMinutesBand b{display:block;color:var(--hm-text)",
      ".livePlayerStatKpis strong{display:block;color:var(--hm-text)",
      ".athleteKpi b,.athleteRankGrid b{display:block;color:var(--hm-text)",
      ".relMetricChips b{color:var(--hm-text)"])
    if (!css.includes(needle)) throw new Error("card atleta contraste sem " + needle);
  if (/\.finishedMinutesBand\{background:linear-gradient/.test(css))
    throw new Error("finishedMinutesBand com gradiente atras das celulas");
  const finished = fs.readFileSync(path.join(root, "app/js/04d-jogo-terminado.mjs"), "utf8");
  const liveIndividual = fs.readFileSync(path.join(root, "app/js/06d-live-individual.mjs"), "utf8");
  if (finished.includes('class="livePlayerStatMeta">${pl.events') ||
      liveIndividual.includes('class="livePlayerStatMeta">${v.perdas'))
    throw new Error("card atleta com paragrafo longo eventos/blocos/roubos");
  for (const needle of ["<th>Eventos</th><th>Faltas sofridas</th><th>7m ganhos</th><th>Excl./desq.</th>"])
    if (!finished.includes(needle)) throw new Error("tabela completa sem detalhe removido do card " + needle);
  const design = fs.readFileSync(path.join(root, "docs/DESIGN.md"), "utf8");
  if (!design.includes("Glass premium (v8.121.0)"))
    throw new Error("DESIGN.md sem glass premium v8.121.0");
}
// Actualizacao (25 Dez 2026): aparelho preso em v8.119.0 com v8.121.0
// publicada. Causas: sonda lia index.html cache-first do SW antigo,
// check SW/reload travados 6 h e botao manual recarregava a versao
// antiga sem esperar o precache. Marcador versao.txt so rede, fora do
// precache, sonda/check 15 min, instalacao esperada, dados intactos.
// 26 Dez: avancou so ate v8.121.0; bootstrap antigo nao se corrige a si
// proprio. Pagina raiz atualizar.html fora do scope app/ instala/activa
// o SW novo, intencao manual persiste entre reloads e precache repete
// ficheiro falhado em vez de deitar a instalacao inteira abaixo.
{
  const marker = fs.readFileSync(path.join(root, "app/versao.txt"), "utf8").trim();
  if (marker !== version)
    throw new Error("app/versao.txt divergente: " + marker + " vs " + version);
  const watcher = fs.readFileSync(path.join(root, "app/js/atualizar.js"), "utf8");
  const sw = fs.readFileSync(path.join(root, "app/sw.js"), "utf8");
  const boot = fs.readFileSync(path.join(root, "app/js/10-main-boot.mjs"), "utf8");
  for (const needle of ['fetch("versao.txt?hm=" + now, { cache: "no-store" })',
      "nextProbeAt = now + 60000", "Nova actualização", "Actualizar agora", "__hmForceUpdate", "__hmNotifyUpdate"])
    if (!watcher.includes(needle)) throw new Error("sonda versao sem " + needle);
  if (watcher.includes('fetch("index.html"'))
    throw new Error("sonda voltou a ler index.html da cache antiga");
  if (!sw.includes("/versao.txt") || sw.includes("./versao.txt"))
    throw new Error("versao.txt tem de ser so rede e fora do precache");
  for (const needle of ["waitInstalling", "window.__hmCheckSwUpdate=checkSwUpdate",
      "nextCheckAt=now+900000", "nextAutoReloadAt=now+900000",
      'fetch("versao.txt?hm="+Date.now(),{cache:"no-store"})', "manualUntil=now+600000",
      'fetch("sw.js",{cache:"reload"})', "atualizar.html?hm=",
      "manualIntent()", "precache incompleto", "HM_VERSION",
      "window.__hmForceUpdate=forceUpdate", "manualTarget=published",
      "service worker activo continua antigo"])
    if (!boot.includes(needle)) throw new Error("boot actualizacao sem " + needle);
  for (const needle of ["fetchPrecache", "attempt < 3"])
    if (!sw.includes(needle)) throw new Error("precache sem retry " + needle);
  const recovery = fs.readFileSync(path.join(root, "atualizar.html"), "utf8");
  for (const needle of ['fetch("app/versao.txt?hm=" + Date.now(), { cache: "no-store" })',
      "data-recovery-version", "freshRecovery", 'fetch("app/sw.js", { cache: "reload" })',,
      'register("app/sw.js"', 'scope: "app/"', "HM_SKIP_WAITING",
      "localState()", "idbReadLocal()", "emergência antiga reparada", "manualUntil", "HM_VERSION",
      "service worker activo continua anterior"])
    if (!recovery.includes(needle))
      throw new Error("pagina recuperacao actualizacao sem " + needle);
  for (const forbidden of ["caches.delete", "localStorage.clear",
      "indexedDB.deleteDatabase", "serviceWorker.unregister"])
    if (recovery.includes(forbidden))
      throw new Error("pagina recuperacao apaga dados: " + forbidden);
}
// Gestao etapa1: agenda/convocatorias/presencas sem contas, fragmento
// proprio gravavel no Mac, UI lazy fora do Ao vivo.
{
  const gestao = fs.readFileSync(path.join(root, "app/js/39-gestao.mjs"), "utf8");
  for (const needle of ["GESTAO_TYPES", "gestaoOccurrences", "gestaoWeekSummary",
      "mergeGestao", "deletedEvents", "gestaoConvocatoriaText"])
    if (!gestao.includes(needle)) throw new Error("gestao etapa1 sem " + needle);
  if (/document\.|localStorage|fetch\(|indexedDB/.test(gestao))
    throw new Error("39-gestao atravessou fronteira pura");
  for (const [file, needle] of [
      ["app/js/main.mjs", "39-gestao.mjs"],
      ["app/js/main.mjs", 'gestao: "40-gestao-ui.mjs"'],
      ["app/sw.js", "40-gestao-ui.mjs"],
      ["app/js/13-fragmentos-drive.mjs", "gestao-eventos"],
      ["app/js/09e-drive-merge.mjs", "databaseDomains"],
      ["app/js/22d-posjogo-ambito.mjs", '"gestao"'],
      ["app/js/08g-navegacao.mjs", '["gestao","Gestão"]'],
      ["teste-contratos.mjs", "gestao etapa1"],
      ["teste-app.js", "gestao Semana so equipa activa"]]) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    if (!text.includes(needle)) throw new Error(`${file} sem gestao etapa1 ${needle}`);
  }
}
// Gestao etapas2-10: modulos lazy, sem contas/chat/AI/GPS/tracking.
// Relatorios/helpers derivados em 39b (39 acima de 60 KB), re-exportados
// por 39; fronteira pura e precache cobrem os dois ficheiros.
{
  const gestao = fs.readFileSync(path.join(root, "app/js/39-gestao.mjs"), "utf8");
  const relatorios = fs.readFileSync(path.join(root, "app/js/39b-gestao-relatorios.mjs"), "utf8");
  // UI modulos partida por dominio: 41 sessoes/disponibilidade/
  // desenvolvimento, 41a base partilhada, 41b biblioteca/quadro,
  // 41c operacao/comunicacao/relatorios/arquivo.
  const ui = ["41-gestao-modulos-ui.mjs", "41a-gestao-modulos-base.mjs",
    "41b-gestao-biblioteca-quadro.mjs", "41c-gestao-operacao-relatorios.mjs"]
    .map(f => fs.readFileSync(path.join(root, "app/js", f), "utf8")).join("\n");
  for (const needle of ["GESTAO_COLLECTIONS", "gestaoAlerts", "gestaoWeeklyReport", "parseGestaoCsv",
      "39b-gestao-relatorios.mjs", "createGestaoRelatorios"])
    if (!gestao.includes(needle)) throw new Error("gestao etapas2-10 sem " + needle);
  for (const needle of ["createGestaoRelatorios", "gestaoAvailabilityStatus", "gestaoSessionLoad",
      "gestaoDevelopmentSeries", "gestaoLibrarySearch", "gestaoCommunicationText",
      "gestaoIndividualReport", "39c-gestao-csv.mjs", "gestaoAlerts", "gestaoCoverage"])
    if (!relatorios.includes(needle)) throw new Error("39b-gestao-relatorios sem " + needle);
  const gestaoCsvMod = fs.readFileSync(path.join(root, "app/js/39c-gestao-csv.mjs"), "utf8");
  for (const needle of ["createGestaoCsv", "gestaoCsv", "parseGestaoCsvPreview", "parseGestaoCsv"])
    if (!gestaoCsvMod.includes(needle)) throw new Error("39c-gestao-csv sem " + needle);
  if (/document\.|localStorage|fetch\(|indexedDB/.test(gestaoCsvMod))
    throw new Error("39c-gestao-csv atravessou fronteira pura");
  if (/document\.|localStorage|fetch\(|indexedDB/.test(relatorios))
    throw new Error("39b-gestao-relatorios atravessou fronteira pura");
  for (const needle of ["Sessões e microciclo", "Disponibilidade e retorno", "Biblioteca",
      "Quadro táctico", "Operação do plantel", "Comunicação sem contas", "Arquivo"])
    if (!ui.includes(needle)) throw new Error("gestao UI etapas2-10 sem " + needle);
  for (const [file, needle] of [
      ["app/sw.js", "39b-gestao-relatorios.mjs"],
      ["app/sw.js", "39c-gestao-csv.mjs"],
      ["app/sw.js", "41-gestao-modulos-ui.mjs"],
      ["app/sw.js", "41a-gestao-modulos-base.mjs"],
      ["app/sw.js", "41b-gestao-biblioteca-quadro.mjs"],
      ["app/sw.js", "41c-gestao-operacao-relatorios.mjs"],
      ["app/js/00g-carregamento-lazy.mjs", "41a-gestao-modulos-base.mjs"],
      ["app/js/00g-carregamento-lazy.mjs", "41b-gestao-biblioteca-quadro.mjs"],
      ["app/js/00g-carregamento-lazy.mjs", "41c-gestao-operacao-relatorios.mjs"],
      ["teste-contratos.mjs", "gestao etapas2-10"],
      ["teste-app.js", "gestao etapa tab"]]) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    if (!text.includes(needle)) throw new Error(`${file} sem gestao etapas2-10 ${needle}`);
  }
}

// Modulos acima de 60 KB partidos sem mudar comportamento/API:
// validacao gestao em 00h (fabrica injectada, re-exportada via
// HandballContracts) e seccao Gestao do perfil em 04e (importada
// por 04b). Precache/EAGER cobrem os dois ficheiros novos.
{
  const contratos = fs.readFileSync(path.join(root, "app/js/00-contratos-dados.mjs"), "utf8");
  const contratosGestao = fs.readFileSync(path.join(root, "app/js/00h-contratos-gestao.mjs"), "utf8");
  const perfil = fs.readFileSync(path.join(root, "app/js/04b-perfil-atleta.mjs"), "utf8");
  const perfilGestao = fs.readFileSync(path.join(root, "app/js/04e-perfil-gestao.mjs"), "utf8");
  for (const needle of ["00h-contratos-gestao.mjs", "createGestaoContracts",
      "validateGestao:validateGestao", "validateGestaoMutation:validateGestaoMutation"])
    if (!contratos.includes(needle)) throw new Error("contratos sem partilha gestao " + needle);
  for (const needle of ["createGestaoContracts", "function validateGestao(input)",
      "function validateGestaoMutation(store)", "GESTAO_COLLECTIONS"])
    if (!contratosGestao.includes(needle)) throw new Error("00h-contratos-gestao sem " + needle);
  if (/document\.|localStorage|fetch\(|indexedDB|contexto\.mjs/.test(contratosGestao))
    throw new Error("00h-contratos-gestao atravessou fronteira pura");
  for (const needle of ["04e-perfil-gestao.mjs", "gestaoAthleteHtml(cipa,a,escSel,seasonSel,"])
    if (!perfil.includes(needle)) throw new Error("04b-perfil-atleta sem seccao gestao " + needle);
  for (const needle of ["export function gestaoAthleteHtml", "data-athlete-gestao",
      "Presenças, disponibilidade e desenvolvimento"])
    if (!perfilGestao.includes(needle)) throw new Error("04e-perfil-gestao sem " + needle);
  for (const [file, needle] of [
      ["app/sw.js", "00h-contratos-gestao.mjs"],
      ["app/sw.js", "04e-perfil-gestao.mjs"],
      ["app/js/main.mjs", "00h-contratos-gestao.mjs"],
      ["app/js/main.mjs", "04e-perfil-gestao.mjs"]]) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    if (!text.includes(needle)) throw new Error(`${file} sem modulo partido ${needle}`);
  }
}

// v8.150 sync curto/cache/central.
{
  const sync = fs.readFileSync(path.join(root, "app/js/09h-drive-sync.mjs"), "utf8");
  const frag = fs.readFileSync(path.join(root, "app/js/09g-drive-fragmentos.mjs"), "utf8");
  const utils = fs.readFileSync(path.join(root, "app/js/01-utils-xg.mjs"), "utf8");
  const safety = fs.readFileSync(path.join(root, "app/js/09d-drive-inspeccao.mjs"), "utf8");
  for (const needle of ["✓ Sincronizado · Igual", "Fragmentos: ", "escritos · ",
      "deve escrever 0 fragmentos", "fragmentNote.trim()"])
    if (!sync.includes(needle)) throw new Error("relatorio sync curto sem " + needle);
  if (sync.includes('syncGames().length+" jogo(s) na base de dados."+fragmentNote'))
    throw new Error("relatorio sync voltou a parede tecnica");
  for (const needle of ["Detalhe técnico", "document.createElement(\"details\")"])
    if (!utils.includes(needle)) throw new Error("feedback sem detalhe recolhido " + needle);
  for (const needle of ["found=await walk(false)",
      "hint<manifest.revision"])
    if (!frag.includes(needle)) throw new Error("fragmentos sem reparacao " + needle);
  if (safety.includes('assessment.warnings.push("Ascendência provada'))
    throw new Error("aviso falso ascendencia provada voltou");
}

// Contratos de efeitos (Blood adaptado): toda a accao declara
// le/escreve/rede; guarda runtime recusa e repoe escrita fora de ambito.
{
  const central=fs.readFileSync(path.join(root,"app/js/00c-estado-central.mjs"),"utf8");
  const contexto=fs.readFileSync(path.join(root,"app/js/contexto.mjs"),"utf8");
  const contratos=fs.readFileSync(path.join(root,"teste-contratos.mjs"),"utf8");
  const actionKeys=[...central.matchAll(/^  ([A-Z_]+): "(?:domain|navigation|session)\//gm)].map(m=>m[1]);
  const effectKeys=new Set([...central.matchAll(/"([A-Z_]+)"/g)].map(m=>m[1]));
  for(const key of actionKeys)
    if(!effectKeys.has(key)) throw new Error("accao sem contrato de efeitos: "+key);
  for(const needle of ["CENTRAL_ACTION_EFFECTS","le:Object.freeze","escreve:Object.freeze","rede"])
    if(!central.includes(needle)) throw new Error("contratos efeitos sem "+needle);
  for(const needle of ["effectGuardStart","effectGuardCheck","escrita fora de ambito","actionEffects: EFFECTS"])
    if(!contexto.includes(needle)) throw new Error("guarda efeitos sem "+needle);
  if(!contratos.includes("contratos efeitos accoes le escreve rede"))
    throw new Error("teste contratos efeitos em falta");
  const propriedades=fs.readFileSync(path.join(root,"teste-propriedades-sync.mjs"),"utf8");
  const qualidade=fs.readFileSync(path.join(root,"scripts/qualidade.mjs"),"utf8");
  for(const needle of ["seed=0x","diffFragments","tombstone","apagar-vs-editar"])
    if(!propriedades.includes(needle)) throw new Error("propriedades sync sem "+needle);
  if((qualidade.match(/teste-propriedades-sync\.mjs/g)||[]).length<2)
    throw new Error("qualidade sem propriedades sync no rapido e completo");
  // Mutadores nao fazem rede: fetch dentro de callback mutate* e efeito
  // nao declarado (rede vive nos adaptadores/sync, fora da transaccao).
  for(const file of walk(path.join(root,"app/js"))){
    const text=fs.readFileSync(file,"utf8");
    if(/mutate(?:Game|Store)\([^)]*=>\{[^}]*\bfetch\s*\(/s.test(text))
      throw new Error(path.relative(root,file)+" faz fetch dentro de mutador sem efeito rede");
  }
}

// Design etapas 1+2 (1 Jan 2027): tokens canonicos fonte unica extraidos
// do CSS real v8.167.0 sem mudar paleta/aspecto; auditoria jakub+Hallmark
// so corrige Floor (contraste/foco/toque 44/overflow/cor nunca sozinha).
// Orcamento hex hardcoded e decrescente (ratchet): so pode baixar, nunca
// subir para acomodar cor nova fora de token. Antes: 748 ocorrencias /
// 204 unicos no total, 561/121 fora de definicoes de token, 290 definicoes
// de token em camadas. Depois da consolidacao: tectos abaixo.
{
  const css = fs.readFileSync(path.join(root, "app/css/app.css"), "utf8");
  const design = fs.readFileSync(path.join(root, "docs/DESIGN.md"), "utf8");
  const HEX_BUDGET = { totalUnique: 154, hardcodedOcc: 505, hardcodedUnique: 110 };
  const hexAll = css.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  const totalUnique = new Set(hexAll.map(h => h.toLowerCase())).size;
  const outsideTokens = css.replace(/--[\w-]+\s*:[^;{}]+;/g, "");
  const hexHard = outsideTokens.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  const hardUnique = new Set(hexHard.map(h => h.toLowerCase())).size;
  if (totalUnique > HEX_BUDGET.totalUnique)
    throw new Error(`hex unicos ${totalUnique} acima do orcamento design ${HEX_BUDGET.totalUnique}; mapear para token semantico, nao subir o tecto`);
  if (hexHard.length > HEX_BUDGET.hardcodedOcc || hardUnique > HEX_BUDGET.hardcodedUnique)
    throw new Error(`hex hardcoded fora de tokens ${hexHard.length} ocorrencias/${hardUnique} unicos acima do orcamento design ${HEX_BUDGET.hardcodedOcc}/${HEX_BUDGET.hardcodedUnique}`);
  // Fonte unica: um bloco canonico claro + escuro; overrides so por
  // contexto (contraste, transparencia reduzida, print) depois dele.
  const rootBlocks = (css.match(/:root\s*\{/g) || []).length;
  if (rootBlocks > 6)
    throw new Error(`blocos :root a mais (${rootBlocks}); tokens vivem no bloco canonico design etapa1`);
  const tokenDefs = (css.match(/--[\w-]+\s*:/g) || []).length;
  // v8.183.0: +6 tokens semanticos de movimento D3motion (press,
  // feedback, label, hover, panel, unfold), fonte unica; nao e camada.
  if (tokenDefs > 179)
    throw new Error(`definicoes de token ${tokenDefs} acima de 179; nao recriar camadas historicas`);
  for (const dead of ["--hm-bg:#e9eef6", "--hm-bg:#081426", "--hm-bg:#08101f",
      "--hm-surface:#10223d", "--hm-primary-fill:#2456c8", "--hm-muted:#52657d",
      "--hm-radius-lg:16px", "@font-face"])
    if (css.includes(dead))
      throw new Error("camada historica de tokens voltou: " + dead);
  for (const needle of ["Design etapas 1+2 (1 Jan 2027)",
      "fonte unica de tokens", "--hm-slate:#263746", "--hm-teal:#167a7a",
      "--hm-sage:#8fb8a8", "--hm-amber:#f2b544", "--hm-font:Inter,system-ui",
      "--hm-font-display:Georgia", "--hm-space-4:16px", "--hm-radius-md:12px",
      "--hm-control-min:44px", "--hm-motion-press:120ms","--hm-motion-panel:420ms",
      "--hm-live-selected-bg:#dbeafe", "--hm-live-selected-bg:#1e3a8a"])
    if (!css.includes(needle)) throw new Error("design etapa1 sem " + needle);
  // Contraste WCAG calculado dos tokens canonicos (superficie composta
  // sobre o fundo), claro e escuro: texto normal >= 4.5:1.
  const lum = hex => {
    let h = hex.slice(1);
    if (h.length === 3) h = [...h].map(c => c + c).join("");
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
      .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const blend = (fg, alpha, bg) => "#" + [0, 2, 4].map(i =>
    Math.round(alpha * parseInt(fg.slice(1 + i, 3 + i), 16) +
      (1 - alpha) * parseInt(bg.slice(1 + i, 3 + i), 16))
      .toString(16).padStart(2, "0")).join("");
  const themes = {
    claro: { bg: "#dce8e3", surface: blend("#fffcf3", 0.94, "#dce8e3"),
      text: "#1d2b36", muted: "#465f63", primary: "#12647c", away: "#a83232",
      accent: "#9a5b08", ok: "#1f7049", violet: "#5f4b9b", focus: "#0b6e7e",
      onAccent: "#3d2703", accentSoft: "#fbeccd" },
    escuro: { bg: "#17242e", surface: blend("#273a46", 0.94, "#17242e"),
      text: "#f4f1e6", muted: "#c2d2ca", primary: "#8fd0dd", away: "#ffb0a6",
      accent: "#f4bd55", ok: "#9fe0b2", violet: "#c9b8ff", focus: "#f2b544",
      onAccent: "#ffe4ae", accentSoft: "#57431f" }
  };
  for (const [theme, t] of Object.entries(themes))
    for (const fg of ["text", "muted", "primary", "away", "accent", "ok", "violet", "focus"]) {
      const r = ratio(t[fg], t.surface);
      if (r < 4.5)
        throw new Error(`contraste design ${theme} ${fg}/superficie ${r.toFixed(2)} < 4.5`);
      if (!css.includes(t[fg]))
        throw new Error(`token de contraste ${theme} ${fg} ${t[fg]} nao esta no CSS canonico`);
    }
  for (const fill of ["#12647c", "#a83232", "#8a5207", "#1f7049", "#167a7a", "#5f4b9b"])
    if (ratio("#ffffff", fill) < 4.5)
      throw new Error(`branco sobre fill ${fill} abaixo de 4.5`);
  // Floor etapa2: toque 44, foco visivel, cor nunca sozinha.
  for (const needle of [".recoveryActions .hm-btn{min-height:44px",
      ".clipEditCategories label{display:inline-flex;gap:8px;align-items:center;min-height:44px",
      ".agendaOther{background:var(--hm-accent-fill)",
      ".agendaSub18{background:var(--hm-violet-fill);border-radius:2px}",
      ".coverageDot.missing{background:var(--hm-away-fill);clip-path:",
      ".gestaoBoardSelected{outline:3px solid var(--hm-amber)",
      ".relTone-green{color:var(--hm-ok)}", ".liveKpi-amber{color:var(--hm-accent)}",
      ".discWarn{font-size:13px;font-weight:900;color:var(--hm-accent)}",
      "#panel-live,#panel-live *,#panel-live *::before"])
    if (!css.includes(needle)) throw new Error("design etapa2 Floor sem " + needle);
  if (/\.gestaoMonthChip\{[^}]*min-height:32px/.test(css) ||
      /\.recoveryActions \.hm-btn\{min-height:42px/.test(css))
    throw new Error("alvo de toque abaixo de 44px voltou (design etapa2)");
  // DESIGN.md: 9 seccoes da identidade propria + recibo de fidelidade.
  for (const needle of ["## 1. Tema e identidade", "## 2. Paleta semantica",
      "## 3. Tipografia", "## 4. Componentes e estados",
      "## 5. Layout e espacamento", "## 6. Elevacao, raio e movimento",
      "## 7. Fazer / nao fazer", "## 8. Responsivo e toque",
      "## 9. Recibo de fidelidade e orcamentos",
      "sem `@font-face`", "slate", "teal", "sage", "amber",
      "orcamento decrescente"])
    if (!design.includes(needle)) throw new Error("DESIGN.md design etapas1+2 sem " + needle);
}
