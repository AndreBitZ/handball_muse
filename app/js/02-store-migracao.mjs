// handball_muse modulo 02-store-migracao.mjs - ES module (fase 2 completa).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.137.0";
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.137.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.137.0";
import { APP_VERSION, EMPTY_ROSTERS, sanitizeVideoUrl, seasonOf, semAcentos, slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.137.0";
import { HandballLocalStorage } from "./02b-armazenamento-local.mjs?v=v8.137.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.137.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.137.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.137.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.137.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.137.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.137.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.137.0";
const render = (...args) => callModule("render", ...args);
const scheduleCloudSync = (...args) => callModule("scheduleCloudSync", ...args);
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
  // P0 dados: grafia unica de TESTE em toda a app (legado isTest incluido).
  g.teste=!!(g.teste||g.isTest); delete g.isTest;
  const nameHint=(g.homeName||"")+" "+(g.oppName||"")+" "+(g.name||"")+" "+(g.competition||"");
  const sub18 = /sub[\s-]*18/i.test(nameHint);
  const seasonRaw = String(g.season || seasonOf(g.date)).trim().replace("/","-");
  const sm = seasonRaw.match(/(20\d{2})\s*-\s*(\d{2}|20\d{2})/);
  g.season = sm ? sm[1]+"-"+String(sm[2]).slice(-2) : seasonOf(g.date);
  // Escalão em falta/desconhecido nunca cai para sénior: só o nome
  // explícito Sub18 infere; o resto fica visível como desconhecido e
  // fora dos universos sénior/Sub18 até ser corrigido.
  let escInput = String(g.escalao || "").trim();
  if(escInput==="Escalão desconhecido")escInput="";
  if(!escInput&&sub18)escInput=/masc/i.test(nameHint)?"Sub18 Masculino":"Sub18 Feminino";
  g.escalao = normalizeEscalao(escInput) || "Escalão desconhecido";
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
  if(!Array.isArray(g.lineupStints)) g.lineupStints=[];
  g.lineupStints=g.lineupStints.filter(s=>s&&["MinhaEquipa","Adversário"].includes(s.equipa)&&Array.isArray(s.jogadoras))
    .map(s=>({...s,jogadoras:[...new Set(s.jogadoras.map(String).filter(Boolean))].slice(0,7),
      inicio:Math.max(0,Math.min(3600,Number(s.inicio)||0)),
      fim:s.fim==null?null:Math.max(0,Math.min(3600,Number(s.fim)||0))}))
    .filter(s=>s.jogadoras.length);
  if(!g.minutesByCipa||typeof g.minutesByCipa!=="object"||Array.isArray(g.minutesByCipa)) g.minutesByCipa={};
  // Em campo/minutos separados por equipa. onCourt/minutesByCipa ficam
  // como espelho legado da equipa da casa (e CIPA), sem perder jogos antigos.
  const courtKey=pl=>String(pl&&pl[2]||pl&&pl[1]||"");
  const rosterKeys={MinhaEquipa:new Set((g.rosters.MinhaEquipa||[]).map(courtKey)),
    "Adversário":new Set((g.rosters["Adversário"]||[]).map(courtKey))};
  if(!g.onCourtByTeam||typeof g.onCourtByTeam!=="object"||Array.isArray(g.onCourtByTeam))
    g.onCourtByTeam={MinhaEquipa:[...g.onCourt],"Adversário":[]};
  ["MinhaEquipa","Adversário"].forEach(team=>{
    const raw=Array.isArray(g.onCourtByTeam[team])?g.onCourtByTeam[team]:[];
    g.onCourtByTeam[team]=[...new Set(raw.map(String))].filter(k=>rosterKeys[team].has(k));
  });
  if(!g.minutesByCourt||typeof g.minutesByCourt!=="object"||Array.isArray(g.minutesByCourt)){
    g.minutesByCourt={MinhaEquipa:{},"Adversário":{}};
    ["MinhaEquipa","Adversário"].forEach(team=>{
      (g.rosters[team]||[]).forEach(pl=>{
        const k=courtKey(pl);
        // Legado so contava a equipa da casa: nao atribuir o mesmo nome
        // a adversaria quando a chave tambem existe na casa.
        if(k&&g.minutesByCipa[k]!==undefined&&
          (team==="MinhaEquipa"||!rosterKeys.MinhaEquipa.has(k)))
          g.minutesByCourt[team][k]=Number(g.minutesByCipa[k])||0;
      });
    });
  }
  ["MinhaEquipa","Adversário"].forEach(team=>{
    if(!g.minutesByCourt[team]||typeof g.minutesByCourt[team]!=="object"||Array.isArray(g.minutesByCourt[team]))
      g.minutesByCourt[team]={};
    Object.keys(g.minutesByCourt[team]).forEach(k=>{
      if(!rosterKeys[team].has(k))delete g.minutesByCourt[team][k];
      else g.minutesByCourt[team][k]=Math.max(0,Math.min(3600,Number(g.minutesByCourt[team][k])||0));
    });
  });
  // GR escolhida conta nas sete: entra se houver lugar, sem tirar ninguem
  // por adivinha quando ja estao sete jogadoras de campo escolhidas.
  if(!g.finished){
    [["MinhaEquipa",g.gr],["Adversário",g.grAdv]].forEach(([team,value])=>{
      const pl=(g.rosters[team]||[]).find(x=>value===x[1]||value===x[0]+" "+x[1]);
      if(pl&&g.onCourtByTeam[team].length<7&&!g.onCourtByTeam[team].includes(courtKey(pl)))
        g.onCourtByTeam[team].push(courtKey(pl));
    });
  }
  g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
  Object.entries(g.minutesByCourt.MinhaEquipa).forEach(([k,v])=>{
    g.minutesByCipa[k]=Math.max(Number(g.minutesByCipa[k])||0,v);
  });
  (g.rosters["Adversário"]||[]).forEach(pl=>{
    if(pl[2]&&g.minutesByCourt["Adversário"][String(pl[2])]!==undefined)
      g.minutesByCipa[String(pl[2])]=Math.max(Number(g.minutesByCipa[String(pl[2])])||0,
        g.minutesByCourt["Adversário"][String(pl[2])]);
  });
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
  // Fronteira de importação: campos numéricos vindos de Drive/backup são
  // coagidos uma vez aqui, para nunca entrarem crus em innerHTML.
  const numOrNull=v=>typeof v==="number"?(Number.isFinite(v)?v:null):v==null||v===""||!Number.isFinite(Number(v))?null:Number(v);
  ["MinhaEquipa","Adversário"].forEach(team=>{
    g.rosters[team]=(g.rosters[team]||[]).map(pl=>Array.isArray(pl)?
      [numOrNull(pl[0]),pl[1],pl[2]]:pl);});
  (g.events||[]).forEach(e=>{if(!e||typeof e!=="object")return;
    e.numero=numOrNull(e.numero);e.parte=Number(e.parte)===2?2:1;
    if(e.contraparteNumero!=null)e.contraparteNumero=numOrNull(e.contraparteNumero);
    if(e.t!=null)e.t=numOrNull(e.t);});
  if(g.focusPlayer)g.focusPlayer.numero=numOrNull(g.focusPlayer.numero);
  (g.avaliacoesDefensivas||[]).forEach(a=>{if(!a||typeof a!=="object")return;
    a.numero=numOrNull(a.numero);
    ["ajuda","recuo","duelo","bloco"].forEach(k=>{if(a[k]!=null)a[k]=numOrNull(a[k]);});});
  return g;
}
function validateGame(g){
  classifyGame(g); const issues=[];
  if(!g.season || !g.escalao || g.escalao==="Escalão desconhecido" || !g.teamName || !g.competition) issues.push("classificação incompleta");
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
    if(!g)return;
    // Dado legado fora do contrato (ex.: elapsed total 3600 na 2a parte)
    // normaliza-se para o tecto da parte; nunca mata o arranque em branco.
    if(g.part!==undefined&&[1,2].indexOf(Number(g.part))<0)g.part=Number(g.part)>1?2:1;
    if(g.clockElapsed!==undefined&&g.clockElapsed!==null)
      g.clockElapsed=Math.max(0,Math.min(1800,Number(g.clockElapsed)||0));
    ["clockStart","clockHeartbeatAt"].forEach(k=>{
      if(g[k]!==undefined&&g[k]!==null&&(!Number.isFinite(Number(g[k]))||Number(g[k])<0))g[k]=null;
    });
    if(g.finished&&g.clockStart)g.clockStart=null;
    if(g.clockStart){
      const hb=Number(g.clockHeartbeatAt)||0;
      const delta=hb>g.clockStart?Math.max(0,(hb-g.clockStart)/1000):0;
      g.clockElapsed=Math.min(1800,(Number(g.clockElapsed)||0)+delta);
      g.clockStart=null; g.clockRecoveredPaused=true; changed=true;
    }
  });
  return store;
}
function sanitizeDeletedGames(store){
  if(!store)return store;
  if(!store.deletedGames||typeof store.deletedGames!=="object")store.deletedGames={};
  if(!store.deletedAtletas||typeof store.deletedAtletas!=="object")store.deletedAtletas={};
  // Prioridade 6: tombstones antigos tambem limpam pos-jogo ao arrancar/
  // restaurar; nomes inferem-se dos cortes antes de os remover.
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
    deletedGames:store.deletedGames,deletedAtletas:store.deletedAtletas});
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
    jornada:"", fpaGame:"", targets:{}, videoUrl:"", videoOffsetSeconds:0, videoOffsets:{1:0,2:0}, focusPlayer:null, onCourt:[], onCourtByTeam:{MinhaEquipa:[],"Adversário":[]}, lineupStints:[], minutesByCipa:{}, minutesByCourt:{MinhaEquipa:{},"Adversário":{}}, reconciliacao:{decisoes:[],original:null}, rosters:EMPTY_ROSTERS(),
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
  ctx.store = {games:[], current:null, atletas:{}, equipas:[], fap:null, minhaEquipa:"", fastModeDefault:false, focusModeEnabled:false, goalZoneEnabled:false, playEnabled:false, plays:[], playbook:HandballPlaybook.emptyPlaybook(), recuperacao:HandballRecovery.emptyRecovery(),coachOs:HandballCoachCoverage.emptyCoachOsPrefs(), gestao:HandballGestao.emptyGestao(), organizacao:HandballOrganization.emptyOrganization(), treinos:[], deletedTreinos:{}, voiceEnabled:false,deletedAtletas:{},photosSenior:true,photosYouth:false,dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"],posjogo:HandballPostgameSync.emptyPostgameMetadata()};
}
ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,store=>{
store.appVersion = APP_VERSION;
if(!Number.isFinite(Number(store.localRevision)))store.localRevision=0;
if(!Number.isFinite(Number(store.storageVersion)))store.storageVersion=0;
if(!store.deletedGames) store.deletedGames = {};
if(!store.deletedAtletas||typeof store.deletedAtletas!=="object")store.deletedAtletas={};
// Etapa 6 privacidade: fotos jovens desligadas por defeito, ligaveis em Definicoes.
if(store.photosSenior===undefined)store.photosSenior=true;
if(store.photosYouth===undefined)store.photosYouth=false;
if(!Array.isArray(store.dashboardTiles))store.dashboardTiles=["base","atletas","ultimo-jogo","sincronizacao"];
delete store.posicoesZerozero;
// Etapa 2: metadados pos-jogo separados dos jogos/eventos.
store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
  deletedGames:store.deletedGames,deletedAtletas:store.deletedAtletas});
