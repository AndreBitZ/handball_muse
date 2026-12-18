// handball_muse modulo 02-store-migracao.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.26.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.26.0";
import { APP_VERSION, EMPTY_ROSTERS, sanitizeVideoUrl, seasonOf, semAcentos, slugId , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.26.0";
import { HandballLocalStorage } from "./02b-armazenamento-local.mjs?v=v8.26.0";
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
  if(!Array.isArray(g.onCourt)) g.onCourt=[];
  if(!g.minutesByCipa||typeof g.minutesByCipa!=="object"||Array.isArray(g.minutesByCipa)) g.minutesByCipa={};
  // Etapa 6 invariante: video nunca Drive, tambem vindo de import/merge/restore.
  g.videoUrl=sanitizeVideoUrl(g.videoUrl);
  if(!g.targets||typeof g.targets!=="object"||Array.isArray(g.targets))g.targets={};
  if(!Number.isFinite(Number(g.videoOffsetSeconds))) g.videoOffsetSeconds=0;
  if(!g.videoOffsets||typeof g.videoOffsets!=="object"||Array.isArray(g.videoOffsets))
    g.videoOffsets={1:Number(g.videoOffsetSeconds)||0,2:Number(g.videoOffsetSeconds)||0};
  if(!Number.isFinite(Number(g.videoOffsets[1])))g.videoOffsets[1]=Number(g.videoOffsetSeconds)||0;
  if(!Number.isFinite(Number(g.videoOffsets[2])))g.videoOffsets[2]=Number(g.videoOffsetSeconds)||0;
  if(g.focusPlayer&&(!g.focusPlayer.equipa||g.focusPlayer.numero==null))g.focusPlayer=null;
  if(!g.reconciliacao||typeof g.reconciliacao!=="object"||Array.isArray(g.reconciliacao))
    g.reconciliacao={decisoes:[],original:null};
  if(!Array.isArray(g.reconciliacao.decisoes))g.reconciliacao.decisoes=[];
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
  return store;
}
function sanitizeDeletedGames(store){
  if(!store)return store;
  if(!store.deletedGames||typeof store.deletedGames!=="object")store.deletedGames={};
  if(Array.isArray(store.games))store.games=store.games.filter(g=>{
    const deletedAt=store.deletedGames[g&&g.id];
    return g&&g.id&&(!deletedAt||String(g.updatedAt||"")>String(deletedAt));
  });
  if(store.activeGameId&&!store.games.some(g=>g.id===store.activeGameId&&!g.finished))store.activeGameId=null;
  if(store.current&&!store.games.some(g=>g.id===store.current))store.current=store.games[0]?store.games[0].id:null;
  return store;
}
function newGame(name){
  const now = new Date().toISOString();
  const mine=(typeof ctx.store!=="undefined"&&ctx.store&&ctx.store.minhaEquipa)||"";
  return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,7), name:name||"Jogo sem nome", date:now.slice(0,10), createdAt:now, updatedAt:now,
    homeName:mine, oppName:"Adversário", season:seasonOf(now.slice(0,10)),
    escalao:"Sénior Feminino", teamName:mine||"A minha equipa", competition:"Campeonato",
    jornada:"", fpaGame:"", targets:{}, videoUrl:"", videoOffsetSeconds:0, videoOffsets:{1:0,2:0}, focusPlayer:null, reconciliacao:{decisoes:[],original:null}, rosters:EMPTY_ROSTERS(),
    events:[], team:"MinhaEquipa", player:null, situacao:"Igualdade", situacaoManual:false,
    schemaVersion:1, origem:"app", confianca:"media", confiancaScore:0.7, fastMode:!!(typeof ctx.store!=="undefined"&&ctx.store&&ctx.store.fastModeDefault), gr:null, grAdv:null, clockStart:null, clockElapsed:0, clockHeartbeatAt:null, clockRecoveredPaused:false, part:1, defLus:"6-0", defAdv:"6-0", courtFlip:false};
}
const _rawStore = localStorage.getItem("muse_andebol_v2");
let _parsedLocal=null; try{ _parsedLocal=JSON.parse(_rawStore||"null"); }catch(e){}
const _emergencyLocal=HandballLocalStorage.isEmergency(_parsedLocal)?_parsedLocal:null;
ctx.store=_emergencyLocal?HandballLocalStorage.storeFromEmergency(_emergencyLocal):_parsedLocal;
ctx._legacyLocalStore=(!_emergencyLocal&&ctx.store&&Array.isArray(ctx.store.games))?ctx.store:null;
ctx._emergencyLocal=_emergencyLocal;
if(ctx._legacyLocalStore && ctx.store.appVersion !== APP_VERSION){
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
  ctx.store = {games:[], current:null, atletas:{}, equipas:[], fap:null, minhaEquipa:"", fastModeDefault:false, goalZoneEnabled:false, playEnabled:false, plays:[], treinos:[], deletedTreinos:{}, voiceEnabled:true,deletedAtletas:{},photosSenior:true,photosYouth:false,dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"],posicoesZerozero:null};
}
ctx.store.appVersion = APP_VERSION;
if(!Number.isFinite(Number(ctx.store.localRevision)))ctx.store.localRevision=0;
if(!Number.isFinite(Number(ctx.store.storageVersion)))ctx.store.storageVersion=0;
if(!ctx.store.deletedGames) ctx.store.deletedGames = {};
if(!ctx.store.deletedAtletas||typeof ctx.store.deletedAtletas!=="object")ctx.store.deletedAtletas={};
// Etapa 6 privacidade: fotos jovens desligadas por defeito, ligaveis em Definicoes.
if(ctx.store.photosSenior===undefined)ctx.store.photosSenior=true;
if(ctx.store.photosYouth===undefined)ctx.store.photosYouth=false;
if(!Array.isArray(ctx.store.dashboardTiles))ctx.store.dashboardTiles=["base","atletas","ultimo-jogo","sincronizacao"];
if(ctx.store.posicoesZerozero===undefined)ctx.store.posicoesZerozero=null;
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
sanitizeDeletedGames(ctx.store);
ctx.game= ctx.store.games.find(g => g.id===ctx.store.current) || ctx.store.games[0] || newGame("Sem jogo");
ctx.applyingRemote= false; ctx.localChangeCounter= 0;
ctx.pendingResult= null; ctx.wakeLock= null; ctx.wizard= null; ctx.pendingShot= null;
// Migração de jogos guardados por versões anteriores
if(ctx.game.defLus===undefined) ctx.game.defLus = "6-0";
if(ctx.game.defAdv===undefined) ctx.game.defAdv = "6-0";
if(ctx.game.courtFlip===undefined) ctx.game.courtFlip = ctx.game.part===2;
const $ = id => document.getElementById(id);
// Etapa 7: IndexedDB por entidades e a fonte principal de arranque.
// localStorage guarda apenas definicoes/emergencia do jogo activo; a copia
// integral antiga em kv fica intocada como rollback de migracao, nao e
// reescrita por toque. Gravar e incremental: jogo/eventos afectados, meta
// pequena e atletas/treinos/FAP apenas quando a assinatura muda.
ctx.idbPromise=null; ctx.idbEntityStatus="por verificar";
ctx.storageStatus="IndexedDB por verificar"; ctx.quotaStatus=null;
ctx._persistedSignatures=null; ctx._persistQueue=Promise.resolve();
ctx._persistPending=null; ctx._deferredDataPromise=null; ctx._deferredLoaded=false;
function idbOpen(){
  if(!("indexedDB" in window))return Promise.resolve(null);
  if(ctx.idbPromise)return ctx.idbPromise;
  ctx.idbPromise=new Promise(resolve=>{
    let settled=false;
    const finish=v=>{if(settled)return;settled=true;clearTimeout(timer);resolve(v);};
    const timer=setTimeout(()=>{ctx.idbEntityStatus="IndexedDB demorou/bloqueado; nova tentativa possivel";
      ctx.idbPromise=null;finish(null);},4000);
    const req=indexedDB.open("handball_muse",2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      const schema=HandballContracts.IDB_SCHEMA.stores;
      Object.entries(schema).forEach(([name,def])=>{
        const os=db.objectStoreNames.contains(name)?req.transaction.objectStore(name)
          :db.createObjectStore(name,def.keyPath?{keyPath:def.keyPath}:undefined);
        (def.indexes||[]).forEach(ix=>{ if(!os.indexNames.contains(ix)) os.createIndex(ix,ix,{unique:false}); });
      });
    };
    req.onsuccess=()=>{if(settled){try{req.result.close();}catch(e){}return;}finish(req.result);};
    req.onerror=()=>{ctx.idbEntityStatus="indisponivel";ctx.idbPromise=null;finish(null);};
    req.onblocked=()=>{ctx.idbEntityStatus="bloqueado por outra aba/versao antiga";};
  });
  return ctx.idbPromise;
}
function idbTxDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
function idbGet(storeName,key){
  return idbOpen().then(db=>{ if(!db)return null;
    return new Promise(resolve=>{let done=false;const fin=v=>{if(!done){done=true;clearTimeout(t);resolve(v);}};
      const t=setTimeout(()=>fin(null),4000);
      try{const req=db.transaction(storeName).objectStore(storeName).get(key);
      req.onsuccess=()=>fin(req.result||null); req.onerror=()=>fin(null);}catch(e){fin(null);} }); });
}
function idbGetAll(storeName){
  return idbOpen().then(db=>{ if(!db)return [];
    return new Promise(resolve=>{let done=false;const fin=v=>{if(!done){done=true;clearTimeout(t);resolve(v);}};
      const t=setTimeout(()=>fin([]),4000);
      try{const req=db.transaction(storeName).objectStore(storeName).getAll();
      req.onsuccess=()=>fin(req.result||[]); req.onerror=()=>fin([]);}catch(e){fin([]);} }); });
}
async function idbQueryIndex(storeName,indexName,value){
  const db=await idbOpen(); if(!db)return [];
  return new Promise(resolve=>{
    try{
      const req=db.transaction(storeName).objectStore(storeName).index(indexName).getAll(value);
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>resolve([]);
    }catch(e){resolve([]);}
  });
}
function evictOptionalCaches(){
  ["muse_andebol_agg_cache_v1","muse_andebol_agg_cache_v2","muse_andebol_fragment_cache_v1"]
    .forEach(k=>{try{localStorage.removeItem(k);}catch(e){}});
  try{Object.keys(localStorage).filter(k=>k.startsWith("muse_andebol_tracking_"))
    .forEach(k=>localStorage.removeItem(k));}catch(e){}
  if(window.caches)caches.delete("fotos-fpa").catch(()=>{});
}
function writeEmergency(){
  try{
    localStorage.setItem("muse_andebol_v2",
      JSON.stringify(HandballLocalStorage.emergencySnapshot(ctx.store,ctx.game)));
    return true;
  }catch(e){
    evictOptionalCaches();
    try{localStorage.setItem("muse_andebol_v2",
      JSON.stringify(HandballLocalStorage.emergencySnapshot(ctx.store,ctx.game)));return true;}
    catch(e2){ctx.storageStatus="emergencia local sem espaco; evento mantido em memoria";return false;}
  }
}
async function refreshQuotaStatus(){
  try{
    if(!navigator.storage||!navigator.storage.estimate)return null;
    const est=await navigator.storage.estimate();
    ctx.quotaStatus=HandballLocalStorage.quotaState(est.usage,est.quota);
    if(ctx.quotaStatus.level==="aviso"||ctx.quotaStatus.level==="critico"){
      const pct=Math.round((ctx.quotaStatus.ratio||0)*100);
      ctx.storageStatus="armazenamento "+pct+"% usado; sincroniza/exporta antes de encher";
      const el=document.getElementById("savedAt");
      if(el)el.textContent="⚠ "+ctx.storageStatus;
    }
    return ctx.quotaStatus;
  }catch(e){return null;}
}
function projectOneGame(g){
  const ent=HandballContracts.projectEntities({games:[g],atletas:{},treinos:[]});
  return {game:ent.games[0],events:ent.events};
}
async function idbWritePlan(plan){
  const db=await idbOpen(); if(!db)throw new Error("IndexedDB indisponivel");
  const names=["games","events","athletes","trainings","meta","kv"];
  const tx=db.transaction(names,"readwrite");
  if(plan.full){
    const ent=plan.entities;
    const putAll=(name,rows)=>{const os=tx.objectStore(name);os.clear();rows.forEach(r=>os.put(r));};
    putAll("games",ent.games);putAll("events",ent.events);
    putAll("athletes",ent.athletes);putAll("trainings",ent.trainings);
    tx.objectStore("meta").put(ent.meta,"meta");
    tx.objectStore("kv").put(ent.fap,"fap");
  }else{
    (plan.deletedGames||[]).forEach(id=>{
      tx.objectStore("games").delete(id);
      const idx=tx.objectStore("events").index("gameId");
      const req=idx.openCursor(IDBKeyRange.only(id));
      req.onsuccess=()=>{const cur=req.result;if(cur){cur.delete();cur.continue();}};
    });
    (plan.games||[]).forEach(item=>{
      tx.objectStore("games").put(item.game);
      const keep=new Set(item.events.map(e=>e._key));
      const idx=tx.objectStore("events").index("gameId");
      const req=idx.openCursor(IDBKeyRange.only(item.game.id));
      req.onsuccess=()=>{const cur=req.result;
        if(cur){if(!keep.has(cur.primaryKey))cur.delete();cur.continue();}};
      item.events.forEach(e=>tx.objectStore("events").put(e));
    });
    if(plan.athletes){const os=tx.objectStore("athletes");os.clear();plan.athletes.forEach(r=>os.put(r));}
    if(plan.trainings){const os=tx.objectStore("trainings");os.clear();plan.trainings.forEach(r=>os.put(r));}
    if(plan.meta)tx.objectStore("meta").put(plan.meta,"meta");
    if(plan.fap!==undefined)tx.objectStore("kv").put(plan.fap,"fap");
  }
  await idbTxDone(tx);
}
function buildPersistPlan(full){
  ctx.store.storageVersion=2;
  const sig=HandballLocalStorage.signatures(ctx.store);
  if(full||!ctx._persistedSignatures){
    return {full:true,entities:HandballContracts.projectEntities(ctx.store),signatures:sig};
  }
  const diff=HandballLocalStorage.diffSignatures(ctx._persistedSignatures,sig,ctx.game&&ctx.game.id);
  const plan={full:false,deletedGames:diff.deletedGames,signatures:sig,
    games:diff.changedGames.map(id=>ctx.store.games.find(g=>g.id===id)).filter(Boolean).map(projectOneGame)};
  if(diff.settings||diff.deletedGames.length||plan.games.length)
    plan.meta=HandballContracts.projectEntities({games:[],atletas:{},treinos:[],
      ...HandballLocalStorage.settingsFromStore(ctx.store)}).meta;
  if(diff.atletas)plan.athletes=HandballContracts.projectEntities(
    {games:[],atletas:ctx.store.atletas||{},treinos:[]}).athletes;
  if(diff.treinos)plan.trainings=HandballContracts.projectEntities(
    {games:[],atletas:{},treinos:ctx.store.treinos||[]}).trainings;
  if(diff.fap)plan.fap=ctx.store.fap||null;
  return plan;
}
function queuePersist(full){
  // Coalesce toques rapidos: se ainda nao comecou, o plano pendente e
  // substituido pelo estado mais recente; nunca perde o ultimo evento.
  if(ctx._persistPending){ctx._persistPending.full=ctx._persistPending.full||!!full;return ctx._persistQueue;}
  const job={full:!!full}; ctx._persistPending=job;
  ctx._persistQueue=ctx._persistQueue.then(async()=>{
    // Cede um tick para juntar toques seguidos sem bloquear o registo.
    await new Promise(r=>setTimeout(r,0));
    const useFull=job.full; ctx._persistPending=null;
    const plan=buildPersistPlan(useFull);
    try{
      await idbWritePlan(plan);
      ctx._persistedSignatures=plan.signatures;
      ctx.idbEntityStatus="entidades IndexedDB (fonte principal)";
      ctx.storageStatus="IndexedDB incremental";
    }catch(e){
      if(e&&(e.name==="QuotaExceededError"||/quota/i.test(String(e.message||e)))){
        evictOptionalCaches();
        try{await idbWritePlan(plan);ctx._persistedSignatures=plan.signatures;
          ctx.storageStatus="quota recuperada apos limpar caches opcionais";}
        catch(e2){ctx.storageStatus="IndexedDB sem espaco; emergencia local guardada";writeEmergency();}
      }else{
        ctx.storageStatus="IndexedDB indisponivel; emergencia local guardada";writeEmergency();
      }
      refreshQuotaStatus();
    }
  }).catch(()=>{});
  return ctx._persistQueue;
}
async function idbMirror(){return queuePersist(true);}
async function idbReadEntities(includeDeferred){
  const core=await Promise.all([idbGetAll("games"),idbGetAll("events"),
    idbGetAll("athletes"),idbGet("meta","meta")]);
  const out={games:core[0],events:core[1],athletes:core[2],trainings:[],meta:core[3],fap:null};
  if(includeDeferred){
    const rest=await Promise.all([idbGetAll("trainings"),idbGet("kv","fap")]);
    out.trainings=rest[0];out.fap=rest[1];
  }
  return out;
}
function adoptStore(store){
  ctx.store=sanitizeDeletedGames(store);
  if(!Array.isArray(ctx.store.games))ctx.store.games=[];
  if(!ctx.store.atletas)ctx.store.atletas={};
  if(!Array.isArray(ctx.store.treinos))ctx.store.treinos=[];
  if(!ctx.store.deletedGames)ctx.store.deletedGames={};
  if(!ctx.store.deletedAtletas)ctx.store.deletedAtletas={};
  if(!ctx.store.deletedTreinos)ctx.store.deletedTreinos={};
  ctx.store.appVersion=APP_VERSION;
  freezeRecoveredClocks(ctx.store);
  ctx.store.games.forEach(g=>{if(!g.updatedAt)g.updatedAt=g.createdAt||"1970-01-01T00:00:00.000Z";classifyGame(g);});
  ctx.contractReport=HandballContracts.migrateStore(ctx.store);
  const active=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished);
  if(!active){ctx.store.activeGameId=null;if(ctx.store.uiTab==="live")ctx.store.uiTab="inicio";}
  ctx.game=active||ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
  if(active)ctx.store.current=active.id;
  ctx._persistedSignatures=HandballLocalStorage.signatures(ctx.store);
}
async function loadDeferredData(){
  if(ctx._deferredLoaded)return true;
  const _t0=(typeof performance!=="undefined"?performance.now():Date.now());
  if(ctx._deferredDataPromise)return ctx._deferredDataPromise;
  ctx._deferredDataPromise=(async()=>{
    const db=await idbOpen(); if(!db){ctx._deferredLoaded=true;return false;}
    const [trainings,fap]=await Promise.all([idbGetAll("trainings"),idbGet("kv","fap")]);
    const treinoById=new Map();
    [...(trainings||[]),...(ctx.store.treinos||[])].forEach(t=>{if(t&&t.id)treinoById.set(t.id,t);});
    ctx.store.treinos=[...treinoById.values()];
    const score=f=>{if(!f||!f.escaloes)return -1;let n=0;Object.values(f.escaloes).forEach(e=>{if(e)n+=(e.equipas||[]).length*10+(e.jogos||[]).length*3+(e.calendario||[]).length*4+(e.calendario||[]).filter(j=>j&&j.golosCasa==null).length*2+(e.classificacao||[]).length*5;});return n;};
    if(fap&&score(fap)>=score(ctx.store.fap))ctx.store.fap=fap;
    sanitizeDeletedGames(ctx.store);
    ctx._deferredLoaded=true;
    ctx.bootTimings=Object.assign({},ctx.bootTimings,{deferredMs:Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_t0)});
    ctx._persistedSignatures=HandballLocalStorage.signatures(ctx.store);
    return true;
  })().catch(()=>{ctx._deferredLoaded=true;return false;});
  return ctx._deferredDataPromise;
}
async function idbBoot(){
  const db=await idbOpen();
  refreshQuotaStatus();
  if(!db){
    ctx.storageStatus="sem IndexedDB; emergencia local";
    ctx._deferredLoaded=true;
    return false;
  }
  try{
    const meta=await idbGet("meta","meta");
    const emergency=ctx._emergencyLocal;
    const source=HandballLocalStorage.chooseBootSource({
      hasEntities:!!meta,storageVersion:Number(meta&&meta.storageVersion)||0,
      idbRevision:Number(meta&&meta.localRevision)||0,
      emergencyRevision:Number(emergency&&emergency.localRevision)||0,
      hasLegacy:!!ctx._legacyLocalStore||!!(await idbGet("kv","store")),
      hasEmergency:!!emergency});
    if(source==="entidades"||source==="entidades+emergencia"){
      const ent=await idbReadEntities(false);
      const store=HandballContracts.reconstructStore(ent,{});
      if(source==="entidades+emergencia"&&emergency&&emergency.activeGame){
        const i=store.games.findIndex(g=>g.id===emergency.activeGame.id);
        if(i>=0)store.games[i]=emergency.activeGame;else store.games.push(emergency.activeGame);
        Object.assign(store,emergency.settings||{});
        store.localRevision=emergency.localRevision;
      }
      adoptStore(store);
      ctx.storageStatus="IndexedDB entidades (fonte principal)";
      // v8.26.0: FAP/treinos NAO bloqueiam o primeiro ecra. O Hoje usa
      // cache compacta do fim de semana; o bloco FAP completo (calendario,
      // planteis e fotos de todas as equipas) entra em idle depois da
      // primeira pintura e redesenha uma vez. Sync/relatorios continuam a
      // chamar loadDeferredData antes de usar a base completa.
      ctx._deferredScheduled=true;
      if(source==="entidades+emergencia")queuePersist(false);
      return true;
    }
    // Migracao segura: fonte legada completa -> entidades -> verificar
    // contagens -> so depois localStorage passa a emergencia pequena.
    let legacy=ctx._legacyLocalStore;
    if(!legacy){
      const raw=await idbGet("kv","store");
      try{legacy=raw?JSON.parse(raw):null;}catch(e){}
    }
    if(legacy&&Array.isArray(legacy.games)){
      adoptStore(legacy);
      ctx._persistedSignatures=null;
      await queuePersist(true);
      const check=await idbReadEntities(true);
      const expectedEvents=ctx.store.games.reduce((n,g)=>n+(g.events||[]).length,0);
      if(check.games.length!==ctx.store.games.length||check.events.length!==expectedEvents)
        throw new Error("verificacao de migracao IndexedDB falhou");
      ctx._deferredLoaded=true;
      writeEmergency();
      ctx.storageStatus="migrado para IndexedDB entidades; rollback antigo intacto";
      return true;
    }
    ctx._deferredLoaded=true;
    ctx._persistedSignatures=HandballLocalStorage.signatures(ctx.store);
    queuePersist(true);
    writeEmergency();
    return true;
  }catch(e){
    ctx.storageStatus="erro IndexedDB; dados locais preservados";
    ctx._deferredLoaded=true;
    return false;
  }
}
async function idbRestoreIfNeeded(){return idbBoot();}
const save = (opts) => {
  const full=!!(opts&&opts.full)||ctx.applyingRemote;
  if(!ctx.applyingRemote){
    if(ctx.game)ctx.game.updatedAt=new Date().toISOString();
    ctx.store.pendingDriveSync=true;
    ctx.localChangeCounter++;
  }
  ctx.store.localRevision=(Number(ctx.store.localRevision)||0)+1;
  ctx.store.storageVersion=2;
  writeEmergency();
  queuePersist(full);
  const el=document.getElementById("savedAt");
  if(el)el.textContent="✓ guardado "+new Date().toLocaleTimeString("pt-PT")+
    (ctx.quotaStatus&&(ctx.quotaStatus.level==="aviso"||ctx.quotaStatus.level==="critico")
      ?" · ⚠ armazenamento quase cheio":"");
  if(!ctx.applyingRemote&&typeof ctx.scheduleDriveSync==="function")scheduleDriveSync();
};

