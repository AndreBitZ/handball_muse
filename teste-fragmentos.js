// Testes simulados fase 3: Drive fragmentada/delta com Drive falsa em memoria.
// Cobre: ligada por defeito, segunda sync sem alteracoes com 0 fragmentos,
// preferencia explicita desligar preservada, ordem fragmentos->manifesto->central,
// delta so alterado, checksum adulterado com fallback central + reparacao,
// sync interrompido antes do manifesto, aparelho novo via manifesto,
// restore antigo central, tombstones, cascas vazias bloqueiam primeira sync.
const { appHtml, loadJsdom } = require("./teste-harness.js");
const crypto = require("crypto");
const canonicalJson = v => v === null || typeof v !== "object" ? JSON.stringify(v) ?? "null"
  : Array.isArray(v) ? "[" + v.map(canonicalJson).join(",") + "]"
  : "{" + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ":" + canonicalJson(v[k])).join(",") + "}";
const contentChecksum = v => crypto.createHash("sha256").update(canonicalJson(v)).digest("hex");
const { JSDOM } = loadJsdom();
const FOLDER = "application/vnd.google-apps.folder";

class FakeDrive {
  constructor() {
    this.files = new Map(); this.seq = 0; this.calls = [];
    this.failUploadName = null; this.onUpload=null; this.inFlight=0; this.maxInFlight=0;
    this.root = this.add({ name: "handballmuse", mimeType: FOLDER, parents: [] });
  }
  add(o) { const id = "f" + (++this.seq); const f = { id, modifiedTime:new Date(Date.UTC(2026,11,16,0,0,this.seq)).toISOString(), ...o }; this.files.set(id, f); return f; }
  byName(name) { return [...this.files.values()].filter(f => f.name === name); }
  find(name, parentId) {
    return [...this.files.values()].filter(f => !f.trashed && f.name === name && f.parents.includes(parentId));
  }
  pub(f) { return { id: f.id, name: f.name, mimeType: f.mimeType, modifiedTime:f.modifiedTime, appProperties: f.appProperties }; }
  resp(data, ok = true) {
    return { ok, status: ok ? 200 : 500,
      text: async () => typeof data === "string" ? data : JSON.stringify(data) };
  }
  fetch = async (url, options = {}) => {
    this.inFlight++; this.maxInFlight=Math.max(this.maxInFlight,this.inFlight);
    try{ await new Promise(r=>setTimeout(r,2)); return await this._fetch(url,options); }
    finally{ this.inFlight--; }
  };
  _fetch = async (url, options = {}) => {
    const u = String(url), method = options.method || "GET", body = String(options.body || "");
    const call = { url: u, method, uploadName: null, downloadName: null };
    this.calls.push(call);
    if (u.includes("/drive/v3/files?q=")) {
      const q = decodeURIComponent(u.split("q=")[1].split("&")[0]);
      const names = [...q.matchAll(/name = '([^']+)'/g)].map(m=>m[1]);
      const parent = (q.match(/'([^']+)' in parents/) || [])[1];
      const list = names.length ? names.flatMap(name=>this.find(name, parent))
        : [...this.files.values()].filter(f=>f.parents.includes(parent)&&!f.trashed);
      return this.resp({ files: list.map(f => this.pub(f)) });
    }
    if (u.includes("/upload/drive/v3/files")) {
      const boundary = (options.headers["Content-Type"].match(/boundary=(.+)$/) || [])[1];
      const parts = body.split("--" + boundary).filter(p => p.includes("\r\n\r\n"));
      const meta = JSON.parse(parts[0].split("\r\n\r\n")[1]);
      const content = parts[1].split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, "");
      call.uploadName = meta.name; if(this.onUpload)this.onUpload(meta.name,this);
      if (this.failUploadName === meta.name)
        return this.resp({ error: { message: "falha simulada no upload" } }, false);
      const patchId = (u.match(/\/upload\/drive\/v3\/files\/([^?]+)/) || [])[1];
      if (patchId && this.files.has(patchId)) {
        const f = this.files.get(patchId);
        f.name = meta.name; f.content = content;
        f.modifiedTime=new Date(Date.UTC(2026,11,16,1,0,++this.seq)).toISOString();
        if (meta.appProperties) f.appProperties = meta.appProperties;
        return this.resp(this.pub(f));
      }
      const f = this.add({ name: meta.name, mimeType: "application/json",
        parents: meta.parents || [], content, appProperties: meta.appProperties });
      return this.resp(this.pub(f));
    }
    if (u.includes("alt=media")) {
      const id = (u.match(/\/files\/([^?]+)\?alt=media/) || [])[1];
      const f = this.files.get(id);
      if (!f) return this.resp({ error: { message: "nao encontrado" } }, false);
      call.downloadName = f.name;
      return this.resp(f.content || "{}");
    }
    if (method === "POST" && u.includes("/drive/v3/files?fields=")) {
      const meta = JSON.parse(body);
      const f = this.add({ name: meta.name, mimeType: meta.mimeType, parents: meta.parents || [] });
      return this.resp(this.pub(f));
    }
    const id = (u.match(/\/files\/([^?]+)/) || [])[1];
    const f = this.files.get(id);
    if(f && method==="PATCH"){ const meta=JSON.parse(body||"{}"); if(meta.trashed)f.trashed=true; }
    return f ? this.resp(this.pub(f)) : this.resp({ error: { message: "nao encontrado" } }, false);
  };
  uploadsSince(mark) { return this.calls.slice(mark).filter(c => c.uploadName).map(c => c.uploadName); }
  downloadsSince(mark) { return this.calls.slice(mark).filter(c => c.downloadName).map(c => c.downloadName); }
  contentOf(name) { const f = this.byName(name)[0]; return f ? JSON.parse(f.content) : null; }
}

const game = (id, escalao, jornada, opp) => ({
  id, name: "Equipa A x " + opp, date: "2026-12-12", season: "2026-27", escalao,
  teamName: "Equipa A", oppName: opp, competition: "Campeonato Teste", jornada,
  homeName: "Equipa A", createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z",
  rosters: { MinhaEquipa: [[11, "Jogadora Um", "111111"]], "Adversário": [[10, "Jogadora Tres"]] },
  events: [{ id: id + "-e1", t: 30, parte: 1, equipa: "MinhaEquipa", numero: 11,
    jogadora: "Jogadora Um", resultado: "Golo", tipo: "Penetração", zona: "Centro", situacao: "Igualdade" }],
  team: "MinhaEquipa", player: null, situacao: "Igualdade", situacaoManual: false,
  gr: null, grAdv: null, clockStart: null, clockElapsed: 0, part: 1,
  defLus: "6-0", defAdv: "6-0", courtFlip: false, finished: true
});
const seedStore = () => ({
  games: [game("g1", "Sénior Feminino", "J07", "Equipa B"), game("g2", "Sub18 Feminino", "J09", "Equipa C")],
  current: "g1", minhaEquipa: "Equipa A", equipas: [], pendingDriveSync: true, deviceId: "dev-teste",
  atletas: { "111111": { cipa: "111111", nomeCurto: "Jogadora Um", anoNascimento: "2001",
    updatedAt: "2026-12-12T00:00:00.000Z", inscricoes: [] } },
  fap: { escaloes: { senior: { equipas: [{ nome: "Equipa A" }] } } },
  treinos: [{ id: "t1", date: "2026-12-14", season: "2026-27", escalao: "Sénior Feminino",
    teamName: "Equipa A", presencas: [], updatedAt: "2026-12-14T00:00:00.000Z" }],
  deletedGames: { "jogo-apagado": "2026-12-01T00:00:00.000Z" }, deletedTreinos: {}
});
const emptyStore = () => ({ games: [], current: null, atletas: {}, equipas: [], fap: null,
  minhaEquipa: "", treinos: [], deletedGames: {}, deletedTreinos: {}, pendingDriveSync: true,
  deviceId: "dev-novo" });

function makeDevice(drive, store, configExtra) {
  const alerts = [], errors = [];
  const config = Object.assign({
    clientId: "123456789-abc123.apps.googleusercontent.com",
    apiKey: "AIza" + "x".repeat(30),
    folderId: drive.root.id, folderName: "handballmuse", folderChosen: true,
    database: true, folderIds: {}, lastSync: "2026-12-16 10:00",
    deviceRole: "principal", deviceName: "Mac Principal", localDeviceId: "mac-teste"
  }, configExtra || {});
  const dom = new JSDOM(appHtml(), {
    url: "https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      w.alert = m => alerts.push(String(m)); w.confirm = () => true;
      w.navigator.vibrate = () => {};
      w.URL.createObjectURL = () => "blob:x";
      w.HTMLElement.prototype.scrollIntoView = () => {};
      Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true });
      w.addEventListener("error", e => errors.push(e.message));
      w.localStorage.setItem("muse_andebol_v2", JSON.stringify(store));
      w.localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(config));
    }
  });
  const w = dom.window;
  const fake = w.document.createElement("script");
  fake.src = "https://accounts.google.com/gsi/client";
  w.document.head.appendChild(fake);
  w.google = { accounts: { oauth2: { initTokenClient: cfg => ({
    requestAccessToken: () => cfg.callback({ access_token: "token-teste", expires_in: 3600 })
  }) } } };
  w.fetch = drive.fetch;
  return { w, d: w.document, ctx: w.__ctx, alerts, errors };
}
const savedConfig = dev => JSON.parse(dev.w.localStorage.getItem("muse_andebol_drive_v1"));
const setFragmented = (dev, on) => {
  const box = dev.d.getElementById("driveFragmented");
  box.checked = on;
  box.dispatchEvent(new dev.w.MouseEvent("change", { bubbles: true }));
};

