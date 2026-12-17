// handball_muse modulo 02-store-migracao.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { HandballContracts } from "./00-contratos-dados.mjs";
import { APP_VERSION, EMPTY_ROSTERS, sanitizeVideoUrl, seasonOf, semAcentos, slugId } from "./01-utils-xg.mjs";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const render = (...args) => callModule("render", ...args);
const scheduleDriveSync = (...args) => callModule("scheduleDriveSync", ...args);
const setupTabs = (...args) => callModule("setupTabs", ...args);
// handball_muse modulo 02-store-migracao.js - Store local, migracao de formato, snapshot, IndexedDB e save.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
// Chave interna antiga dos dados guardados (nome de equipa) -> chave neutra.
// Migra em memória ao ler aparelho/Drive/import; não apaga nem altera resultados.
const LEGACY_HOME_KEY = "Lusi"+"tano";
function normalizeGameKeys(g){
  if(!g) return g;
  if(!g.rosters) g.rosters=EMPTY_ROSTERS();
  if(Array.isArray(g.rosters[LEGACY_HOME_KEY])){
    if(!Array.isArray(g.rosters.MinhaEquipa)||!g.rosters.MinhaEquipa.length)
      g.rosters.MinhaEquipa=g.rosters[LEGACY_HOME_KEY];
    delete g.rosters[LEGACY_HOME_KEY];
  }
  if(!Array.isArray(g.rosters.MinhaEquipa)) g.rosters.MinhaEquipa=[];
  if(!Array.isArray(g.rosters["Adversário"])) g.rosters["Adversário"]=[];
  if(g.team===LEGACY_HOME_KEY) g.team="MinhaEquipa";
  (g.events||[]).forEach(e=>{ if(e.equipa===LEGACY_HOME_KEY) e.equipa="MinhaEquipa"; });
  return g;
}
function classifyGame(g){
  normalizeGameKeys(g);
  const sub18 = /sub18/i.test((g.homeName||"")+" "+(g.name||""));
  const seasonRaw = String(g.season || seasonOf(g.date)).trim().replace("/","-");
  const sm = seasonRaw.match(/(20\d{2})\s*-\s*(\d{2}|20\d{2})/);
  g.season = sm ? sm[1]+"-"+String(sm[2]).slice(-2) : seasonOf(g.date);
  const escRaw = semAcentos(g.escalao || (sub18 ? "Sub18 Feminino" : "Sénior Feminino")).toLowerCase();
  g.escalao = escRaw.includes("sub18") ? (escRaw.includes("masc")?"Sub18 Masculino":"Sub18 Feminino") :
    escRaw.includes("sub16") ? (escRaw.includes("masc")?"Sub16 Masculino":"Sub16 Feminino") :
    escRaw.includes("masc") ? "Sénior Masculino" : "Sénior Feminino";
  g.teamName = (g.teamName || ctx.store?.minhaEquipa || "A minha equipa").trim();
  g.oppName = (g.oppName||"Adversário").trim();
  g.competition = (g.competition || "Campeonato").trim();
  const jm = String(g.jornada || ((g.name||"").match(/\bJ\d+\b/i)||[""])[0]).match(/\d+/);
  g.jornada = jm ? "J"+String(+jm[0]).padStart(2,"0") : "";
  g.fpaGame = g.fpaGame || "";
  g.competitionId = (g.competition.match(/^PO\d+/)||[slugId(g.competition)])[0];
  g.fpaProvaId = g.fpaProvaId||null;
  const fpaNums = String(g.fpaGame).match(/\d+/g)||[];
  g.fpaGameNumber = fpaNums[0] ? +fpaNums[0] : (g.fpaGameNumber||null);
  g.fpaGameId = fpaNums[1] ? +fpaNums[1] : (g.fpaGameId||null);
  g.teamId = slugId(g.teamName); g.oppTeamId = slugId(g.oppName);
  if(!Array.isArray(g.deletedEventIds)) g.deletedEventIds=[];
  // Etapa 6 invariante: video nunca Drive, tambem vindo de import/merge/restore.
  g.videoUrl=sanitizeVideoUrl(g.videoUrl);
  if(!Number.isFinite(Number(g.videoOffsetSeconds))) g.videoOffsetSeconds=0;
  return g;
}
function validateGame(g){
  classifyGame(g); const issues=[];
  if(!g.season || !g.escalao || !g.teamName || !g.competition) issues.push("classificação incompleta");
  if(!g.jornada) issues.push("jornada em falta");
  if(!g.fpaGameId) issues.push("ID FPA do jogo em falta");
  [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([key,team])=>{
    const roster=(g.rosters&&g.rosters[key])||[]; const nums=new Set(), cipas=new Set();
    if(!roster.length) issues.push("plantel vazio: "+team);
    roster.forEach(p=>{
      if(nums.has(p[0])) issues.push("número duplicado "+p[0]+" em "+team); nums.add(p[0]);
      if(!p[2]) issues.push("sem CIPA: "+team+" nº"+p[0]+" "+p[1]);
      else { if(cipas.has(p[2])) issues.push("CIPA duplicado em "+team+" nº"+p[0]); cipas.add(p[2]); }
    });
  });
  return [...new Set(issues)];
}
// Etapa 1: relogio nao conta tempo com app fechada/crash. Ao reabrir,
// congela no ultimo batimento gravado e fica em pausa (Retomar), nunca
// soma o tempo entre fechar e reabrir. Sem batimento antigo, nao inventa.
function freezeRecoveredClocks(store){
  let changed=false;
  (store&&store.games||[]).forEach(g=>{
    if(g&&g.clockStart){
      const hb=Number(g.clockHeartbeatAt)||0;
      const delta=hb>g.clockStart?Math.max(0,(hb-g.clockStart)/1000):0;
      g.clockElapsed=(Number(g.clockElapsed)||0)+delta;
      g.clockStart=null; g.clockRecoveredPaused=true; changed=true;
    }
  });
  if(changed){try{localStorage.setItem("muse_andebol_v2",JSON.stringify(store));}catch(e){}}
  return store;
}
function newGame(name){
  const now = new Date().toISOString();
  const mine=(typeof ctx.store!=="undefined"&&ctx.store&&ctx.store.minhaEquipa)||"";
  return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,7), name:name||"Jogo sem nome", date:now.slice(0,10), createdAt:now, updatedAt:now,
    homeName:mine, oppName:"Adversário", season:seasonOf(now.slice(0,10)),
    escalao:"Sénior Feminino", teamName:mine||"A minha equipa", competition:"Campeonato",
    jornada:"", fpaGame:"", videoUrl:"", videoOffsetSeconds:0, rosters:EMPTY_ROSTERS(),
    events:[], team:"MinhaEquipa", player:null, situacao:"Igualdade", situacaoManual:false,
    schemaVersion:1, origem:"app", confianca:"media", confiancaScore:0.7, fastMode:!!(typeof ctx.store!=="undefined"&&ctx.store&&ctx.store.fastModeDefault), gr:null, grAdv:null, clockStart:null, clockElapsed:0, clockHeartbeatAt:null, clockRecoveredPaused:false, part:1, defLus:"6-0", defAdv:"6-0", courtFlip:false};
}
const _rawStore = localStorage.getItem("muse_andebol_v2");
ctx.store= null;
try{ ctx.store = JSON.parse(_rawStore || "null"); }catch(e){ ctx.store = null; }
if(ctx.store && Array.isArray(ctx.store.games) && ctx.store.appVersion !== APP_VERSION){
  // Snapshot datado ANTES de qualquer migração de formato/versão.
  // Nunca apaga snapshots anteriores: guarda também em lista (máx. 3).
  try{
    const snap={savedAt:new Date().toISOString(),fromVersion:ctx.store.appVersion||"versão anterior",
      toVersion:APP_VERSION,raw:_rawStore};
    const list=JSON.parse(localStorage.getItem("muse_andebol_snapshots_migracao")||"[]");
    if(!list.length || list[list.length-1].raw!==_rawStore){
      list.push(snap);
      localStorage.setItem("muse_andebol_snapshots_migracao",JSON.stringify(list.slice(-3)));
    }
    localStorage.setItem("muse_andebol_snapshot_antes_migracao",JSON.stringify(snap));
  }catch(e){}
}
if(!ctx.store || !Array.isArray(ctx.store.games)){
  ctx.store = {games:[], current:null, atletas:{}, equipas:[], fap:null, minhaEquipa:"", fastModeDefault:false, goalZoneEnabled:false, playEnabled:false, plays:[], treinos:[], deletedTreinos:{}, voiceEnabled:true,deletedAtletas:{},photosSenior:true,photosYouth:false};
}
ctx.store.appVersion = APP_VERSION;
if(!ctx.store.deletedGames) ctx.store.deletedGames = {};
if(!ctx.store.deletedAtletas||typeof ctx.store.deletedAtletas!=="object")ctx.store.deletedAtletas={};
// Etapa 6 privacidade: fotos jovens desligadas por defeito, ligaveis em Definicoes.
if(ctx.store.photosSenior===undefined)ctx.store.photosSenior=true;
if(ctx.store.photosYouth===undefined)ctx.store.photosYouth=false;
if(ctx.store.pendingDriveSync===undefined) ctx.store.pendingDriveSync = true;
if(!ctx.store.deviceId) ctx.store.deviceId = Date.now().toString(36)+Math.random().toString(36).slice(2,9);
if(!ctx.store.atletas) ctx.store.atletas = {};
if(ctx.store.goalZoneEnabled===undefined) ctx.store.goalZoneEnabled=false;
if(ctx.store.playEnabled===undefined) ctx.store.playEnabled=false;
if(!Array.isArray(ctx.store.plays)) ctx.store.plays=[];
if(!Array.isArray(ctx.store.treinos)) ctx.store.treinos=[];
if(!ctx.store.deletedTreinos||typeof ctx.store.deletedTreinos!=="object") ctx.store.deletedTreinos={};
if(ctx.store.voiceEnabled===undefined) ctx.store.voiceEnabled=true;
freezeRecoveredClocks(ctx.store);
ctx.store.games.forEach(g => { if(!g.updatedAt) g.updatedAt = g.createdAt || "1970-01-01T00:00:00.000Z"; classifyGame(g); });
// Fase 1 camadas: contratos versionados, migracao aditiva nao destrutiva.
// Erros de contrato nao bloqueiam registo; ficam em contractReport p/ diagnostico.
ctx.contractReport= (typeof HandballContracts!=="undefined") ? HandballContracts.migrateStore(ctx.store) : null;
ctx.game= ctx.store.games.find(g => g.id===ctx.store.current) || ctx.store.games[0] || newGame("Sem jogo");
ctx.applyingRemote= false; ctx.localChangeCounter= 0;
ctx.pendingResult= null; ctx.wakeLock= null; ctx.wizard= null; ctx.pendingShot= null;
// Migração de jogos guardados por versões anteriores
if(ctx.game.defLus===undefined) ctx.game.defLus = "6-0";
if(ctx.game.defAdv===undefined) ctx.game.defAdv = "6-0";
if(ctx.game.courtFlip===undefined) ctx.game.courtFlip = ctx.game.part===2;
const $ = id => document.getElementById(id);
// Fase 1 camadas: IndexedDB v2 por entidades (jogos/eventos/atletas/treinos/
// meta) com indices epoca/escalao/equipa/jogo/CIPA. A loja kv antiga mantem a
// copia integral do store como rollback/leitura antiga; localStorage mantem
// definicoes/configuracao e copia de compatibilidade. Nada e apagado na
// migracao: a transaccao de entidades e atomica e kv so e substituida junto.
ctx.idbPromise=null; ctx.idbEntityStatus="por verificar";
function idbOpen(){
  if(!("indexedDB" in window))return Promise.resolve(null);
  if(ctx.idbPromise)return ctx.idbPromise;
  ctx.idbPromise=new Promise(resolve=>{
    const req=indexedDB.open("handball_muse",2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      const schema=(typeof HandballContracts!=="undefined")?HandballContracts.IDB_SCHEMA.stores:{kv:{indexes:[]}};
      Object.entries(schema).forEach(([name,def])=>{
        const os=db.objectStoreNames.contains(name)?req.transaction.objectStore(name)
          :db.createObjectStore(name,def.keyPath?{keyPath:def.keyPath}:undefined);
        (def.indexes||[]).forEach(ix=>{ if(!os.indexNames.contains(ix)) os.createIndex(ix,ix,{unique:false}); });
      });
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>{ctx.idbEntityStatus="indisponivel";resolve(null);};
    req.onblocked=()=>{ctx.idbEntityStatus="bloqueado por outra aba";};
  });
  return ctx.idbPromise;
}
function idbTxDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
function idbGet(storeName,key){
  return idbOpen().then(db=>{ if(!db)return null;
    return new Promise(resolve=>{ const req=db.transaction(storeName).objectStore(storeName).get(key);
      req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>resolve(null); }); });
}
function idbGetAll(storeName){
  return idbOpen().then(db=>{ if(!db)return [];
    return new Promise(resolve=>{ const req=db.transaction(storeName).objectStore(storeName).getAll();
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>resolve([]); }); });
}
// Consulta por indice (epoca/escalao/equipa/jogo/CIPA...). So leitura.
async function idbQueryIndex(storeName,indexName,value){
  const db=await idbOpen(); if(!db)return [];
  return new Promise(resolve=>{
    try{
      const req=db.transaction(storeName).objectStore(storeName).index(indexName).getAll(value);
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>resolve([]);
    }catch(e){resolve([]);}
  });
}
async function idbMirror(){
  try{
    const db=await idbOpen(); if(!db)return;
    if(typeof HandballContracts!=="undefined") ctx.contractReport=HandballContracts.migrateStore(ctx.store);
    const ent=(typeof HandballContracts!=="undefined")?HandballContracts.projectEntities(ctx.store):null;
    const names=ent?["kv","games","events","athletes","trainings","meta"]:["kv"];
    const tx=db.transaction(names,"readwrite");
    tx.objectStore("kv").put(JSON.stringify(ctx.store),"store"); // rollback integral
    if(ent){
      const putAll=(name,rows)=>{const os=tx.objectStore(name);os.clear();rows.forEach(r=>os.put(r));};
      putAll("games",ent.games); putAll("events",ent.events);
      putAll("athletes",ent.athletes); putAll("trainings",ent.trainings);
      tx.objectStore("meta").put(ent.meta,"meta");
    }
    await idbTxDone(tx);
    ctx.idbEntityStatus=ent?("entidades v2: "+ent.games.length+" jogos, "+ent.events.length+" eventos, "+
      ent.athletes.length+" atletas, "+ent.trainings.length+" treinos"):"kv antigo";
  }catch(e){ ctx.idbEntityStatus="erro ao gravar entidades (copia local intacta)"; }
}
async function idbReadEntities(){
  const [games,events,athletes,trainings,meta]=await Promise.all([
    idbGetAll("games"),idbGetAll("events"),idbGetAll("athletes"),idbGetAll("trainings"),idbGet("meta","meta")]);
  return {games,events,athletes,trainings,meta};
}
async function idbRestoreIfNeeded(){
  try{
    const db=await idbOpen(); if(!db)return;
    const raw=await idbGet("kv","store");
    let kvStore=null; try{kvStore=raw?JSON.parse(raw):null;}catch(e){}
    const countEvents=s=>(s&&s.games||[]).reduce((n,g)=>n+((g.events||[]).length),0);
    const localEvents=countEvents(ctx.store), kvEvents=countEvents(kvStore);
    let ent=null, entEvents=0;
    if(typeof HandballContracts!=="undefined"){
      ent=await idbReadEntities(); entEvents=ent.events.length;
    }
    // Escolhe a fonte com mais eventos; empate mantem o arranque local.
    // Entidades so vencem kv se tiverem estritamente mais eventos.
    let best=null;
    if(ent&&entEvents>localEvents&&entEvents>kvEvents)
      best=HandballContracts.reconstructStore(ent,kvStore||ctx.store);
    else if(kvStore&&kvEvents>localEvents) best=kvStore;
    if(!best)return;
    ctx.store=best;
    if(!Array.isArray(ctx.store.games))ctx.store.games=[];
    freezeRecoveredClocks(ctx.store);
    ctx.store.games.forEach(g=>{classifyGame(g);});
    if(typeof HandballContracts!=="undefined")ctx.contractReport=HandballContracts.migrateStore(ctx.store);
    ctx.game=ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
    localStorage.setItem("muse_andebol_v2",JSON.stringify(ctx.store));
    setupTabs(); render(); idbMirror();
  }catch(e){}
}
const save = () => {
  if(!ctx.applyingRemote){
    if(ctx.game) ctx.game.updatedAt = new Date().toISOString();
    ctx.store.pendingDriveSync = true;
    ctx.localChangeCounter++;
  }
  localStorage.setItem("muse_andebol_v2", JSON.stringify(ctx.store));
  if(typeof idbMirror==="function")idbMirror();
  const el=document.getElementById("savedAt");
  if(el) el.textContent = "✓ guardado " + new Date().toLocaleTimeString("pt-PT");
  if(!ctx.applyingRemote && typeof ctx.scheduleDriveSync === "function") scheduleDriveSync();
};

// Cascas vazias: jogos guardados sem nenhum evento (preparações antigas).
// Só estes podem ser apagados na lista Jogos; jogo com eventos nunca entra aqui.
function isEmptyGame(g){ return !!g && (!Array.isArray(g.events) || g.events.length===0); }
function emptyUnfinishedGames(){
  return ctx.store.games.filter(g=>!g.teste && !g.finished && isEmptyGame(g));
}
function realGames(){ return ctx.store.games.filter(g=>!g.teste && !isEmptyGame(g)); }
function deleteGameWithTombstone(id){
  if(!ctx.store.deletedGames) ctx.store.deletedGames={};
  ctx.store.deletedGames[id]=new Date().toISOString(); // tombstone: não volta no sync
  ctx.store.games=ctx.store.games.filter(g=>g.id!==id);
  if(ctx.store.activeGameId===id) ctx.store.activeGameId=null;
  if(ctx.store.current===id) ctx.store.current=ctx.store.games[0]?ctx.store.games[0].id:null;
  if(typeof ctx.selectedGameId!=="undefined" && ctx.selectedGameId===id) ctx.selectedGameId=null;
  if(ctx.game && ctx.game.id===id){ ctx.game=ctx.store.games[0]||newGame("Sem jogo"); ctx.pendingResult=null; }
  save();
}
function deleteEmptyGame(id){
  const g=ctx.store.games.find(x=>x.id===id);
  if(!g) return false;
  if(!isEmptyGame(g)){ alert("Este jogo tem eventos registados e não pode ser apagado como jogo vazio."); return false; }
  const label=(g.date||"")+" · "+(g.jornada?g.jornada+" · ":"")+(g.teamName||"A minha equipa")+" x "+(g.oppName||"Adversário");
  if(!confirm("Apagar este jogo vazio?\n\n"+label+"\n0 eventos registados. Não se perde nenhum registo.")) return false;
  if(!confirm("Confirmas apagar definitivamente esta casca vazia?\n\nFica marcada como apagada para não voltar na sincronização.")) return false;
  deleteGameWithTombstone(id);
  return true;
}
// Etapa 6: apagamento de atleta com tombstone. Remove identidade/foto/
// objectivos e limpa nome/CIPA de eventos, planteis e treinos, mas mantem
// resultados e totais de equipa (historico agregado nao e apagado).
function scrubAthleteIdentity(store,cipa){
  const key=String(cipa||""); if(!key)return 0; let touched=0;
  if(store.atletas&&store.atletas[key]){delete store.atletas[key];touched++;}
  (store.games||[]).forEach(g=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===key){delete e.cipa;e.jogadora="";touched++;}});
    Object.values(g.rosters||{}).forEach(roster=>(roster||[]).forEach(p=>{
      if(String(p[2]||"")===key){p[1]="";p[2]="";touched++;}}));
    if(g.minutesByCipa&&g.minutesByCipa[key]!==undefined){delete g.minutesByCipa[key];touched++;}
  });
  (store.treinos||[]).forEach(t=>(t.presencas||[]).forEach(pr=>{
    if(String(pr.cipa||"")===key){delete pr.cipa;pr.nome="";touched++;}}));
  return touched;
}
function deleteAthleteWithTombstone(cipa){
  const key=String(cipa||""); if(!key)return false;
  if(!ctx.store.deletedAtletas)ctx.store.deletedAtletas={};
  ctx.store.deletedAtletas[key]=new Date().toISOString();
  scrubAthleteIdentity(ctx.store,key);
  ctx.store.pendingDriveSync=true; save(); return true;
}
export const api = registerModule("02-store-migracao.mjs", { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, scrubAthleteIdentity, deleteAthleteWithTombstone });
export { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, scrubAthleteIdentity, deleteAthleteWithTombstone };
