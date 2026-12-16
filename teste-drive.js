const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const APP_DIR = process.env.HOME + "/workspace/handball_muse/app/";
// Fase 2: JSDOM nao executa ES modules/imports. O harness inline o nucleo
// ES transformado (exports/imports removidos, contratos/posses em IIFE para
// espelhar o ambito de modulo) e depois os classicos na ordem de main.mjs.
// Os exports reais sao provados separadamente em teste-core.mjs (Node).
function inlineCore(){
  const read=f=>fs.readFileSync(APP_DIR+"js/"+f,"utf8");
  const strip=s=>s.replace(/^import[^;]+;\s*$/gm,"").replace(/^export\s+/gm,"");
  const main=read("main.mjs");
  const classic=[...main.matchAll(/"([0-9][^"]+\.js)"/g)].map(m=>m[1]);
  const parts=[
    "(()=>{\n"+strip(read("00-contratos-dados.mjs"))+"\n})();",
    strip(read("01-utils-xg.mjs")),
    "(()=>{\n"+strip(read("12-etapa4-posses.mjs"))+"\n})();",
    ...classic.map(read)
  ];
  return parts.map(c=>"<script>"+c+"</"+"script>").join("\n");
}
const html = fs.readFileSync(APP_DIR + "index.html", "utf8")
  .replace(/<link rel="stylesheet"[^>]*>/, "")
  .replace(/<script type="module" src="js\/main\.mjs"><\/script>/, inlineCore);
const errors = [], calls = [];
const baseGame = (id, name, updatedAt, events = []) => ({
  id, name, date: "2026-12-14", createdAt: updatedAt, updatedAt,
  homeName: "Equipa A", oppName: "Equipa B", teamName:"Equipa A", competition:"Campeonato Teste",
  rosters: { ["Lusi"+"tano"]: [[11, "Jogadora Um"]], "Adversário": [[10, "Jogadora Tres"]] },
  events, team: "Lusi"+"tano", player: null, situacao: "Igualdade", situacaoManual: false,
  gr: null, grAdv: null, clockStart: null, clockElapsed: 0, part: 1,
  defLus: "6-0", defAdv: "6-0", courtFlip: false
});
const localGame = Object.assign(baseGame("local1", "Equipa A x Equipa B", "2026-12-14T10:00:00.000Z",
  [{id:"local-ev",t:30,parte:1,equipa:"Lusi"+"tano",numero:11,jogadora:"Jogadora Um",resultado:"Perda Bola",situacao:"Igualdade"}]),
  {season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
   competition:"Campeonato Teste",jornada:"J07",date:"2026-12-12"});
const deletedGame = baseGame("deleted1", "Jogo apagado", "2026-12-14T09:00:00.000Z");
const remoteGame = baseGame("remote1", "Jogo de outro aparelho", "2026-12-14T11:00:00.000Z");
const remoteLocalNewer = baseGame("local1", "Jogo local mais recente na Drive", "2026-12-14T12:00:00.000Z",
  [{ id:"remote-ev", t: 60, parte: 1, equipa: "Lusi"+"tano", numero: 11, jogadora: "Jogadora Um", resultado: "Golo", tipo: "Penetração", zona: "Centro", situacao: "Igualdade" }]);