if(store.pendingDriveSync===undefined) store.pendingDriveSync = true;
if(!store.deviceId) store.deviceId = Date.now().toString(36)+Math.random().toString(36).slice(2,9);
if(!store.atletas) store.atletas = {};
if(store.focusModeEnabled===undefined)
  store.focusModeEnabled=(store.games||[]).some(g=>g&&!g.finished&&g.focusPlayer);
if(store.goalZoneEnabled===undefined) store.goalZoneEnabled=false;
if(store.playEnabled===undefined) store.playEnabled=false;
if(!Array.isArray(store.plays)) store.plays=[];
store.playbook=HandballPlaybook.normalizePlaybook(store.playbook);
store.recuperacao=HandballRecovery.normalizeRecovery(store.recuperacao);
store.coachOs=HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
store.gestao=HandballGestao.normalizeGestao(store.gestao);
if(!Array.isArray(store.treinos)) store.treinos=[];
if(!store.deletedTreinos||typeof store.deletedTreinos!=="object") store.deletedTreinos={};
if(store.voiceEnabled===undefined) store.voiceEnabled=false;
freezeRecoveredClocks(store);
store.games.forEach(g => { if(!g.updatedAt) g.updatedAt = g.createdAt || "1970-01-01T00:00:00.000Z"; classifyGame(g); });
// Fase 1 camadas: contratos versionados, migracao aditiva nao destrutiva.
// Erros de contrato nao bloqueiam registo; ficam em contractReport p/ diagnostico.
ctx.contractReport= (typeof HandballContracts!=="undefined") ? HandballContracts.migrateStore(store) : null;
sanitizeDeletedGames(store);
// Organizacao por equipas: migracao aditiva clube->equipas, atleta global
// por CIPA. Snapshot de versao ja foi guardado acima; contagens conferidas
// dentro de applyOrganization e campos legados preservados.
HandballOrganization.applyOrganization(store);
});
ctx.game= ctx.store.games.find(g => g.id===ctx.store.current) || ctx.store.games[0] || newGame("Sem jogo");
ctx.applyingRemote= false; ctx.localChangeCounter= 0;
ctx.pendingResult= null; ctx.wakeLock= null; ctx.wizard= null; ctx.pendingShot= null;
// Migração de jogos guardados por versões anteriores
ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
  if(g.defLus===undefined) g.defLus = "6-0";
  if(g.defAdv===undefined) g.defAdv = "6-0";
  g.courtFlip=false; // campo nunca espelhado, tambem em jogos antigos por terminar
},{validate:"lifecycle",snapshot:false});
/** @type {(id: string) => any} */ const $ = id => document.getElementById(id);
// Etapa 7: IndexedDB por entidades e a fonte principal de arranque.
// localStorage guarda apenas definicoes/emergencia do jogo activo; a copia
// integral antiga em kv fica intocada como rollback de migracao, nao e
// reescrita por toque. Gravar e incremental: jogo/eventos afectados, meta
// pequena e atletas/treinos/FAP apenas quando a assinatura muda.
ctx.idbPromise=null; ctx.idbEntityStatus="por verificar";
ctx.storageStatus="IndexedDB por verificar"; ctx.quotaStatus=null;
ctx._persistedSignatures=null; ctx._persistQueue=Promise.resolve();
ctx._persistPending=null; ctx._deferredDataPromise=null; ctx._deferredLoaded=false;
// Prioridade 3 auditoria: "guardado" so depois da transaccao IndexedDB
// confirmar. Geracoes impedem uma escrita antiga de marcar alteracoes
// mais novas como guardadas; emergencia local e estado distinto.
ctx._saveGeneration=0; ctx._persistedGeneration=0; ctx._saveState="por verificar";
ctx._saveEmergencyOk=false;
// Maquina de estados do arranque: a store preliminar (emergencia/legado/
// vazia) NUNCA e autoritativa nem persistivel como integral. So depois de
// adoptStore() do nucleo IndexedDB (ou migracao legada completa/vazio
// provado) e que save/persist/sync podem tocar na base. FAP/treinos so
// contam carregados depois de lidos E adoptados em loadDeferredData().
ctx._coreAdopted=false; ctx._bootPromise=null; ctx._bootError=null;
ctx._deferredError=null; ctx._deferredScheduled=false;
function idbOpen(){
  if(!("indexedDB" in window))
    return Promise.reject(new Error("IndexedDB indisponivel neste aparelho/browser"));
  if(ctx.idbPromise)return ctx.idbPromise;
  ctx.idbPromise=new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(fn,v)=>{if(settled)return;settled=true;clearTimeout(timer);fn(v);};
    const timer=setTimeout(()=>{
      ctx.idbEntityStatus="IndexedDB demorou/bloqueado; nova tentativa possivel";
      ctx.idbPromise=null;
      finish(reject,new Error("IndexedDB demorou/bloqueado a abrir; dados nao foram lidos nem apagados"));
    },4000);
    let req;
    try{ req=indexedDB.open("handball_muse",2); }
    catch(e){ ctx.idbPromise=null; finish(reject,e); return; }
    req.onupgradeneeded=()=>{
      const db=req.result;
      const schema=HandballContracts.IDB_SCHEMA.stores;
      Object.entries(schema).forEach(([name,def])=>{
        const os=db.objectStoreNames.contains(name)?req.transaction.objectStore(name)
          :db.createObjectStore(name,def.keyPath?{keyPath:def.keyPath}:undefined);
        (def.indexes||[]).forEach(ix=>{ if(!os.indexNames.contains(ix)) os.createIndex(ix,ix,{unique:false}); });
      });
    };
    req.onsuccess=()=>{if(settled){try{req.result.close();}catch(e){}return;}finish(resolve,req.result);};
    req.onerror=()=>{ctx.idbEntityStatus="IndexedDB indisponivel";ctx.idbPromise=null;
      finish(reject,req.error||new Error("IndexedDB indisponivel"));};
    req.onblocked=()=>{ctx.idbEntityStatus="IndexedDB bloqueado por outra aba/versao antiga";};
  });
  // Evita unhandled rejection se um chamador abandonar a promessa; quem
  // fizer await continua a receber o erro.
  ctx.idbPromise.catch(()=>{});
  return ctx.idbPromise;
}
function idbTxDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
function idbRead(storeName,makeRequest,label){
  return idbOpen().then(db=>new Promise((resolve,reject)=>{
    let done=false;
    const fin=(fn,v)=>{if(done)return;done=true;clearTimeout(t);fn(v);};
    const t=setTimeout(()=>{
      ctx.idbEntityStatus="IndexedDB demorou/bloqueado; nova tentativa possivel";
      fin(reject,new Error("IndexedDB demorou/bloqueado a ler "+label+
        "; leitura incompleta nao foi adoptada nem gravada"));
    },4000);
    try{
      const req=makeRequest(db);
      req.onsuccess=()=>fin(resolve,req.result??null);
      req.onerror=()=>fin(reject,req.error||new Error("Erro IndexedDB a ler "+label));
    }catch(e){fin(reject,e);}
  }));
}
function idbGet(storeName,key){
  return idbRead(storeName,db=>db.transaction(storeName).objectStore(storeName).get(key),
    storeName+"/"+key);
}
function idbGetAll(storeName){
  return idbRead(storeName,db=>db.transaction(storeName).objectStore(storeName).getAll(),
    storeName).then(rows=>{
      if(!Array.isArray(rows))throw new Error("IndexedDB devolveu leitura invalida em "+storeName);
      return rows;
    });
}
async function idbQueryIndex(storeName,indexName,value){
  const rows=await idbRead(storeName,
    db=>db.transaction(storeName).objectStore(storeName).index(indexName).getAll(value),
    storeName+"."+indexName);
  if(!Array.isArray(rows))throw new Error("IndexedDB devolveu leitura invalida em "+storeName);
  return rows;
}
function evictOptionalCaches(){
  try{Object.keys(localStorage).filter(k=>k.startsWith("muse_andebol_agg_cache_")||
    k==="muse_andebol_fragment_cache_v1"||k.startsWith("muse_andebol_tracking_"))
    .forEach(k=>localStorage.removeItem(k));}catch(e){}
  if(window.caches)caches.delete("fotos-fpa").catch(()=>{});
}
function writeEmergency(){
  // Antes da adopcao do nucleo, a store em memoria pode ser parcial
  // (so emergencia) ou legada integral: sobrescrever a chave local
  // destruiria a fonte de recuperacao. Nao tocar.
  if(!ctx._coreAdopted){
    ctx.storageStatus="a carregar dados do aparelho; nada gravado sobre a base";
    return false;
  }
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
  const db=await idbOpen();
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
  if(!ctx._coreAdopted)
    throw new Error("Base ainda nao adoptada; persistencia recusada para nao gravar base parcial");
  if(ctx.store.storageVersion!==2)
    ctx.mutateStore(ctx.domainActions.STORE_PERSISTED,store=>{
      store.storageVersion=2;
    },{snapshotKeys:["storageVersion"]});
  const sig=HandballLocalStorage.signatures(ctx.store);
  if(!ctx._deferredLoaded){
    // FAP/treinos ainda nao adoptados: as assinaturas em memoria sao de
    // uma base parcial. Nunca as reclamar como persistidas nem as usar
    // para apagar/substituir o que esta em IndexedDB.
    const prev=ctx._persistedSignatures||{};
    sig.treinos=prev.treinos||"diferido-por-adoptar";
    sig.fap=prev.fap||"diferido-por-adoptar";
  }
  if(full&&ctx._deferredLoaded){
    return {full:true,entities:HandballContracts.projectEntities(ctx.store),signatures:sig};
  }
  // full pedido antes dos diferidos degrada para incremental do nucleo:
  // jogos/atletas/meta sim, trainings/kv(fap) nunca sao limpos.
  if(!ctx._persistedSignatures){
    const plan={full:false,deletedGames:[],signatures:sig,
      games:(ctx.store.games||[]).map(projectOneGame),
      athletes:HandballContracts.projectEntities(
        {games:[],atletas:ctx.store.atletas||{},treinos:[]}).athletes,
      meta:HandballContracts.projectEntities({games:[],atletas:{},treinos:[],
        ...HandballLocalStorage.settingsFromStore(ctx.store)}).meta};
    if(ctx._deferredLoaded){
      plan.trainings=HandballContracts.projectEntities(
        {games:[],atletas:{},treinos:ctx.store.treinos||[]}).trainings;
      plan.fap=ctx.store.fap||null;
    }
    return plan;
  }
  const diff=HandballLocalStorage.diffSignatures(ctx._persistedSignatures,sig,ctx.game&&ctx.game.id);
  const plan={full:false,deletedGames:diff.deletedGames,signatures:sig,
    games:diff.changedGames.map(id=>ctx.store.games.find(g=>g.id===id)).filter(Boolean).map(projectOneGame)};
  if(diff.settings||diff.posjogo||diff.deletedGames.length||plan.games.length)
    plan.meta=HandballContracts.projectEntities({games:[],atletas:{},treinos:[],
      ...HandballLocalStorage.settingsFromStore(ctx.store)}).meta;
  if(diff.atletas)plan.athletes=HandballContracts.projectEntities(
    {games:[],atletas:ctx.store.atletas||{},treinos:[]}).athletes;
  if(ctx._deferredLoaded&&diff.treinos)plan.trainings=HandballContracts.projectEntities(
    {games:[],atletas:{},treinos:ctx.store.treinos||[]}).trainings;
  if(ctx._deferredLoaded&&diff.fap)plan.fap=ctx.store.fap||null;
  return plan;
}
function setSaveStatus(state,generation,emergencyOk){
  if(generation!==undefined&&generation<ctx._saveGeneration)return;
  ctx._saveState=state;
  if(emergencyOk!==undefined)ctx._saveEmergencyOk=!!emergencyOk;
  const el=document.getElementById("savedAt");
  if(!el)return;
  const quota=ctx.quotaStatus&&(ctx.quotaStatus.level==="aviso"||ctx.quotaStatus.level==="critico")
    ?" · ⚠ armazenamento quase cheio":"";
  if(state==="a-guardar")el.textContent="a guardar…";
  else if(state==="guardado")el.textContent="✓ guardado "+
    new Date().toLocaleTimeString("pt-PT")+quota;
  else if(state==="emergencia")el.textContent=
    "⚠ só emergência local — IndexedDB não confirmou"+quota;
  else if(state==="falhou")el.textContent=
    "⚠ não guardado — IndexedDB e emergência falharam"+quota;
}
function queuePersist(full,generation,emergencyOk){
  const gen=Number.isFinite(Number(generation))?Number(generation):ctx._saveGeneration;
  if(!ctx._coreAdopted){
    ctx.storageStatus="a carregar dados do aparelho; persistencia adiada sem gravar base parcial";
    setSaveStatus(emergencyOk?"emergencia":"falhou",gen,emergencyOk);
    return Promise.resolve(false);
  }
  // Coalesce toques rapidos: se ainda nao comecou, o plano pendente e
  // substituido pelo estado mais recente; nunca perde o ultimo evento.
  // Todos os chamadores da mesma janela recebem o resultado da geracao
  // mais recente incluida nesse plano.
  if(ctx._persistPending){
    ctx._persistPending.full=ctx._persistPending.full||!!full;
    ctx._persistPending.generation=Math.max(ctx._persistPending.generation,gen);
    ctx._persistPending.emergencyOk=ctx._persistPending.emergencyOk||!!emergencyOk;
    return ctx._persistPending.promise;
  }
  const job={full:!!full,generation:gen,emergencyOk:!!emergencyOk,promise:null,resolve:null};
  job.promise=new Promise(resolve=>{job.resolve=resolve;});
  ctx._persistPending=job;
  ctx._persistQueue=ctx._persistQueue.then(async()=>{
    let ok=false;
    try{
      // Cede um tick para juntar toques seguidos sem bloquear o registo.
      await new Promise(r=>setTimeout(r,0));
      const useFull=job.full, useGeneration=job.generation;
      if(ctx._persistPending===job)ctx._persistPending=null;
      const plan=buildPersistPlan(useFull);
      try{
        await idbWritePlan(plan);
        ok=true;
        ctx._persistedSignatures=plan.signatures;
        ctx._persistedGeneration=Math.max(ctx._persistedGeneration,useGeneration);
        ctx.idbEntityStatus="entidades IndexedDB (fonte principal)";
        ctx.storageStatus="IndexedDB incremental";
      }catch(e){
        if(e&&(e.name==="QuotaExceededError"||/quota/i.test(String(e.message||e)))){
          evictOptionalCaches();
          try{await idbWritePlan(plan);ok=true;ctx._persistedSignatures=plan.signatures;
            ctx._persistedGeneration=Math.max(ctx._persistedGeneration,useGeneration);
            ctx.storageStatus="quota recuperada apos limpar caches opcionais";}
          catch(e2){ctx.storageStatus="IndexedDB sem espaco; emergencia local guardada";
            job.emergencyOk=writeEmergency()||job.emergencyOk;}
        }else{
          ctx.storageStatus="IndexedDB indisponivel/bloqueado; emergencia local guardada, base integral nao substituida";
          job.emergencyOk=writeEmergency()||job.emergencyOk;
        }
        refreshQuotaStatus();
      }
      if(ok){
        if(useGeneration>=ctx._saveGeneration)setSaveStatus("guardado",useGeneration,true);
      }else if(useGeneration>=ctx._saveGeneration){
        setSaveStatus(job.emergencyOk?"emergencia":"falhou",useGeneration,job.emergencyOk);
      }
    }catch(e){
      ctx.storageStatus="persistencia local falhou; base integral nao substituida";
      if(job.generation>=ctx._saveGeneration)
        setSaveStatus(job.emergencyOk?"emergencia":"falhou",job.generation,job.emergencyOk);
    }finally{
      if(ctx._persistPending===job)ctx._persistPending=null;
      job.resolve(ok);
    }
  }).catch(()=>{job.resolve(false);});
  return job.promise;
}
async function flushLocalSave(){
  // 28 Dez: reabrir sem gravacao nova (0/0) nao e falha; confirmar
  // meta IndexedDB. Com alteracoes, esperar fila e repetir escrita.
  if(!ctx._coreAdopted){ctx._localSaveCheck="nucleo-por-adoptar";return false;}
  let retries=0;
  for(let guard=0;guard<30;guard++){
    const pending=ctx._persistPending;
    if(pending){await pending.promise;continue;}
    await ctx._persistQueue;
    if(ctx._persistPending)continue;
    if(ctx._persistedGeneration>=ctx._saveGeneration){
      try{
        const meta=await idbGet("meta","meta");
        const wanted=Number(ctx.store&&ctx.store.localRevision)||0;
        if(meta&&(Number(meta.localRevision)||0)>=wanted){
          ctx._localSaveCheck=ctx._saveGeneration===0
            ?"sem-alteracoes-indexeddb-confirmado":"indexeddb-confirmado";
          if(ctx._saveState==="por verificar")
            setSaveStatus("guardado",ctx._saveGeneration,true);
          return true;
        }
        ctx._localSaveCheck=meta?"indexeddb-meta-antiga":"indexeddb-sem-meta";
        // Meta nao prova: reescrever nucleo, diferidos intactos.
        ctx._persistedSignatures=null;
      }catch(e){ctx._localSaveCheck="indexeddb-leitura-falhou";}
    }else ctx._localSaveCheck="gravacao-por-confirmar";
    if(retries++>=2)return false;
    const ok=await queuePersist(false,ctx._saveGeneration,ctx._saveEmergencyOk);
    if(!ok)ctx._localSaveCheck="gravacao-indexeddb-falhou";
  }
  ctx._localSaveCheck="gravacao-nao-concluiu";
  return false;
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
  const candidate=sanitizeDeletedGames(store);
  ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,next=>{
    if(!Array.isArray(next.games))next.games=[];
    if(!next.atletas)next.atletas={};
    if(!Array.isArray(next.treinos))next.treinos=[];
    if(!next.deletedGames)next.deletedGames={};
    if(!next.deletedAtletas)next.deletedAtletas={};
    if(!next.deletedTreinos)next.deletedTreinos={};
    next.appVersion=APP_VERSION;
    freezeRecoveredClocks(next);
    next.games.forEach(g=>{if(!g.updatedAt)g.updatedAt=g.createdAt||"1970-01-01T00:00:00.000Z";classifyGame(g);});
    // P0 dados: identidade invertida so migra com FAP presente e prova
    // completa; sem FAP (diferido) espera por loadDeferredData/sync.
    if(next.fap&&next.fap.escaloes)
      HandballPriority.migrateInvertedGames(next);
    ctx.contractReport=HandballContracts.migrateStore(next);
    const activeNow=next.games.find(g=>g.id===next.activeGameId&&!g.finished);
    if(!activeNow){next.activeGameId=null;if(next.uiTab==="live")next.uiTab="inicio";}
    if(activeNow)next.current=activeNow.id;
  },{store:candidate});
  ctx.replaceStore(ctx.domainActions.STORE_ADOPTED,candidate);
  const active=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished);
  ctx.game=active||ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
  const sig=HandballLocalStorage.signatures(ctx.store);
  if(!ctx._deferredLoaded){
    // Nucleo adoptado, FAP/treinos ainda nao: nao reclamar assinaturas
    // parciais como se fossem o conteudo persistido dos diferidos.
    sig.treinos="diferido-por-adoptar"; sig.fap="diferido-por-adoptar";
  }
  ctx._persistedSignatures=sig;
  ctx._coreAdopted=true; ctx._bootError=null;
  // Emergencia stale nao bloqueia update se nao for mais recente.
  try{
    const em=JSON.parse(localStorage.getItem("muse_andebol_v2")||"null");
    const emActive=em&&em.activeGame&&!em.activeGame.finished?em.activeGame:null;
    const realActive=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished);
    if(emActive&&(!realActive||realActive.id!==emActive.id)&&
       (Number(em.localRevision)||0)<=(Number(ctx.store.localRevision)||0))
      writeEmergency();
  }catch(e){}
}
async function loadDeferredData(){
  if(ctx._deferredLoaded)return true;
  if(ctx._deferredDataPromise)return ctx._deferredDataPromise;
  const _t0=(typeof performance!=="undefined"?performance.now():Date.now());
  ctx._deferredDataPromise=(async()=>{
    // Nunca adoptar diferidos sobre a store preliminar: primeiro o
    // nucleo tem de estar adoptado, senao a adopcao do nucleo apagaria
    // FAP/treinos ja marcados como carregados.
    if(!ctx._coreAdopted){
      const booted=await idbBoot();
      if(!booted||!ctx._coreAdopted)
        throw ctx._bootError||new Error("Dados do aparelho ainda nao carregaram; FAP/treinos nao adoptados");
      if(ctx._deferredLoaded)return true;
    }
    await idbOpen();
    const [trainings,fap]=await Promise.all([idbGetAll("trainings"),idbGet("kv","fap")]);
    if(!Array.isArray(trainings))throw new Error("Treinos IndexedDB invalidos; nao adoptados");
    // Assinaturas do que esta realmente persistido, antes da fusao com
    // alteracoes feitas enquanto os diferidos nao tinham chegado.
    const rawSig=HandballLocalStorage.signatures({games:[],atletas:{},
      treinos:trainings,fap:fap||null});
    const deletedTreinos=ctx.store.deletedTreinos||{};
    const treinoById=new Map();
    [...trainings,...(ctx.store.treinos||[])].forEach(t=>{
      if(!t||!t.id)return;
      const deletedAt=deletedTreinos[t.id];
      if(deletedAt&&String(t.updatedAt||"")<=String(deletedAt))return;
      treinoById.set(t.id,t);
    });
    const score=f=>{if(!f||!f.escaloes)return -1;let n=0;Object.values(f.escaloes).forEach(e=>{if(e)n+=(e.equipas||[]).length*10+(e.jogos||[]).length*3+(e.calendario||[]).length*4+(e.calendario||[]).filter(j=>j&&j.golosCasa==null).length*2+(e.classificacao||[]).length*5;});return n;};
    // P0 dados: com FAP adoptado, migrar identidade invertida provada
    // antes de qualquer leitura agregada; persistencia abaixo grava-a.
    const identityMigrations=ctx.mutateStore(
      ctx.domainActions.STORE_MIGRATED,store=>{
        store.treinos=[...treinoById.values()];
        if(fap&&score(fap)>=score(store.fap))store.fap=fap;
        sanitizeDeletedGames(store);
        return store.fap&&store.fap.escaloes
          ? HandballPriority.migrateInvertedGames(store) : [];
      });
    // So agora, depois de ler e fundir na store adoptada, esta carregado.
    ctx._deferredLoaded=true; ctx._deferredError=null;
    ctx.bootTimings=Object.assign({},ctx.bootTimings,{deferredMs:Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_t0)});
    if(!ctx._persistedSignatures)ctx._persistedSignatures=HandballLocalStorage.signatures(ctx.store);
    ctx._persistedSignatures.treinos=rawSig.treinos;
    ctx._persistedSignatures.fap=rawSig.fap;
    // Alteracoes pre-diferidos (ex.: sync/remoto) nao ficam mascaradas
    // pelas assinaturas: persistir a fusao se difere do que estava gravado.
    const mergedSig=HandballLocalStorage.signatures(ctx.store);
    if(identityMigrations.length||mergedSig.treinos!==rawSig.treinos||mergedSig.fap!==rawSig.fap)queuePersist(false);
    return true;
  })().catch(e=>{
    // Erro explicito e retry possivel: nunca marcar carregado, nunca
    // tratar timeout como FAP/treinos vazios.
    ctx._deferredLoaded=false; ctx._deferredError=e;
    ctx.storageStatus="IndexedDB demorou/bloqueado a carregar FAP/treinos; base parcial nao adoptada nem gravada como integral";
    if(!/bloqueado|demorou|indisponivel/i.test(ctx.idbEntityStatus||""))
      ctx.idbEntityStatus="IndexedDB bloqueado/indisponivel nos diferidos";
    return false;
  }).finally(()=>{ctx._deferredDataPromise=null;});
  return ctx._deferredDataPromise;
}
async function idbBootOnce(){
  refreshQuotaStatus();
  await idbOpen();
  const meta=await idbGet("meta","meta");
  const emergency=ctx._emergencyLocal;
  const legacyKvRaw=ctx._legacyLocalStore?null:await idbGet("kv","store");
  const source=HandballLocalStorage.chooseBootSource({
    hasEntities:!!meta,storageVersion:Number(meta&&meta.storageVersion)||0,
    idbRevision:Number(meta&&meta.localRevision)||0,
    emergencyRevision:Number(emergency&&emergency.localRevision)||0,
    hasLegacy:!!ctx._legacyLocalStore||!!legacyKvRaw,
    hasEmergency:!!emergency});
  if(source==="entidades"||source==="entidades+emergencia"){
    const ent=await idbReadEntities(false);
    if(!ent.meta)throw new Error("Meta IndexedDB desapareceu durante a leitura; base nao adoptada");
    const expectedEvents=(ent.games||[]).reduce((n,g)=>n+(Number(g&&g.eventCount)||0),0);
    const knownGames=new Set((ent.games||[]).map(g=>g&&g.id));
    if(ent.events.length!==expectedEvents||ent.events.some(e=>!knownGames.has(e&&e.gameId)))
      throw new Error("Leitura IndexedDB incompleta (jogos/eventos nao batem); base parcial nao adoptada nem gravada");
    const store=HandballContracts.reconstructStore(ent,{});
    if(source==="entidades+emergencia"&&emergency&&emergency.activeGame){
      ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,next=>{
        const i=next.games.findIndex(g=>g.id===emergency.activeGame.id);
        if(i>=0)next.games[i]=emergency.activeGame;
        else next.games.push(emergency.activeGame);
        Object.assign(next,emergency.settings||{});
        next.localRevision=emergency.localRevision;
      },{store});
    }
    ctx._deferredLoaded=false;
    adoptStore(store);
    ctx.storageStatus="IndexedDB entidades (fonte principal); FAP/treinos a carregar";
    // FAP/treinos NAO bloqueiam o primeiro ecra depois do nucleo. O Hoje
    // usa cache compacta do fim de semana; o bloco completo entra em idle
    // e redesenha preservando formulario/pesquisa/filtros.
    ctx._deferredScheduled=true;
    if(source==="entidades+emergencia")queuePersist(false);
    return true;
  }
  // Migracao segura: fonte legada completa -> entidades -> verificar
  // contagens -> so depois localStorage passa a emergencia pequena.
  let legacy=ctx._legacyLocalStore;
  if(!legacy&&legacyKvRaw){
    try{legacy=typeof legacyKvRaw==="string"?JSON.parse(legacyKvRaw):legacyKvRaw;}
    catch(e){throw new Error("Base legada IndexedDB ilegivel; nada foi substituido nem apagado");}
  }
  if(legacy&&Array.isArray(legacy.games)){
    // A fonte legada e integral: FAP/treinos ja estao nesta store.
    ctx._deferredLoaded=true; ctx._deferredError=null;
    adoptStore(legacy);
    ctx._persistedSignatures=null;
    await queuePersist(true);
    const check=await idbReadEntities(true);
    const expectedEvents=ctx.store.games.reduce((n,g)=>n+(g.events||[]).length,0);
    if(check.games.length!==ctx.store.games.length||check.events.length!==expectedEvents||
       check.athletes.length!==Object.keys(ctx.store.atletas||{}).length||
       check.trainings.length!==(ctx.store.treinos||[]).length||
       (!!ctx.store.fap)!==(!!check.fap))
      throw new Error("verificacao de migracao IndexedDB falhou; rollback antigo intacto");
    writeEmergency();
    ctx.storageStatus="migrado para IndexedDB entidades; rollback antigo intacto";
    return true;
  }
  if(legacy)throw new Error("Base legada sem jogos validos; nada foi substituido nem apagado");
  if(source==="emergencia"&&emergency){
    // So emergencia e sem entidades/legado: nao inventar uma base vazia
    // integral por cima. Erro explicito; a emergencia fica intacta para
    // recuperacao/sync decidido pelo utilizador.
    throw new Error("So existe copia de emergencia neste aparelho; base integral nao encontrada no IndexedDB. Nada foi apagado nem substituido");
  }
  // Vazio so depois de provar que nao ha entidades orfas sem meta: um
  // timeout ja rejeita acima, nunca chega aqui como "vazio".
  const [games,events,athletes,trainings,fap]=await Promise.all([
    idbGetAll("games"),idbGetAll("events"),idbGetAll("athletes"),
    idbGetAll("trainings"),idbGet("kv","fap")]);
  if(games.length||events.length||athletes.length||trainings.length||fap)
    throw new Error("IndexedDB tem entidades sem meta; base nao tratada como vazia nem substituida");
  ctx._deferredLoaded=true; ctx._deferredError=null;
  adoptStore(ctx.store);
  ctx._persistedSignatures=null;
  await queuePersist(true);
  writeEmergency();
  ctx.storageStatus="IndexedDB vazio confirmado; base nova criada";
  return true;
}
function idbBoot(){
  if(ctx._coreAdopted&&!ctx._bootError)return Promise.resolve(true);
  if(ctx._bootPromise)return ctx._bootPromise;
  ctx._bootPromise=idbBootOnce().then(ok=>{
    ctx._bootError=null; return ok;
  }).catch(e=>{
    // Falha explicita, sem adopcao parcial e sem marcar diferidos.
    ctx._coreAdopted=false; ctx._deferredLoaded=false; ctx._bootError=e;
    ctx.storageStatus="erro IndexedDB demorou/bloqueado/indisponivel; dados locais preservados, base parcial nao adoptada";
    if(!/bloqueado|demorou|indisponivel/i.test(ctx.idbEntityStatus||""))
      ctx.idbEntityStatus="IndexedDB bloqueado/indisponivel";
    return false;
  }).finally(()=>{ctx._bootPromise=null;});
  return ctx._bootPromise;
}
async function idbRestoreIfNeeded(){return idbBoot();}
const save = (opts) => {
  if(!ctx._coreAdopted){
    // Arranque lento/falhado: nao gravar emergencia, entidades nem sync
    // a partir da store preliminar parcial.
    ctx.storageStatus="a carregar dados do aparelho; gravacao adiada sem tocar na base";
    const el0=document.getElementById("savedAt");
    if(el0)el0.textContent="⚠ a carregar dados do aparelho — nada gravado sobre a base";
    return false;
  }
  const full=!!(opts&&opts.full)||ctx.applyingRemote;
  if(!ctx.applyingRemote){
    // Pos-jogo/preferencias gravam metadados sem tocar no jogo: updatedAt
    // so muda quando o registo do jogo muda (senao o Mac bloqueava a
    // propria sincronizacao de posjogo pelo ambito de escrita).
    if(ctx.game&&!(opts&&opts.touchGame===false))
      ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
        g.updatedAt=new Date().toISOString();
      },{validate:"lifecycle",snapshot:false});
    ctx.localChangeCounter++;
  }
  ctx.mutateStore(ctx.domainActions.STORE_PERSISTED,store=>{
    if(!ctx.applyingRemote)store.pendingDriveSync=true;
    store.localRevision=(Number(store.localRevision)||0)+1;
    store.storageVersion=2;
  },{snapshotKeys:["pendingDriveSync","localRevision","storageVersion"]});
  const generation=++ctx._saveGeneration;
  const emergencyOk=writeEmergency();
  setSaveStatus("a-guardar",generation,emergencyOk);
  queuePersist(full,generation,emergencyOk);
  if(!ctx.applyingRemote&&typeof ctx.scheduleCloudSync==="function")scheduleCloudSync();
  return true;
};