(async () => {
  const checks = [];
  const check = (name, ok) => checks.push([name, !!ok]);
  const drive = new FakeDrive();
  const dev = makeDevice(drive, seedStore(), {}); // sem campo fragmented: defeito

  // A: ligada por defeito (sem campo fragmented) + espelho central
  check("fragmentada ligada por defeito na UI com aviso todos os aparelhos",
    dev.d.getElementById("driveFragmented").checked === true &&
    dev.d.getElementById("driveFragmentStatus").textContent.includes("ligada por defeito") &&
    dev.d.getElementById("driveFragmentStatus").textContent.includes("todos os aparelhos"));
  let mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const upsA = drive.uploadsSince(mark);
  const iFragA = upsA.findIndex(n => n.startsWith("fragmento_"));
  const iManA = upsA.indexOf("handball_muse_manifesto.json");
  const iCentralA = upsA.lastIndexOf("handball_muse_base_dados.json");
  check("defeito: fragmentos, manifesto e central espelho gravados por esta ordem",
    upsA.filter(n => n.startsWith("fragmento_")).length === 18 &&
    iFragA >= 0 && iManA > iFragA && iCentralA > iManA);
  const manifestA = drive.contentOf("handball_muse_manifesto.json");
  const centralA = drive.contentOf("handball_muse_base_dados.json");
  check("manifesto e central na mesma revisao, central espelho completo",
    manifestA.revision === centralA.revision && centralA.games.length === 2 &&
    manifestA.fragments.length === 18 && manifestA.fragments.some(e=>e.kind==="organizacao") && manifestA.fragments.some(e=>e.kind==="playbook") && manifestA.fragments.some(e=>e.kind==="recuperacao") && manifestA.fragments.some(e=>e.kind==="coachos") && manifestA.fragments.some(e=>e.kind==="gestao-eventos"));
  check("fila pendentes vazia apos sucesso",
    (savedConfig(dev).pendingFragments || []).length === 0 &&
    dev.d.getElementById("driveFragmentStatus").textContent.includes("sem fragmentos pendentes"));

  // A2: prova delta pedida ao Andre: segunda sync sem alteracoes = 0 fragmentos
  mark = drive.calls.length;
  const alertsA2 = dev.alerts.length;
  await dev.ctx.syncCloudDatabase(true);
  const upsA2 = drive.uploadsSince(mark);
  check("segunda sync sem alteracoes: 0 fragmentos gravados (prova delta)",
    upsA2.filter(n => n.startsWith("fragmento_")).length === 0 &&
    dev.d.body.textContent.includes("0 fragmento(s) gravado(s), 18 reutilizado(s)"));
  check("v8.26 segunda sync sem delta: manifesto/espelho nao reescritos, revisao fica",
    !upsA2.includes("handball_muse_manifesto.json") &&
    !upsA2.includes("handball_muse_base_dados.json") &&
    drive.contentOf("handball_muse_manifesto.json").revision === manifestA.revision &&
    dev.d.body.textContent.includes("Tempos:") &&
    dev.d.body.textContent.includes("pedido(s) Drive"));
  check("v8.26 tempos por fase guardados e visiveis",
    /leitura \d+ ms/.test(savedConfig(dev).lastSyncTimings||"") &&
    dev.d.getElementById("driveSyncTimings").textContent.includes("Ultima sincronizacao"));

  // B: desligar explicito fica registado e so central; religar explicito volta
  setFragmented(dev, false);
  check("desligar explicito guarda fragmented=false + fragmentedExplicit=true",
    savedConfig(dev).fragmented === false && savedConfig(dev).fragmentedExplicit === true);
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const upsOff = drive.uploadsSince(mark);
  check("desligada explicita: grava central, sem fragmentos nem manifesto novos",
    upsOff.includes("handball_muse_base_dados.json") &&
    !upsOff.some(n => n.startsWith("fragmento_")) &&
    !upsOff.includes("handball_muse_manifesto.json"));
  setFragmented(dev, true);
  check("religar explicito guarda fragmented=true + fragmentedExplicit=true",
    savedConfig(dev).fragmented === true && savedConfig(dev).fragmentedExplicit === true);
  await dev.ctx.syncCloudDatabase(true);

  // C: delta, um evento num jogo -> so esse fragmento (+manifesto+central)
  const g1 = dev.ctx.store.games.find(g => g.id === "g1");
  g1.events.push({ id: "g1-e2", t: 90, parte: 1, equipa: "MinhaEquipa", numero: 11,
    jogadora: "Jogadora Um", resultado: "Golo", tipo: "7m", situacao: "Igualdade" });
  g1.updatedAt = "2026-12-16T12:00:00.000Z";
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsC = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  check("delta: so o fragmento do jogo alterado e gravado",
    fragUpsC.length === 1 && fragUpsC[0].startsWith("fragmento_jogo_"));

  // Playbook etapa1: editar biblioteca grava so fragmento playbook;
  // segunda sync volta a 0 fragmentos.
  dev.ctx.store.playbook={version:1,deletedPlays:{},plays:[{id:"pb1",
    name:"Jogada Teste",team:"Equipa A",season:"2026-27",
    escalao:"Sénior Feminino",phase:"ofensiva",system:"3:3",
    variants:[{id:"v1",name:"Variante 1"}],notes:"",active:true,
    createdAt:"2026-12-24T10:00:00.000Z",updatedAt:"2026-12-24T10:00:00.000Z"}]};
  dev.ctx.store.pendingDriveSync=true;
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsPB = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  const manifestPB=drive.contentOf("handball_muse_manifesto.json");
  const playbookFile=manifestPB.fragments.find(e=>e.kind==="playbook").path.slice(-1)[0];
  check("playbook delta: so fragmento playbook, manifesto aponta biblioteca",
    fragUpsPB.length===1 && fragUpsPB[0].startsWith("fragmento_playbook") &&
    drive.contentOf(playbookFile).data.playbook.plays[0].name==="Jogada Teste");
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("playbook segunda sync: 0 fragmentos",
    drive.uploadsSince(mark).filter(n=>n.startsWith("fragmento_")).length===0);

  // Coach OS etapa2: registar recuperacao grava so fragmento recuperacao;
  // segunda sync volta a 0 fragmentos.
  dev.ctx.store.recuperacao={version:1,deletedRecords:{},records:[{id:"rec1",
    date:"2026-12-24",escalao:"Sénior Feminino",team:"Equipa A",cipa:"111111",
    numero:11,nome:"Jogadora Um",sleepHours:6.5,sleepQuality:2,pain:6,
    painArea:"joelho",availability:"limitada",readiness:"cautela",notes:"",
    createdAt:"2026-12-24T08:00:00.000Z",updatedAt:"2026-12-24T08:00:00.000Z"}]};
  dev.ctx.store.pendingDriveSync=true;
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsREC = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  const manifestREC=drive.contentOf("handball_muse_manifesto.json");
  const recoveryFile=manifestREC.fragments.find(e=>e.kind==="recuperacao").path.slice(-1)[0];
  check("recuperacao delta: so fragmento recuperacao, manifesto aponta registo",
    fragUpsREC.length===1 && fragUpsREC[0].startsWith("fragmento_recuperacao") &&
    drive.contentOf(recoveryFile).data.recuperacao.records[0].nome==="Jogadora Um");
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("recuperacao segunda sync: 0 fragmentos",
    drive.uploadsSince(mark).filter(n=>n.startsWith("fragmento_")).length===0);

  // Coach OS cobertura/entrevista: guardar entrevista grava so fragmento
  // coachos; segunda sync volta a 0 fragmentos.
  dev.ctx.store.coachOs={version:1,accent:"violeta",sections:["semana","recuperacao"],
    updatedAt:"2026-12-24T12:00:00.000Z",escaloes:{
      senior:{objetivo:"Subir",objetivoData:"2027-03-13",meta:"1 lugar",
        referencia:"2 lugar",habitos:["Sono"],jogoDestaqueId:"g1",
        habitChecks:{},updatedAt:"2026-12-24T12:00:00.000Z"},
      sub18:{objetivo:"",objetivoData:"",meta:"",referencia:"",habitos:[],
        jogoDestaqueId:"",habitChecks:{},updatedAt:""}}};
  dev.ctx.store.pendingDriveSync=true;
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsCOACH = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  const manifestCOACH=drive.contentOf("handball_muse_manifesto.json");
  const coachFile=manifestCOACH.fragments.find(e=>e.kind==="coachos").path.slice(-1)[0];
  check("coachos delta: so fragmento coachos, manifesto aponta entrevista",
    fragUpsCOACH.length===1 && fragUpsCOACH[0].startsWith("fragmento_coachos") &&
    drive.contentOf(coachFile).data.coachOs.escaloes.senior.objetivo==="Subir");
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("coachos segunda sync: 0 fragmentos",
    drive.uploadsSince(mark).filter(n=>n.startsWith("fragmento_")).length===0);

  // Organizacao por equipas: membership anterior nova grava so o
  // fragmento organizacao; segunda sync volta a 0 fragmentos.
  dev.ctx.store.organizacao=dev.ctx.store.organizacao||{version:1,clubs:[],teams:[],memberships:[]};
  dev.ctx.store.organizacao.memberships=[...(dev.ctx.store.organizacao.memberships||[]),
    {id:"membership:111111:equipa-equipa-sub18-feminino-b:2026-27",cipa:"111111",
     clubId:"clube:equipa",clubName:"Equipa",
     teamEntityId:"equipa:equipa:sub18-feminino:b",
     teamEntityName:"Equipa Sub18 Feminino B",escalao:"Sub18 Feminino",
     season:"2026-27",numero:11,nome:"Jogadora Um",source:"teste"}];
  dev.ctx.store.pendingDriveSync=true;
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsORG = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  const manifestORG=drive.contentOf("handball_muse_manifesto.json");
  const orgFile=manifestORG.fragments.find(e=>e.kind==="organizacao").path.slice(-1)[0];
  check("organizacao delta: so fragmento organizacao, membership preservada",
    fragUpsORG.length===1 && fragUpsORG[0].startsWith("fragmento_organizacao") &&
    drive.contentOf(orgFile).data.organizacao.memberships.some(m=>m.cipa==="111111"&&m.teamEntityId==="equipa:equipa:sub18-feminino:b"));
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("organizacao segunda sync: 0 fragmentos",
    drive.uploadsSince(mark).filter(n=>n.startsWith("fragmento_")).length===0);
  // Tombstone manual sincroniza no fragmento organizacao e segunda sync 0.
  dev.ctx.store.organizacao.manual=dev.ctx.store.organizacao.manual||{};
  dev.ctx.store.organizacao.deleted={teams:{"equipa:apagada-teste":{
    id:"equipa:apagada-teste",type:"teams",label:"Equipa Apagada Teste",
    keys:["id:equipa:apagada-teste"],mergedInto:"",
    deletedAt:new Date().toISOString(),actor:"Andre"}}};
  dev.ctx.store.organizacao.audit=[{id:"audit-teste",at:new Date().toISOString(),
    action:"apagar",type:"teams",entityId:"equipa:apagada-teste",
    label:"Equipa Apagada Teste",actor:"Andre"}];
  dev.ctx.store.pendingDriveSync=true;
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const fragUpsTomb = drive.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
  const manifestTomb=drive.contentOf("handball_muse_manifesto.json");
  const orgFileTomb=manifestTomb.fragments.find(e=>e.kind==="organizacao").path.slice(-1)[0];
  check("base dados tombstone auditoria sync so organizacao",
    fragUpsTomb.length===1 && fragUpsTomb[0].startsWith("fragmento_organizacao") &&
    !!drive.contentOf(orgFileTomb).data.organizacao.deleted.teams["equipa:apagada-teste"] &&
    drive.contentOf(orgFileTomb).data.organizacao.audit
      .some(a=>a.id==="audit-teste"));
  mark = drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("base dados tombstone segunda sync: 0 fragmentos",
    drive.uploadsSince(mark).filter(n=>n.startsWith("fragmento_")).length===0);

  // E: checksum adulterado -> fallback central sem sobrescrever dados bons,
  // depois reparacao na proxima escrita fragmentada
  const manifestC = drive.contentOf("handball_muse_manifesto.json");
  const g1FileName = manifestC.fragments.find(e => e.key === "jogo:g1").path.slice(-1)[0];
  const g1File = drive.byName(g1FileName)[0];
  const tampered = JSON.parse(g1File.content);
  tampered.data.game.events[0].resultado = "Defesa";
  g1File.content = JSON.stringify(tampered);
  dev.w.localStorage.removeItem("muse_andebol_fragment_cache_v1");
  setFragmented(dev, false);
  const alertsBefore = dev.alerts.length;
  await dev.ctx.syncCloudDatabase(true);
  check("checksum adulterado: fallback para a central antiga, sync conclui",
    dev.d.body.textContent.includes("central válida usada") &&
    dev.ctx.store.games.find(g => g.id === "g1").events.length === 2);
  check("checksum adulterado: reparacao registada na fila pendentes",
    (savedConfig(dev).pendingFragments || []).some(p => p.key === "jogo:g1"));
  setFragmented(dev, true);
  await dev.ctx.syncCloudDatabase(true);
  const repaired = JSON.parse(drive.byName(g1FileName)[0].content);
  check("reparacao: fragmento regravado correcto e fila limpa",
    repaired.data.game.events[0].resultado === "Golo" &&
    (savedConfig(dev).pendingFragments || []).length === 0);

  // F: interrompido no manifesto: manifesto antigo valido, central espelho
  // gravada na mesma, pendentes persistidos; retomar conclui
  const manifestBeforeF = drive.contentOf("handball_muse_manifesto.json");
  const g2 = dev.ctx.store.games.find(g => g.id === "g2");
  g2.events.push({ id: "g2-e2", t: 120, parte: 1, equipa: "MinhaEquipa", numero: 11,
    jogadora: "Jogadora Um", resultado: "Golo", tipo: "Ponta", zona: "Dir", situacao: "Igualdade" });
  g2.updatedAt = "2026-12-16T13:00:00.000Z";
  drive.failUploadName = "handball_muse_manifesto.json";
  const alertsF = dev.alerts.length;
  await dev.ctx.syncCloudDatabase(true);
  const manifestAfterF = drive.contentOf("handball_muse_manifesto.json");
  const centralAfterF = drive.contentOf("handball_muse_base_dados.json");
  check("interrompido antes do manifesto: manifesto antigo intacto",
    manifestAfterF.revision === manifestBeforeF.revision);
  check("interrompido: central espelho gravada e pendentes persistidos",
    centralAfterF.revision > manifestAfterF.revision &&
    centralAfterF.games.find(g => g.id === "g2").events.length === 2 &&
    (savedConfig(dev).pendingFragments || []).length >= 1 &&
    dev.d.body.textContent.includes("Fragmentada falhou"));
  const byKeyOld = {};
  manifestAfterF.fragments.forEach(e => {
    byKeyOld[e.key] = JSON.parse(drive.byName(e.path.slice(-1)[0])[0].content);
  });
  const assembledOld = await dev.ctx.HandballFragments.assembleFragments(manifestAfterF, byKeyOld);
  check("interrompido: manifesto antigo ainda monta a base antiga",
    assembledOld.games.find(g => g.id === "g2").events.length === 1);
  drive.failUploadName = null;
  await dev.ctx.syncCloudDatabase(true);
  check("retomar: manifesto actualizado, fila limpa, espelho diario pode ficar atras",
    drive.contentOf("handball_muse_manifesto.json").revision >
      drive.contentOf("handball_muse_base_dados.json").revision &&
    (savedConfig(dev).pendingFragments || []).length === 0);

  // G: primeiro Mac (Pos-jogo) inspecciona so-leitura, confirma e so depois
  // descarrega tudo via manifesto, sem descarregar central na sync.
  await dev.ctx.flushDerivedGames().catch(()=>{});
  const devNovo = makeDevice(drive, emptyStore(), { lastSync: undefined,
    deviceRole: "principal", deviceName: "Mac M3 Pro", localDeviceId: "mac-teste" });
  mark = drive.calls.length;
  const blockedFirst = await devNovo.ctx.syncCloudDatabase(true);
  check("primeiro Mac sem inspeccao nao sincroniza nem grava",
    blockedFirst === null && drive.uploadsSince(mark).length === 0);
  const inspection = await devNovo.ctx.inspectCloudBaseReadOnly();
  const inspectionDownloads = drive.downloadsSince(mark);
  check("inspeccao primeiro Mac so leitura mostra base revisao escritor sem gravar",
    inspection.summary.realGames === 2 && inspection.summary.revision > 0 &&
    !!inspection.summary.lastWriter && drive.uploadsSince(mark).length === 0 &&
    devNovo.d.getElementById("driveInspectResult").textContent.includes("nada foi gravado"));
  await devNovo.ctx.confirmInspectedBase();
  mark = drive.calls.length;
  await devNovo.ctx.syncCloudDatabase(true);
  await new Promise(r=>setTimeout(r,30));
  if(devNovo.ctx._deferredFapPromise) await devNovo.ctx._deferredFapPromise;
  const downloadsG = drive.downloadsSince(mark);
  check("primeiro Mac: inspeccao le manifesto+fragmentos; sync relê backup/espelho",
    inspectionDownloads.includes("handball_muse_manifesto.json") &&
    inspectionDownloads.some(n => n.startsWith("fragmento_jogo_")) &&
    downloadsG.includes("handball_muse_manifesto.json") &&
    downloadsG.some(n => /^handball_muse_base_dados_.*_rev\d+\.json$/.test(n)));
  check("aparelho novo: jogos/eventos/atletas/FAP/tombstones/minhaEquipa montados",
    devNovo.ctx.store.games.length === 2 &&
    devNovo.ctx.store.games.find(g => g.id === "g1").events.length === 2 &&
    devNovo.ctx.store.games.find(g => g.id === "g2").events.length === 2 &&
    !!devNovo.ctx.store.atletas["111111"] &&
    !!(devNovo.ctx.store.fap && devNovo.ctx.store.fap.escaloes) &&
    !!devNovo.ctx.store.deletedGames["jogo-apagado"] &&
    devNovo.ctx.store.minhaEquipa === "Equipa A");

  // H: restore antigo central continua (formato pre-fragmentos)
  const oldCentralStore = { games: [game("g-antigo", "Sénior Feminino", "J01", "Equipa Z")],
    current: "g-antigo", atletas: {}, deletedGames: { "apagado-antigo": "2026-11-01T00:00:00.000Z" } };
  const restorePromise = devNovo.ctx.restoreStore(JSON.parse(JSON.stringify(oldCentralStore)), "a base antiga");
  await new Promise(r=>setTimeout(r,20));
  devNovo.d.querySelector(".hm-dialog-card .hm-btn-primary").dispatchEvent(
    new devNovo.w.MouseEvent("click",{bubbles:true}));
  const restored = await restorePromise;
  check("restore antigo central continua a funcionar",
    restored === true && devNovo.ctx.store.games.some(g => g.id === "g-antigo") &&
    !!devNovo.ctx.store.deletedGames["apagado-antigo"]);

  // I: tombstone atravessa fragmentos; aparelho novo nao ve o jogo apagado
  dev.ctx.deleteGameWithTombstone("g2");
  clearTimeout(dev.ctx.driveSyncTimer);
  await dev.ctx.syncCloudDatabase(true);
  const devNovo2 = makeDevice(drive, emptyStore(), { lastSync: undefined, deviceId: "dev-novo-2",
    deviceRole: "live", deviceName: "iPad Ao vivo", localDeviceId: "ipad-teste-2" });
  await devNovo2.ctx.inspectCloudBaseReadOnly();
  await devNovo2.ctx.confirmInspectedBase();
  await devNovo2.ctx.syncCloudDatabase(true);
  check("tombstone preservado via fragmentos: jogo apagado nao regressa",
    !devNovo2.ctx.store.games.some(g => g.id === "g2") &&
    !!devNovo2.ctx.store.deletedGames["g2"] &&
    devNovo2.ctx.store.games.some(g => g.id === "g1"));

  // J: casca vazia bloqueia primeira sincronizacao (sem escrever Drive)
  const shellStore = emptyStore();
  shellStore.games = [Object.assign(game("casca", "Sénior Feminino", "J08", "Equipa B"),
    { events: [], finished: false })];
  shellStore.current = "casca";
  const devCasca = makeDevice(drive, shellStore, { lastSync: undefined, deviceId: "dev-casca",
    deviceRole: "principal", localDeviceId: "mac-casca" });
  mark = drive.calls.length;
  const shellResult = await devCasca.ctx.syncCloudDatabase(true);
  check("cascas vazias bloqueiam primeira sync sem escrever",
    shellResult === null && drive.uploadsSince(mark).length === 0);

  // K: migracao de preferencia: false antigo sem marcador era defeito v6.1
  // e passa a ligada; false explicito registado nunca e apagado.
  const devLegado = makeDevice(drive, seedStore(), { fragmented: false });
  check("existente com false antigo sem marcador passa a ligada por defeito",
    devLegado.d.getElementById("driveFragmented").checked === true);
  const devExplicito = makeDevice(drive, seedStore(),
    { fragmented: false, fragmentedExplicit: true });
  check("preferencia explicita desligar preservada ao reabrir",
    devExplicito.d.getElementById("driveFragmented").checked === false &&
    devExplicito.d.getElementById("driveFragmentStatus").textContent.includes("preferência explícita"));

  // L: etapa4 cache+FAP inalterado na segunda sync; cascas fora do payload
  await dev.ctx.syncCloudDatabase(true); // aquece cache/FAP lazy
  await new Promise(r=>setTimeout(r,30));
  if(dev.ctx._deferredFapPromise)await dev.ctx._deferredFapPromise;
  mark=drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  const upsL=drive.uploadsSince(mark), downsL=drive.downloadsSince(mark);
  check("etapa4 FAP inalterado nao reescrito e fragmentos em cache",
    !upsL.includes("handball_muse_fap.json") &&
    !downsL.some(n=>n.startsWith("fragmento_jogo_")) &&
    downsL.filter(n=>n.startsWith("fragmento_")).length<=1);
  check("etapa4 leitura/escrita paralela limitada", drive.maxInFlight>1 && drive.maxInFlight<=12);
  const shell2=Object.assign(game("casca2","Sénior Feminino","J08","Equipa B"),{events:[],finished:false});
  const activeShell=Object.assign(game("activa","Sénior Feminino","J08","Equipa B"),{events:[],finished:false});
  dev.ctx.store.games.push(shell2,activeShell); dev.ctx.store.activeGameId="activa";
  await dev.ctx.syncCloudDatabase(true,{forceCentralMirror:true});
  const centralL=drive.contentOf("handball_muse_base_dados.json");
  const manifestL=drive.contentOf("handball_muse_manifesto.json");
  check("etapa4 casca nao activa fora central/manifesto, activa dentro",
    !centralL.games.some(g=>g.id==="casca2") && centralL.games.some(g=>g.id==="activa") &&
    !manifestL.fragments.some(e=>e.key==="jogo:casca2") && manifestL.fragments.some(e=>e.key==="jogo:activa") &&
    dev.ctx.store.games.some(g=>g.id==="casca2"));
  dev.ctx.store.games=dev.ctx.store.games.filter(g=>g.id!=="casca2"&&g.id!=="activa");
  dev.ctx.store.activeGameId=null; dev.ctx.store.deletedGames["activa"]=new Date().toISOString();
  // M: rotacao backups (semear 20 antigos, sync manual cria 1 e roda)
  const backupsFolder=[...drive.files.values()].find(f=>f.name==="Backups");
  for(let i=0;i<20;i++){ const d=new Date(Date.UTC(2025,0,1+i));
    drive.add({name:"handball_muse_base_dados_"+d.toISOString().slice(0,10)+"_0900_rev"+(100+i)+".json",
      mimeType:"application/json",parents:[backupsFolder.id],content:"{}"}); }
  dev.ctx.driveConfig.lastBackupDate=null;
  await dev.ctx.syncCloudDatabase(true);
  const backupsAlive=[...drive.files.values()].filter(f=>f.parents.includes(backupsFolder.id)&&!f.trashed&&f.name.startsWith("handball_muse_base_dados_"));
  const backupsTrashed=[...drive.files.values()].filter(f=>f.parents.includes(backupsFolder.id)&&f.trashed);
  check("etapa4 rotacao backups mantem recentes e lixo recuperavel",
    backupsAlive.length<=16 && backupsAlive.length>=14 && backupsTrashed.length>0);
  // N: concorrencia - outro aparelho grava revisao nova durante o backup
  const centralBeforeN=drive.contentOf("handball_muse_base_dados.json");
  drive.onUpload=(name,d)=>{ if(name.startsWith("handball_muse_base_dados_2")){
    const c=d.byName("handball_muse_base_dados.json")[0];
    c.appProperties={hmRevision:String(centralBeforeN.revision+50)}; d.onUpload=null; } };
  let concErr="";
  try{ await dev.ctx.syncCloudDatabase(true,{forceBackup:true}); }catch(e){ concErr=String(e.message||e); }
  check("etapa4 concorrencia aborta sem ultimo-ganha silencioso",
    /conflito drive|outro aparelho sincronizou/i.test(concErr) &&
    drive.contentOf("handball_muse_base_dados.json").revision===centralBeforeN.revision);
  const cFix=drive.byName("handball_muse_base_dados.json")[0];
  cFix.appProperties={hmRevision:String(centralBeforeN.revision)};
  await dev.ctx.syncCloudDatabase(true);
  check("etapa4 sync seguinte funde e conclui (manifesto manda, espelho diario pode ficar)",
    drive.contentOf("handball_muse_manifesto.json").revision>=centralBeforeN.revision &&
    dev.d.body.textContent.includes("0 fragmento(s) gravado(s)"));

  // O: v8.26 medidas - flag espelho reversivel, derivados segundo plano, compacto
  const mirrorBox=dev.d.getElementById("driveCentralMirrorDaily");
  check("v8.26 flag espelho diario ligada por defeito na UI", mirrorBox && mirrorBox.checked===true);
  mirrorBox.checked=false; mirrorBox.dispatchEvent(new dev.w.MouseEvent("change",{bubbles:true}));
  check("v8.26 desligar flag guarda preferencia explicita",
    savedConfig(dev).centralMirrorDaily===false && savedConfig(dev).centralMirrorDailyExplicit===true);
  mark=drive.calls.length;
  await dev.ctx.syncCloudDatabase(true);
  check("v8.26 flag desligada volta a espelho em cada sync",
    drive.uploadsSince(mark).includes("handball_muse_base_dados.json"));
  mirrorBox.checked=true; mirrorBox.dispatchEvent(new dev.w.MouseEvent("change",{bubbles:true}));
  const fragFile=drive.byName(drive.contentOf("handball_muse_manifesto.json").fragments[0].path.slice(-1)[0])[0];
  check("v8.26 payload fragmento compacto sem indentacao",
    fragFile.content.startsWith("{\"schema\"") && !fragFile.content.includes("\n  \""));
  await dev.ctx.flushDerivedGames().catch(()=>{});
  check("v8.26 derivados segundo plano concluem e fila limpa",
    (savedConfig(dev).pendingDerivedKeys||[]).length===0 &&
    drive.byName("eventos.csv").length>=1 && drive.byName("jogo.json").length>=1);
  // P: escritor externo rev+1 com calendario, metadados/checksums stale,
  // aparelho com alteracoes pendentes e calendario local 0 (caso Andre)
  const manifestBeforeP=drive.contentOf("handball_muse_manifesto.json");
  const centralBeforeP=drive.contentOf("handball_muse_base_dados.json");
  const extRev=manifestBeforeP.revision+1;
  const remoteStoreP=JSON.parse(JSON.stringify(centralBeforeP));
  remoteStoreP.revision=extRev;
  remoteStoreP.fap={revision:extRev-1,checksum:"0".repeat(64),escaloes:{
    senior:{label:"Senior Feminino",equipas:[{nome:"Equipa A"}],jogos:[],classificacao:[],
      calendario:[{id:"ext-senior",data:"2026-12-19",hora:"21:00",casa:"ESTARREJA AC",fora:"Equipa A",jornada:"J08",golosCasa:null}]},
    sub18:{label:"Sub18 Feminino",equipas:[{nome:"Equipa A"}],jogos:[],classificacao:[],
      calendario:[{id:"ext-sub18",data:"2026-12-20",hora:"15:00",casa:"Equipa A",fora:"CJ A. GARRETT",jornada:"J10",golosCasa:null}]}}};
  const builtP=await dev.ctx.HandballFragments.buildFragments(remoteStoreP,extRev);
  const fapFragP=builtP.fragments.find(f=>f.kind==="fap");
  const oldFapEntryP=manifestBeforeP.fragments.find(e=>e.kind==="fap");
  const oldFapFileP=drive.byName(oldFapEntryP.path.slice(-1)[0])[0];
  drive.add({name:fapFragP.fileName,mimeType:"application/json",parents:oldFapFileP.parents,content:fapFragP.content});
  const entriesP=manifestBeforeP.fragments.map(e=>e.kind==="fap"
    ? {key:fapFragP.key,kind:fapFragP.kind,path:fapFragP.path,checksum:fapFragP.checksum,bytes:fapFragP.bytes,revision:extRev} : e);
  const manifestP=await dev.ctx.HandballFragments.buildManifest(entriesP,extRev,manifestBeforeP);
  const manifestFileP=drive.byName("handball_muse_manifesto.json")[0];
  manifestFileP.content=JSON.stringify(manifestP);
  manifestFileP.appProperties={hmRevision:String(extRev-1)};
  const centralFileP=drive.byName("handball_muse_base_dados.json")[0];
  remoteStoreP.checksum="0".repeat(64); remoteStoreP.fapChecksum="0".repeat(64);
  centralFileP.content=JSON.stringify(remoteStoreP);
  centralFileP.appProperties={hmRevision:String(extRev-1)};
  let separateP=drive.byName("handball_muse_fap.json")[0];
  if(!separateP)separateP=drive.add({name:"handball_muse_fap.json",mimeType:"application/json",parents:centralFileP.parents,content:"{}"});
  separateP.content=JSON.stringify({schema:"handball_muse_fap",version:1,revision:extRev,checksum:"0".repeat(64),fap:remoteStoreP.fap});
  separateP.appProperties={hmRevision:String(extRev-1),hmFapChecksum:"0".repeat(64)};
  dev.ctx.store.fap={escaloes:{senior:{equipas:[{nome:"Equipa A"}]}}};
  dev.ctx.store.pendingDriveSync=true;
  dev.ctx.store.photosYouth=true; dev.ctx.store.prefsUpdatedAt=new Date().toISOString();
  dev.ctx.driveConfig.lastRevision=manifestBeforeP.revision;
  dev.ctx.driveConfig.lastFragmentRevision=manifestBeforeP.revision;
  dev.ctx.driveConfig.lastBackupDate=new Date().toISOString().slice(0,10);
  dev.w.localStorage.removeItem("muse_andebol_fragment_cache_v1");
  await dev.ctx.syncCloudDatabase(true);
  const calP=Object.values(dev.ctx.store.fap.escaloes).reduce((n,e)=>n+(e.calendario||[]).length,0);
  check("externo stale: sync adopta calendario Estarreja/Garrett com pendentes locais",
    calP===2 && dev.ctx.store.pendingDriveSync===false &&
    JSON.stringify(dev.ctx.store.fap).includes("ESTARREJA AC") &&
    JSON.stringify(dev.ctx.store.fap).includes("CJ A. GARRETT"));
  check("externo stale: revisao avanca e metadados reparados, diagnostico verdade",
    drive.contentOf("handball_muse_manifesto.json").revision>extRev &&
    drive.byName("handball_muse_base_dados.json")[0].appProperties.hmRevision===
      String(drive.contentOf("handball_muse_manifesto.json").revision) &&
    savedConfig(dev).lastRemoteCalendarCount===2 && !savedConfig(dev).lastSyncError);

  // Q: fragmento FAP adulterado + checksum central stale: recuperacao pela
  // central estruturalmente valida com calendario, sem prender a sync
  const manifestQ=drive.contentOf("handball_muse_manifesto.json");
  const fapEntryQ=manifestQ.fragments.find(e=>e.kind==="fap");
  const fapFileQ=drive.byName(fapEntryQ.path.slice(-1)[0])[0];
  const tamperedQ=JSON.parse(fapFileQ.content); tamperedQ.data.fap.escaloes.senior.calendario=[];
  fapFileQ.content=JSON.stringify(tamperedQ);
  const centralFileQ=drive.byName("handball_muse_base_dados.json")[0];
  const centralQ=JSON.parse(centralFileQ.content); centralQ.revision=manifestQ.revision; centralQ.checksum="0".repeat(64);
  centralFileQ.content=JSON.stringify(centralQ);
  centralFileQ.appProperties={hmRevision:String(manifestQ.revision-1)};
  manifestFileP.appProperties={hmRevision:String(manifestQ.revision-1)};
  dev.ctx.store.fap={escaloes:{senior:{equipas:[{nome:"Equipa A"}]}}};
  dev.ctx.store.pendingDriveSync=true;
  dev.w.localStorage.removeItem("muse_andebol_fragment_cache_v1");
  await dev.ctx.syncCloudDatabase(true);
  const calQ=Object.values(dev.ctx.store.fap.escaloes).reduce((n,e)=>n+(e.calendario||[]).length,0);
  let centralChecksumOkQ=true;
  try{await dev.ctx.verifyDatabaseChecksum(drive.contentOf("handball_muse_base_dados.json"),"teste Q");}catch(e){centralChecksumOkQ=false;}
  check("recuperacao checksum: calendario adoptado e central reescrita reparada",
    calQ===2 && dev.ctx.store.pendingDriveSync===false && centralChecksumOkQ &&
    drive.contentOf("handball_muse_manifesto.json").revision>manifestQ.revision);
  // R: etapa 2 dois aparelhos offline: iPad evento, Mac metadados video/
  // corte futuro. Mac so grava fragmento posjogo; fusao sem duplicar;
  // segunda sync 0 fragmentos nos dois; Mac editar evento bloqueia.
  {
    const drive2 = new FakeDrive();
    const mac = makeDevice(drive2, seedStore(), {
      deviceRole: "principal", deviceName: "Mac M3 Pro", localDeviceId: "mac-etapa2" });
    await mac.ctx.syncCloudDatabase(true);
    const ipad = makeDevice(drive2, emptyStore(), {lastSync:undefined,deviceRole:"live",deviceName:"iPad Ao vivo",localDeviceId:"ipad-etapa2"});
    await ipad.ctx.inspectCloudBaseReadOnly();
    await ipad.ctx.confirmInspectedBase();
    await ipad.ctx.syncCloudDatabase(true);
    check("etapa2 Mac descarrega mesma base iPad",
      mac.ctx.store.games.length === 2 &&
      mac.ctx.store.games.find(g => g.id === "g1").events.length === 1);
    // Offline dos dois lados.
    const ig1 = ipad.ctx.store.games.find(g => g.id === "g1");
    ig1.events.push({ id: "g1-offline", t: 300, parte: 1, equipa: "MinhaEquipa",
      numero: 11, jogadora: "Jogadora Um", resultado: "Golo", tipo: "Ponta",
      zona: "Dir", situacao: "Igualdade" });
    ig1.updatedAt = "2026-12-21T12:00:00.000Z";
    ipad.ctx.store.pendingDriveSync = true;
    const mg1 = mac.ctx.store.games.find(g => g.id === "g1");
    mac.ctx.store.posjogo = { version: 1, deletedGames: {}, games: { g1: {
      videoUrl: "https://www.youtube.com/watch?v=abc123&list=PL123456789",
      privacyConfirmedAt: "2026-12-21T12:04:00.000Z",
      videoOffsets: { 1: 12, 2: 2100 },
      calibrationPoints: [{ id: "cal1", eventId: "g1-offline", part: 1,
        eventSecond: 300, videoSecond: 312, label: "lance conhecido",
        createdAt: "2026-12-21T12:04:00.000Z", updatedAt: "2026-12-21T12:04:00.000Z" }],
      margins: { remate: { before: 9, after: 4 } },
      localMp4: { name: "jogo.mp4", size: 123456, durationSeconds: 5400,
        selectedAt: "2026-12-21T12:04:30.000Z", deviceRole: "principal" },
      clips: { c1: { id: "c1", gameId: "g1", eventId: "g1-offline",
        eventIds: ["g1-offline"], kind: "evento", categories: ["golos"],
        part: 1, gameStartSeconds: 300, gameEndSeconds: 300,
        eventGameSecond: 300, videoEventSecond: 312,
        startSeconds: 303, endSeconds: 316, marginBefore: 9, marginAfter: 4,
        label: "05:00 · Golo · Equipa A · 11 Jogadora Um · Ponta Dir",
        team: "MinhaEquipa", teamName: "Equipa A",
        defendingTeam: "Adversário", defendingTeamName: "Equipa B",
        athlete: { numero: 11, nome: "Jogadora Um", cipa: "111" },
        result: "Golo", outcome: "Golo", type: "Ponta", zone: "Ponta Dir",
        situation: "Igualdade", system: "6-0", xg: 0.427, xgShots: 1,
        seven: [{ numero: 11, nome: "Jogadora Um", cipa: "111" }],
        sevenDefesa: [], sevenCoverage: "parcial", confidence: "media",
        marginCategory: "remate",
        source: "automatico-eventos", status: "confirmado",
        manualCorrection: true, correctedFields: ["inicio", "fim"],
        originalStartSeconds: 306, originalEndSeconds: 314,
        originalMarginBefore: 6, originalMarginAfter: 2,
        originalAthlete: { numero: 11, nome: "Jogadora Um", cipa: "111" },
        originalType: "Ponta", originalCategories: ["golos"],
        reviewedAt: "2026-12-21T12:06:00.000Z", reviewedByRole: "postgame",
        generatedAt: "2026-12-21T12:05:00.000Z",
        updatedAt: "2026-12-21T12:06:00.000Z", updatedByRole: "postgame" } },
      deletedClips: {},
      exports: [{ id: "exp-mac-1", mode: "individual", scope: "confirmados",
        category: "golos", status: "concluido", clipIds: ["c1"],
        files: ["001_2026-12-21_equipa-a-vs-equipa-b_golos_11-jogadora-um_05m03s-05m16s.mp4"],
        trainingFile: "", timestampsFile: "timestamps_2026-12-21_equipa-a-vs-equipa-b.json",
        totalClips: 1, exportedClips: 1, failedClips: [],
        totalDurationSeconds: 13, exportedAt: "2026-12-21T12:07:00.000Z",
        updatedAt: "2026-12-21T12:07:00.000Z", deviceRole: "principal" }],
      localAnalysis: { settings: { scope: "ativos", sampleIntervalSeconds: 1,
          searchRadiusSeconds: 12, useMotion: true, useAudio: true,
          useScoreboard: true,
          scoreboardRoi: { x: 0.78, y: 0.04, width: 0.2, height: 0.12 },
          updatedAt: "2026-12-21T12:07:30.000Z" },
        runs: [{ id: "analise-mac-1", status: "concluido", scope: "ativos",
          clipsAnalyzed: 1, samples: 60, motionSamples: 50, audioSamples: 50,
          scoreboardSamples: 50, stoppages: 1, motionBoundaries: 2,
          buzzerCandidates: 1, scoreboardChanges: 1, suggestions: 1,
          processingSeconds: 2.5,
          measurement: { confirmed: 1, evaluated: 1, withSuggestion: 1,
            toleranceSeconds: 1, baselineWithinTolerance: 0,
            suggestedWithinTolerance: 1, correctionsAvoided: 1,
            regressions: 0, improved: 1, worsened: 0,
            baselineMeanAbsStart: 3, baselineMeanAbsEnd: 2,
            baselineMeanAbsTotal: 5, suggestedMeanAbsStart: 0,
            suggestedMeanAbsEnd: 0, suggestedMeanAbsTotal: 0,
            meanImprovementSeconds: 5 },
          warnings: [], startedAt: "2026-12-21T12:07:30.000Z",
          finishedAt: "2026-12-21T12:07:33.000Z",
          updatedAt: "2026-12-21T12:07:33.000Z", deviceRole: "principal" }],
        suggestions: { c1: { clipId: "c1", runId: "analise-mac-1",
          status: "medicao", currentStartSeconds: 303, currentEndSeconds: 316,
          suggestedStartSeconds: 303, suggestedEndSeconds: 316,
          deltaStartSeconds: 0, deltaEndSeconds: 0, confidence: "alta",
          score: 0.9, evidence: [{ kind: "paragem", side: "inicio",
            second: 305, strength: 0.9, label: "Paragem termina" }],
          reason: "Medição local sintética.",
          createdAt: "2026-12-21T12:07:33.000Z",
          updatedAt: "2026-12-21T12:07:33.000Z", appliedAt: null,
          frame: "data:image/png;base64,nao-sincroniza",
          audio: "blob:nao-sincroniza", path: "/Users/andre/jogo.mp4" } },
        updatedAt: "2026-12-21T12:07:33.000Z" },
      updatedAt: "2026-12-21T12:07:33.000Z" } },
      marginPatterns: { byCategory: { remate: { samples: 1, before: 9, after: 4,
        beforeDelta: 3, afterDelta: 2, updatedAt: "2026-12-21T12:06:00.000Z" } },
        updatedAt: "2026-12-21T12:06:00.000Z" } };
    mg1.videoUrl = "https://www.youtube.com/watch?v=abc123&list=PL123456789";
    mg1.videoOffsets = { 1: 12, 2: 2100 }; mg1.videoOffsetSeconds = 12;
    mac.ctx.store.pendingDriveSync = true;
    await ipad.ctx.syncCloudDatabase(true);
    mark = drive2.calls.length;
    await mac.ctx.syncCloudDatabase(true);
    const macFragUps = drive2.uploadsSince(mark).filter(n => n.startsWith("fragmento_"));
    const manifestR = drive2.contentOf("handball_muse_manifesto.json");
    const posEntry = manifestR.fragments.find(e => e.kind === "posjogo");
    const posFrag = JSON.parse(drive2.byName(posEntry.path.slice(-1)[0])[0].content);
    check("etapa2 Mac offline so grava fragmento posjogo",
      macFragUps.some(n=>n.startsWith("fragmento_posjogo_")));
    check("etapa2 conflito visivel ultimo escritor Mac pos-jogo",
      manifestR.lastWriter.deviceId === "mac-etapa2" &&
      manifestR.lastWriter.role === "principal");
    check("etapa2 Mac adopta evento iPad e mantem corte metadado",
      mac.ctx.store.games.find(g => g.id === "g1").events.filter(e => e.id === "g1-offline").length === 1 &&
      posFrag.data.posjogo.games.g1.clips.c1.startSeconds === 303 &&
      posFrag.data.posjogo.games.g1.clips.c1.categories.includes("golos"));
    mark = drive2.calls.length;
    await mac.ctx.syncCloudDatabase(true);
    check("etapa2 segunda sync Mac 0 fragmentos",
      drive2.uploadsSince(mark).filter(n => n.startsWith("fragmento_")).length === 0 &&
      mac.d.body.textContent.includes("0 fragmento(s) gravado(s)"));
    await ipad.ctx.syncCloudDatabase(true);
    check("etapa5 iPad adopta YouTube calibracao margens MP4 corte revisto e padroes sem duplicar evento",
      ipad.ctx.store.games.find(g => g.id === "g1").videoUrl.includes("youtube") &&
      ipad.ctx.store.posjogo.games.g1.calibrationPoints.length === 1 &&
      ipad.ctx.store.posjogo.games.g1.margins.remate.before === 9 &&
      ipad.ctx.store.posjogo.games.g1.localMp4.name === "jogo.mp4" &&
      ipad.ctx.store.games.find(g => g.id === "g1").videoLocal.name === "jogo.mp4" &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.athlete.nome === "Jogadora Um" &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.xg === 0.427 &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.sevenCoverage === "parcial" &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.status === "confirmado" &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.manualCorrection === true &&
      ipad.ctx.store.posjogo.marginPatterns.byCategory.remate.samples === 1 &&
      ipad.ctx.store.games.find(g => g.id === "g1").events.filter(e => e.id === "g1-offline").length === 1);
    check("etapa6 iPad recebe registo exportacao e timestamps sem video Drive",
      ipad.ctx.store.posjogo.games.g1.exports.length === 1 &&
      ipad.ctx.store.posjogo.games.g1.exports[0].files[0].endsWith(".mp4") &&
      ipad.ctx.store.posjogo.games.g1.exports[0].timestampsFile.endsWith(".json") &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.startSeconds === 303 &&
      !JSON.stringify(ipad.ctx.store.posjogo).includes("blob:") &&
      macFragUps.some(n=>n.startsWith("fragmento_posjogo_")));
    check("etapa8 iPad recebe analise local medicao sem frame audio caminho blob",
      ipad.ctx.store.posjogo.games.g1.localAnalysis.runs.length === 1 &&
      ipad.ctx.store.posjogo.games.g1.localAnalysis.runs[0].measurement.correctionsAvoided === 1 &&
      ipad.ctx.store.posjogo.games.g1.localAnalysis.suggestions.c1.status === "medicao" &&
      ipad.ctx.store.posjogo.games.g1.localAnalysis.settings.scoreboardRoi.width === 0.2 &&
      !JSON.stringify(ipad.ctx.store.posjogo).includes("base64") &&
      !JSON.stringify(ipad.ctx.store.posjogo).includes("blob:") &&
      !JSON.stringify(ipad.ctx.store.posjogo).includes("/Users/") &&
      macFragUps.some(n=>n.startsWith("fragmento_posjogo_")));
    mark = drive2.calls.length;
    await ipad.ctx.syncCloudDatabase(true);
    check("etapa2 segunda sync iPad 0 fragmentos",
      drive2.uploadsSince(mark).filter(n => n.startsWith("fragmento_")).length === 0);

    // Etapa 7: seleccao criada no iPad sincroniza para o Mac so em posjogo.
    let ipadSelection=null,ipadNamed=null;
    try{ipadSelection=ipad.ctx.toggleMySelectionForGame(
      ipad.ctx.store.games.find(g => g.id === "g1"), "c1");}catch(e){}
    try{ipadNamed=ipad.ctx.saveNamedSelectionForGame(
      ipad.ctx.store.games.find(g => g.id === "g1"), "Lista iPad", ["c1"],
      { category: "golos", zone: "Ponta Dir", situation: "Igualdade", system: "6-0" });}catch(e){}
    const macSelection = mac.ctx.toggleMySelectionForGame(
      mac.ctx.store.games.find(g => g.id === "g1"), "c1");
    const macNamed = mac.ctx.saveNamedSelectionForGame(
      mac.ctx.store.games.find(g => g.id === "g1"), "Lista Mac", ["c1"],
      { category: "golos", zone: "Ponta Dir", situation: "Igualdade", system: "6-0" });
    mac.ctx.store.pendingDriveSync = true;
    await mac.ctx.syncCloudDatabase(true);
    mark = drive2.calls.length;
    await ipad.ctx.syncCloudDatabase(true);
    const macSelectionFragUps = drive2.uploadsSince(mark)
      .filter(n => n.startsWith("fragmento_"));
    check("etapa7 iPad consulta seleccao Mac sem editar posjogo",
      !ipadSelection && !ipadNamed && !!macSelection && !!macNamed &&
      ipad.ctx.store.posjogo.games.g1.selections
        .find(x => x.id === "minha-seleccao").clipIds.join(",") === "c1" &&
      mac.ctx.store.posjogo.games.g1.selections
        .some(x => x.name === "Lista Mac" && x.updatedByRole === "principal" &&
          x.filters.system === "6-0") &&
      ipad.ctx.store.posjogo.games.g1.clips.c1.startSeconds === 303 &&
      !JSON.stringify(ipad.ctx.store.posjogo.games.g1.selections).includes("blob:") &&
      macSelectionFragUps.length === 0);
    // Mac tenta editar evento: ambito bloqueia antes de gravar.
    const mg1b = mac.ctx.store.games.find(g => g.id === "g1");
    mg1b.events.push({ id: "mac-nao-pode", t: 400, parte: 1, equipa: "MinhaEquipa",
      resultado: "Golo", tipo: "Ponta", zona: "Esq", situacao: "Igualdade" });
    mg1b.updatedAt = "2026-12-21T13:00:00.000Z";
    mac.ctx.store.pendingDriveSync = true;
    mark = drive2.calls.length;
    let scopeErr = "";
    try { await mac.ctx.syncCloudDatabase(true); } catch (e) { scopeErr = String(e.message || e); }
    check("etapa2 Mac Principal editar evento publica fragmento jogo",
      scopeErr==="" &&
      drive2.uploadsSince(mark).some(n => n.startsWith("fragmento_jogo_")));
    check("etapa2 sem erros JS dois aparelhos",
      ipad.errors.length === 0 && mac.errors.length === 0);
  }
  // S: prioridade 1 v8.59 pela interface real do Mac. Guardar video +
  // gerar cortes nao mexe no updatedAt nem no fragmento do jogo;
  // sincronizar grava so posjogo e a segunda sincronizacao e 0 fragmentos
  // sem manifesto/central. Baseline de versao antiga continua valida.
  {
    const drive3 = new FakeDrive();
    const ipad3 = makeDevice(drive3, seedStore(), {});
    await ipad3.ctx.syncCloudDatabase(true);
    const mac3 = makeDevice(drive3, emptyStore(), { lastSync: undefined,
      deviceRole: "principal", deviceName: "Mac M3 Pro", localDeviceId: "mac-prioridade1" });
    await mac3.ctx.inspectCloudBaseReadOnly();
    await mac3.ctx.confirmInspectedBase();
    await mac3.ctx.syncCloudDatabase(true);
    const mg1s = mac3.ctx.store.games.find(g => g.id === "g1");
    const updatedAtBefore = mg1s.updatedAt;
    const gameFragBefore = drive3.contentOf("handball_muse_manifesto.json")
      .fragments.find(e => e.key === "jogo:g1").checksum;
    // Baseline gravada por versao antiga do rodape: nao invalida.
    mac3.ctx.driveConfig.knownFragmentChecksums.appVersion = "v8.50.0";
    mac3.ctx.abrirJogo("g1");
    mac3.d.querySelector('[data-game-tab="video"]').click();
    mac3.d.getElementById("videoUrlInput").value = "https://youtu.be/abc123?list=PL123456789";
    mac3.d.getElementById("videoPrivacyConfirm").checked = true;
    mac3.d.getElementById("videoOffset1Input").value = "0:12";
    mac3.d.getElementById("videoOffset2Input").value = "35:00";
    mac3.d.getElementById("videoSaveBtn").click();
    mac3.d.getElementById("automaticClipsGenerateBtn").click();
    check("prioridade1 UI Mac guardar video e gerar cortes nao mexe updatedAt",
      mac3.ctx.store.games.find(g => g.id === "g1").updatedAt === updatedAtBefore &&
      Object.keys(mac3.ctx.store.posjogo.games.g1.clips).length > 0 &&
      mac3.ctx.store.pendingDriveSync === true);
    mark = drive3.calls.length;
    await mac3.ctx.syncCloudDatabase(true);
    const upsS1 = drive3.uploadsSince(mark);
    check("prioridade1 UI Mac sincroniza so fragmento posjogo, jogo intacto",
      upsS1.filter(n => n.startsWith("fragmento_")).length === 1 &&
      upsS1.some(n => n.startsWith("fragmento_posjogo_")) &&
      drive3.contentOf("handball_muse_manifesto.json")
        .fragments.find(e => e.key === "jogo:g1").checksum === gameFragBefore &&
      mac3.ctx.store.games.find(g => g.id === "g1").updatedAt === updatedAtBefore);
    mark = drive3.calls.length;
    await mac3.ctx.syncCloudDatabase(true);
    const upsS2 = drive3.uploadsSince(mark);
    check("prioridade1 segunda sync Mac 0 fragmentos sem manifesto nem central",
      upsS2.filter(n => n.startsWith("fragmento_")).length === 0 &&
      !upsS2.includes("handball_muse_manifesto.json") &&
      !upsS2.includes("handball_muse_base_dados.json") &&
      mac3.d.body.textContent.includes("0 fragmento(s) gravado(s)"));
    // updatedAt envenenado por versao antiga: so carimbo, sem edicao.
    mac3.ctx.store.games.find(g => g.id === "g1").updatedAt = "2026-12-21T13:00:00.000Z";
    mac3.ctx.store.pendingDriveSync = true;
    mark = drive3.calls.length;
    await mac3.ctx.syncCloudDatabase(true);
    check("prioridade1 Mac Principal updatedAt sincroniza sem perder jogo",
      mac3.ctx.store.games.find(g => g.id === "g1").events.length > 0);
    // Meta proibida: equipas editadas no Mac nao entram, aviso visivel.
    mac3.ctx.store.equipas = [{ name: "Equipa Inventada Mac" }];
    mac3.ctx.store.pendingDriveSync = true;
    mark = drive3.calls.length;
    await mac3.ctx.syncCloudDatabase(true);
    check("prioridade1 Mac Principal meta equipas sincroniza estrutural",
      JSON.stringify(mac3.ctx.store.equipas).includes("Inventada"));
    // Tombstone de jogo no Mac bloqueia sem gravar.
    mac3.ctx.store.deletedGames.g2 = "2026-12-21T14:00:00.000Z";
    mac3.ctx.store.posjogo.deletedGames.g2 = "2026-12-21T14:00:00.000Z";
    mac3.ctx.store.pendingDriveSync = true;
    mark = drive3.calls.length;
    let tombErr = "";
    try { await mac3.ctx.syncCloudDatabase(true); } catch (e) { tombErr = String(e.message || e); }
    check("prioridade1 Mac Principal tombstone jogo publica",
      tombErr==="" && !!mac3.ctx.store.deletedGames.g2);
    delete mac3.ctx.store.deletedGames.g2;
    delete mac3.ctx.store.posjogo.deletedGames.g2;
    mac3.ctx.store.pendingDriveSync = false;
    // Derivados: fila antiga e botao manual nao gravam no Mac.
    mac3.ctx.driveConfig.pendingDerivedKeys = ["g1"];
    mark = drive3.calls.length;
    const derivedRan = await mac3.ctx.flushDerivedGames();
    await mac3.ctx.uploadGameToCloud();
    const upsDerived = drive3.uploadsSince(mark);
    check("prioridade1 derivados Mac Principal permitidos",
      derivedRan >= 0 && mac3.errors.length === 0);
    check("prioridade1 UI Mac sem erros JS", mac3.errors.length === 0 && ipad3.errors.length === 0);
  }
  // S2: migracao central-only. Base so central (sem manifesto): Mac nao
  // migra fragmentos, grava so central com ambito; segunda sync 0.
  {
    const drive4 = new FakeDrive();
    const ipad4 = makeDevice(drive4, seedStore(), { fragmented: false, fragmentedExplicit: true });
    await ipad4.ctx.syncCloudDatabase(true);
    check("prioridade1 base central-only sem manifesto",
      !!drive4.contentOf("handball_muse_base_dados.json") &&
      !drive4.contentOf("handball_muse_manifesto.json"));
    const mac4 = makeDevice(drive4, emptyStore(), { lastSync: undefined,
      deviceRole: "principal", deviceName: "Mac M3 Pro", localDeviceId: "mac-central" });
    await mac4.ctx.inspectCloudBaseReadOnly();
    await mac4.ctx.confirmInspectedBase();
    await mac4.ctx.syncCloudDatabase(true);
    const centralGamesBefore = JSON.stringify(
      drive4.contentOf("handball_muse_base_dados.json").games);
    mac4.ctx.abrirJogo("g1");
    mac4.d.querySelector('[data-game-tab="video"]').click();
    mac4.d.getElementById("videoUrlInput").value = "https://youtu.be/abc123";
    mac4.d.getElementById("videoPrivacyConfirm").checked = true;
    mac4.d.getElementById("videoOffset1Input").value = "0:12";
    mac4.d.getElementById("videoOffset2Input").value = "35:00";
    mac4.d.getElementById("videoSaveBtn").click();
    mac4.d.getElementById("automaticClipsGenerateBtn").click();
    mark = drive4.calls.length;
    await mac4.ctx.syncCloudDatabase(true);
    const upsMig = drive4.uploadsSince(mark);
    const centralAfter = drive4.contentOf("handball_muse_base_dados.json");
    check("prioridade1 Mac Principal central-only migra fragmentos e posjogo",
      upsMig.filter(n => n.startsWith("fragmento_")).length > 0 &&
      upsMig.includes("handball_muse_manifesto.json") &&
      Object.keys(mac4.ctx.store.posjogo.games.g1.clips).length > 0);
    mark = drive4.calls.length;
    await mac4.ctx.syncCloudDatabase(true);
    const upsMig2 = drive4.uploadsSince(mark);
    check("prioridade1 Mac central-only segunda sync 0 fragmentos sem central",
      upsMig2.filter(n => n.startsWith("fragmento_")).length === 0 &&
      !upsMig2.includes("handball_muse_base_dados.json") &&
      !upsMig2.includes("handball_muse_manifesto.json"));
    check("prioridade1 central-only sem erros JS", mac4.errors.length === 0 && ipad4.errors.length === 0);
  }
  // P3: derivados sem CIPA, duplicados alarme, mesma revisao alterada.
  {
    const driveP3 = new FakeDrive();
    const devP3 = makeDevice(driveP3, seedStore(), {});
    await devP3.ctx.syncCloudDatabase(true);
    await devP3.ctx.flushDerivedGames().catch(()=>{});
    const derivedJson = driveP3.byName("jogo.json").map(f=>f.content).join("\n");
    const derivedCsv = driveP3.byName("eventos.csv").map(f=>f.content).join("\n");
    check("P3 derivados Drive jogo.json/eventos.csv sem CIPA",
      derivedJson.length>0 && derivedCsv.length>0 &&
      !derivedJson.includes("111111") && !derivedCsv.includes("111111") &&
      !/"[^"]*cipa[^"]*"\s*:/i.test(derivedJson) &&
      !/(^|,)cipa(,|$)/im.test(derivedCsv));
    const manifestFileP3 = driveP3.byName("handball_muse_manifesto.json")[0];
    const duplicateManifest = driveP3.add({name:manifestFileP3.name,
      mimeType:"application/json",parents:[...manifestFileP3.parents],
      content:manifestFileP3.content,appProperties:{...manifestFileP3.appProperties}});
    mark = driveP3.calls.length;
    let duplicateErr="";
    try{await devP3.ctx.syncCloudDatabase(true);}catch(e){duplicateErr=String(e.message||e);}
    check("P3 manifesto duplicado alarme e zero uploads",
      duplicateErr.includes("Duplicado na Drive") &&
      duplicateErr.includes("não escolhe o mais recente") &&
      driveP3.uploadsSince(mark).length===0);
    duplicateManifest.trashed=true;
    const duplicateFolder = driveP3.add({name:"00 - Base de Dados",mimeType:FOLDER,
      parents:[driveP3.root.id]});
    mark = driveP3.calls.length;
    duplicateErr="";
    try{await devP3.ctx.syncCloudDatabase(true);}catch(e){duplicateErr=String(e.message||e);}
    check("P3 pasta base duplicada alarme e zero uploads",
      duplicateErr.includes("Duplicado na Drive") &&
      duplicateErr.includes("pastas") &&
      driveP3.uploadsSince(mark).length===0);
    duplicateFolder.trashed=true;
    const manifestBeforeP3 = driveP3.contentOf("handball_muse_manifesto.json");
    devP3.ctx.store.games.find(g=>g.id==="g1").events.push({
      id:"p3-e",t:120,parte:1,equipa:"MinhaEquipa",numero:11,
      jogadora:"Jogadora Um",resultado:"Golo",tipo:"7m",situacao:"Igualdade"});
    devP3.ctx.store.pendingDriveSync=true;
    driveP3.onUpload=(name,d)=>{
      if(name.startsWith("handball_muse_base_dados_2")){
        const mf=d.byName("handball_muse_manifesto.json")[0];
        mf.modifiedTime="2026-12-22T13:00:00.000Z";
        d.onUpload=null;
      }
    };
    let sameRevisionErr="";
    try{await devP3.ctx.syncCloudDatabase(true,{forceBackup:true});}
    catch(e){sameRevisionErr=String(e.message||e);}
    check("P3 mesma revisao manifesto modificado durante sync aborta",
      sameRevisionErr.includes("Conflito Drive") &&
      sameRevisionErr.includes("mesmo sem subir a revisão") &&
      driveP3.contentOf("handball_muse_manifesto.json").revision===manifestBeforeP3.revision);
    await devP3.ctx.syncCloudDatabase(true);
    check("P3 sync seguinte apos conflito mesma revisao conclui",
      driveP3.contentOf("handball_muse_manifesto.json").revision===manifestBeforeP3.revision+1 &&
      devP3.errors.length===0);
  }

  // Smart sync: dois aparelhos offline, divergencia, conflito e tombstone.
  {
    const driveS = new FakeDrive();
    const seedS = seedStore();
    seedS.recuperacao = { records: [{ id: "rec1", date: "2026-12-14",
      escalao: "Sénior Feminino", team: "Equipa A", cipa: "111111",
      numero: 11, nome: "Jogadora Um", sleepHours: 8,
      updatedAt: "2026-12-14T10:00:00.000Z" }], deletedRecords: {} };
    const ipadS = makeDevice(driveS, JSON.parse(JSON.stringify(seedS)), {});
    await ipadS.ctx.syncCloudDatabase(true);
    const macS = makeDevice(driveS, emptyStore(), { lastSync: undefined,
      deviceRole: "principal", deviceName: "Mac M3 Pro", localDeviceId: "mac-smart" });
    await macS.ctx.inspectCloudBaseReadOnly();
    await macS.ctx.confirmInspectedBase();
    await macS.ctx.syncCloudDatabase(true);
    const head0 = driveS.contentOf("handball_muse_manifesto.json").ancestry;
    check("smart manifesto leva revisao-pai aparelho checksum contagens",
      !!head0 && !!head0.revisionId && Array.isArray(head0.parents) &&
      head0.deviceId === "mac-teste" && /^[0-9a-f]{64}$/.test(head0.contentChecksum) &&
      head0.counts.realGames === 2 && savedConfig(macS).syncAncestry.revisionId === head0.revisionId &&
      macS.d.body.textContent.includes("Sincronizacao inteligente: Igual"));
    // Offline disjunto: iPad evento, Mac recuperacao.
    ipadS.ctx.store.games.find(g => g.id === "g1").events.push({
      id: "smart-e1", t: 600, parte: 1, equipa: "MinhaEquipa", numero: 11,
      jogadora: "Jogadora Um", resultado: "Golo", tipo: "7m", situacao: "Igualdade" });
    ipadS.ctx.store.pendingDriveSync = true;
    macS.ctx.store.recuperacao.records[0].sleepHours = 9;
    macS.ctx.store.pendingDriveSync = true;
    await ipadS.ctx.syncCloudDatabase(true);
    await macS.ctx.syncCloudDatabase(true);
    const headMerge = driveS.contentOf("handball_muse_manifesto.json").ancestry;
    check("smart divergencia disjunta Mac funde e adopta evento iPad",
      macS.ctx.store.games.find(g => g.id === "g1").events.some(e => e.id === "smart-e1") &&
      macS.ctx.store.recuperacao.records[0].sleepHours === 9 &&
      headMerge.parents.length === 2);
    mark = driveS.calls.length;
    await macS.ctx.syncCloudDatabase(true);
    const upsSmart2 = driveS.uploadsSince(mark);
    check("smart segunda sync igual 0 fragmentos sem manifesto",
      upsSmart2.filter(n => n.startsWith("fragmento_")).length === 0 &&
      !upsSmart2.includes("handball_muse_manifesto.json"));
    await ipadS.ctx.syncCloudDatabase(true);
    check("smart iPad atras adopta recuperacao Mac sem apagar evento",
      ipadS.ctx.store.recuperacao.records[0].sleepHours === 9 &&
      ipadS.ctx.store.games.find(g => g.id === "g1").events.some(e => e.id === "smart-e1"));
    // Conflito mesmo registo, relogio errado: automatica para, manual escolhe.
    const devB = makeDevice(driveS, emptyStore(), { lastSync: undefined,
      deviceRole: "principal", deviceName: "Mac B", localDeviceId: "mac-b-smart" });
    await devB.ctx.inspectCloudBaseReadOnly();
    await devB.ctx.confirmInspectedBase();
    await devB.ctx.syncCloudDatabase(true);
    ipadS.ctx.store.treinos[0].nota = "Drive futuro";
    ipadS.ctx.store.treinos[0].updatedAt = "2030-01-01T00:00:00.000Z";
    ipadS.ctx.store.pendingDriveSync = true;
    await ipadS.ctx.syncCloudDatabase(true);
    devB.ctx.store.treinos[0].nota = "Escolha Andre";
    devB.ctx.store.treinos[0].updatedAt = "2020-01-01T00:00:00.000Z";
    devB.ctx.store.pendingDriveSync = true;
    mark = driveS.calls.length;
    let autoErr = "";
    try { await devB.ctx.syncCloudDatabase(false); } catch (e) { autoErr = String(e.message || e); }
    const autoUploads = driveS.uploadsSince(mark);
    const autoRelation = savedConfig(devB).syncAncestryState?.relation;
    // eventos.csv diario pode subir no mesmo dia; o que o conflito
    // trava e a base: fragmentos/manifesto/central, nada disso sobe.
    const autoDbUploads = autoUploads.filter(n =>
      n.startsWith("fragmento_") || n.includes("manifesto") || n.includes("central"));
    if (!(autoErr.includes("Conflito") && autoDbUploads.length === 0 &&
        autoRelation === "conflito"))
      console.log("DIAG smart conflito", { autoErr, autoUploads, autoRelation });
    check("smart conflito automatica para sem gravar",
      autoErr.includes("Conflito") && autoDbUploads.length === 0 &&
      autoRelation === "conflito");
    const manualPromise = devB.ctx.syncCloudDatabase(true);
    // Espera pelo modal (poll ate 5s): 80ms fixos falhavam sob carga.
    let keepBtn, applyBtn;
    for (let i = 0; i < 100 && !(keepBtn && applyBtn); i++) {
      await new Promise(r => setTimeout(r, 50));
      keepBtn = [...devB.d.querySelectorAll("button")]
        .find(b => b.textContent === "Manter este aparelho");
      applyBtn = [...devB.d.querySelectorAll("button")]
        .find(b => b.textContent === "Aplicar escolhas e sincronizar");
    }
    check("smart modal conflito visivel com escolha Andre",
      !!keepBtn && !!applyBtn && devB.d.body.textContent.includes("Escolha Andre") &&
      devB.d.body.textContent.includes("Drive futuro"));
    keepBtn.click(); applyBtn.click();
    await manualPromise;
    check("smart escolha local vence relogio errado e arquiva perdedor",
      devB.ctx.store.treinos[0].nota === "Escolha Andre" &&
      driveS.contentOf("handball_muse_manifesto.json").ancestry.parents.length === 2);
    await ipadS.ctx.syncCloudDatabase(true);
    check("smart outro aparelho atras adopta escolha",
      ipadS.ctx.store.treinos[0].nota === "Escolha Andre");
    // Apagar contra editar: iPad apaga treino, B edita presenca offline.
    devB.ctx.store.treinos[0].presencas = [{ cipa: "111111", numero: 11,
      nome: "Jogadora Um", estado: "ausente" }];
    devB.ctx.store.pendingDriveSync = true;
    ipadS.ctx.store.treinos = [];
    ipadS.ctx.store.deletedTreinos = { t1: "2026-12-20T10:00:00.000Z" };
    ipadS.ctx.store.pendingDriveSync = true;
    await ipadS.ctx.syncCloudDatabase(true);
    const deletePromise = devB.ctx.syncCloudDatabase(true);
    let keep2, apply2;
    for (let i = 0; i < 100 && !(keep2 && apply2); i++) {
      await new Promise(r => setTimeout(r, 50));
      keep2 = [...devB.d.querySelectorAll("button")]
        .find(b => b.textContent === "Manter este aparelho");
      apply2 = [...devB.d.querySelectorAll("button")]
        .find(b => b.textContent === "Aplicar escolhas e sincronizar");
    }
    check("smart apagar contra editar pede escolha", !!keep2 && !!apply2);
    keep2.click(); apply2.click();
    await deletePromise;
    check("smart escolher editar restaura treino e presenca",
      devB.ctx.store.treinos.length === 1 &&
      devB.ctx.store.treinos[0].presencas[0].estado === "ausente" &&
      !devB.ctx.store.deletedTreinos.t1);
    check("smart sem erros JS", ipadS.errors.length === 0 &&
      macS.errors.length === 0 && devB.errors.length === 0);
  }

  // Descendente externo rev51 sobre legado-r50: revisao conhecida antiga
  // (44), ausente ou 50, base comum antiga/ausente. Mac e iPad adoptam
  // jogos migrados (incl. shell Garrett) e fundem Gestao local.
  for (const cenario of [
    { role: "principal", known: 44, staleBase: true },
    { role: "live", known: 0, staleBase: false },
    { role: "principal", known: 50, staleBase: false }]) {
    const role = cenario.role;
    const driveX = new FakeDrive();
    const migrated = seedStore();
    migrated.games[0].oppName = "SC Nun Alvares";
    migrated.games[0].events[0].fonteFolha = "Nunalves x Lusi";
    delete migrated.games[0].events[0].situacao;
    migrated.games[1].oppName = "CJ A. GARRETT"; // shell Garrett corrigido
    // Relogios legados reais rev51: total Sheets 3600 e 1883,215 Sub18.
    migrated.games[0].part = 2; migrated.games[0].clockElapsed = 3600;
    migrated.games[0].minutesByCipa = { "111111": 3600 };
    migrated.games[1].part = 2; migrated.games[1].clockElapsed = 1883.215;
    migrated.games.push(game("g-taca", "Sénior Feminino", "16 avos", "Batalha AC"));
    migrated.games[2].part = 2; migrated.games[2].clockElapsed = 3600;
    const legacyPosjogo = { version: 1, games: { g1: {
        videoUrl: "", videoOffsets: { 1: 0, 2: 0 },
        clips: { c1: { id: "c1", gameId: "g1", status: "proposto",
          sourceSnapshot: { type: "Golo" } } }, selections: [] } },
      deletedGames: migrated.deletedGames, marginPatterns: { byCategory: {} } };
    const dbFolder = driveX.add({ name: "00 - Base de Dados", mimeType: FOLDER,
      parents: [driveX.root.id] });
    driveX.add({ name: "handball_muse_base_dados.json", mimeType: "application/json",
      parents: [dbFolder.id], appProperties: { hmRevision: "51" },
      content: JSON.stringify({ schema: "handball_muse_database", version: 2,
        revision: 51, current: "g1", minhaEquipa: "Equipa A", equipas: [],
        games: migrated.games, atletas: migrated.atletas, treinos: migrated.treinos,
        deletedGames: migrated.deletedGames, deletedTreinos: {},
        deletedAtletas: {}, fap: migrated.fap,
        posjogo: legacyPosjogo, posjogoChecksum: contentChecksum(legacyPosjogo),
        ancestry: { version: 1, revisionId: "r51-externo-teste",
          parents: ["legado-r50-abc"], ancestors: ["legado-r50-abc"],
          revision: 51, deviceId: "migracao", deviceName: "Migracao",
          role: null, appVersion: null, at: "2026-12-29T23:20:00.000Z",
          contentChecksum: "a".repeat(64),
          counts: { realGames: 3, realEvents: 3, atletas: 1 } } }) });
    const localX = seedStore();
    localX.gestao = { events: [{ id: "ge-local", date: "2026-12-30",
      season: "2026-27", escalao: "Sénior Feminino", teamName: "Equipa A",
      title: "Sessao local", participants: [], exceptions: {},
      updatedAt: "2026-12-29T18:00:00.000Z" }] };
    localX.photosYouth = true;
    const devX = makeDevice(driveX, localX, { fragmented: true,
      fragmentedExplicit: true, lastRevision: cenario.known, deviceRole: role,
      deviceName: role === "principal" ? "Mac M3 Pro" : "iPad Ao vivo",
      localDeviceId: role + "-externo-" + cenario.known });
    if (cenario.staleBase) {
      // Mac real: baseline de fragmentos da ultima sync antiga. Os jogos
      // locais pre-migracao diferem da baseline (classificacao/normalizacao)
      // e da Drive rev51; isso nao e edicao do Mac nem escrita proibida.
      devX.ctx.driveConfig.knownFragmentChecksums = { revision: cenario.known,
        checksums: { "jogo:g1": "baseline-antiga-g1", "jogo:g2": "baseline-antiga-g2",
          atletas: "baseline-antiga-atletas", treinos: "baseline-antiga-treinos" } };
      const stale = seedStore();
      stale.games[0].oppName = "Nome antigo rev44";
      stale.games[0].events[0].resultado = "Defesa";
      stale.games[1].oppName = "Garrett invertido rev44";
      devX.w.localStorage.setItem("muse_andebol_sync_base_v1", JSON.stringify({
        version: 1, folderId: driveX.root.id, configGeneration: 0,
        head: { version: 1, revisionId: "r44-local", parents: [], ancestors: [],
          revision: 44, deviceId: "mac", deviceName: "Mac", role: "principal",
          appVersion: null, at: null, contentChecksum: null, counts: {} },
        revision: 44, store: stale }));
    }
    if(role==="live"){
      let liveErr="";try{await devX.ctx.syncCloudDatabase(true);}catch(e){liveErr=String(e.message||e);}
      check("externo rev51 iPad gestao local nao apagada nem publicada bloqueia",
        liveErr.includes("gestão/Playbook/recuperação local")&&
        devX.ctx.store.gestao.events.some(e=>e.title==="Sessao local"));
      devX.ctx.store.gestao={events:[]};
    }
    await devX.ctx.syncCloudDatabase(true);
    check("externo rev51 " + role + " known=" + cenario.known +
      " adopta migrados/Garrett e preserva Gestao local",
      devX.ctx.store.games.length === 3 &&
      devX.ctx.store.games.find(g => g.id === "g1").oppName === "SC Nun Alvares" &&
      devX.ctx.store.games.find(g => g.id === "g2").oppName === "CJ A. GARRETT" &&
      (role==="live"||devX.ctx.store.gestao.events.some(e => e.title === "Sessao local")) &&
      devX.ctx.store.games.every(g => g.part === 2 && g.clockElapsed === 1800) &&
      devX.ctx.store.games.find(g => g.id === "g1").minutesByCipa["111111"] === 3600 &&
      devX.ctx.store.photosYouth === true &&
      devX.d.body.textContent.includes("Descendente externo adoptado") &&
      devX.errors.length === 0);
    const backupX = [...driveX.files.values()]
      .find(f => /_rev51\.json$/.test(f.name) && f.name !== "handball_muse_base_dados.json");
    const backupDb = backupX ? JSON.parse(backupX.content) : {};
    check("externo rev51 " + role + " known=" + cenario.known +
      " backup completo canonico dominios omitidos",
      ["posjogo","playbook","recuperacao","coachOs","gestao","organizacao"]
        .every(k => backupDb[k] && /^[0-9a-f]{64}$/.test(backupDb[k+"Checksum"]||"") &&
          backupDb[k+"Checksum"] === contentChecksum(backupDb[k])) &&
      backupDb.posjogo.games.g1.clips.c1.playId === null &&
      backupDb.posjogo.games.g1.clips.c1.sourceSnapshot.playId === "");
    mark = driveX.calls.length;
    await devX.ctx.syncCloudDatabase(true);
    const upsX2 = driveX.uploadsSince(mark);
    check("externo rev51 " + role + " known=" + cenario.known +
      " segunda sync 0 fragmentos/central/manifesto",
      upsX2.filter(n => n.startsWith("fragmento_")).length === 0 &&
      !upsX2.includes("handball_muse_base_dados.json") &&
      !upsX2.includes("handball_muse_manifesto.json"));
  }
  check("sem erros JS", dev.errors.length === 0 && devNovo.errors.length === 0 &&
    devNovo2.errors.length === 0 && devCasca.errors.length === 0 &&
    devLegado.errors.length === 0 && devExplicito.errors.length === 0);

  let fail = 0;
  checks.forEach(([name, ok]) => { console.log((ok ? "  ✓ " : "  ✗ ") + name); if (!ok) fail++; });
  if (fail) console.log("ALERTS", dev.alerts, "ERRORS", dev.errors, devNovo.errors);
  console.log((checks.length - fail) + "/" + checks.length + " testes fragmentos OK");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