// Cascas vazias: jogos guardados sem nenhum evento (preparações antigas).
// Só estes podem ser apagados na lista Jogos; jogo com eventos nunca entra aqui.
function isEmptyGame(g){ return !!g && (!Array.isArray(g.events) || g.events.length===0); }
function emptyUnfinishedGames(){
  return ctx.store.games.filter(g=>!g.teste && !g.finished && isEmptyGame(g) && !(ctx.store.deletedGames||{})[g.id]);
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
async function deleteEmptyGame(id){
  const g=ctx.store.games.find(x=>x.id===id);
  if(!g) return false;
  if(!isEmptyGame(g)){ mostrarMensagem("Este jogo tem eventos registados e não pode ser apagado como jogo vazio."); return false; }
  const label=(g.date||"")+" · "+(g.jornada?g.jornada+" · ":"")+(g.teamName||"A minha equipa")+" x "+(g.oppName||"Adversário");
  if(!await confirmarNaApp("Apagar este jogo vazio?\n\n"+label+"\n0 eventos registados. Não se perde nenhum registo.")) return false;
  if(!await confirmarNaApp("Confirmas apagar definitivamente esta casca vazia?\n\nFica marcada como apagada para não voltar na sincronização.")) return false;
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
export const api = registerModule("02-store-migracao.mjs", { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, idbBoot, loadDeferredData, queuePersist, writeEmergency, refreshQuotaStatus, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, sanitizeDeletedGames, scrubAthleteIdentity, deleteAthleteWithTombstone });
export { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, idbBoot, loadDeferredData, queuePersist, writeEmergency, refreshQuotaStatus, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, sanitizeDeletedGames, scrubAthleteIdentity, deleteAthleteWithTombstone };