const remoteDb = {
  schema: "handball_muse_database", version: 1, revision: 7,
  updatedAt: "2026-12-14T12:00:00.000Z", deviceId: "outro", current: "remote1",
  games: [remoteLocalNewer, remoteGame, deletedGame],
  deletedGames: { deleted1: "2026-12-14T12:30:00.000Z" },
  treinos: [
    {id:"treino-remoto",date:"2026-12-15",season:"2026-27",escalao:"Sub18 Feminino",teamName:"Equipa A",
     focus:"Transicao",durationMin:75,createdAt:"2026-12-15T18:00:00.000Z",updatedAt:"2026-12-15T19:00:00.000Z",
     presencas:[{cipa:"999999",numero:11,nome:"Jogadora Um",presente:true,carga:6,duracaoMin:70,cargaTotal:420}]},
    {id:"treino-apagado",date:"2026-12-14",season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
     focus:"Defesa",durationMin:60,createdAt:"2026-12-14T18:00:00.000Z",updatedAt:"2026-12-14T19:00:00.000Z",presencas:[]}
  ],
  deletedTreinos: {},
  fap: { escaloes: { senior: { equipas: [{nome:"Equipa A"}], jogos: [], classificacao: [] } } },
  atletas: { "999999": { cipa:"999999", nomeCompleto:"Jogadora Um Teste", nomeCurto:"Jogadora Um",
    dataNascimento:"2001-01-29", updatedAt:"2026-12-14T12:00:00.000Z",
    inscricoes:[{epoca:"2026-27",escalao:"Sénior Feminino",equipa:"Equipa A",
      campeonato:"Campeonato Teste",jornada:"J07",numero:11}] } }
};
const dom = new JSDOM(html, {
  url: "https://andrebitz.github.io/handball_muse/app/index.html",
  runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.alert = () => {}; window.confirm = () => true;
    window.navigator.vibrate = () => {};
    window.URL.createObjectURL = () => "blob:x";
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.addEventListener("error", e => errors.push(e.message));
    window.localStorage.setItem("muse_andebol_v2", JSON.stringify({
      games: [localGame, deletedGame], current: "local1",
      treinos: [{id:"treino-local",date:"2026-12-13",season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
        focus:"Finalizacao",durationMin:80,createdAt:"2026-12-13T18:00:00.000Z",updatedAt:"2026-12-13T19:00:00.000Z",
        presencas:[{cipa:"999999",numero:11,nome:"Jogadora Um",presente:true,carga:7,duracaoMin:70,cargaTotal:490}]}],
      deletedTreinos: {"treino-apagado":"2026-12-15T20:00:00.000Z"},
      deletedGames: {}, pendingDriveSync: true, deviceId: "teste"
    }));
    window.localStorage.setItem("muse_andebol_drive_v1", JSON.stringify({
      clientId: "123456789-abc123.apps.googleusercontent.com",
      apiKey: "AIzaTeste12345678901234567890",
      folderId: "pasta-raiz-teste",
      folderName: "handballmuse", folderChosen: true, database: true
    }));
  }
});
const w = dom.window, d = w.document;
const fake = d.createElement("script");
fake.src = "https://accounts.google.com/gsi/client";
d.head.appendChild(fake);
w.google = { accounts: { oauth2: { initTokenClient: cfg => ({
  requestAccessToken: () => cfg.callback({ access_token: "token-teste", expires_in: 3600 })
}) } } };
w.fetch = async (url, options = {}) => {
  const u = String(url), body = String(options.body || "");
  calls.push({ url: u, method: options.method || "GET", body });
  let data;
  if (u.includes("/drive/v3/files?q=")) {
    const q = decodeURIComponent(u);
    data = q.includes("handball_muse_base_dados.json")
      ? { files: [{ id: "db1", name: "handball_muse_base_dados.json" }] }
      : { files: [] };
  } else if (u.includes("/drive/v3/files?fields=")) {
    const meta = JSON.parse(body); data = { id: "folder-" + meta.name, name: meta.name, mimeType: meta.mimeType };
  } else if (u.includes("/drive/v3/files/db1?alt=media")) {
    data = remoteDb;
  } else {
    const name = body.includes("handball_muse_base_dados.json") ? "handball_muse_base_dados.json"
      : body.includes(".csv") ? "jogo.csv" : "jogo.json";
    data = { id: "id-" + name, name, webViewLink: "https://drive.google.com/file/d/id-" + name };
  }
  return { ok: true, status: 200, text: async () => JSON.stringify(data) };
};
(async () => {
  d.getElementById("driveDryRunBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 150));
  const dryUploads = calls.filter(c => c.url.includes("/upload/")).length;
  d.getElementById("driveSyncBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 150));
  const saved = JSON.parse(w.localStorage.getItem("muse_andebol_v2"));
  const dbUpload = [...calls].reverse().find(c => c.url.includes("/upload/drive/v3/files/db1"));
  const checks = [
    ["inventário pré-configuração visível", d.getElementById("preflightInventory").textContent.includes("Inventário deste aparelho")],
    ["simulação não grava na Drive", dryUploads === 0 && d.getElementById("dryRunResult").textContent.includes("Simulação sem gravar")],
    ["checklist de configuração visível", d.getElementById("driveChecklist").textContent.includes("Client ID guardado")],
    ["fusão mantém jogo local e jogo remoto", saved.games.some(g => g.id === "local1") && saved.games.some(g => g.id === "remote1")],
    ["conflito fica com versão mais recente", saved.games.find(g => g.id === "local1").name.includes("mais recente")],
    ["jogo apagado não regressa", !saved.games.some(g => g.id === "deleted1") && !!saved.deletedGames.deleted1],
    ["base de dados gravada na Drive com revisão seguinte", !!dbUpload && dbUpload.body.includes('"revision": 8') && dbUpload.body.includes("remote1")],
    ["sincronização deixa de estar pendente", saved.pendingDriveSync === false],
    ["estado mostra base sincronizada", d.getElementById("driveStatus").textContent.includes("Base de dados sincronizada")],
    ["CIPA ligado ao plantel sem aparecer no ecrã", JSON.stringify(saved).includes("999999") && !d.body.textContent.includes("999999")],
    ["data de nascimento oculta no ecrã", !d.body.textContent.includes("2001-01-29")],
    ["classificação época/escalão/equipa/campeonato visível", d.getElementById("gameInfo").textContent.includes("2026-27 · Sénior Feminino · Equipa A · Campeonato Teste")],
    ["fusão por eventos não perde nenhum aparelho", saved.games.find(g=>g.id==="local1").events.length===2],
    ["backup datado antes de sobrescrever", calls.some(c=>c.body.includes("handball_muse_base_dados_")&&c.body.includes("_rev7.json"))],
    ["payload sem data de nascimento completa", !!dbUpload && !dbUpload.body.includes("dataNascimento") && dbUpload.body.includes("anoNascimento")],
    ["FAP remoto preservado no merge (aparelho sem FAP não apaga)", !!(saved.fap && saved.fap.escaloes && saved.fap.escaloes.senior)],
    ["payload com checksum de integridade", !!dbUpload && dbUpload.body.includes('"checksum"')],
    ["integridade rejeita jogo duplicado", (()=>{try{w.validateDatabaseObject({schema:"handball_muse_database",games:[{id:"x",events:[]},{id:"x",events:[]}]} ,"teste");return false;}catch(e){return true;}})()],
    ["índice de adversários na base", !!dbUpload && dbUpload.body.includes("adversarios") && dbUpload.body.includes("caminhoCanonico")],
    ["sync leve: FAP separado gravado antes da base central", (()=>{const fi=calls.findIndex(c=>c.body.includes("handball_muse_fap.json"));const di=calls.findIndex(c=>c.url.includes("/upload/drive/v3/files/db1"));return fi>=0&&di>fi;})()],
    ["sync leve: base central sem escaloes pesados, com referencia FAP", !!dbUpload && dbUpload.body.includes('"ref": "handball_muse_fap.json"') && !dbUpload.body.includes('"senior"')],
    ["aparelho novo: merge com referencia resolvida preserva FAP", !!(saved.fap&&saved.fap.escaloes)],
    ["treinos fundem local e remoto sem misturar escaloes", saved.treinos.some(t=>t.id==="treino-local"&&t.escalao==="Sénior Feminino") && saved.treinos.some(t=>t.id==="treino-remoto"&&t.escalao==="Sub18 Feminino")],
    ["treino apagado nao regressa no merge", !saved.treinos.some(t=>t.id==="treino-apagado") && !!saved.deletedTreinos["treino-apagado"]],
    ["payload Drive inclui treinos e carga", !!dbUpload && dbUpload.body.includes('"treinos"') && dbUpload.body.includes('"cargaTotal": 490')],
    ["interface explicita de modulos", !!(w.HandballModules&&w.HandballModules["09b-drive-merge-sync"].includes("syncDriveDatabase"))]
  ];
  d.getElementById("driveUploadBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 200));
  const uploads = calls.filter(c => c.url.includes("/upload/drive/v3/files"));
  checks.push(
    ["eventos.csv guardado na pasta do jogo", uploads.some(c => c.body.includes("eventos.csv"))],
    ["jogo.json guardado na pasta do jogo", uploads.some(c => c.body.includes("jogo.json"))],
    ["estrutura de pastas criada", calls.some(c => c.body.includes("2026-27")) && calls.some(c => c.body.includes("Sénior Feminino")) && calls.some(c => c.body.includes("Jogos"))],
    ["índice apontador na pasta adversária", uploads.some(c => c.body.includes("indice_jogos.json"))],
    ["sem erros JS", errors.length === 0]
  );
    let fail = 0;
  checks.forEach(([name, ok]) => { console.log((ok ? "  ✓ " : "  ✗ ") + name); if (!ok) fail++; });
  if (fail) console.log("CALLS", calls, "SAVED", saved, "ERRORS", errors);
  process.exit(fail ? 1 : 0);
})();