// Cascas vazias: jogos guardados sem nenhum evento (preparações antigas).
// Só estes podem ser apagados na lista Jogos; jogo com eventos nunca entra aqui.
function isEmptyGame(g){ return !!g && (!Array.isArray(g.events) || g.events.length===0); }
function emptyUnfinishedGames(){
  return ctx.store.games.filter(g=>!g.teste && !g.finished && isEmptyGame(g) && !(ctx.store.deletedGames||{})[g.id]);
}
function realGames(){ return ctx.store.games.filter(g=>!g.teste && !isEmptyGame(g)); }
function deleteGameWithTombstone(id){
  const deletedAt=new Date().toISOString();
  ctx.mutateStore(ctx.domainActions.GAME_REMOVED,store=>{
    if(!store.deletedGames) store.deletedGames={};
    store.deletedGames[id]=deletedAt; // tombstone: não volta no sync
    // O mesmo tombstone nos metadados pos-jogo: cortes/video do jogo apagado
    // nao ressuscitam de uma copia antiga do outro aparelho.
    store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
      deletedGames:store.deletedGames,deletedAtletas:store.deletedAtletas});
    store.posjogo.deletedGames[id]=deletedAt;
    delete store.posjogo.games[id];
    store.games=store.games.filter(g=>g.id!==id);
    if(store.activeGameId===id) store.activeGameId=null;
    if(store.current===id) store.current=store.games[0]?store.games[0].id:null;
  },{focus:{gameId:null}});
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
function scrubAthleteIdentity(store,cipa,knownNames,deletedAt){
  const key=String(cipa||""); if(!key)return 0; let touched=0;
  // Capturar nomes ANTES de apagar: referencias so com nome no pos-jogo
  // (label, filtro, ficheiro) tambem têm de sair.
  const names=new Set(Array.isArray(knownNames)?knownNames:knownNames?[knownNames]:[]);
  const atleta=store.atletas&&store.atletas[key];
  if(atleta){if(atleta.nome)names.add(atleta.nome);if(atleta.nomeCompleto)names.add(atleta.nomeCompleto);
    if(atleta.nomeCurto)names.add(atleta.nomeCurto);}
  (store.games||[]).forEach(g=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===key&&e.jogadora)names.add(e.jogadora);});
    Object.values(g.rosters||{}).forEach(roster=>(roster||[]).forEach(p=>{
      if(String(p[2]||"")===key&&p[1])names.add(p[1]);}));
  });
  (store.treinos||[]).forEach(t=>(t.presencas||[]).forEach(pr=>{
    if(String(pr.cipa||"")===key&&pr.nome)names.add(pr.nome);}));
  if(store.atletas&&store.atletas[key]){delete store.atletas[key];touched++;}
  (store.games||[]).forEach(g=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===key){delete e.cipa;e.jogadora="";touched++;}});
    Object.values(g.rosters||{}).forEach(roster=>(roster||[]).forEach(p=>{
      if(String(p[2]||"")===key){p[1]="";p[2]="";touched++;}}));
    if(g.minutesByCipa&&g.minutesByCipa[key]!==undefined){delete g.minutesByCipa[key];touched++;}
    if(g.onCourtByTeam)Object.keys(g.onCourtByTeam).forEach(team=>{
      const before=(g.onCourtByTeam[team]||[]).length;
      g.onCourtByTeam[team]=(g.onCourtByTeam[team]||[]).filter(k=>String(k)!==key);
      if(g.onCourtByTeam[team].length!==before)touched++;
    });
    if(Array.isArray(g.onCourt))g.onCourt=g.onCourt.filter(k=>String(k)!==key);
    if(g.minutesByCourt)Object.values(g.minutesByCourt).forEach(m=>{
      if(m&&m[key]!==undefined){delete m[key];touched++;}
    });
    (g.lineupStints||[]).forEach(s=>{const before=(s.jogadoras||[]).length;
      s.jogadoras=(s.jogadoras||[]).filter(k=>String(k)!==key);
      if(s.jogadoras.length!==before)touched++;});
    (g.events||[]).forEach(e=>{if(e.lineups)Object.keys(e.lineups).forEach(team=>{
      e.lineups[team]=(e.lineups[team]||[]).filter(k=>String(k)!==key);});});
    if(g.focusPlayer&&String(g.focusPlayer.cipa||"")===key){g.focusPlayer=null;touched++;}
  });
  (store.treinos||[]).forEach(t=>(t.presencas||[]).forEach(pr=>{
    if(String(pr.cipa||"")===key){delete pr.cipa;pr.nome="";touched++;}}));
  // Coach OS: sono/dor sao dados pessoais da atleta; apagar a atleta
  // apaga os registos e deixa tombstone para nao voltarem por sync.
  if(store.recuperacao&&Array.isArray(store.recuperacao.records)){
    const before=store.recuperacao.records.length;
    const when=deletedAt||(store.deletedAtletas||{})[key]||new Date().toISOString();
    store.recuperacao.deletedRecords=store.recuperacao.deletedRecords||{};
    store.recuperacao.records=store.recuperacao.records.filter(r=>{
      if(String(r.cipa||"")!==key)return true;
      if(r.id)store.recuperacao.deletedRecords[r.id]=when;
      return false;
    });
    if(store.recuperacao.records.length!==before)touched++;
  }
  if(store.gestao){
    const removed=HandballGestao.removeAthleteFromGestao(store.gestao,key);
    store.gestao=removed.gestao; touched+=removed.touched;
  }
  if(store.posjogo){
    const before=JSON.stringify(store.posjogo);
    store.posjogo=HandballPostgameSync.scrubPostgameAthlete(
      store.posjogo,key,[...names],deletedAt||(store.deletedAtletas||{})[key]);
    if(JSON.stringify(store.posjogo)!==before)touched++;
  }
  return touched;
}
function deleteAthleteWithTombstone(cipa){
  const key=String(cipa||""); if(!key)return false;
  const deletedAt=new Date().toISOString();
  const fotoApagar=ctx.store.atletas&&ctx.store.atletas[key]&&ctx.store.atletas[key].fotoUrl;
  ctx.mutateStore(ctx.domainActions.ATHLETE_REMOVED,store=>{
    if(!store.deletedAtletas)store.deletedAtletas={};
    store.deletedAtletas[key]=deletedAt;
    scrubAthleteIdentity(store,key,null,deletedAt);
    store.pendingDriveSync=true;
  },{validate:"athlete",focus:{athleteKey:key}});
  if(fotoApagar)clearPhotoCacheUrls([fotoApagar]).catch(()=>{});
  save(); return true;
}
export const api = registerModule("02-store-migracao.mjs", { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, idbBoot, loadDeferredData, queuePersist, flushLocalSave, setSaveStatus, writeEmergency, refreshQuotaStatus, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, sanitizeDeletedGames, scrubAthleteIdentity, deleteAthleteWithTombstone });
export { LEGACY_HOME_KEY, normalizeGameKeys, classifyGame, validateGame, newGame, _rawStore, $, idbOpen, idbTxDone, idbGet, idbGetAll, idbQueryIndex, idbMirror, idbReadEntities, idbRestoreIfNeeded, idbBoot, loadDeferredData, queuePersist, flushLocalSave, setSaveStatus, writeEmergency, refreshQuotaStatus, save, isEmptyGame, emptyUnfinishedGames, realGames, deleteGameWithTombstone, deleteEmptyGame, freezeRecoveredClocks, sanitizeDeletedGames, scrubAthleteIdentity, deleteAthleteWithTombstone };
