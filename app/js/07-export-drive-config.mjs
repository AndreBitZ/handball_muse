// handball_muse modulo 07-export-drive-config.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.91.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.91.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.91.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.91.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.91.0";
// Prioridade 6: APIs pos-jogo lazy (24-30), resolvidas em ctx so depois
// de abrir a aba Video. Proxy falha visivelmente se usado antes disso.
const lazyPostgameApi = name => new Proxy({}, {
  get(_target, prop) {
    const api = ctx[name];
    if (!api) throw new Error("Modulo pos-jogo nao carregado: " + name);
    const value = api[prop];
    return typeof value === "function" ? value.bind(api) : value;
  }
});
const HandballAutomaticClips = lazyPostgameApi("HandballAutomaticClips");
const HandballClipReview = lazyPostgameApi("HandballClipReview");
const HandballClipExport = lazyPostgameApi("HandballClipExport");
const HandballClipConsultation = lazyPostgameApi("HandballClipConsultation");
const HandballLocalAnalysis = lazyPostgameApi("HandballLocalAnalysis");
const HandballNvidiaPoc = lazyPostgameApi("HandballNvidiaPoc");
const HandballTrackingPoc = lazyPostgameApi("HandballTrackingPoc");
const HandballVideoTabs = lazyPostgameApi("HandballVideoTabs");
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const driveGamePath = (...args) => callModule("driveGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function download(name, content, type){
  const a = document.createElement("a");
  const url=URL.createObjectURL(new Blob([content],{type}));
  a.href = url; a.download = String(name||"ficheiro").replace(/[\\/:*?"<>|]/g,"-");
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000); }
const gameFileBase = () => "muse_andebol_"+String(ctx.game.date||"").replace(/[^0-9-]/g,"")+"_"+semAcentos(ctx.game.name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// CSV sem CIPA (identificador oculto nunca sai em exportacao/derivado) e
// com escape RFC4180 + neutralizacao de formula injection (=,+,-,@,|,%).
function csvField(value){
  if(value==null) return "";
  if(typeof value==="number") return Number.isFinite(value)?String(value):"";
  let s=String(value);
  if(/^\s*[=+\-@|%]/.test(s)||/^[\t\r]/.test(s)) s="'"+s;
  return /[",\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}
function derivedCipaMap(g){
  const map=new Map();
  const add=(cipa,name)=>{
    const key=String(cipa||"").trim();
    if(!key)return;
    const label=String(name||"").trim();
    if(!map.has(key)||(!map.get(key)&&label))map.set(key,label);
  };
  Object.entries(ctx.store&&ctx.store.atletas||{}).forEach(([cipa,a])=>
    add(cipa,a&&(a.nomeCurto||a.nome||a.nomeCompleto)));
  Object.keys(ctx.store&&ctx.store.deletedAtletas||{}).forEach(cipa=>add(cipa,""));
  Object.values(g&&g.rosters||{}).forEach(roster=>(roster||[]).forEach(pl=>{
    if(Array.isArray(pl))add(pl[2],pl[1]);
    else if(pl&&typeof pl==="object")add(pl.cipa,pl.nome||pl.name);
  }));
  (g&&g.events||[]).forEach(e=>{
    add(e.cipa,e.jogadora); add(e.contraparteCipa,e.contraparteJogadora);
    add(e.grCipa,e.gr); add(e.grAdvCipa,e.grAdv);
  });
  if(g&&g.focusPlayer)add(g.focusPlayer.cipa,g.focusPlayer.nome||g.focusPlayer.jogadora);
  Object.keys(g&&g.minutesByCipa||{}).forEach(cipa=>add(cipa,""));
  const structural=[];
  Object.values(g&&g.minutesByCourt||{}).forEach(m=>structural.push(...Object.keys(m||{})));
  structural.push(...(g&&g.onCourt||[]));
  Object.values(g&&g.onCourtByTeam||{}).forEach(list=>structural.push(...(list||[])));
  (g&&g.lineupStints||[]).forEach(st=>structural.push(...(st.jogadoras||[])));
  (g&&g.events||[]).forEach(e=>Object.values(e.lineups||{}).forEach(list=>structural.push(...(list||[]))));
  structural.forEach(key=>{
    const value=String(key||"");
    if(/^[0-9]{4,}$/.test(value))add(value,"");
  });
  return map;
}
function derivedCipaLabel(map,cipa){
  const label=map.get(String(cipa));
  return label||"jogadora sem nome";
}
function sanitizeDerivedValue(value,map,seen){
  map=map||new Map(); seen=seen||new WeakSet();
  if(typeof value==="string"){
    if(map.has(value))return derivedCipaLabel(map,value);
    // URLs/paths com CIPA conhecido (ex.: foto FPA) nao saem derivados.
    for(const cipa of map.keys()){
      if(cipa&&value.includes(cipa))return "";
    }
    return value;
  }
  if(!value||typeof value!=="object")return value;
  if(seen.has(value))return null;
  seen.add(value);
  if(Array.isArray(value)){
    // Plantel [numero,nome,cipa] -> [numero,nome]. Outras listas de
    // chaves CIPA (sete/lineups) viram nomes, nunca identificadores.
    const isRosterRow=value.length>=3&&Number.isFinite(Number(value[0]))&&
      typeof value[1]==="string"&&map.has(String(value[2]));
    const source=isRosterRow?value.slice(0,2):value;
    return source.map(v=>sanitizeDerivedValue(v,map,seen));
  }
  const out={};
  Object.entries(value).forEach(([key,v])=>{
    const norm=key.toLowerCase().replace(/[^a-z0-9]/g,"");
    if((norm.includes("cipa")&&key!=="minutesByCipa")||
       ["videolocal","derivedkey","derivedrevision",
      "drivesavedat","fotourl"].includes(norm))return;
    let outKey=key;
    if(map.has(key))outKey=derivedCipaLabel(map,key);
    if(outKey==="minutesByCipa")outKey="minutesByJogadora";
    // Colisoes de nomes nao podem apagar minutos de outra jogadora.
    if(Object.prototype.hasOwnProperty.call(out,outKey)){
      let n=2; while(Object.prototype.hasOwnProperty.call(out,outKey+" ("+n+")"))n++;
      outKey=outKey+" ("+n+")";
    }
    out[outKey]=sanitizeDerivedValue(v,map,seen);
  });
  return out;
}
function assertDerivedNoCipa(text,g,label){
  const map=derivedCipaMap(g);
  const body=String(text||"");
  const leaked=[...map.keys()].filter(cipa=>cipa&&body.includes(cipa));
  if(leaked.length||/"[^"]*cipa[^"]*"\s*:/i.test(body)||/(^|,)cipa(,|$)/im.test(body))
    throw new Error("Derivado "+(label||"")+" bloqueado: contem CIPA/identificador oculto. Nada foi gravado nesse derivado.");
  return true;
}
function csvContent(g){ g=g||ctx.game;
  const map=derivedCipaMap(g);
  const clean=value=>{
    if(typeof value==="string"&&(map.has(value)||[...map.keys()].some(c=>c&&value.includes(c))))
      return derivedCipaLabel(map,value);
    return value;
  };
  const head = "segundos,minuto,parte,equipa,numero,jogadora,resultado,tipo,zona,zona_baliza,jogada,situacao,sistema_defensivo,gr_minha_equipa,gr_adversario,contraparte_equipa,contraparte_numero,contraparte_jogadora,contraparte_papel,xg\n";
  const body = (g.events||[]).map(e => [e.t,Number.isFinite(Number(e.t))?Math.floor(Number(e.t)/60):"",e.parte??"",e.equipa,e.numero??"",clean(e.jogadora??""),
    e.resultado,e.tipo??"",e.zona??"",e.zonaBaliza??"",e.jogada??"",e.situacao,e.sistemaDefensivo??"",clean(e.gr??""),clean(e.grAdv??""),e.contraparteEquipa??"",e.contraparteNumero??"",clean(e.contraparteJogadora??""),e.contrapartePapel??"",xgOf(e)??""]
    .map(csvField).join(",")).join("\n");
  const csv=head+body;
  assertDerivedNoCipa(csv,g,"eventos.csv");
  return csv;
}
const jsonContent = g => { g=g||ctx.game;
  const map=derivedCipaMap(g);
  const json=JSON.stringify(Object.assign({},sanitizeDerivedValue(g,map),{
    _meta:{fonteCanonica:"handballmuse/00 - Base de Dados/handball_muse_base_dados.json",
      derivadoEm:new Date().toISOString(), revisaoBase:ctx.driveConfig.lastRevision||null,
      caminhoDrive:"handballmuse/"+driveGamePath(g).join("/")}
  }));
  assertDerivedNoCipa(json,g,"jogo.json");
  return json;
};
$("exportBtn").onclick = () => download(gameFileBase()+".csv", csvContent(), "text/csv");
$("jsonBtn").onclick = () => download(gameFileBase()+".json", jsonContent(), "application/json");

// Google Drive: OAuth no browser (drive.file), sem segredos na app publicada.
// A pasta raiz handballmuse é autorizada uma vez no Google Picker; a app cria a estrutura.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
ctx.driveConfig= {};
try { ctx.driveConfig = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}"); } catch(e) { ctx.driveConfig = {}; }
ctx.driveToken= null; ctx.driveTokenExpiry= 0;
const DRIVE_DATABASE_NAME = "handball_muse_base_dados.json";
const DRIVE_FAP_NAME = "handball_muse_fap.json";
ctx.driveSyncPromise= null; ctx.driveSyncTimer= null;
if(ctx.driveConfig.database===undefined) ctx.driveConfig.database = true;
// Fase 3 activa por defeito (v6.2.0, ordem do André): aparelhos novos e
// existentes sem escolha explicita registada passam a fragmentada ligada.
// O false que a v6.1.0 gravava por defeito nao era escolha do utilizador.
// So a checkbox em Definicoes marca fragmentedExplicit=true; a partir dai
// ligar/desligar e preferencia explicita deste aparelho e nunca e apagada
// por uma actualizacao. A base central continua espelho/rollback.
if(ctx.driveConfig.fragmentedExplicit===true)
  ctx.driveConfig.fragmented = ctx.driveConfig.fragmented===true;
else
  ctx.driveConfig.fragmented = true;
if(!Array.isArray(ctx.driveConfig.pendingFragments)) ctx.driveConfig.pendingFragments = [];
if(!ctx.driveConfig.folderIds) ctx.driveConfig.folderIds = {};
if(!ctx.driveConfig.fileIds) ctx.driveConfig.fileIds = {};
if(!Array.isArray(ctx.driveConfig.pendingDerivedKeys)) ctx.driveConfig.pendingDerivedKeys = [];
// v8.87: a chave Nvidia saiu do browser. CORS da Nvidia bloqueava o teste e
// guardar a chave na pagina nao servia; apaga a copia antiga deste aparelho.
if(ctx.driveConfig.nvidiaApiKey) delete ctx.driveConfig.nvidiaApiKey;
// Etapa 1 pos-jogo (seguranca iPad/Mac): papel, identidade e confirmacao da
// primeira ligacao vivem SO neste aparelho (driveConfig local). Nunca entram
// na base sincronizada, fragmentos, backups ou exports. Aparelho que ja
// sincronizou antes desta versao fica confirmado (grandfather) e o papel
// por defeito e Ao vivo, editavel em Definicoes; aparelho novo nasce sem
// papel e em so-leitura ate inspeccionar e confirmar a base da Drive.
if(!ctx.driveConfig.localDeviceId)
  ctx.driveConfig.localDeviceId = Date.now().toString(36)+Math.random().toString(36).slice(2,10);
ctx.driveConfig.deviceRole = HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole);
if(!ctx.driveConfig.deviceRole && ctx.driveConfig.lastSync) ctx.driveConfig.deviceRole = "live";
if(typeof ctx.driveConfig.deviceName !== "string") ctx.driveConfig.deviceName = "";
if(!ctx.driveConfig.firstConnection || typeof ctx.driveConfig.firstConnection !== "object")
  ctx.driveConfig.firstConnection = ctx.driveConfig.lastSync
    ? {status:"confirmed",legacy:true,confirmedAt:null,revision:Number(ctx.driveConfig.lastRevision)||null}
    : {status:"read-only-pending"};
if(ctx.driveConfig.lastSync && ctx.driveConfig.firstConnection.status!=="confirmed")
  ctx.driveConfig.firstConnection = {status:"confirmed",legacy:true,confirmedAt:null,
    revision:Number(ctx.driveConfig.lastRevision)||null};
function deviceRole(){ return HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole); }
function deviceDisplayName(){
  return String(ctx.driveConfig.deviceName||"").trim() ||
    (deviceRole()==="postgame" ? "Mac Pós-jogo" : deviceRole()==="live" ? "iPad Ao vivo" : "Este aparelho");
}
function firstConnectionConfirmed(){
  const fc=ctx.driveConfig.firstConnection||{};
  return !!(ctx.driveConfig.lastSync ||
    (fc.status==="confirmed"&&(!fc.folderId||fc.folderId===ctx.driveConfig.folderId)&&
      (!fc.configGeneration||Number(fc.configGeneration)===Number(ctx.driveConfig.configGeneration||0))));
}
function invalidateDriveTrust(reason){
  ctx.driveToken=null; ctx.driveTokenExpiry=0; ctx.driveTokenClientId=null;
  ctx._driveTokenPromise=null;
  ctx.driveConfig.configGeneration=Number(ctx.driveConfig.configGeneration||0)+1;
  ctx.driveConfig.pendingInspection=null;
  ctx.driveConfig.firstConnection={status:"read-only-pending",
    invalidatedAt:new Date().toISOString(),reason:reason||"configuracao-mudou",
    configGeneration:ctx.driveConfig.configGeneration};
  ctx.driveConfig.knownBaseSummary=null;
  ctx.driveConfig.lastKnownWriter=null;
  ctx.driveConfig.lastRevision=null;
  ctx.driveConfig.lastFragmentRevision=null;
  ctx.driveConfig.lastSync=null;
  ctx.driveConfig.folderIds={}; ctx.driveConfig.fileIds={};
  ctx.driveConfig.databaseFileId=null;
  ctx.driveConfig.pendingFragments=[];
  ctx.driveConfig.fragmentBaseline=null;
  ctx.driveConfig.derivedPaths={};
  ctx.driveConfig.pendingDerivedCleanups=[];
  saveDriveConfig(); renderDrive();
  return ctx.driveConfig.configGeneration;
}
function credentialValues(){
  const values=[ctx.driveConfig.clientId,ctx.driveConfig.apiKey,
    ctx.driveToken];
  return values.filter(v=>typeof v==="string"&&v.length>=4);
}
function assertNoLocalCredentials(value,label){
  return HandballDeviceSafety.assertNoCredentials(value,credentialValues(),label);
}
function assertNoLocalCredentialsInText(text,label){
  return HandballDeviceSafety.assertNoCredentialsInText(text,credentialValues(),label);
}
const driveStatus = msg => { $("driveStatus").textContent = msg; };
let driveConfigQuotaWarned=false;
function pruneDriveIdCaches(){
  // IDs em cache crescem sem limite (pastas/fragmentos por epoca): poda
  // os mais antigos; um ID podado so custa uma nova pesquisa na Drive.
  for(const field of ["folderIds","fileIds"]){
    const cache=ctx.driveConfig[field];
    if(!cache||typeof cache!=="object") continue;
    const keys=Object.keys(cache);
    if(keys.length>300) keys.slice(0,keys.length-300).forEach(k=>delete cache[k]);
  }
}
function saveDriveConfig(){
  pruneDriveIdCaches();
  try{ localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(ctx.driveConfig)); }
  catch(e){
    // Quota cheia: libertar caches de IDs e tentar uma vez; avisar uma vez
    // em vez de falhar a sincronizacao em silencio.
    ctx.driveConfig.folderIds={}; ctx.driveConfig.fileIds={};
    try{ localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(ctx.driveConfig)); }
    catch(e2){
      if(!driveConfigQuotaWarned){ driveConfigQuotaWarned=true;
        mostrarMensagem("Armazenamento do browser cheio: a configuração Drive não ficou guardada neste aparelho. Os jogos não foram apagados; liberta espaço e sincroniza outra vez."); }
    }
  }
}

// Etapas 3-9 pos-jogo: video NUNCA fica na Drive. YouTube nao listado e a
// entrega/consulta por timestamp; MP4 local no Mac e a fonte de
// exportacao de cortes (etapa 6) e de analise local (etapa 8).
// Sincronizam-se so metadados pos-jogo (link, offsets, calibracao,
// margens, referencia MP4, cortes, revisao, seleccoes e sugestoes de
// analise). Object URL, frames e audio vivem so em memoria neste Mac.
const localVideoFiles = new Map(); // gameId -> {url, name, file} (so em memoria)
const localVideoGenerations = new Map();
function hasLocalVideo(g){ return !!(g && localVideoFiles.has(g.id)); }
function postgameOperationRunning(g){
  return !!((typeof clipExportState!=="undefined"&&clipExportState&&clipExportState.running)||
    (typeof localAnalysisState!=="undefined"&&localAnalysisState&&localAnalysisState.running)||
    (typeof nvidiaPocState!=="undefined"&&nvidiaPocState&&nvidiaPocState.running)||
    (typeof trackingPocState!=="undefined"&&trackingPocState&&trackingPocState.running));
}
function assertLocalMp4Identity(g,videoDuration){
  const entry=g&&localVideoFiles.get(g.id);
  const ref=postgameMeta(g).localMp4;
  if(!entry||!ref)return true;
  const sizeDiff=ref.size&&entry.file&&entry.file.size
    ?Math.abs(entry.file.size-ref.size)/ref.size:0;
  const durationDiff=ref.durationSeconds&&Number.isFinite(videoDuration)
    ?Math.abs(videoDuration-ref.durationSeconds):0;
  if(sizeDiff>0.01||durationDiff>2)
    throw new Error("O MP4 seleccionado não bate com a referência guardada ("+
      (ref.name||"referência")+" vs "+entry.name+
      "). Selecciona o MP4 deste jogo ou confirma a substituição da referência na aba Vídeo.");
  return true;
}
function postgameMeta(g){
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(ctx.store.posjogo,{
    deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  const meta=ctx.store.posjogo.games[g&&g.id];
  if(meta)return meta;
  const seeded=HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,[g]);
  return seeded.games[g&&g.id]||HandballPostgameSync.normalizePostgameMetadata(null).games[g&&g.id]||
    {videoUrl:(g&&g.videoUrl)||"",videoOffsets:HandballPriority.videoOffsets(g||{}),
     calibrationPoints:[],margins:HandballPostgameSync.normalizeVideoMargins(null),
     localMp4:HandballPostgameSync.normalizeLocalMp4Reference(g&&g.videoLocal),clips:{},deletedClips:{},exports:[],selections:[],deletedSelections:{},localAnalysis:HandballPostgameSync.normalizeLocalAnalysis(null),nvidiaPoc:HandballPostgameSync.normalizeNvidiaPoc(null),trackingPoc:HandballPostgameSync.normalizeTrackingPoc(null)};
}
function localVideoMeta(g){ return postgameMeta(g).localMp4 || (g && g.videoLocal) || null; }
function eventWindow(g,e){ return HandballPostgameSync.eventVideoWindow(postgameMeta(g),e); }
function seekLocalVideo(g, seconds){
  const entry=g && localVideoFiles.get(g.id); if(!entry) return false;
  const player=document.getElementById("localVideoPlayer");
  if(!player) return false;
  if(player.src!==entry.url) player.src=entry.url;
  const go=()=>{ try{player.currentTime=Math.max(0,seconds||0); player.play();}catch(e){} };
  if(player.readyState>=1) go(); else player.addEventListener("loadedmetadata",go,{once:true});
  const root=document.querySelector('[data-game-section="video"]');
  if(root&&ctx.HandballVideoTabs)
    HandballVideoTabs.activateVideoWorkTab(root,g.id,"video");
  player.scrollIntoView({behavior:"smooth",block:"center"});
  return true;
}
let localPlaylist=null;
function playlistStatusText(){
  if(!localPlaylist)return "Playlist continua MP4 parada.";
  const e=localPlaylist.queue[localPlaylist.index];
  return "Playlist continua: "+(localPlaylist.label||"clips")+" · clip "+(localPlaylist.index+1)+"/"+
    localPlaylist.queue.length+(e?" · "+fmtClock(e.t)+" "+(e.jogadora||"")+" "+e.resultado:"");
}
function updatePlaylistStatus(){const el=document.getElementById("localPlaylistStatus");if(el)el.textContent=playlistStatusText();}
function stopLocalPlaylist(pause){
  const player=document.getElementById("localVideoPlayer");
  if(player&&pause)try{player.pause();}catch(e){}
  localPlaylist=null;updatePlaylistStatus();
}
function playLocalPlaylist(g,events,opts){
  opts=opts||{};
  const queue=(events||[]).filter(e=>e&&Number.isFinite(Number(e.t)));
  if(!hasLocalVideo(g)||!queue.length)return false;
  localPlaylist={gameId:g.id,queue,index:0,label:opts.label||"clips",
    preRoll:opts.preRoll==null?null:opts.preRoll,clipSeconds:opts.clipSeconds||null,endAt:null};
  const player=document.getElementById("localVideoPlayer"); if(!player)return false;
  const startClip=()=>{
    if(!localPlaylist)return;
    const e=localPlaylist.queue[localPlaylist.index];
    const win=eventWindow(g,e);
    const sec=localPlaylist.preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,localPlaylist.preRoll);
    localPlaylist.endAt=localPlaylist.clipSeconds?sec+localPlaylist.clipSeconds:(win?win.endSeconds:sec+12);
    seekLocalVideo(g,sec);updatePlaylistStatus();
  };
  player.ontimeupdate=()=>{
    if(!localPlaylist||localPlaylist.gameId!==g.id)return;
    if(localPlaylist.endAt!=null&&player.currentTime>=localPlaylist.endAt){
      const next=HandballPriority.playlistAdvance(localPlaylist.queue,localPlaylist.index);
      if(next.done){stopLocalPlaylist(true);const el=document.getElementById("localPlaylistStatus");
        if(el)el.textContent="Playlist continua terminada.";return;}
      localPlaylist.index=next.index;startClip();
    }
  };
  player.onended=()=>{
    if(!localPlaylist)return;
    const next=HandballPriority.playlistAdvance(localPlaylist.queue,localPlaylist.index);
    if(next.done){stopLocalPlaylist(false);return;}
    localPlaylist.index=next.index;startClip();
  };
  startClip();return true;
}
function stepLocalPlaylist(g,delta){
  if(!localPlaylist||localPlaylist.gameId!==g.id)return false;
  const next=Math.max(0,Math.min(localPlaylist.queue.length-1,localPlaylist.index+delta));
  localPlaylist.index=next;
  const e=localPlaylist.queue[next],win=eventWindow(g,e);
  const sec=localPlaylist.preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,localPlaylist.preRoll);
  localPlaylist.endAt=localPlaylist.clipSeconds?sec+localPlaylist.clipSeconds:(win?win.endSeconds:sec+12);
  seekLocalVideo(g,sec);updatePlaylistStatus();return true;
}
function validVideoUrl(url){ return sanitizeVideoUrl(url); }
function parseVideoOffset(v){
  const s=String(v??"").trim(); if(!s) return 0;
  if(/^\d+$/.test(s)) return +s;
  const m=s.match(/^(?:(\d+):)?(\d+):([0-5]\d)$/);
  return m ? (+(m[1]||0))*3600+(+m[2])*60+(+m[3]) : null;
}
function videoSecond(g,e,preRoll){
  if(preRoll==null){const win=eventWindow(g,e);return win?win.startSeconds:null;}
  return HandballPriority.videoSecond(g,e,preRoll||0);
}
function videoUrlAt(g,e,preRoll){
  const meta=postgameMeta(g);
  const raw=validVideoUrl(meta.videoUrl||(g&&g.videoUrl)); if(!raw) return "";
  const win=eventWindow(g,e);
  const sec=preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,preRoll);
  if(sec==null)return "";
  const youtube=HandballPostgameSync.youtubeTimestampUrl(raw,sec);
  if(youtube)return youtube;
  const u=new URL(raw);
  const host=u.hostname.replace(/^www\./,"");
  if(host==="youtube.com"||host==="m.youtube.com"||host==="youtu.be"||host.endsWith(".youtube.com")){
    u.searchParams.set("t",String(sec)); u.hash=""; return u.href;
  }
  if(host==="vimeo.com"||host.endsWith(".vimeo.com")){ u.hash="t="+sec+"s"; return u.href; }
  // Generico: fragmento de media #t=segundos. Alguns alojamentos ignoram-no;
  // nesses casos abre o video e o utilizador salta para o minuto indicado.
  u.hash="t="+sec; return u.href;
}
function videoLinkHtml(g,e,label){
  const url=videoUrlAt(g,e);
  const win=eventWindow(g,e);
  const text=label||(win?"vídeo "+fmtClock(win.startSeconds)+"–"+fmtClock(win.endSeconds):"vídeo");
  return url?` <a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ ${escHtml(text)}</a>`:"";
}
function clipEvents(g,f){
  f=f||{};
  return [...(g.events||[])].filter(e=>e.t!=null)
    .sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0)).filter(e=>
    (!f.equipa||e.equipa===f.equipa)&&(!f.jogadora||(e.jogadora||"")===f.jogadora)&&
    (!f.resultado||e.resultado===f.resultado)&&(!f.tipo||(e.tipo||"")===f.tipo));
}
function videoEventLabel(g,e){
  const at=HandballPostgameSync.eventPartAndSecond(e);
  return (at?at.part:1)+".ª parte · "+fmtClock(e.t)+" · "+
    (e.equipa==="MinhaEquipa"?g.teamName:g.oppName)+" · "+
    ((e.numero??"")+" "+(e.jogadora||"")).trim()+" · "+resultLabel(e.resultado)+
    (e.tipo?" · "+e.tipo+(e.zona?" "+e.zona:""):"");
}

const clipPreviewCache=new WeakMap();
function clipPreviewSignature(g,meta){
  const events=g&&g.events||[];
  return [g&&g.id,g&&g.updatedAt,events.length,
    events.length?events[events.length-1].id||events[events.length-1].t:"",
    meta&&meta.updatedAt,meta&&Object.keys(meta.clips||{}).length,
    meta&&meta.videoUrl,meta&&JSON.stringify(meta.videoOffsets||{}),
    meta&&JSON.stringify(meta.videoOffsetDefined||{}),
    meta&&(meta.calibrationPoints||[]).length,
    meta&&JSON.stringify(meta.margins||{}),
    meta&&meta.localMp4&&meta.localMp4.name].join("|");
}
function automaticClipsPreview(g,meta){
  const m=meta||postgameMeta(g);
  const signature=clipPreviewSignature(g,m);
  const cached=g&&clipPreviewCache.get(g);
  if(cached&&cached.signature===signature)return cached.preview;
  const preview=HandballAutomaticClips.generateAutomaticClips(g,m);
  if(g)clipPreviewCache.set(g,{signature,preview,health:null});
  return preview;
}
function clipPersonText(person){
  return person?((person.numero??"")+" "+(person.nome||"")).trim():"por identificar";
}
function clipCategoryLabel(key){
  const found=HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.find(c=>c.key===key);
  return found?found.label:key;
}
function clipStatusBadge(clip){
  const label=HandballClipReview.clipStatusLabel(clip.status);
  const corrected=clip.manualCorrection?" · corrigido à mão":"";
  return `<span class="clipStatusBadge clipStatus-${escHtml(clip.status||"proposto")}">${escHtml(label+corrected)}</span>`;
}
function clipHealthFor(g,meta){
  const preview=automaticClipsPreview(g,meta);
  const cached=g&&clipPreviewCache.get(g);
  if(cached&&cached.health)return cached.health;
  const health=HandballAutomaticClips.clipHealth(g,meta,meta.clips||{},preview.clips);
  if(cached)cached.health=health;
  return health;
}
function clipHealthBadge(health){
  if(!health||health.state==="actual")return "";
  const label=health.state==="orfao"?"Órfão":"Obsoleto";
  const reasons=(health.reasons||[]).join("; ");
  return ` <span class="clipHealthBadge clipHealth-${escHtml(health.state)}" title="${escHtml(reasons)}">${label}${reasons?" · "+escHtml(reasons):""}</span>`;
}
function clipConfidenceText(clip){
  const reasons=(clip.confidenceReasons||[]).join("; ");
  return "confiança "+(clip.confidence||"—")+(reasons?" ("+reasons+")":"");
}
function automaticClipRows(g,clips){
  const meta=postgameMeta(g);
  const health=clipHealthFor(g,meta).byId;
  const canEdit=deviceRole()==="postgame";
  return clips.map(clip=>{
    const windowLabel=fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
    const youtube=meta.videoUrl?HandballPostgameSync.youtubeTimestampUrl(meta.videoUrl,clip.startSeconds):"";
    const xg=clip.xg==null?"":(" · xG total "+Number(clip.xg).toFixed(2).replace(".",",")+" (n="+clip.xgShots+")");
    const seven=clip.sevenCoverage==="exacto"?("sete exacto "+clip.seven.length+"+"+clip.sevenDefesa.length):
      clip.sevenCoverage==="parcial"?("sete parcial "+clip.seven.length+"/"+(clip.sevenExpected?.ataque??"?")+"+"+clip.sevenDefesa.length+"/"+(clip.sevenExpected?.defesa??"?")):"sete sem cobertura";
    const context=[clip.teamName+(clip.defendingTeamName?" vs "+clip.defendingTeamName:""),
      clipPersonText(clip.athlete)+(clip.counterpart?" · contra "+clipPersonText(clip.counterpart):""),
      clip.outcome,clip.type,clip.zone,clip.situation,clip.system].filter(Boolean).join(" · ");
    const reviewButtons=canEdit?`<span class="clipReviewActions">
      ${clip.status==="proposto"?`<label class="clipSelectLabel"><input type="checkbox" data-clip-select="${escHtml(clip.id)}"> seleccionar</label>
      <button type="button" data-clip-confirm="${escHtml(clip.id)}">Confirmar</button>
      <button type="button" data-clip-reject="${escHtml(clip.id)}">Rejeitar</button>`:""}
      ${clip.status==="confirmado"?`<button type="button" data-clip-reject="${escHtml(clip.id)}">Rejeitar</button>
      <button type="button" data-clip-return="${escHtml(clip.id)}">Voltar a por rever</button>`:""}
      ${clip.status==="rejeitado"?`<button type="button" data-clip-confirm-one="${escHtml(clip.id)}">Confirmar</button>
      <button type="button" data-clip-return="${escHtml(clip.id)}">Voltar a por rever</button>`:""}
      <button type="button" data-clip-edit="${escHtml(clip.id)}">Corrigir</button></span>`:"";
    return `<div class="gameRow videoEventRow automaticClipRow"><span><b>${escHtml(clip.label)}</b> ${clipStatusBadge(clip)}${clipHealthBadge(health[clip.id])}
      <small>${escHtml(context)}${xg} · ${seven} · ${escHtml(clipConfidenceText(clip))}</small>
      <span class="automaticClipTags">${(clip.categories||[]).map(key=>`<i>${escHtml(clipCategoryLabel(key))}</i>`).join("")}</span>
      <small>janela vídeo ${windowLabel} · margem ${clip.marginBefore??"—"}s antes / ${clip.marginAfter??"—"}s depois${clip.reviewedAt?" · revisto no Mac":""}</small>
      ${reviewButtons}</span>
      <span>${hasLocalVideo(g)?`<button data-local-clip="${clip.startSeconds}" style="padding:8px;font-weight:900">▶ MP4 ${fmtClock(clip.startSeconds)}</button>`:
        youtube?`<a href="${escHtml(youtube)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ YouTube ${windowLabel}</a>`:""}</span></div>`;
  }).join("");
}
let clipReviewVisibleIds=[];
let clipReviewRenderState={gameId:null,signature:"",limit:60};
let clipReviewEditingId=null;
let clipReviewRerender=null;
function marginPatternsHtml(){
  const patterns=HandballPostgameSync.normalizeMarginPatterns(
    ctx.store.posjogo&&ctx.store.posjogo.marginPatterns);
  const entries=Object.entries(patterns.byCategory);
  if(!entries.length)
    return '<p class="hint" id="marginPatternsStatus">Padrões de margem: ainda sem amostras. Corrige início e/ou fim de cortes e confirma; a app aprende só o lado corrigido, na categoria desse lado.</p>';
  const chips=entries.map(([key,pattern])=>{
    const cat=HandballPostgameSync.VIDEO_MARGIN_CATEGORIES.find(c=>c.key===key);
    const side=(label,value,delta,n)=>n?
      label+" "+value+"s (n="+n+", ajuste "+(delta>0?"+":"")+delta+"s)":
      label+" sem amostras";
    return `<span class="automaticClipCount"><b>${escHtml(cat?cat.label:key)}</b> ${side("antes",pattern.before,pattern.beforeDelta,pattern.beforeSamples)} · ${side("depois",pattern.after,pattern.afterDelta,pattern.afterSamples)}</span>`;
  }).join("");
  return `<p class="hint" id="marginPatternsStatus">Padrões de margem aprendidos das tuas correcções confirmadas (mediana, todos os jogos):</p>
  <div class="automaticClipCounts">${chips}</div>`;
}
function videoSectionHtml(g){
  const meta=postgameMeta(g);
  const role=deviceRole();
  const canEdit=role==="postgame";
  const summary=HandballPostgameSync.calibrationSummary(meta.calibrationPoints);
  const opt=(v,label)=>`<option value="${escHtml(v)}">${escHtml(label||v)}</option>`;
  const knownEvents=clipEvents(g,{});
  const calibrationRows=summary.points.map(point=>{
    const partSummary=summary.byPart[point.part];
    const error=partSummary.offset==null?null:point.impliedOffset-partSummary.offset;
    return `<div class="videoCalibrationRow"><span><b>${point.part}.ª parte</b> · ${escHtml(point.label||"evento conhecido")}<small>evento ${fmtClock(point.eventSecond)} na parte · vídeo ${fmtClock(point.videoSecond)} · offset implícito ${fmtClock(Math.max(0,point.impliedOffset))}${error==null?"":" · desvio "+(error>0?"+":"")+error+"s"}</small></span>${canEdit?`<button type="button" data-calibration-remove="${escHtml(point.id)}">Remover</button>`:""}</div>`;
  }).join("");
  const marginRows=HandballPostgameSync.VIDEO_MARGIN_CATEGORIES.map(cat=>{
    const margin=meta.margins[cat.key];
    return `<label class="videoMarginRow"><span>${escHtml(cat.label)}</span><span>antes <input data-video-margin="${cat.key}:before" type="number" min="0" max="60" step="1" value="${margin.before}" ${canEdit?"":"disabled"}>s</span><span>depois <input data-video-margin="${cat.key}:after" type="number" min="0" max="60" step="1" value="${margin.after}" ${canEdit?"":"disabled"}>s</span></label>`;
  }).join("");
  const mp4=meta.localMp4;
  const mp4Size=mp4&&mp4.size?` · ${(mp4.size/1048576).toFixed(1).replace(".",",")} MB`:"";
  const mp4Duration=mp4&&mp4.durationSeconds?` · ${fmtClock(mp4.durationSeconds)}`:"";
  const savedClips=Object.values(meta.clips||{}).sort((a,b)=>a.startSeconds-b.startSeconds||a.id.localeCompare(b.id));
  const clipSummary=HandballAutomaticClips.automaticClipSummary(meta.clips||{});
  const reviewSummary=HandballClipReview.reviewSummary(meta.clips||{});
  const preview=automaticClipsPreview(g,meta);
  const previewMerge=HandballAutomaticClips.mergeGeneratedClips(meta.clips||{},meta.deletedClips||{},preview.clips);
  const clipHealth=HandballAutomaticClips.clipHealth(g,meta,meta.clips||{},preview.clips);
  const healthSummary=clipHealth.summary;
  const clipsStale=savedClips.length>0&&(previewMerge.summary.added>0||previewMerge.summary.updated>0||
    healthSummary.reviewedStale>0||healthSummary.reviewedOrphan>0);
  const clipPlayers=[...new Set(savedClips.flatMap(c=>[c.athlete&&c.athlete.nome,c.counterpart&&c.counterpart.nome]).filter(Boolean))].sort();
  const categoryChips=HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>
    `<span class="automaticClipCount"><b>${clipSummary.byCategory[cat.key]||0}</b> ${escHtml(cat.label)}</span>`).join("");
  const hasFonte=!!meta.videoUrl||!!mp4||hasLocalVideo(g);
  const offsetsOk=!!(meta.videoOffsetDefined&&meta.videoOffsetDefined[1]&&meta.videoOffsetDefined[2]);
  const suggestedTab=!canEdit?(savedClips.length?"exportar":"video")
    :(!hasFonte||(meta.videoUrl&&!offsetsOk))?"video"
    :!savedClips.length?"cortes"
    :reviewSummary.proposed?"rever":"exportar";
  const activeTab=HandballVideoTabs.initialVideoWorkTab(g.id,suggestedTab);
  const nextByTab=HandballVideoTabs.videoNextByTab({canEdit,hasFonte,
    hasLocalVideo:hasLocalVideo(g),offsetsOk,videoUrl:meta.videoUrl,
    savedClips:savedClips.length,proposed:reviewSummary.proposed,
    confirmed:reviewSummary.confirmed,clipsStale,
    nvidiaConfigured:nvidiaKeyConfigured()});
  const panel=(key,label)=>HandballVideoTabs.videoPanelOpenHtml(key,activeTab,label)+
    HandballVideoTabs.videoNextBannerHtml(nextByTab[key]);
  return `<section class="videoPostgame" aria-label="Vídeo pós-jogo">
  <div class="videoHero"><div><h3>Vídeo do jogo</h3>
  <p>${canEdit?"Liga o vídeo, cria os cortes, revê e exporta.":"Vê os cortes e monta a tua selecção."} <b>O vídeo nunca fica na Drive.</b></p></div>
  <span class="videoRoleBadge">${canEdit?"Mac":"iPad · consultar"}</span></div>
  ${HandballVideoTabs.videoWorkTabsHtml(activeTab)}
  <div class="videoKpis">
    <span><b>${meta.videoUrl?"Ligado":"Por ligar"}</b><small>YouTube${meta.playlistId?" + playlist":""}</small></span>
    <span><b>${hasLocalVideo(g)?"Pronto":mp4?"No Mac":"Por ligar"}</b><small>MP4</small></span>
    <span><b>${savedClips.length}</b><small>cortes criados</small></span>
    <span><b>${reviewSummary.proposed}</b><small>por rever</small></span>
  </div>
  ${isYouthEscalao(g.escalao)?'<p class="warn">Escalão jovem/Sub18: confirma privacidade reforçada antes de guardar o link. Não listado não é segredo: quem recebe o link pode reencaminhá-lo. MP4 local não sai do Mac.</p>':""}
  ${canEdit?"":'<p class="hint">Neste aparelho só vês cortes. Ligar vídeo, criar e rever faz-se no Mac.</p>'}
  ${panel("video","Vídeo")}
  <div class="videoCard" id="videoStepFonte"><h4 tabindex="-1">Vídeo YouTube — para ver no iPad</h4>
  <p class="hint">Cola o link não listado e indica onde começa cada parte. Depois carrega em Guardar.</p>
  <p class="row"><input id="videoUrlInput" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=…" value="${escHtml(meta.videoUrl||"")}" ${canEdit?"":"disabled"} style="flex:2;font-size:16px;padding:12px"></p>
  ${canEdit?`<label class="videoConfirm"><input id="videoPrivacyConfirm" type="checkbox" ${meta.privacyConfirmedAt?"checked":""}> Confirmo que este vídeo/playlist está <b>não listado</b> (não público nem privado).</label>`:
    `<p class="hint">${meta.privacyConfirmedAt?"Privacidade não listada confirmada no Mac.":"Privacidade ainda por confirmar no Mac."}</p>`}
  <div class="row"><label style="flex:1">Início 1.ª parte no vídeo<input id="videoOffset1Input" placeholder="mm:ss ou segundos" value="${meta.videoOffsetDefined&&meta.videoOffsetDefined[1]?fmtClock(meta.videoOffsets[1]):""}" ${canEdit?"":"disabled"} style="width:100%;font-size:16px;padding:12px"></label>
  <label style="flex:1">Início 2.ª parte no vídeo<input id="videoOffset2Input" placeholder="mm:ss ou segundos" value="${meta.videoOffsetDefined&&meta.videoOffsetDefined[2]?fmtClock(meta.videoOffsets[2]):""}" ${canEdit?"":"disabled"} style="width:100%;font-size:16px;padding:12px"></label></div>
  <p class="row">${canEdit?'<button id="videoSaveBtn" class="primary" style="flex:1;padding:14px">Guardar vídeo e tempos</button>':""}
  ${sanitizeVideoUrl(meta.videoUrl)?`<a href="${escHtml(sanitizeVideoUrl(meta.videoUrl))}" target="_blank" rel="noopener noreferrer" class="videoOpenLink">▶ Abrir YouTube</a>${canEdit?'<button id="videoRemoveBtn" style="flex:1;padding:12px">Remover link</button>':""}`:""}</p></div>

  <details class="videoCard"><summary>Calibração por lances conhecidos (opcional)</summary>
  <p class="hint">Só se os tempos estiverem desalinhados: marca 2–3 lances conhecidos em cada parte.</p>
  <div class="videoCalibrationSummary">
    <span><b>1.ª parte</b> ${summary.byPart[1].points} ponto(s)${summary.byPart[1].offset==null?"":" · offset "+fmtClock(Math.max(0,summary.byPart[1].offset))+" · erro máx. "+summary.byPart[1].maxErrorSeconds+"s"}</span>
    <span><b>2.ª parte</b> ${summary.byPart[2].points} ponto(s)${summary.byPart[2].offset==null?"":" · offset "+fmtClock(Math.max(0,summary.byPart[2].offset))+" · erro máx. "+summary.byPart[2].maxErrorSeconds+"s"}</span>
  </div>
  ${calibrationRows||'<p class="hint">Sem pontos de calibração. Os offsets manuais acima continuam válidos.</p>'}
  ${canEdit?`<div class="row"><select id="calibrationEvent" style="flex:2;min-width:0">${knownEvents.map((e,i)=>`<option value="${i}">${escHtml(videoEventLabel(g,e))}</option>`).join("")}</select>
  <input id="calibrationVideoSecond" placeholder="Vídeo mm:ss" style="flex:1;min-width:110px;font-size:16px;padding:12px"></div>
  <p class="row"><button id="calibrationAddBtn" style="flex:1;padding:12px">Adicionar ponto conhecido</button>
  <button id="calibrationApplyBtn" class="primary" style="flex:1;padding:12px" ${summary.totalPoints?"":"disabled"}>Aplicar calibração aos offsets</button></p>`:""}
  </details>

  <details class="videoCard"><summary>Margens dos cortes (opcional)</summary>
  <p class="hint">Segundos antes e depois de cada lance. Guardam-se com o botão Guardar vídeo e tempos.</p>
  <div class="videoMargins">${marginRows}</div></details>

  <div class="videoCard"><h4>Vídeo MP4 — só neste Mac</h4>
  <p class="hint">Necessário para exportar cortes. O ficheiro fica neste Mac, nunca vai para a Drive.</p>
  ${canEdit?`<p class="row"><label class="videoFilePick">Seleccionar MP4 local (sem upload)<input id="videoLocalFile" type="file" accept="video/mp4,.mp4" hidden></label>
  ${mp4?'<button id="videoLocalRemoveBtn" style="flex:1;padding:12px">Remover referência MP4</button>':""}</p>`:""}
  <p class="hint" id="videoLocalStatus">${hasLocalVideo(g)?"MP4 seleccionado neste Mac: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para consulta local dos cortes."
    :(mp4?"Referência sincronizada: "+escHtml(mp4.name)+mp4Size+mp4Duration+" — o ficheiro está no Mac, não neste aparelho."
    :"Sem referência MP4 local.")}</p>
  <div style="position:relative"><video id="localVideoPlayer" controls playsinline preload="metadata" style="width:100%;max-height:60vh;background:#000;border-radius:12px;display:block;${hasLocalVideo(g)?"":"display:none"}"></video><canvas id="trackingOverlay" hidden style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas></div>
  <p class="hint" id="localPlaylistStatus">Playlist MP4 parada. No iPad, cada evento abre o YouTube no timestamp calculado.</p>
  ${hasLocalVideo(g)?'<p class="row"><button id="localPlaylistPrev" style="flex:1;padding:12px">Evento anterior</button><button id="localPlaylistNext" style="flex:1;padding:12px">Evento seguinte</button><button id="localPlaylistStop" style="flex:1;padding:12px">Parar</button></p>':""}
  </div></div>

  ${panel("cortes","Cortes")}
  <div class="videoCard" id="videoStepCortes"><h4 tabindex="-1">Cortes automáticos</h4>
  <p class="hint">Um toque cria cortes de todos os lances registados. Depois revês e confirmas.</p>
  <div class="automaticClipCounts">${categoryChips}</div>
  <p class="hint" id="automaticClipsStatus">${savedClips.length?
    savedClips.length+" corte(s): "+reviewSummary.proposed+" por rever, "+reviewSummary.confirmed+" confirmado(s), "+reviewSummary.rejected+" rejeitado(s)."+(clipsStale?" Algo mudou: regenera para actualizar os por rever; os revistos ficam intactos.":"")
    :"Ainda sem cortes. Vão nascer "+preview.summary.total+" corte(s) dos lances registados."}
  ${preview.summary.skippedNoTime?" "+preview.summary.skippedNoTime+" evento(s) sem tempo ficaram fora, sem tempo inventado.":""}
  ${preview.warnings.length?" "+escHtml(preview.warnings.join(" ")):""}</p>
  ${canEdit?`<p class="row"><button id="automaticClipsGenerateBtn" class="primary" style="flex:1;padding:14px">${savedClips.length?"Regenerar cortes automáticos":"Gerar cortes automáticos"}</button></p>`:""}
  </div></div>

  ${panel("rever","Rever")}
  <div class="videoCard" id="videoStepRever"><h4 tabindex="-1">Revisão dos cortes${reviewSummary.proposed?" — "+reviewSummary.proposed+" por rever":""}</h4>
  <p class="hint" id="clipReviewStatus">${canEdit?
    "Confirma os certos. Corrige ou rejeita os errados."
    :"Estados vindos do Mac: por rever, confirmado ou rejeitado."}
  Revisão: ${reviewSummary.reviewed}/${reviewSummary.total} (${reviewSummary.reviewedPercent}%) · ${reviewSummary.corrected} corrigido(s) à mão.</p>
  ${healthSummary.stale||healthSummary.orphan?`<p class="warn" id="clipHealthStatus">${healthSummary.stale} obsoleto(s) e ${healthSummary.orphan} órfão(s): vê o motivo em cada cartão (filtros Obsoletos/Órfãos). Regenerar não os apaga.</p>`:'<p class="hint" id="clipHealthStatus">Cortes alinhados com os lances e tempos actuais.</p>'}
  ${marginPatternsHtml()}
  ${canEdit?`<p class="row"><button id="marginPatternsApplyBtn" style="flex:1;padding:12px">Aplicar padrões às margens deste jogo</button></p>
  <div class="clipBatchBar">
    <button type="button" id="clipSelectVisibleBtn">Seleccionar visíveis por rever</button>
    <button type="button" id="clipConfirmSelectedBtn" class="primary">Confirmar seleccionados</button>
    <button type="button" id="clipConfirmVisibleBtn" class="primary">Confirmar visíveis por rever</button>
    <button type="button" id="clipRejectSelectedBtn">Rejeitar seleccionados</button>
    <span id="clipSelectedCount" class="hint">0 seleccionado(s)</span>
  </div>
  <div id="clipEditor" class="clipEditor" hidden>
    <h5 id="clipEditorTitle">Corrigir corte</h5>
    <div class="row">
      <label style="flex:1">Início no vídeo<input id="clipEditStart" placeholder="mm:ss" style="width:100%;font-size:16px;padding:12px"></label>
      <label style="flex:1">Fim no vídeo<input id="clipEditEnd" placeholder="mm:ss" style="width:100%;font-size:16px;padding:12px"></label>
    </div>
    <div class="row">
      <label style="flex:1">Atleta<select id="clipEditAthlete" style="width:100%"></select></label>
      <label style="flex:1">Tipo<select id="clipEditType" style="width:100%">${HandballClipReview.CLIP_TYPE_OPTIONS.map(t=>`<option value="${escHtml(t)}">${escHtml(t||"Sem tipo")}</option>`).join("")}</select></label>
    </div>
    <fieldset class="clipEditCategories"><legend>Tipo de corte / listas</legend>
      ${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>`<label><input type="checkbox" data-clip-edit-category="${cat.key}"> ${escHtml(cat.label)}</label>`).join("")}
    </fieldset>
    <p class="row"><button type="button" id="clipEditSaveBtn" class="primary" style="flex:1;padding:14px">Guardar correcção e confirmar</button>
    <button type="button" id="clipEditCancelBtn" style="flex:1;padding:12px">Cancelar</button></p>
  </div>`:""}
  <div class="row">
    <select id="clipEstado" style="flex:1"><option value="ativos">Activos (por rever + confirmados)</option><option value="proposto">Por rever</option><option value="confirmado">Confirmados</option><option value="rejeitado">Rejeitados</option><option value="todos">Todos os estados</option><option value="obsoleto">Obsoletos</option><option value="orfao">Órfãos</option></select>
    <select id="clipCategoria" style="flex:1"><option value="">Todas as listas</option>${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>opt(cat.key,cat.label+" ("+(clipSummary.byCategory[cat.key]||0)+")")).join("")}</select>
    <select id="clipEquipa" style="flex:1"><option value="">As duas equipas</option>${opt("MinhaEquipa",g.teamName)}${opt("Adversário",g.oppName)}</select>
    <select id="clipJogadora" style="flex:1"><option value="">Todas as jogadoras</option>${clipPlayers.map(x=>opt(x)).join("")}</select>
  </div>
  <div id="clipList" style="margin-top:8px"></div></div></div>

  ${panel("exportar","Exportar")}
  ${exportSectionHtml(g,meta,canEdit,clipSummary)}
  <div id="videoStepVer">${consultationSectionHtml(g,meta,canEdit)}</div></div>

  ${panel("avancado","Avançado")}
  <p class="hint">Opcional. Não é preciso para ligar vídeo, criar, rever, exportar ou ver cortes.</p>
  ${HandballVideoTabs.nvidiaKeyStatusHtml(nvidiaKeyConfigured(),canEdit)}
  ${localAnalysisSectionHtml(g,meta,canEdit)}
  ${nvidiaPocSectionHtml(g,meta,canEdit)}
  ${trackingPocSectionHtml(g,meta,canEdit)}</div>
  </section>`;
}

// Etapa 6: exportacao de cortes no Mac a partir do MP4 local. Gravacao
// no browser (MediaRecorder) em tempo real, fila sequencial um ficheiro
// de cada vez para nao rebentar a memoria do Safari. Safari nao tem
// HTMLMediaElement.captureStream: rota principal canvas+WebAudio,
// captureStream nativo como alternativa. So MP4 a serio, blob verificado
// (imagem/audio/duracao/resolucao/seek) e falha sistematica para a fila.
// Registo e timestamps sincronizam como metadados; video nunca na Drive.
let clipExportState=null; // {gameId,running,controller,results:[{name,url,size}],status}
function currentExportPlan(g){
  const scopeEl=$("clipExportScope"),catEl=$("clipExportCategory");
  return HandballClipExport.buildExportPlan(g,postgameMeta(g),{
    scope:scopeEl?scopeEl.value:"confirmados",
    category:catEl?catEl.value:""});
}
function exportPlanSummaryText(plan){
  const mb=plan.estimatedBytes==null?"":(" · estimativa "+
    Math.max(1,Math.round((plan.estimatedBytesMin||plan.estimatedBytes)/1048576))+"–"+
    Math.max(1,Math.round((plan.estimatedBytesMax||plan.estimatedBytes)/1048576))+
    " MB (bitrate variável)");
  return plan.items.length+" corte(s) · "+fmtClock(plan.totalDurationSeconds)+
    " de vídeo · gravação em tempo real (cerca de "+
    Math.max(1,Math.ceil(plan.estimatedSeconds/60))+" min)"+mb+
    (plan.warnings.length?" · "+plan.warnings.join(" "):"");
}
function updateExportPlanSummary(g){
  const el=$("clipExportPlan"); if(el)el.textContent=exportPlanSummaryText(currentExportPlan(g));
}
function exportResultsHtml(g){
  if(!clipExportState||clipExportState.gameId!==g.id||!clipExportState.results.length)return "";
  return `<div class="clipExportResults"><b>Ficheiros prontos — descarrega cada um:</b>`+
    clipExportState.results.map(r=>
      `<a href="${escHtml(r.url)}" download="${escHtml(r.name)}">${escHtml(r.name)}`+
      (r.size?` (${(r.size/1048576).toFixed(1).replace(".",",")} MB)`:"")+`</a>`+
      (r.verification?`<small>Verificado: ${escHtml(r.route||"")} · `+
        `${r.verification.width||"?"}×${r.verification.height||"?"} · `+
        `${r.verification.durationSeconds==null?"?":r.verification.durationSeconds.toFixed(1).replace(".",",")}s · `+
        `áudio ${r.verification.audioTrack?"com faixa":"não confirmado"}`+
        (r.verification.warnings&&r.verification.warnings.length
          ?" · "+escHtml(r.verification.warnings.join(" ")):"")+`</small>`:"")
      ).join("")+
    `<small>Os links vivem só nesta sessão do browser. Depois de descarregar, sincroniza para o iPad receber o registo e os timestamps.</small></div>`;
}
function exportSectionHtml(g,meta,canEdit,clipSummary){
  const plan=HandballClipExport.buildExportPlan(g,meta,{scope:"confirmados"});
  const last=(meta.exports||[])[(meta.exports||[]).length-1];
  const lastText=last?("Última exportação no Mac: "+escHtml(String(last.exportedAt||"").slice(0,16).replace("T"," "))+
    " · "+(last.mode==="treino"?"lista completa de treino":"cortes individuais")+
    " · "+last.exportedClips+"/"+last.totalClips+" corte(s) · "+escHtml(last.status)+
    (last.trainingFile?" · "+escHtml(last.trainingFile):"")+
    (last.files&&last.files.length?" · "+last.files.length+" ficheiro(s)":"")+"."):"";
  const running=!!(clipExportState&&clipExportState.running&&clipExportState.gameId===g.id);
  return `<div class="videoCard" id="videoStepExportar"><h4 tabindex="-1">Exportação dos cortes</h4>
  <p class="hint">${canEdit?
    "Cria ficheiros MP4 dos cortes confirmados. Demora o tempo dos cortes; mantém esta aba aberta."
    :"A exportação MP4 faz-se no Mac a partir do MP4 local. Aqui no iPad recebes os timestamps sincronizados, abres cada corte no YouTube e podes descarregar a lista de timestamps."}
  ${lastText}</p>
  <div class="row">
    <select id="clipExportScope" style="flex:1">${HandballClipExport.EXPORT_SCOPES.map(s=>
      `<option value="${s.key}">${escHtml(s.label)}</option>`).join("")}</select>
    <select id="clipExportCategory" style="flex:1"><option value="">Todas as listas</option>${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>
      `<option value="${cat.key}">${escHtml(cat.label)} (${clipSummary.byCategory[cat.key]||0})</option>`).join("")}</select>
  </div>
  <p class="hint" id="clipExportPlan">${escHtml(exportPlanSummaryText(plan))}</p>
  ${canEdit?`<p class="hint" id="clipExportRoute">Motor neste browser: ${escHtml(exportCapabilities().label)}. Mantém esta aba visível durante a gravação.</p>
  <p class="hint" id="clipExportSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para exportar."
    :"Selecciona primeiro o MP4 na aba Vídeo, nesta sessão, para exportar."}</p>
  <p class="row"><button id="clipExportIndividualBtn" class="primary" style="flex:1;padding:14px" ${running?"disabled":""}>Exportar cortes MP4 individuais</button>
  <button id="clipExportTrainingBtn" class="primary" style="flex:1;padding:14px" ${running?"disabled":""}>Exportar lista completa de treino</button>
  <button id="clipExportCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar exportação</button></p>`:""}
  <div class="clipExportProgress" ${running?"":"hidden"} id="clipExportProgressBox">
    <progress id="clipExportProgress" max="1" value="0"></progress>
    <span id="clipExportStatus" class="hint">A preparar…</span>
  </div>
  <p class="row"><button id="clipTimestampsJsonBtn" style="flex:1;padding:12px">Descarregar timestamps JSON</button>
  <button id="clipTimestampsCsvBtn" style="flex:1;padding:12px">Descarregar timestamps CSV</button></p>
  <div id="clipExportResults">${exportResultsHtml(g)}</div>
  </div>`;
}
function timestampsManifestForGame(g,plan){
  return HandballClipExport.timestampsManifest(g,postgameMeta(g),plan||currentExportPlan(g));
}
function downloadTimestamps(g,ext){
  const plan=currentExportPlan(g);
  if(!plan.items.length){
    mostrarMensagem("Sem cortes neste âmbito para gerar timestamps. Gera e confirma cortes primeiro.");return;}
  const manifest=timestampsManifestForGame(g,plan);
  if(ext==="csv")download(plan.timestampsCsvName,HandballClipExport.timestampsCsv(manifest),"text/csv");
  else download(plan.timestampsJsonName,JSON.stringify(manifest,null,2),"application/json");
}
const MP4_MIME_CANDIDATES=[
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4"
];
function supportedMp4Mime(){
  if(typeof MediaRecorder==="undefined"||typeof MediaRecorder.isTypeSupported!=="function")return "";
  return MP4_MIME_CANDIDATES.find(m=>{try{return MediaRecorder.isTypeSupported(m);}catch(e){return false;}})||"";
}
// Deteccao de capacidades sem efeitos secundarios (nao cria AudioContext
// no render): Safari nao tem HTMLMediaElement.captureStream, por isso a
// rota principal e canvas+WebAudio; captureStream nativo e alternativa.
function exportCapabilities(){
  const AudioCtor=typeof window!=="undefined"
    ?(window.AudioContext||window.webkitAudioContext):null;
  let canvas2d=false;
  try{canvas2d=!!document.createElement("canvas").getContext("2d");}catch(e){}
  return HandballClipExport.assessExportCapabilities({
    mediaRecorder:typeof MediaRecorder!=="undefined",
    mp4Mime:supportedMp4Mime(),
    videoCaptureStream:typeof HTMLMediaElement!=="undefined"&&
      !!(HTMLMediaElement.prototype.captureStream||
         HTMLMediaElement.prototype.mozCaptureStream),
    canvasCaptureStream:typeof HTMLCanvasElement!=="undefined"&&
      !!HTMLCanvasElement.prototype.captureStream,
    canvas2d,
    webAudio:!!AudioCtor,
    mediaElementSource:!!(AudioCtor&&AudioCtor.prototype.createMediaElementSource),
    mediaStreamDestination:!!(AudioCtor&&AudioCtor.prototype.createMediaStreamDestination)
  });
}
// AudioContext partilhado, criado/retomado no clique de exportar (gesto do
// utilizador); criado tarde, o Safari pode mante-lo suspenso e gravar mudo.
let exportAudioContext=null;
function primeExportAudio(){
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)return null;
  if(!exportAudioContext)exportAudioContext=new AudioCtor();
  if(exportAudioContext.state==="suspended")
    exportAudioContext.resume().catch(()=>{});
  return exportAudioContext;
}
const exportWaitEvent=(target,name,timeoutMs,signal)=>new Promise((resolve,reject)=>{
  if(signal&&signal.aborted){reject(new DOMException("Exportação cancelada.","AbortError"));return;}
  const cleanup=()=>{clearTimeout(timer);
    target.removeEventListener(name,onEvent);
    if(signal)signal.removeEventListener("abort",onAbort);};
  const onEvent=()=>{cleanup();resolve();};
  const onAbort=()=>{cleanup();reject(new DOMException("Exportação cancelada.","AbortError"));};
  const timer=setTimeout(()=>{cleanup();reject(new Error(
    "O MP4 local não respondeu ("+name+")."));},timeoutMs||20000);
  target.addEventListener(name,onEvent,{once:true});
  if(signal)signal.addEventListener("abort",onAbort,{once:true});
});
// Seek verificado: depois de seeked, currentTime tem de estar no destino
// (tolerancia 1,5s); uma repeticao antes de desistir.
async function seekExportVideo(video,seconds,signal){
  for(let attempt=0;attempt<2;attempt++){
    if(signal&&signal.aborted)
      throw new DOMException("Exportação cancelada.","AbortError");
    video.currentTime=Math.max(0,seconds);
    await exportWaitEvent(video,"seeked",20000,signal);
    if(Math.abs(video.currentTime-seconds)<=1.5)return;
  }
  throw HandballClipExport.exportError("fonte-sem-imagem",
    "O MP4 local não salta para "+Math.round(seconds)+
    "s (ficou em "+video.currentTime.toFixed(1)+"s). Confirma offsets/calibração.");
}
// Verificacao do ficheiro gravado: reler o blob, metadados, duracao
// (MediaRecorder pode dar Infinity ate um seek ao fim), resolucao, seek
// interno e frame desenhado. Sem isto, blob>0 nao prova nada.
async function verifyExportedBlob(blob,expected,signal){
  const url=URL.createObjectURL(blob);
  const video=document.createElement("video");
  video.playsInline=true; video.preload="auto"; video.muted=true;
  let frameDrawn=false,frameUniform=null,seekOk=false;
  try{
    video.src=url;
    await exportWaitEvent(video,"loadedmetadata",20000,signal);
    let duration=video.duration;
    if(!Number.isFinite(duration)){
      video.currentTime=Number.MAX_SAFE_INTEGER;
      await Promise.race([
        exportWaitEvent(video,"durationchange",8000,signal),
        new Promise(r=>setTimeout(r,8000))]);
      duration=video.duration;
    }
    const seekTarget=Number.isFinite(duration)&&duration>1
      ?Math.min(0.5,duration/2):0;
    try{
      video.currentTime=seekTarget;
      await exportWaitEvent(video,"seeked",10000,signal);
      seekOk=Math.abs(video.currentTime-seekTarget)<=1.5;
    }catch(e){seekOk=false;}
    if(video.readyState<2){
      try{await exportWaitEvent(video,"loadeddata",8000,signal);}catch(e){if(e&&e.name==="AbortError")throw e;}
    }
    try{
      const canvas=document.createElement("canvas");
      canvas.width=64; canvas.height=36;
      const ctx2d=canvas.getContext("2d",{willReadFrequently:true});
      ctx2d.drawImage(video,0,0,64,36);
      const data=ctx2d.getImageData(0,0,64,36).data;
      let sum=0,sumSq=0,count=0;
      for(let i=0;i<data.length;i+=16){
        const lum=(data[i]+data[i+1]+data[i+2])/3;
        sum+=lum; sumSq+=lum*lum; count++;
      }
      const mean=count?sum/count:0;
      const variance=count?Math.max(0,sumSq/count-mean*mean):0;
      frameDrawn=count>0;
      frameUniform=variance<1;
    }catch(e){frameDrawn=false;}
    const audioTrack=!!(video.audioTracks&&video.audioTracks.length);
    return HandballClipExport.assessExportedClip({
      blobSize:blob.size,mimeType:blob.type,
      durationSeconds:Number.isFinite(duration)?duration:null,
      expectedDurationSeconds:expected.durationSeconds,
      width:video.videoWidth,height:video.videoHeight,
      expectedWidth:expected.width,seekOk,frameDrawn,frameUniform,
      route:expected.route,audioTrack,audioPeak:expected.audioPeak});
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
    URL.revokeObjectURL(url);
  }
}
// Grava segmentos do MP4 local num so ficheiro MP4. Um segmento = corte
// individual; varios = lista completa de treino (pausa a gravacao nos
// saltos). Rota canvas+WebAudio (Safari, sem captureStream do video):
// frames desenhados num canvas capturado a 30fps + audio do elemento via
// MediaElementSource para MediaStreamDestination (volume cheio, sem som
// nas colunas). Tempo real; cancelavel; blob verificado antes de pronto.
async function recordClipSegments(g,segments,options){
  options=options||{};
  const entry=g&&localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const caps=exportCapabilities();
  if(!caps.ok)throw HandballClipExport.exportError(
    !caps.caps.mediaRecorder?"sem-media-recorder":
    !caps.caps.mp4Mime?"sem-mp4":"sem-captura",
    "Exportação MP4 indisponível neste browser ("+caps.blockers.join("; ")+
    "). Não exportei WebM disfarçado de MP4; os timestamps continuam disponíveis e o YouTube abre cada corte.");
  const mime=caps.caps.mp4Mime, route=caps.route;
  const video=document.createElement("video");
  video.src=entry.url; video.playsInline=true; video.preload="auto";
  video.volume=1; video.muted=false;
  const totalSeconds=segments.reduce((n,s)=>n+Math.max(0,s.endSeconds-s.startSeconds),0);
  let elapsedBefore=0,recorder=null,stream=null,aborted=false;
  let canvas=null,drawTimer=null,rafId=null,audioNodes=[];
  let framesDrawn=0,lastFrameTime=-1,distinctFrameTimes=0,audioPeak=0;
  let chunkBytes=0;
  const onAbort=()=>{aborted=true; try{video.pause();}catch(e){}
    if(recorder&&recorder.state!=="inactive")try{recorder.stop();}catch(e){}};
  if(options.signal){
    if(options.signal.aborted)throw new DOMException("Exportação cancelada.","AbortError");
    options.signal.addEventListener("abort",onAbort,{once:true});
  }
  try{
    if(video.readyState<1)await exportWaitEvent(video,"loadedmetadata",30000,options.signal);
    if(aborted)throw new DOMException("Exportação cancelada.","AbortError");
    if(!(video.videoWidth>0)||!(video.videoHeight>0))
      throw HandballClipExport.exportError("fonte-sem-imagem",
        "O MP4 local não tem imagem legível neste Safari (sem resolução).");
    const meta=postgameMeta(g);
    if(meta.localMp4){
      const ref=meta.localMp4,file=entry.file;
      const sizeDiff=ref.size&&file&&file.size?Math.abs(file.size-ref.size)/ref.size:0;
      const durationDiff=ref.durationSeconds&&Number.isFinite(video.duration)
        ?Math.abs(video.duration-ref.durationSeconds):0;
      if(sizeDiff>0.01||durationDiff>2)
        throw HandballClipExport.exportError("fonte-divergente",
          "O MP4 seleccionado não bate com a referência guardada ("+
          (ref.name||"referência")+" vs "+entry.name+"; tamanho/duração diferentes). "+
          "Selecciona o MP4 deste jogo ou actualiza a referência na aba Vídeo antes de exportar.");
    }
    const srcBps=meta.localMp4&&meta.localMp4.size&&meta.localMp4.durationSeconds
      ?meta.localMp4.size*8/meta.localMp4.durationSeconds:0;
    const profile=HandballClipExport.exportEncodingProfile({
      width:video.videoWidth,height:video.videoHeight,
      sourceBitsPerSecond:srcBps||null});
    let audioTrack=false;
    if(route==="canvas-webaudio"){
      canvas=document.createElement("canvas");
      canvas.width=profile.width; canvas.height=profile.height;
      const ctx2d=canvas.getContext("2d");
      if(!ctx2d)throw HandballClipExport.exportError("sem-canvas",
        "Este Safari não deu contexto 2D para desenhar os frames da exportação.");
      const draw=()=>{
        try{ctx2d.drawImage(video,0,0,canvas.width,canvas.height);}catch(e){return;}
        framesDrawn++;
        if(Math.abs(video.currentTime-lastFrameTime)>0.01){
          distinctFrameTimes++; lastFrameTime=video.currentTime;
        }
      };
      draw();
      const loop=()=>{draw(); rafId=requestAnimationFrame(loop);};
      rafId=requestAnimationFrame(loop);
      // rAF abranda com a aba escondida; intervalo mantem frames a 30fps.
      drawTimer=setInterval(draw,33);
      const audioCtx=primeExportAudio();
      if(!audioCtx)throw HandballClipExport.exportError("sem-webaudio",
        "WebAudio indisponível neste Safari para capturar o áudio do MP4.");
      if(audioCtx.state==="suspended"){
        await audioCtx.resume().catch(()=>{});
        if(audioCtx.state==="suspended")
          throw HandballClipExport.exportError("audio-suspenso",
            "O áudio ficou suspenso pelo Safari. Carrega outra vez em Exportar (o clique liberta o áudio) e mantém esta aba visível.");
      }
      const source=audioCtx.createMediaElementSource(video);
      const gain=audioCtx.createGain(); gain.gain.value=1;
      const analyser=audioCtx.createAnalyser();
      analyser.fftSize=512;
      const destination=audioCtx.createMediaStreamDestination();
      source.connect(gain); gain.connect(analyser); analyser.connect(destination);
      audioNodes=[source,gain,analyser,destination];
      const samples=new Float32Array(analyser.fftSize);
      const sampleAudio=()=>{
        analyser.getFloatTimeDomainData(samples);
        for(let i=0;i<samples.length;i++)
          audioPeak=Math.max(audioPeak,Math.abs(samples[i]));
      };
      const audioTimer=setInterval(sampleAudio,100);
      audioNodes.push({disconnect:()=>clearInterval(audioTimer)});
      const canvasStream=canvas.captureStream(profile.fps);
      const videoTracks=canvasStream.getVideoTracks();
      const audioTracks=destination.stream.getAudioTracks();
      if(!videoTracks.length)throw HandballClipExport.exportError("sem-faixa-video",
        "O canvas não deu faixa de vídeo para gravar.");
      if(!audioTracks.length)throw HandballClipExport.exportError("sem-faixa-audio",
        "O WebAudio não deu faixa de áudio para gravar.");
      audioTrack=true;
      stream=new MediaStream([...videoTracks,...audioTracks]);
    }else{
      const capture=video.captureStream||video.mozCaptureStream;
      stream=capture.call(video);
      audioTrack=stream.getAudioTracks().length>0;
      const frameTimer=setInterval(()=>{
        if(Math.abs(video.currentTime-lastFrameTime)>0.01){
          distinctFrameTimes++; lastFrameTime=video.currentTime; framesDrawn++;
        }
      },100);
      audioNodes.push({disconnect:()=>clearInterval(frameTimer)});
      if(!stream.getVideoTracks().length)
        throw HandballClipExport.exportError("sem-faixa-video",
          "A captura do vídeo não deu faixa de imagem para gravar.");
    }
    recorder=new MediaRecorder(stream,{mimeType:mime,
      videoBitsPerSecond:profile.videoBitsPerSecond,
      audioBitsPerSecond:profile.audioBitsPerSecond});
    if(segments.length>1&&typeof recorder.pause!=="function")
      throw HandballClipExport.exportError("recorder-erro",
        "Este Safari não pausa a gravação entre cortes; exporta os cortes individuais.");
    const chunks=[];
    let recorderError=null;
    recorder.ondataavailable=e=>{
      if(e.data&&e.data.size){chunks.push(e.data); chunkBytes+=e.data.size;}
    };
    recorder.onerror=e=>{recorderError=(e&&e.error)||
      new Error("MediaRecorder falhou durante a gravação.");};
    const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
    for(const segment of segments){
      if(aborted)break;
      video.pause();
      if(recorder.state==="recording")recorder.pause();
      await seekExportVideo(video,segment.startSeconds,options.signal);
      if(aborted)break;
      if(recorder.state==="inactive")recorder.start(1000); else recorder.resume();
      await video.play();
      await new Promise((resolve,reject)=>{
        const startedAt=Date.now();
        const limitMs=(segment.endSeconds-segment.startSeconds+30)*1000;
        const tick=setInterval(()=>{
          const doneInSegment=Math.min(segment.endSeconds-segment.startSeconds,
            Math.max(0,video.currentTime-segment.startSeconds));
          if(typeof options.onProgress==="function"&&totalSeconds)
            options.onProgress((elapsedBefore+doneInSegment)/totalSeconds);
          if(recorderError){
            clearInterval(tick);
            reject(HandballClipExport.exportError("recorder-erro",
              "MediaRecorder falhou: "+(recorderError.message||recorderError)));
          }else if(chunkBytes>HandballClipExport.EXPORT_LIMITS.blockBytes){
            clearInterval(tick);
            reject(HandballClipExport.exportError("memoria-excedida",
              "A gravação passou de 1,5 GB em memória e foi parada. Exporta menos cortes de cada vez."));
          }else if(aborted||video.ended||video.currentTime>=segment.endSeconds){
            clearInterval(tick);resolve();
          }else if(Date.now()-startedAt>limitMs){
            clearInterval(tick);
            reject(new Error("A gravação do corte parou de avançar no MP4 local."));
          }
        },120);
      });
      elapsedBefore+=Math.max(0,segment.endSeconds-segment.startSeconds);
      video.pause();
    }
    if(recorder.state!=="inactive")recorder.stop();
    await Promise.race([stopped,new Promise((resolve,reject)=>
      setTimeout(()=>reject(aborted
        ?new DOMException("Exportação cancelada.","AbortError")
        :HandballClipExport.exportError("recorder-erro",
          "MediaRecorder não fechou o ficheiro a tempo.")),aborted?1500:15000))]);
    if(aborted)throw new DOMException("Exportação cancelada.","AbortError");
    if(distinctFrameTimes<2)
      throw HandballClipExport.exportError("fonte-sem-imagem",
        "Os frames não avançaram durante a gravação (aba escondida ou MP4 parado). Mantém esta aba visível e tenta outra vez.");
    const blob=new Blob(chunks,{type:mime.split(";")[0]});
    if(!blob.size)throw HandballClipExport.exportError("verificacao-falhou",
      "A gravação MP4 ficou vazia. Confirma que o MP4 local toca neste Safari e tenta outra vez.");
    const verification=await verifyExportedBlob(blob,{
      durationSeconds:totalSeconds,width:profile.width,route,
      audioTrack,audioPeak},options.signal);
    verification.framesDrawn=framesDrawn;
    verification.distinctFrameTimes=distinctFrameTimes;
    if(!verification.ok)
      throw HandballClipExport.exportError("verificacao-falhou",
        "Ficheiro gravado não passou na verificação: "+
        verification.errors.join("; ")+". Não o dei como pronto.");
    return {blob,verification,route,profile};
  }finally{
    if(options.signal)options.signal.removeEventListener("abort",onAbort);
    if(drawTimer)clearInterval(drawTimer);
    if(rafId)cancelAnimationFrame(rafId);
    audioNodes.forEach(n=>{try{n.disconnect();}catch(e){}});
    try{video.pause();}catch(e){}
    if(stream)stream.getTracks().forEach(t=>{try{t.stop();}catch(e){}});
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
function setExportProgress(fraction,text){
  const box=$("clipExportProgressBox"),bar=$("clipExportProgress"),status=$("clipExportStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
}
async function exportClipsAction(g,mode,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("A exportação MP4 só se faz no Mac em Pós-jogo.");return;}
  if(clipExportState&&clipExportState.running){
    mostrarMensagem("Já há uma exportação a correr. Cancela ou espera que termine.");return;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O ficheiro nunca vai para a Drive.");return;}
  primeExportAudio();
  const caps=exportCapabilities();
  if(!caps.ok){
    mostrarMensagem("Exportação MP4 indisponível neste browser ("+
      caps.blockers.join("; ")+"). Não exporto WebM disfarçado de MP4; "+
      "os timestamps e o YouTube continuam a servir os cortes.");return;}
  const plan=currentExportPlan(g);
  const assessment=HandballClipExport.assessExportPlan(plan,mode);
  if(!assessment.ok){mostrarMensagem(assessment.blockers.join(" "));return;}
  if(assessment.warnings.length&&
      !(await confirmarNaApp(assessment.warnings.join(" ")+" Continuar?")))return;
  const controller=new AbortController();
  if(clipExportState&&clipExportState.results)
    clipExportState.results.forEach(r=>{try{URL.revokeObjectURL(r.url);}catch(e){}});
  clipExportState={gameId:g.id,running:true,controller,results:[]};
  rerender();
  try{
  const items=mode==="treino"
    ?[{durationSeconds:plan.totalDurationSeconds,fileName:plan.trainingFileName,
       clip:{id:"lista-treino"},segments:plan.items}]
    :plan.items;
  const queue=await HandballClipExport.runExportQueue(items,async(item,hooks)=>{
    const segments=mode==="treino"?item.segments:[item];
    const recorded=await recordClipSegments(g,segments,{
      signal:hooks.signal,
      onProgress:f=>hooks.onItemProgress(f)});
    const url=URL.createObjectURL(recorded.blob);
    clipExportState.results=[...clipExportState.results,
      {name:item.fileName,url,size:recorded.blob.size,
       route:recorded.route,verification:recorded.verification}];
    const resultsEl=$("clipExportResults");
    if(resultsEl)resultsEl.innerHTML=exportResultsHtml(g);
    return {fileName:item.fileName,size:recorded.blob.size,
      route:recorded.route,verification:recorded.verification};
  },{signal:controller.signal,onProgress:p=>{
    const pct=Math.round(p.fraction*100);
    const eta=Math.max(0,p.totalSeconds-p.doneSeconds);
    setExportProgress(p.fraction,
      (mode==="treino"?"Lista completa de treino":"Cortes individuais")+
      " · "+p.index+"/"+p.total+" ficheiro(s) · "+pct+"% · faltam cerca de "+
      fmtClock(eta)+" de gravação em tempo real");
  }});
  const record=HandballClipExport.buildExportRecord(plan,mode,queue,
    {route:caps.route});
  const prev=postgameMeta(g);
  writePostgameVideo(g,{exports:[...(prev.exports||[]),record]});
  save({touchGame:false});
  rerender();
  mostrarMensagem("Exportação "+record.status+": "+queue.summary.done+"/"+
    queue.summary.total+" ficheiro(s) pronto(s)"+
    (queue.failed.length?" · "+queue.failed.length+" falha(s): "+
      queue.failed.map(f=>f.error).join(" | "):"")+
    (queue.summary.stoppedReason?" · fila parada ("+
      queue.summary.stoppedReason+"), "+queue.summary.remaining+
      " corte(s) por tentar":"")+
    ". Descarrega os ficheiros acima e sincroniza para o iPad receber o registo e os timestamps.");
  }catch(error){
    mostrarMensagem("Exportação falhou: "+String(error&&error.message||error));
  }finally{
    if(clipExportState){clipExportState.running=false;clipExportState.controller=null;}
    rerender();
  }
}
function cancelClipExport(){
  if(clipExportState&&clipExportState.controller)clipExportState.controller.abort();
}
function bindExportSection(g,rerender){
  ["clipExportScope","clipExportCategory"].forEach(id=>{
    const el=$(id); if(el)el.onchange=()=>updateExportPlanSummary(g);
  });
  updateExportPlanSummary(g);
  const jsonBtn=$("clipTimestampsJsonBtn");
  if(jsonBtn)jsonBtn.onclick=()=>downloadTimestamps(g,"json");
  const csvBtn=$("clipTimestampsCsvBtn");
  if(csvBtn)csvBtn.onclick=()=>downloadTimestamps(g,"csv");
  if(deviceRole()!=="postgame")return;
  const individualBtn=$("clipExportIndividualBtn");
  if(individualBtn)individualBtn.onclick=()=>exportClipsAction(g,"individual",rerender);
  const trainingBtn=$("clipExportTrainingBtn");
  if(trainingBtn)trainingBtn.onclick=()=>exportClipsAction(g,"treino",rerender);
  const cancelBtn=$("clipExportCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    cancelClipExport();
    setExportProgress(0,"A cancelar… os ficheiros já prontos ficam para descarregar.");};
}

// Etapa 8: analise local do MP4 no Mac M3 Pro. Amostra frames/audio no
// proprio aparelho, detecta paragens/fronteiras/buzina candidata/
// alteracao na zona do marcador e propoe ajustes de inicio/fim. Nunca
// aplica sozinha, nunca faz upload e nunca chama API: aplicar e botao
// explicito e confirmados servem so para medir erro/correcções evitadas.
let localAnalysisState=null; // {gameId,running,controller,status}
function localAnalysisSettings(meta){
  return HandballPostgameSync.normalizeLocalAnalysis(meta&&meta.localAnalysis).settings;
}
function analysisPercent(value){
  return value==null?"—":String(Math.round(value*100)).replace(".",",")+"%";
}
function analysisDecimal(value){
  return value==null?"—":Number(value).toFixed(1).replace(".",",")+"s";
}
function localAnalysisMeasurementText(measurement){
  if(!measurement||!measurement.confirmed)
    return "Medição: ainda sem cortes confirmados analisados. Confirma alguns cortes na revisão e analisa com âmbito Activos ou Só confirmados.";
  return "Medição contra "+measurement.confirmed+" confirmado(s): erro médio total automático "+
    analysisDecimal(measurement.baselineMeanAbsTotal)+" → com sugestão "+
    analysisDecimal(measurement.suggestedMeanAbsTotal)+" (melhoria média "+
    analysisDecimal(measurement.meanImprovementSeconds)+"); dentro de ±"+
    measurement.toleranceSeconds+"s: "+measurement.baselineWithinTolerance+" → "+
    measurement.suggestedWithinTolerance+"; correcções evitadas "+
    measurement.correctionsAvoided+"; regressões "+measurement.regressions+
    "; melhorou "+measurement.improved+", piorou "+measurement.worsened+".";
}
function localAnalysisSuggestionRows(g,meta,canEdit){
  const clips=meta.clips||{};
  const order={proposta:0,medicao:1,aplicada:2,ignorada:3};
  const suggestions=Object.values((meta.localAnalysis&&meta.localAnalysis.suggestions)||{})
    .filter(s=>clips[s.clipId])
    .sort((a,b)=>(order[a.status]-order[b.status])||
      a.suggestedStartSeconds-b.suggestedStartSeconds);
  if(!suggestions.length)
    return '<p class="hint">Ainda sem sugestões de análise local. No Mac, selecciona o MP4 na aba Vídeo, gera cortes e carrega em Analisar MP4 local.</p>';
  const statusLabel={proposta:"Sugestão por aplicar",medicao:"Medição (confirmado)",
    aplicada:"Aplicada por ti",ignorada:"Ignorada por ti"};
  return suggestions.slice(0,120).map(suggestion=>{
    const clip=clips[suggestion.clipId];
    const stale=suggestion.status==="proposta"&&
      (Math.round(clip.startSeconds)!==suggestion.currentStartSeconds||
       Math.round(clip.endSeconds)!==suggestion.currentEndSeconds);
    const delta=(suggestion.deltaStartSeconds>0?"+":"")+suggestion.deltaStartSeconds+
      "s início · "+(suggestion.deltaEndSeconds>0?"+":"")+
      suggestion.deltaEndSeconds+"s fim";
    const evidence=(suggestion.evidence||[]).map(e=>
      `<i>${escHtml(e.kind)} ${fmtClock(e.second)} · ${escHtml(e.label)}</i>`).join("");
    const actions=canEdit?`<span class="localAnalysisActions">
      ${hasLocalVideo(g)?`<button type="button" data-analysis-preview="${suggestion.currentStartSeconds}">▶ Actual ${fmtClock(suggestion.currentStartSeconds)}</button>
      <button type="button" data-analysis-preview="${suggestion.suggestedStartSeconds}">▶ Sugestão ${fmtClock(suggestion.suggestedStartSeconds)}</button>`:""}
      ${stale?'<small class="warn">Sugestão obsoleta: a janela do corte mudou depois da análise. Analisa outra vez; aplicar está recusado para não apagar a correcção mais recente.</small>':""}
      ${suggestion.status==="proposta"&&clip.status==="proposto"&&!stale?
        `<button type="button" class="primary" data-analysis-apply="${escHtml(suggestion.clipId)}">Aplicar sugestão</button>
         <button type="button" data-analysis-ignore="${escHtml(suggestion.clipId)}">Ignorar</button>`:""}
      </span>`:"";
    return `<div class="localAnalysisRow">
      <span><b>${escHtml(clip.label)}</b>
      <span class="clipStatusBadge localAnalysisStatus-${escHtml(suggestion.status)}">${escHtml(statusLabel[suggestion.status]||suggestion.status)}</span>
      <small>actual ${fmtClock(suggestion.currentStartSeconds)}–${fmtClock(suggestion.currentEndSeconds)} → sugerido ${fmtClock(suggestion.suggestedStartSeconds)}–${fmtClock(suggestion.suggestedEndSeconds)} · ${delta} · confiança ${escHtml(suggestion.confidence)} (${analysisPercent(suggestion.score)})</small>
      <small>${escHtml(suggestion.reason)}</small>
      <span class="automaticClipTags">${evidence}</span>${actions}</span></div>`;
  }).join("")+(suggestions.length>120?
    '<p class="hint">A mostrar 120 sugestões; reduz o âmbito para rever o resto.</p>':"");
}
function localAnalysisSectionHtml(g,meta,canEdit){
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const settings=analysis.settings;
  const summary=HandballLocalAnalysis.localAnalysisSummary(analysis);
  const last=summary.lastRun;
  const running=!!(localAnalysisState&&localAnalysisState.running&&
    localAnalysisState.gameId===g.id);
  const roi=settings.scoreboardRoi||{x:0.78,y:0.04,width:0.2,height:0.12};
  const pct=v=>Math.round(v*100);
  const lastText=last?("Última análise no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · "+last.clipsAnalyzed+" corte(s) · "+
    last.samples+" amostra(s) · "+last.stoppages+" paragem(ns) · "+
    last.buzzerCandidates+" buzina(s) candidata(s) · "+
    last.scoreboardChanges+" alteração(ões) do marcador · "+
    last.suggestions+" sugestão(ões)"+
    (last.processingSeconds!=null?" · "+analysisDecimal(last.processingSeconds)+" de processamento":"")+"."):"";
  const warnings=last&&last.warnings&&last.warnings.length?
    '<p class="warn">'+escHtml(last.warnings.join(" "))+"</p>":"";
  return `<div class="videoCard localAnalysisCard"><h4>Análise local MP4 — movimento, áudio e marcador</h4>
  <p class="hint">${canEdit?
    "Analisa o MP4 seleccionado neste Mac, sem upload e sem API: movimento por zonas, paragens, áudio/buzina candidata e, se definires a zona, alteração do marcador. Propõe ajustes de início/fim; <b>nunca aplica sozinha</b>. Cortes confirmados servem só para medir erro e correcções evitadas."
    :"A análise local faz-se no Mac a partir do MP4. Aqui no iPad vês o resumo, a medição e as sugestões sincronizadas como metadados; frames, áudio e MP4 não vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${summary.proposed}</b><small>sugestões por aplicar</small></span>
    <span><b>${summary.applied}</b><small>aplicadas por ti</small></span>
    <span><b>${last?last.stoppages+" / "+last.buzzerCandidates:"—"}</b><small>paragens / buzinas candidatas</small></span>
    <span><b>${summary.measurement&&summary.measurement.confirmed?summary.measurement.correctionsAvoided+" evitadas":"—"}</b><small>correcções evitadas (medição)</small></span>
  </div>
  <p class="hint" id="localAnalysisMeasurement">${escHtml(localAnalysisMeasurementText(summary.measurement))}</p>
  ${warnings}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Âmbito<select id="localAnalysisScope">${HandballLocalAnalysis.LOCAL_ANALYSIS_SCOPES.map(scope=>
      `<option value="${scope.key}"${scope.key===settings.scope?" selected":""}>${escHtml(scope.label)}</option>`).join("")}</select></label>
    <label>Amostragem<select id="localAnalysisInterval">
      ${[0.5,1,2].map(v=>`<option value="${v}"${v===settings.sampleIntervalSeconds?" selected":""}>${String(v).replace(".",",")}s</option>`).join("")}
    </select></label>
    <label>Raio de procura (s)<input id="localAnalysisRadius" type="number" min="4" max="30" step="1" value="${settings.searchRadiusSeconds}"></label>
    <label class="localAnalysisToggle"><input id="localAnalysisMotion" type="checkbox" ${settings.useMotion?"checked":""}> Movimento/paragens</label>
    <label class="localAnalysisToggle"><input id="localAnalysisAudio" type="checkbox" ${settings.useAudio?"checked":""}> Áudio/buzina</label>
    <label class="localAnalysisToggle"><input id="localAnalysisScoreboard" type="checkbox" ${settings.useScoreboard?"checked":""}> Marcador opcional</label>
  </div>
  <div class="localAnalysisRoi">
    <span>Zona do marcador (% do enquadramento, sem leitura de dígitos)</span>
    <label>x<input id="localAnalysisRoiX" type="number" min="0" max="97" value="${pct(roi.x)}"></label>
    <label>y<input id="localAnalysisRoiY" type="number" min="0" max="97" value="${pct(roi.y)}"></label>
    <label>largura<input id="localAnalysisRoiW" type="number" min="3" max="100" value="${pct(roi.width)}"></label>
    <label>altura<input id="localAnalysisRoiH" type="number" min="3" max="100" value="${pct(roi.height)}"></label>
  </div>
  <p class="hint" id="localAnalysisSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para analisar localmente."
    :"Selecciona o MP4 local na aba Vídeo nesta sessão. A referência sincronizada não chega e o YouTube não dá frames/áudio à app."}</p>
  <p class="row"><button id="localAnalysisRunBtn" class="primary" style="flex:1;padding:14px" ${running?"disabled":""}>Analisar MP4 local</button>
  <button id="localAnalysisCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar análise</button>
  <button id="localAnalysisApplyHighBtn" style="flex:1;padding:12px" ${running||!summary.proposed?"disabled":""}>Aplicar sugestões de confiança alta</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="localAnalysisProgressBox">
    <progress id="localAnalysisProgress" max="1" value="0"></progress>
    <span id="localAnalysisStatus" class="hint">${escHtml(localAnalysisState&&localAnalysisState.gameId===g.id?localAnalysisState.status||"A analisar…":"A analisar…")}</span>
  </div>`:""}
  <div id="localAnalysisSuggestions">${localAnalysisSuggestionRows(g,meta,canEdit)}</div>
  <p class="hint">Limites frios: câmara a seguir a bola com pan/zoom pode criar movimento global; apito e gritos podem imitar buzina; marcador só detecta alteração na zona, não lê o resultado. Precisão real só se prova com o teu vídeo completo e cortes confirmados.</p>
  </div>`;
}
function readLocalAnalysisSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  const checked=id=>{const el=$(id);return !!(el&&el.checked);};
  const roi={
    x:Number(value("localAnalysisRoiX"))/100,
    y:Number(value("localAnalysisRoiY"))/100,
    width:Number(value("localAnalysisRoiW"))/100,
    height:Number(value("localAnalysisRoiH"))/100
  };
  return HandballPostgameSync.normalizeLocalAnalysisSettings({
    scope:value("localAnalysisScope")||"ativos",
    sampleIntervalSeconds:Number(value("localAnalysisInterval"))||1,
    searchRadiusSeconds:Number(value("localAnalysisRadius"))||12,
    useMotion:checked("localAnalysisMotion"),
    useAudio:checked("localAnalysisAudio"),
    useScoreboard:checked("localAnalysisScoreboard"),
    scoreboardRoi:roi,
    updatedAt:new Date().toISOString()
  });
}
function setLocalAnalysisProgress(fraction,text){
  const box=$("localAnalysisProgressBox"),bar=$("localAnalysisProgress"),
    status=$("localAnalysisStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(localAnalysisState)localAnalysisState.status=text;
}
function waitVideoEvent(video,name,timeoutMs,signal){
  return new Promise((resolve,reject)=>{
    let timer=null;
    const cleanup=()=>{
      if(timer)clearTimeout(timer);
      video.removeEventListener(name,onEvent);
      video.removeEventListener("error",onError);
      if(signal)signal.removeEventListener("abort",onAbort);
    };
    const onEvent=()=>{cleanup();resolve();};
    const onError=()=>{cleanup();reject(new Error("O MP4 local não respondeu ("+name+")."));};
    const onAbort=()=>{cleanup();reject(new DOMException("Análise cancelada.","AbortError"));};
    timer=setTimeout(()=>{cleanup();reject(new Error("O MP4 local demorou demasiado ("+name+")."));},
      timeoutMs||8000);
    video.addEventListener(name,onEvent,{once:true});
    video.addEventListener("error",onError,{once:true});
    if(signal){
      if(signal.aborted){onAbort();return;}
      signal.addEventListener("abort",onAbort,{once:true});
    }
  });
}
async function sampleLocalMp4Frames(g,plan,settings,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  canvas.width=96; canvas.height=54;
  const context=canvas.getContext&&canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw new Error("Este Safari não deu canvas para amostrar frames do MP4 local.");
  const samples=[];
  let failed=0,previous=null,previousSecond=null,previousRoi=null;
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    assertLocalMp4Identity(g,duration);
    const times=plan.sampleTimes.filter(t=>duration===null||t<=duration);
    for(let index=0;index<times.length;index++){
      if(hooks.signal&&hooks.signal.aborted)
        throw new DOMException("Análise cancelada.","AbortError");
      const second=times[index];
      try{
        video.currentTime=Math.max(0,second);
        await waitVideoEvent(video,"seeked",8000,hooks.signal);
        if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
          throw new Error("seek nao verificado");
        context.drawImage(video,0,0,canvas.width,canvas.height);
        const image=context.getImageData(0,0,canvas.width,canvas.height).data;
        const gray=new Float32Array(canvas.width*canvas.height);
        let brightness=0;
        for(let i=0,p=0;i<image.length;i+=4,p++){
          const value=(image[i]*0.299+image[i+1]*0.587+image[i+2]*0.114)/255;
          gray[p]=value; brightness+=value;
        }
        brightness/=gray.length;
        let motion=null,cameraMotion=null,scoreboard=null;
        const contiguous=previous&&previousSecond!==null&&
          second-previousSecond<=Math.max(2.5,
            (plan.effectiveSampleIntervalSeconds||settings.sampleIntervalSeconds)*2.5);
        if(contiguous){
          let total=0;
          const zones=new Array(9).fill(0),zoneCounts=new Array(9).fill(0);
          for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
            const p=y*canvas.width+x;
            const diff=Math.abs(gray[p]-previous[p]);
            total+=diff;
            const zone=Math.min(2,Math.floor(y/(canvas.height/3)))*3+
              Math.min(2,Math.floor(x/(canvas.width/3)));
            zones[zone]+=diff; zoneCounts[zone]++;
          }
          motion=total/gray.length;
          const zoneMeans=zones.map((v,i)=>v/Math.max(1,zoneCounts[i]))
            .sort((a,b)=>a-b);
          const medianZone=zoneMeans[4]||0,maxZone=zoneMeans[8]||0;
          cameraMotion=maxZone>0?Math.min(1,medianZone/maxZone):0;
          if(settings.useScoreboard&&settings.scoreboardRoi&&previousRoi){
            const roi=settings.scoreboardRoi;
            const x0=Math.floor(roi.x*canvas.width),y0=Math.floor(roi.y*canvas.height);
            const x1=Math.min(canvas.width,Math.ceil((roi.x+roi.width)*canvas.width));
            const y1=Math.min(canvas.height,Math.ceil((roi.y+roi.height)*canvas.height));
            let roiTotal=0,roiCount=0;
            for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
              const p=y*canvas.width+x;
              roiTotal+=Math.abs(gray[p]-previousRoi[p]); roiCount++;
            }
            scoreboard=roiCount?roiTotal/roiCount:null;
          }
        }
        samples.push({t:second,
          motion:settings.useMotion?motion:null,
          cameraMotion:settings.useMotion?cameraMotion:null,
          brightness,
          scoreboard:settings.useScoreboard?scoreboard:null});
        previous=gray; previousSecond=second;
        previousRoi=settings.useScoreboard?gray:null;
      }catch(error){
        if(error&&error.name==="AbortError")throw error;
        failed++;
        previous=null; previousSecond=null; previousRoi=null;
      }
      if(index%10===0||index===times.length-1){
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(times.length?(index+1)/times.length:1,index+1,times.length);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {samples,failed,durationSeconds:duration};
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
// Audio SO nas janelas dos cortes (prioridade 7): nunca descodificar o
// MP4 inteiro. Captura PCM via WebAudio enquanto o video local toca cada
// janela fundida; cancelar pausa o video e desliga a captura de imediato.
async function sampleLocalMp4Audio(g,plan,settings,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry||!entry.file)return {samples:[],warning:"Sem ficheiro MP4 nesta sessão para áudio.",windows:0,windowSeconds:0};
  const windows=(plan&&plan.audioWindows)||[];
  const windowSeconds=windows.reduce((n,w)=>n+(w.endSecond-w.startSecond),0);
  if(!windows.length)
    return {samples:[],warning:"Sem janelas de cortes para áudio.",windows:0,windowSeconds:0};
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)
    return {samples:[],warning:"Este Safari não dá WebAudio para capturar o áudio das janelas. Buzina fica por avaliar; movimento continua.",windows:windows.length,windowSeconds};
  const video=document.createElement("video");
  video.src=entry.url; video.playsInline=true; video.preload="auto";
  let context=null,source=null,processor=null,gain=null;
  const abortError=()=>new DOMException("Análise cancelada.","AbortError");
  try{
    if(hooks.signal&&hooks.signal.aborted)throw abortError();
    context=new AudioCtor();
    if(context.state==="suspended"&&typeof context.resume==="function")
      await context.resume();
    if(typeof context.createMediaElementSource!=="function"||
       typeof context.createScriptProcessor!=="function")
      return {samples:[],warning:"Este Safari não permite capturar o áudio do MP4 por janelas. Buzina fica por avaliar; movimento continua.",windows:windows.length,windowSeconds};
    source=context.createMediaElementSource(video);
    processor=context.createScriptProcessor(4096,2,1);
    gain=context.createGain(); gain.gain.value=0;
    source.connect(processor); processor.connect(gain); gain.connect(context.destination);
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    assertLocalMp4Identity(g,Number.isFinite(video.duration)?video.duration:null);
    const samples=[];
    for(let index=0;index<windows.length;index++){
      const windowRange=windows[index];
      if(hooks.signal&&hooks.signal.aborted)throw abortError();
      const chunks=[]; let chunkStart=null;
      processor.onaudioprocess=event=>{
        if(video.paused)return;
        const input=event.inputBuffer;
        const channels=input.numberOfChannels||1;
        const length=input.length;
        const mono=new Float32Array(length);
        for(let channel=0;channel<channels;channel++){
          const data=input.getChannelData(channel);
          for(let i=0;i<length;i++)mono[i]+=data[i]/channels;
        }
        if(chunkStart===null)
          chunkStart=Math.max(windowRange.startSecond,
            video.currentTime-length/context.sampleRate);
        chunks.push(mono);
      };
      video.currentTime=windowRange.startSecond;
      await waitVideoEvent(video,"seeked",8000,hooks.signal);
      await video.play();
      await new Promise((resolve,reject)=>{
        const startedAt=Date.now();
        const limitMs=(windowRange.endSecond-windowRange.startSecond+30)*1000;
        const timer=setInterval(()=>{
          if(hooks.signal&&hooks.signal.aborted){cleanup();reject(abortError());}
          else if(video.ended||video.currentTime>=windowRange.endSecond){
            cleanup();resolve();}
          else if(Date.now()-startedAt>limitMs){
            cleanup();reject(new Error("Áudio da janela parou de avançar (stall)."));}
        },100);
        const cleanup=()=>{clearInterval(timer);
          if(hooks.signal)hooks.signal.removeEventListener("abort",onAbort);};
        const onAbort=()=>{cleanup();reject(abortError());};
        if(hooks.signal)hooks.signal.addEventListener("abort",onAbort,{once:true});
      });
      video.pause();
      processor.onaudioprocess=null;
      const total=chunks.reduce((n,c)=>n+c.length,0);
      if(total&&chunkStart!==null){
        const pcm=new Float32Array(total); let offset=0;
        chunks.forEach(chunk=>{pcm.set(chunk,offset);offset+=chunk.length;});
        samples.push(...HandballLocalAnalysis.audioFrameFeatures(
          pcm,context.sampleRate,{hopSeconds:0.25,startSecond:chunkStart}));
      }
      if(typeof hooks.onProgress==="function")
        hooks.onProgress((index+1)/windows.length,index+1,windows.length);
    }
    return {samples,warning:"",windows:windows.length,windowSeconds};
  }catch(error){
    if(error&&error.name==="AbortError")throw error;
    return {samples:[],warning:"Áudio das janelas não capturado neste Safari ("+
      String(error&&error.message||error)+"). Buzina fica por avaliar; movimento continua.",
      windows:windows.length,windowSeconds};
  }finally{
    try{video.pause();}catch(e){}
    if(processor){processor.onaudioprocess=null;
      try{processor.disconnect();}catch(e){}}
    if(source)try{source.disconnect();}catch(e){}
    if(gain)try{gain.disconnect();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
    if(context&&typeof context.close==="function")try{await context.close();}catch(e){}
  }
}
async function analyzeLocalMp4ForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("A análise local do MP4 só se faz no Mac em Pós-jogo.");return null;}
  if(localAnalysisState&&localAnalysisState.running){
    mostrarMensagem("Já há uma análise local a correr. Cancela ou espera que termine.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames/áudio à app e o vídeo nunca vai para a Drive.");return null;}
  const settings=readLocalAnalysisSettings();
  if(!settings.useMotion&&!settings.useAudio&&!settings.useScoreboard){
    mostrarMensagem("Activa pelo menos movimento, áudio ou marcador para analisar.");return null;}
  if(settings.useScoreboard&&!settings.scoreboardRoi){
    mostrarMensagem("Zona do marcador inválida. Usa percentagens dentro do enquadramento, por exemplo x 78, y 4, largura 20, altura 12.");return null;}
  const metaBefore=postgameMeta(g);
  const plan=HandballLocalAnalysis.buildAnalysisPlan(metaBefore.clips||{},{
    ...settings,
    durationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds});
  if(!plan.clips.length){
    mostrarMensagem(plan.warnings.join(" ")||"Sem cortes neste âmbito para analisar.");return null;}
  if(settings.useAudio&&plan.audioWindowSeconds>900&&
      !(await confirmarNaApp("Áudio dos cortes soma "+Math.round(plan.audioWindowSeconds/60)+
        " min em tempo real. Continuar?")))
    return null;
  const previousAnalysis=HandballPostgameSync.normalizeLocalAnalysis(metaBefore.localAnalysis);
  writePostgameVideo(g,{localAnalysis:{...previousAnalysis,settings,
    updatedAt:new Date().toISOString()}});
  save({touchGame:false});
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const startedMs=Date.now();
  const runId="analise-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  localAnalysisState={gameId:g.id,running:true,controller,
    status:"A amostrar frames do MP4 local…"};
  rerender();
  try{
    setLocalAnalysisProgress(0.02,"A amostrar "+plan.estimatedSamples+
      " frame(s) em "+plan.clips.length+" corte(s), só neste Mac…");
    const frames=await sampleLocalMp4Frames(g,plan,settings,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setLocalAnalysisProgress(
        0.02+fraction*0.68,"Frames locais "+done+"/"+total+
        " · movimento/paragens"+(settings.useScoreboard?" + marcador":"")+"…")});
    let audio={samples:[],warning:"",windows:0,windowSeconds:0};
    if(settings.useAudio){
      setLocalAnalysisProgress(0.74,"A capturar áudio só nas "+
        plan.audioWindows.length+" janela(s) dos cortes ("+
        plan.audioWindowSeconds+"s) para buzina candidata…");
      audio=await sampleLocalMp4Audio(g,plan,settings,{
        signal:controller.signal,
        onProgress:(fraction,done,total)=>setLocalAnalysisProgress(
          0.74+fraction*0.14,"Áudio das janelas "+done+"/"+total+"…")});
    }
    const coverage=HandballLocalAnalysis.analysisCoverage(plan,
      [...frames.samples,...audio.samples],{settings});
    setLocalAnalysisProgress(0.9,"A cruzar sinais com os cortes registados…");
    const events=HandballLocalAnalysis.detectSignalEvents(
      [...frames.samples,...audio.samples],settings);
    const meta=postgameMeta(g);
    const suggested=HandballLocalAnalysis.suggestClipWindows(
      meta.clips||{},events,{...settings,runId,now:new Date().toISOString(),
        analyzedClipIds:coverage.analyzedClipIds});
    const measurement=HandballLocalAnalysis.measureSuggestions(
      meta.clips||{},suggested.evaluations,{toleranceSeconds:1});
    const warnings=[...plan.warnings,...events.warnings];
    if(audio.warning)warnings.push(audio.warning);
    if(coverage.skippedClipIds.length)warnings.push(
      coverage.skippedClipIds.length+" corte(s) sem amostras suficientes "+
      "ficaram por analisar e fora da medição (sem tempo inventado).");
    if(measurement.excludedProvenance)warnings.push(
      measurement.excludedProvenance+" confirmado(s) vindos de sugestão "+
      "automática aplicada ficaram fora da medição (referência não independente).");
    if(frames.failed)warnings.push(frames.failed+
      " amostra(s) de frame falharam no MP4 local e ficaram fora, sem tempo inventado.");
    if(!measurement.confirmed)
      warnings.push("Sem confirmados neste âmbito: sugestões ainda sem medição de precisão.");
    const finishedAt=new Date().toISOString();
    const run=HandballPostgameSync.normalizeLocalAnalysisRun({
      id:runId,
      status:frames.failed||audio.warning?"parcial":"concluido",
      scope:settings.scope,
      clipsAnalyzed:suggested.clipsAnalyzed,
      clipsSkipped:coverage.skippedClipIds.length,
      audioWindows:audio.windows||0,
      audioWindowSeconds:audio.windowSeconds||0,
      samples:events.samples,
      motionSamples:events.motionSamples,
      audioSamples:events.audioSamples,
      scoreboardSamples:events.scoreboardSamples,
      failedSamples:frames.failed,
      stoppages:events.stoppages.length,
      motionBoundaries:events.motionStarts.length+events.motionEnds.length,
      buzzerCandidates:events.buzzerCandidates.length,
      scoreboardChanges:events.scoreboardChanges.length,
      suggestions:Object.keys(suggested.suggestions).length,
      processingSeconds:Math.round((Date.now()-startedMs)/100)/10,
      measurement,evaluations:suggested.evaluations,
      warnings,startedAt,finishedAt,updatedAt:finishedAt,
      deviceRole:"postgame"
    });
    const previous=HandballPostgameSync.normalizeLocalAnalysis(
      postgameMeta(g).localAnalysis);
    const mergedSuggestions={...previous.suggestions};
    suggested.evaluations.forEach(evaluation=>{
      const old=mergedSuggestions[evaluation.clipId];
      if(old&&(old.status==="ignorada"||old.status==="aplicada"))return;
      if(suggested.suggestions[evaluation.clipId])
        mergedSuggestions[evaluation.clipId]=suggested.suggestions[evaluation.clipId];
      else delete mergedSuggestions[evaluation.clipId];
    });
    writePostgameVideo(g,{localAnalysis:{
      settings,
      runs:[...previous.runs,run],
      suggestions:mergedSuggestions,
      updatedAt:finishedAt
    }});
    save({touchGame:false});
    localAnalysisState={gameId:g.id,running:false,controller:null,
      status:"Análise local concluída."};
    rerender();
    mostrarMensagem("Análise local "+run.status+": "+run.clipsAnalyzed+
      " corte(s), "+run.suggestions+" sugestão(ões), "+run.stoppages+
      " paragem(ns), "+run.buzzerCandidates+" buzina(s) candidata(s). "+
      localAnalysisMeasurementText(measurement)+
      " Nada foi aplicado sozinho; revê e aplica só o que confirmares.");
    return {run,events,suggested,measurement};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    localAnalysisState={gameId:g.id,running:false,controller:null,
      status:cancelled?"Análise cancelada sem guardar sugestões.":"Análise falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "Análise local cancelada. Não guardei sugestões parciais nem alterei cortes.":
      "Análise local falhou: "+String(error&&error.message||error)+
      " Cortes intactos; confirma que o MP4 toca neste Safari.");
    return null;
  }
}
function applyLocalAnalysisForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const result=HandballLocalAnalysis.applyLocalAnalysisSuggestions(
    meta.clips||{},analysis.suggestions,ids||[]);
  if(result.applied.length){
    writeClipReview(g,result.clips);
    writePostgameVideo(g,{localAnalysis:{...analysis,
      suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  }
  return result;
}
function ignoreLocalAnalysisForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const result=HandballLocalAnalysis.ignoreLocalAnalysisSuggestions(
    analysis.suggestions,ids||[]);
  if(result.ignored)writePostgameVideo(g,{localAnalysis:{...analysis,
    suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  return result;
}
function bindLocalAnalysisSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("localAnalysisRunBtn");
  if(runBtn)runBtn.onclick=()=>analyzeLocalMp4ForGame(g,rerender);
  const cancelBtn=$("localAnalysisCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(localAnalysisState&&localAnalysisState.controller)
      localAnalysisState.controller.abort();
    setLocalAnalysisProgress(0,"A cancelar análise local…");};
  const highBtn=$("localAnalysisApplyHighBtn");
  if(highBtn)highBtn.onclick=async()=>{
    const meta=postgameMeta(g);
    const ids=Object.values((meta.localAnalysis&&meta.localAnalysis.suggestions)||{})
      .filter(s=>s.status==="proposta"&&s.confidence==="alta"&&
        meta.clips[s.clipId]&&meta.clips[s.clipId].status==="proposto"&&
        Math.round(meta.clips[s.clipId].startSeconds)===s.currentStartSeconds&&
        Math.round(meta.clips[s.clipId].endSeconds)===s.currentEndSeconds)
      .map(s=>s.clipId);
    if(!ids.length){
      mostrarMensagem("Sem sugestões de confiança alta por aplicar.");return;}
    if(!(await confirmarNaApp("Aplicar "+ids.length+
      " sugestão(ões) de confiança alta? Cada corte fica confirmado com a janela sugerida; os restantes não mudam.")))return;
    const result=applyLocalAnalysisForGame(g,ids);
    if(!result||!result.applied.length){
      mostrarMensagem("Nenhuma sugestão aplicada.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem(result.applied.length+
      " sugestão(ões) aplicada(s) e corte(s) confirmado(s). Sincroniza para o iPad ver os timestamps.");};
  document.querySelectorAll("[data-analysis-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.analysisPreview));});
  document.querySelectorAll("[data-analysis-apply]").forEach(btn=>{
    btn.onclick=()=>{
      const result=applyLocalAnalysisForGame(g,[btn.dataset.analysisApply]);
      if(!result||!result.applied.length){
        mostrarMensagem(result&&result.skippedReasons&&
          result.skippedReasons[btn.dataset.analysisApply]==="obsoleta"?
          "Sugestão obsoleta recusada: a janela do corte mudou depois da análise. Analisa outra vez.":
          "Sugestão já não está aplicável. Analisa outra vez ou corrige na revisão.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão aplicada e corte confirmado. Sincroniza para o iPad ver o timestamp.");};});
  document.querySelectorAll("[data-analysis-ignore]").forEach(btn=>{
    btn.onclick=()=>{
      const result=ignoreLocalAnalysisForGame(g,[btn.dataset.analysisIgnore]);
      if(!result||!result.ignored)return;
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão ignorada. O corte não mudou.");};});
}


// Etapa 9: POC Nvidia OPCIONAL no Mac. Frames seleccionados do MP4
// local so saem do Mac com consentimento explicito por execucao
// (checkbox + confirmacao com contagens exactas). Chave mascarada so
// neste aparelho, nunca sincroniza. Sem chave/consentimento ou com
// erro, o nucleo local continua. Sugestoes so aplicam por botao.
let nvidiaPocState=null; // {gameId,running,controller,status}
function nvidiaKeyConfigured(){
  if(ctx.nvidiaBridgeMode)return true;
  return !!(ctx.driveConfig&&String(ctx.driveConfig.nvidiaLocalPair||"").trim());
}
function nvidiaSuggestionRows(g,meta,canEdit){
  const clips=meta.clips||{};
  const order={proposta:0,medicao:1,aplicada:2,ignorada:3};
  const suggestions=Object.values((meta.nvidiaPoc&&meta.nvidiaPoc.suggestions)||{})
    .filter(s=>clips[s.clipId])
    .sort((a,b)=>(order[a.status]-order[b.status])||
      a.suggestedStartSeconds-b.suggestedStartSeconds);
  if(!suggestions.length)
    return '<p class="hint">Ainda sem sugestões Nvidia. O POC é opcional: o núcleo local das etapas 3–8 não precisa de chave nem de enviar frames.</p>';
  const statusLabel={proposta:"Sugestão Nvidia por aplicar",
    medicao:"Medição Nvidia (confirmado)",aplicada:"Aplicada por ti",
    ignorada:"Ignorada por ti"};
  return suggestions.slice(0,60).map(suggestion=>{
    const clip=clips[suggestion.clipId];
    const obsolete=suggestion.status==="proposta"&&
      (Math.round(clip.startSeconds)!==suggestion.currentStartSeconds||
       Math.round(clip.endSeconds)!==suggestion.currentEndSeconds);
    const actions=canEdit?`<span class="localAnalysisActions">
      ${hasLocalVideo(g)?`<button type="button" data-nvidia-preview="${suggestion.currentStartSeconds}">▶ Actual ${fmtClock(suggestion.currentStartSeconds)}</button>
      <button type="button" data-nvidia-preview="${suggestion.suggestedStartSeconds}">▶ Sugestão ${fmtClock(suggestion.suggestedStartSeconds)}</button>`:""}
      ${suggestion.status==="proposta"&&clip.status==="proposto"&&!obsolete?
        `<button type="button" class="primary" data-nvidia-apply="${escHtml(suggestion.clipId)}">Aplicar sugestão Nvidia</button>`:""}
      ${suggestion.status==="proposta"?
         `<button type="button" data-nvidia-ignore="${escHtml(suggestion.clipId)}">Ignorar</button>`:""}
      </span>`:"";
    return `<div class="localAnalysisRow">
      <span><b>${escHtml(clip.label)}</b>
      <span class="clipStatusBadge localAnalysisStatus-${escHtml(suggestion.status)}">${escHtml(statusLabel[suggestion.status]||suggestion.status)}</span>
      <small>actual ${fmtClock(suggestion.currentStartSeconds)}–${fmtClock(suggestion.currentEndSeconds)} → sugerido ${fmtClock(suggestion.suggestedStartSeconds)}–${fmtClock(suggestion.suggestedEndSeconds)} · confiança ${escHtml(suggestion.confidence)} (${analysisPercent(suggestion.score)})</small>
      <small>${escHtml(suggestion.reason)}</small>
      ${obsolete?'<small><b>Sugestão obsoleta recusada:</b> a janela do corte mudou depois do POC. Corre o POC outra vez; aplicar por cima apagaria a correcção mais recente.</small>':""}
      ${suggestion.status==="aplicada"?'<small>Proveniência Nvidia: esta janela não alimenta padrões de margem nem conta como referência independente na medição.</small>':""}
      ${actions}</span></div>`;
  }).join("");
}
function nvidiaPocSectionHtml(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const settings=poc.settings;
  const summary=HandballNvidiaPoc.nvidiaPocSummary(poc);
  const last=summary.lastRun;
  const running=!!(nvidiaPocState&&nvidiaPocState.running&&
    nvidiaPocState.gameId===g.id);
  const plan=HandballNvidiaPoc.buildNvidiaPlan(meta.clips||{},settings);
  const lastText=last?("Último POC no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · modelo "+escHtml(last.model||"—")+
    " · "+last.requests+" pedido(s) · "+last.framesSent+" frame(s) enviados ("+
    Math.round((last.bytesSent||0)/1024)+" KB) · "+last.totalTokens+
    " token(s)"+(last.estimatedCostEur!=null?
      " · custo estimado "+String(last.estimatedCostEur).replace(".",",")+" €":
      " · custo € por definir (sem preço por tokens)")+
    (last.totalProcessingSeconds!=null?
      " · tempo total "+analysisDecimal(last.totalProcessingSeconds)+
      " (extracção "+analysisDecimal(last.extractionSeconds)+
      " + API "+analysisDecimal(last.apiSeconds)+")":
      last.processingSeconds!=null?
      " · "+analysisDecimal(last.processingSeconds)+
      " (execução antiga sem tempo total com extracção)":"")+"."):"";
  const compareText=last?
    "Comparação com o método local no mesmo conjunto — "+
    (last.comparableConfirmed||0)+" confirmado(s) comparável(is), mínimo "+
    (last.minimumConfirmed||HandballNvidiaPoc.NVIDIA_MIN_COMPARABLE_CONFIRMED)+
    (last.sampleSufficient?" (amostra suficiente)":" (amostra insuficiente, sem veredicto de ganho/perda)")+
    " — Nvidia: "+
    escHtml(localAnalysisMeasurementText(last.measurement))+
    (last.localMeasurement&&last.localMeasurement.confirmed?
      " Local: "+escHtml(localAnalysisMeasurementText(last.localMeasurement)):
      " Local: sem medição no mesmo conjunto.")+
    (last.totalProcessingSeconds!=null&&last.localProcessingSeconds!=null?
      " Tempo total Nvidia "+analysisDecimal(last.totalProcessingSeconds)+
      " vs local "+analysisDecimal(last.localProcessingSeconds)+".":"")+
    (last.verdict?" Veredicto: "+escHtml(last.verdict):""):"";
  return `<div class="videoCard localAnalysisCard" id="nvidiaPocCard"><h4>POC Nvidia opcional — frames seleccionados</h4>
  <p class="hint">${canEdit?
    "Opcional e desligado sem chave: envia só frames JPEG seleccionados do MP4 deste Mac para a Nvidia, <b>apenas com o teu consentimento explícito em cada execução</b>, sem nomes nem vídeo inteiro. A chave fica só na memória do ajudante local deste Mac e nunca entra na app nem sincroniza. As respostas são sugestões; <b>nunca aplica sozinha</b>."
    :"O POC Nvidia faz-se só no Mac, com consentimento por execução. Aqui vês resumo e sugestões sincronizadas como metadados; chave e frames nunca vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${canEdit?(nvidiaKeyConfigured()?"Configurada":"Por configurar"):"Só no Mac"}</b><small>ajudante local emparelhado</small></span>
    <span><b>${summary.proposed}</b><small>sugestões Nvidia por aplicar</small></span>
    <span><b>${last?last.framesSent+" frames":"—"}</b><small>enviados no último POC</small></span>
    <span><b>${last&&last.measurement&&last.measurement.confirmed?last.measurement.correctionsAvoided+" evitadas":"—"}</b><small>correcções evitadas (medição)</small></span>
  </div>
  ${compareText?'<p class="hint" id="nvidiaCompare">'+compareText+"</p>":""}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Modelo de visão Nvidia<input id="nvidiaModel" type="text" value="${escHtml(settings.model)}" autocapitalize="none" spellcheck="false"></label>
    <label>Cortes no POC (máx. ${HandballNvidiaPoc.NVIDIA_LIMITS.maxClips})<input id="nvidiaMaxClips" type="number" min="1" max="${HandballNvidiaPoc.NVIDIA_LIMITS.maxClips}" step="1" value="${settings.maxClips}"></label>
    <label>Preço € / milhão de tokens (opcional)<input id="nvidiaPrice" type="number" min="0" step="0.01" value="${settings.pricePerMillionTokensEur==null?"":settings.pricePerMillionTokensEur}" placeholder="sem preço = sem € inventado"></label>
  </div>
  <p class="hint" id="nvidiaPlanStatus">Plano actual: ${plan.items.length} corte(s) (${plan.confirmedIndependent} confirmado(s) independente(s) para medição, mínimo ${plan.minimumConfirmed}; ${plan.proposed} proposto(s)), até ${plan.estimatedFrames} frame(s) JPEG de ${HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth}px, ${plan.estimatedRequests} pedido(s). Limites duros: ${HandballNvidiaPoc.NVIDIA_LIMITS.maxFrames} frames e ${Math.round(HandballNvidiaPoc.NVIDIA_LIMITS.maxTotalBytes/1048576)} MB por execução. ${escHtml(plan.warnings.join(" "))}</p>
  <p class="hint">${nvidiaKeyConfigured()?
    "Ajudante local emparelhado nas Definições. Mantém a janela dele aberta."
    :"Sem ajudante local emparelhado: corre-o em Mais → Definições → API Nvidia e mete o código. Sem isso, este POC fica desligado e o núcleo local continua."}</p>
  <label class="videoConfirm"><input id="nvidiaConsent" type="checkbox"> Consinto enviar os frames seleccionados deste MP4 para a Nvidia nesta execução. Sei que saem do Mac para um serviço externo, sem nomes nem vídeo inteiro, mas com atletas visíveis e <b>podem incluir menores</b>; só consinto se tiver autorização para isso. Nos termos de teste a Nvidia pode recolher conteúdo enviado/gerado para melhorar produtos/modelos; dados pessoais não devem ser enviados salvo permissão expressa. Não consinto frames com menores ou atletas identificáveis sem base e autorização claras.</label>
  <p class="row"><button id="nvidiaRunBtn" class="primary" style="flex:1;padding:14px" ${running?"disabled":""}>Correr POC Nvidia com consentimento</button>
  <button id="nvidiaCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar POC</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="nvidiaProgressBox">
    <progress id="nvidiaProgress" max="1" value="0"></progress>
    <span id="nvidiaStatus" class="hint">${escHtml(nvidiaPocState&&nvidiaPocState.gameId===g.id?nvidiaPocState.status||"A correr POC…":"A correr POC…")}</span>
  </div>`:""}
  <div id="nvidiaSuggestions">${nvidiaSuggestionRows(g,meta,canEdit)}</div>
  <p class="hint">Privacidade e custo frios: método local envia 0 frames e custa 0 € de API; Nvidia recebe frames com atletas visíveis, que podem incluir menores, e pode cobrar/limitar pela tua conta. Nos termos de teste a Nvidia pode recolher conteúdo para melhorar produtos/modelos; dados pessoais exigem permissão expressa do serviço. Só fica por rotina se ganhar claramente ao local em precisão, tempo total e custo, medido em pelo menos ${HandballNvidiaPoc.NVIDIA_MIN_COMPARABLE_CONFIRMED} confirmados independentes no mesmo conjunto. Sugestão aplicada fica com proveniência Nvidia e não alimenta padrões nem medição independente.</p>
  </div>`;
}
function readNvidiaSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  return HandballPostgameSync.normalizeNvidiaPocSettings({
    model:value("nvidiaModel"),
    maxClips:Number(value("nvidiaMaxClips"))||6,
    pricePerMillionTokensEur:value("nvidiaPrice")===""?null:Number(value("nvidiaPrice")),
    updatedAt:new Date().toISOString()
  });
}
function setNvidiaProgress(fraction,text){
  const box=$("nvidiaProgressBox"),bar=$("nvidiaProgress"),status=$("nvidiaStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(nvidiaPocState)nvidiaPocState.status=text;
}
async function extractNvidiaFrames(g,plan,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  const context=canvas.getContext&&canvas.getContext("2d");
  if(!context)throw new Error("Este Safari não deu canvas para extrair frames do MP4 local.");
  const items=[];
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    assertLocalMp4Identity(g,duration);
    const width=Math.min(HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth,
      video.videoWidth||HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth);
    const height=Math.max(2,Math.round(width*
      ((video.videoHeight||9)/Math.max(1,video.videoWidth||16))));
    canvas.width=width; canvas.height=height;
    let done=0;
    const total=plan.estimatedFrames||1;
    for(const item of plan.items){
      const frames=[];
      for(const second of item.frameTimes){
        if(hooks.signal&&hooks.signal.aborted)
          throw new DOMException("POC cancelado.","AbortError");
        if(duration!==null&&second>duration)continue;
        try{
          video.currentTime=Math.max(0,second);
          await waitVideoEvent(video,"seeked",8000,hooks.signal);
          if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
            throw new Error("seek nao verificado");
          context.drawImage(video,0,0,canvas.width,canvas.height);
          const dataUrl=canvas.toDataURL("image/jpeg",
            HandballNvidiaPoc.NVIDIA_LIMITS.frameQuality);
          const bytes=Math.round((dataUrl.length-dataUrl.indexOf(",")-1)*3/4);
          if(bytes<=HandballNvidiaPoc.NVIDIA_LIMITS.maxFrameBytes)
            frames.push({second,dataUrl,bytes});
          else frames.dropped=(frames.dropped||0)+1;
        }catch(error){
          if(error&&error.name==="AbortError")throw error;
        }
        done++;
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(done/total,done,total);
      }
      items.push({item,frames,droppedFrames:frames.dropped||0});
    }
    return items;
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
async function runNvidiaPocForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O POC Nvidia só se faz no Mac em Pós-jogo.");return null;}
  if(nvidiaPocState&&nvidiaPocState.running){
    mostrarMensagem("Já há um POC Nvidia a correr. Cancela ou espera.");return null;}
  if(!nvidiaKeyConfigured()){
    mostrarMensagem("Sem ajudante local Nvidia emparelhado o POC fica desligado. Corre o ajudante em Mais → Definições → API Nvidia; o núcleo local continua disponível.");return null;}
  const consentEl=$("nvidiaConsent");
  if(!consentEl||!consentEl.checked){
    mostrarMensagem("Sem consentimento explícito não envio frames para a Nvidia. Marca a caixa de consentimento desta execução.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames à app.");return null;}
  const settings=readNvidiaSettings();
  const metaBefore=postgameMeta(g);
  const plan=HandballNvidiaPoc.buildNvidiaPlan(metaBefore.clips||{},settings);
  if(!plan.items.length){
    mostrarMensagem(plan.warnings.join(" ")||"Sem cortes para o POC.");return null;}
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const runId="nvidia-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  nvidiaPocState={gameId:g.id,running:true,controller,
    status:"A extrair frames seleccionados no Mac…"};
  rerender();
  try{
    setNvidiaProgress(0.02,"A extrair até "+plan.estimatedFrames+
      " frame(s) no Mac, ainda sem enviar nada…");
    const extractionStartedMs=Date.now();
    const items=await extractNvidiaFrames(g,plan,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setNvidiaProgress(
        0.02+fraction*0.38,"Frames extraídos no Mac "+done+"/"+total+"…")});
    const extractionSeconds=Math.round(
      (Date.now()-extractionStartedMs)/100)/10;
    const framesTotal=items.reduce((n,i)=>n+i.frames.length,0);
    const bytesTotal=items.reduce((n,i)=>n+
      i.frames.reduce((k,f)=>k+f.dataUrl.length,0),0);
    const droppedFrames=items.reduce((n,i)=>n+(i.droppedFrames||0),0);
    const thinClips=items.filter(i=>i.frames.length<2).length;
    if(!framesTotal)throw new Error("Não consegui extrair frames deste MP4; nada foi enviado.");
    const confirmed=await confirmarNaApp("Enviar agora "+framesTotal+
      " frame(s) JPEG (payload ~"+Math.round(bytesTotal/1024)+" KB) de "+
      items.length+" corte(s) para a Nvidia, modelo "+settings.model+
      "? Saem do Mac para um serviço externo, sem nomes nem vídeo inteiro, "+
      "mas com atletas visíveis e podem incluir menores. Só confirma se "+
      "tiveres autorização. Retenção e uso regem-se pela tua conta e pelos "+
      "termos/privacidade da Nvidia; a app não garante apagamento nem "+
      "prazo de retenção. Pode ter custo/limites na tua conta."+
      (droppedFrames?" "+droppedFrames+" frame(s) grandes foram descartados.":"")+
      (thinClips?" "+thinClips+" corte(s) ficam com menos de 2 frames.":""));
    if(!confirmed){
      nvidiaPocState={gameId:g.id,running:false,controller:null,
        status:"Envio cancelado antes de sair do Mac."};
      rerender();
      mostrarMensagem("POC cancelado antes do envio: nenhum frame saiu do Mac.");
      return null;
    }
    setNvidiaProgress(0.45,"A enviar frames consentidos para a Nvidia…");
    const result=await HandballNvidiaPoc.runNvidiaPoc({
      consent:true,
      pairCode:ctx.driveConfig.nvidiaLocalPair,
      model:settings.model,items,runId,extractionSeconds,
      signal:controller.signal,
      onProgress:(done,total)=>setNvidiaProgress(
        0.45+(total?done/total:1)*0.5,
        "Pedidos Nvidia "+done+"/"+total+"…")});
    const meta=postgameMeta(g);
    const localSummary=HandballLocalAnalysis.localAnalysisSummary(
      HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis));
    const localLast=localSummary.lastRun;
    const comparison=HandballNvidiaPoc.compareNvidiaVsLocal(
      meta.clips||{},result,localLast?{
        measurement:localLast.measurement,
        evaluations:localLast.evaluations,
        processingSeconds:localLast.processingSeconds}:null,
      {pricePerMillionTokensEur:settings.pricePerMillionTokensEur,
        extractionSeconds});
    const finishedAt=new Date().toISOString();
    const cancelled=result.failures.some(f=>f.kind==="cancelado");
    const run=HandballPostgameSync.normalizeNvidiaPocRun({
      id:runId,
      status:cancelled?"cancelado":result.failures.length?
        (result.evaluations.length?"parcial":"falhou"):"concluido",
      model:settings.model,
      clipsAnalyzed:result.evaluations.length,
      requests:result.requests,framesSent:result.framesSent,
      bytesSent:result.bytesSent,
      promptTokens:result.tokens.prompt,
      completionTokens:result.tokens.completion,
      totalTokens:result.tokens.total,
      estimatedCostEur:comparison.estimatedCostEur,
      suggestions:Object.keys(result.suggestions).length,
      failures:result.failures.length,
      processingSeconds:comparison.totalProcessingSeconds ??
        result.processingSeconds,
      extractionSeconds:comparison.nvidiaExtractionSeconds,
      apiSeconds:comparison.nvidiaApiSeconds,
      totalProcessingSeconds:comparison.totalProcessingSeconds,
      localProcessingSeconds:comparison.localSeconds,
      measurement:comparison.nvidiaMeasurement,
      localMeasurement:comparison.localMeasurement,
      evaluations:result.evaluations,
      comparisonClipIds:comparison.comparisonClipIds,
      comparableConfirmed:comparison.comparableConfirmed,
      minimumConfirmed:comparison.minimumConfirmed,
      sampleSufficient:comparison.sampleSufficient,
      verdict:comparison.verdict+" "+comparison.privacy,
      warnings:[...plan.warnings,
        ...result.failures.map(f=>f.message)],
      error:result.failures.length?result.failures[0].message:"",
      startedAt,finishedAt,updatedAt:finishedAt,deviceRole:"postgame"
    });
    const previous=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
    const mergedSuggestions={...previous.suggestions};
    result.evaluations.forEach(evaluation=>{
      const old=mergedSuggestions[evaluation.clipId];
      if(old&&(old.status==="ignorada"||old.status==="aplicada"))return;
      if(result.suggestions[evaluation.clipId])
        mergedSuggestions[evaluation.clipId]=result.suggestions[evaluation.clipId];
      else delete mergedSuggestions[evaluation.clipId];
    });
    writePostgameVideo(g,{nvidiaPoc:{settings,
      runs:[...previous.runs,run],suggestions:mergedSuggestions,
      updatedAt:finishedAt}});
    save({touchGame:false});
    nvidiaPocState={gameId:g.id,running:false,controller:null,
      status:"POC Nvidia terminado."};
    rerender();
    mostrarMensagem("POC Nvidia "+run.status+": "+run.requests+
      " pedido(s), "+run.framesSent+" frame(s), "+run.suggestions+
      " sugestão(ões), "+run.totalTokens+" token(s)"+
      (run.estimatedCostEur!=null?", custo estimado "+
        String(run.estimatedCostEur).replace(".",",")+" €":"")+
      ". "+comparison.verdict+" Nada foi aplicado sozinho.");
    return {run,result,comparison};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    nvidiaPocState={gameId:g.id,running:false,controller:null,
      status:cancelled?"POC cancelado.":"POC falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "POC Nvidia cancelado. Sugestões anteriores e cortes intactos.":
      "POC Nvidia falhou: "+String(error&&error.message||error)+
      " Cortes intactos; núcleo local continua disponível.");
    return null;
  }
}
function applyNvidiaForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const result=HandballNvidiaPoc.applyNvidiaSuggestions(
    meta.clips||{},poc.suggestions,ids||[]);
  if(result.applied.length){
    writeClipReview(g,result.clips);
    writePostgameVideo(g,{nvidiaPoc:{...poc,
      suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  }
  return result;
}
function ignoreNvidiaForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const result=HandballNvidiaPoc.ignoreNvidiaSuggestions(
    poc.suggestions,ids||[]);
  if(result.ignored)writePostgameVideo(g,{nvidiaPoc:{...poc,
    suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  return result;
}
function bindNvidiaSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("nvidiaRunBtn");
  if(runBtn)runBtn.onclick=()=>runNvidiaPocForGame(g,rerender);
  const cancelBtn=$("nvidiaCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(nvidiaPocState&&nvidiaPocState.controller)
      nvidiaPocState.controller.abort();
    setNvidiaProgress(0,"A cancelar POC Nvidia…");};
  document.querySelectorAll("[data-nvidia-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.nvidiaPreview));});
  document.querySelectorAll("[data-nvidia-apply]").forEach(btn=>{
    btn.onclick=()=>{
      const result=applyNvidiaForGame(g,[btn.dataset.nvidiaApply]);
      if(!result||!result.applied.length){
        mostrarMensagem(result&&result.skippedReasons&&
          result.skippedReasons[btn.dataset.nvidiaApply]==="obsoleta"?
          "Sugestão Nvidia obsoleta recusada: a janela do corte mudou depois do POC. Corre o POC outra vez.":
          "Sugestão Nvidia já não está aplicável.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão Nvidia aplicada por ti e corte confirmado, com proveniência Nvidia: não alimenta padrões de margem nem medição independente. Sincroniza para o iPad ver o timestamp.");};});
  document.querySelectorAll("[data-nvidia-ignore]").forEach(btn=>{
    btn.onclick=()=>{
      const result=ignoreNvidiaForGame(g,[btn.dataset.nvidiaIgnore]);
      if(!result||!result.ignored)return;
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão Nvidia ignorada. O corte não mudou.");};});
}


// Etapa 10: investigacao de tracking anonimo parcial no Mac. Troco curto
// explicito do MP4 local, sem upload e sem API. Detecta blobs de movimento
// e associa trilhos anonimos em coordenadas da imagem; identidade so entra
// depois, manualmente. Zonas do campo fora do enquadramento declarado sao
// NAO OBSERVADAS. Resumo/trilhos/metrica sincronizam para o iPad; frames e
// MP4 nunca saem do Mac. Sem promessa de posicoes completas: a camara segue
// a bola com pan/zoom e nao ha calibracao do campo.
let trackingPocState=null; // {gameId,running,controller,status}
let trackingOverlayOn=false;
function trackingIdentityText(identity){
  if(!identity)return "Anónimo — por identificar manualmente";
  const person=((identity.numero??"")+" "+(identity.nome||"")).trim();
  const team=identity.team==="MinhaEquipa"?"minha equipa":
    identity.team==="Adversário"?"adversária":"equipa por indicar";
  return "Identidade manual: "+(person||team)+(person?" · "+team:"");
}
function trackingIdentityOptions(g,track){
  const options=[{value:"",label:"Anónimo — por identificar"},
    {value:"MinhaEquipa|",label:"Só equipa: "+(g.teamName||"minha equipa")},
    {value:"Adversário|",label:"Só equipa: "+(g.oppName||"adversária")}];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (g.rosters&&g.rosters[team]||[]).forEach((row,index)=>{
      if(!Array.isArray(row))return;
      options.push({value:team+"|"+index,
        label:((row[0]??"")+" "+(row[1]||"")).trim()+" · "+
          (team==="MinhaEquipa"?g.teamName:g.oppName),
        numero:row[0],nome:row[1]});
    });
  });
  const identity=track.manualIdentity;
  let selected="";
  if(identity){
    const match=options.find(o=>o.value.includes("|")&&o.value.split("|")[1]!==""&&
      o.value.split("|")[0]===identity.team&&
      (String(o.numero??"")===String(identity.numero??"")&&o.nome===identity.nome));
    if(match)selected=match.value;
    else if(identity.team&&identity.numero==null&&!identity.nome)
      selected=identity.team+"|";
    else {
      options.push({value:"__actual__",label:trackingIdentityText(identity)+" · actual"});
      selected="__actual__";
    }
  }
  return {options,selected};
}
function trackingTrackRows(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const run=poc.runs[poc.runs.length-1];
  if(!run||!run.tracks.length)
    return '<p class="hint">Ainda sem trilhos anónimos. No Mac, selecciona o MP4 na aba Vídeo, declara as zonas visíveis e corre um POC curto explícito.</p>';
  const identityKey=id=>id&&id.nome?[id.team||"",id.numero??"",
    String(id.nome).normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase().trim()].join("|"):"";
  const identityCounts={};
  run.tracks.forEach(track=>{const key=identityKey(track.manualIdentity);
    if(key)identityCounts[key]=(identityCounts[key]||0)+1;});
  const reviewLabels={"por-rever":"Por rever manualmente",
    correcto:"Revisão manual: trilho real correcto",
    falso:"Revisão manual: falso, não é atleta",
    fragmentado:"Revisão manual: fragmentado/trocado"};
  return run.tracks.slice(0,40).map(track=>{
    const identity=trackingIdentityOptions(g,track);
    const duplicate=identityKey(track.manualIdentity)&&
      identityCounts[identityKey(track.manualIdentity)]>1;
    const reviewStatus=track.manualReview?track.manualReview.status:"por-rever";
    const usable=track.pointCount>=5&&
      (track.endSecond-track.startSecond)>=2&&track.continuity>=0.6;
    const actions=canEdit?`<span class="localAnalysisActions">
      <select data-tracking-identity="${escHtml(track.id)}" aria-label="Identidade manual de ${escHtml(track.label)}">
        ${identity.options.map(o=>`<option value="${escHtml(o.value)}"${o.value===identity.selected?" selected":""}>${escHtml(o.label)}</option>`).join("")}
      </select>
      <button type="button" data-tracking-assign="${escHtml(track.id)}">Guardar identidade manual</button>
      <select data-tracking-review="${escHtml(track.id)}" aria-label="Revisão manual de ${escHtml(track.label)}">
        ${Object.entries(reviewLabels).map(([value,label])=>`<option value="${value}"${value===reviewStatus?" selected":""}>${label}</option>`).join("")}
      </select>
      <button type="button" data-tracking-review-save="${escHtml(track.id)}">Guardar revisão manual</button>
      ${hasLocalVideo(g)?`<button type="button" data-tracking-preview="${track.startSecond}">▶ ${fmtClock(track.startSecond)}</button>`:""}
    </span>`:"";
    return `<div class="localAnalysisRow"><span><b>${escHtml(track.label)}</b>
      <span class="clipStatusBadge">${track.manualIdentity?"Manual":"Anónimo"}</span>
      <span class="clipStatusBadge">${usable?"Utilizável":"Curto/não utilizável"}</span>
      ${duplicate?'<span class="clipStatusBadge">Aviso: atleta duplicada noutro trilho</span>':""}
      ${track.colorSuggestion?'<span class="clipStatusBadge">Cor: grupo '+track.colorSuggestion.group+' · sugestão '+analysisPercent(track.colorSuggestion.confidence)+' · corrigível</span>':""}
      ${track.estimatedPointCount?'<span class="clipStatusBadge">'+track.estimatedPointCount+' ponto(s) estimado(s)</span>':""}
      <small>${fmtClock(track.startSecond)}–${fmtClock(track.endSecond)} no vídeo · ${track.pointCount}/${track.expectedPoints} pontos · continuidade ${analysisPercent(track.continuity)} · ${track.gaps} falha(s) · ${track.suspectedSwaps} troca(s) suspeita(s)</small>
      <small>Sectores da imagem: ${escHtml(track.sectors.join(", ")||"—")} · força média ${analysisPercent(track.meanStrength)} · ponto dos pés = centro inferior da caixa · coordenadas só da imagem, sem posição completa no campo.</small>
      <small>${escHtml(trackingIdentityText(track.manualIdentity))} · ${escHtml(reviewLabels[reviewStatus])}${duplicate?" · duplicada pode ser fragmentação e não conta duas vezes para precisão/recall":""}</small>${actions}</span></div>`;
  }).join("");
}
function trackingMetricsText(run){
  if(!run||!run.metrics)
    return "Métricas: ainda sem POC de tracking. Corre um troço curto no Mac para medir cobertura, continuidade, fragmentação e trocas suspeitas.";
  const m=run.metrics;
  const truth=run.groundTruth||m.manualExpectedTracks?
    " Verdade manual: "+(m.manuallyReviewedTracks||0)+" revisto(s), "+
    (m.manualExpectedTracks||0)+" esperado(s), precisão "+
    analysisPercent(m.manualPrecision)+", recall "+
    analysisPercent(m.manualRecall)+", F1 "+analysisPercent(m.manualF1)+".":
    " Verdade manual: ainda sem revisão/esperados, sem precisão/recall.";
  return "Métricas do último POC: cobertura de detecção "+
    analysisPercent(m.detectionCoverage)+" ("+m.framesWithDetections+"/"+m.frames+
    " frames) · "+m.meanDetectionsPerFrame+" detecção(ões)/frame · "+
    m.tracks+" trilho(s), "+(m.usableTracks||0)+" utilizável(is), "+
    (m.shortTracks||0)+" curto(s), "+(m.onePointTracks||0)+
    " de 1 ponto · duração média "+m.meanTrackSeconds+
    "s · continuidade utilizáveis "+analysisPercent(m.meanContinuityUsable)+
    " · fragmentação "+m.fragmentedTracks+" ("+m.fragmentationPerMinute+
    "/min) · trocas suspeitas "+m.suspectedIdentitySwaps+
    " no troço (sem extrapolação) · movimento global da câmara "+
    analysisPercent(m.cameraMotionMean)+"."+truth;
}
function trackingPocSectionHtml(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const settings=poc.settings;
  const summary=HandballTrackingPoc.trackingPocSummary(poc);
  const last=summary.lastRun;
  const running=!!(trackingPocState&&trackingPocState.running&&
    trackingPocState.gameId===g.id);
  const lastText=last?("Último POC no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · troço "+fmtClock(last.startSeconds)+
    " +"+last.durationSeconds+"s · "+last.frames+" frame(s) · "+
    last.detections+" detecção(ões) · "+last.tracks.length+" trilho(s)."):"";
  const zoneText=last?("Zonas do campo declaradas no início: "+
    (last.visibleCourtZones.join(", ")||"nenhuma")+
    "; no fim: "+((last.visibleCourtZonesEnd||[]).join(", ")||"não declaradas")+
    "; sempre observadas: "+((last.alwaysObservedCourtZones||[]).join(", ")||"nenhuma")+
    (last.zoneDeclarationUncertain?
      ". Aviso pan/zoom: zonas incertas, declaração início/fim não fecha o enquadramento":"")+
    ". Não observadas: "+last.unobservedCourtZones.join(", ")+
    ". Sectores da imagem com movimento: "+
    (last.imageSectorsWithMotion.join(", ")||"nenhum")+
    "; sem movimento observado: "+
    (last.imageSectorsWithoutMotion.join(", ")||"nenhum")+"."):"";
  const warnings=last&&last.warnings&&last.warnings.length?
    '<p class="warn">'+escHtml(last.warnings.join(" "))+"</p>":"";
  return `<div class="videoCard localAnalysisCard"><h4>POC tracking anónimo parcial — investigação</h4>
  <p class="hint">${canEdit?
    "Corre só um <b>troço curto explícito</b> do MP4 local neste Mac, sem upload e sem API. Detecta movimento e cria trilhos <b>anónimos</b> em coordenadas da imagem; tu identificas manualmente depois. <b>Sem posições completas do campo</b>: a câmara segue a bola com pan/zoom e não há calibração."
    :"O POC de tracking faz-se só no Mac sobre o MP4 local. Aqui no iPad vês o resumo sincronizado: trilhos anónimos, identidade manual já atribuída, métricas e zonas não observadas. Frames e MP4 não vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${summary.tracks}</b><small>trilhos anónimos no último POC</small></span>
    <span><b>${summary.identified}</b><small>identificados manualmente</small></span>
    <span><b>${last&&last.metrics?analysisPercent(last.metrics.detectionCoverage):"—"}</b><small>cobertura de detecção</small></span>
    <span><b>${last&&last.metrics?last.metrics.suspectedIdentitySwaps:"—"}</b><small>trocas suspeitas</small></span>
  </div>
  <p class="hint" id="trackingMetrics">${escHtml(trackingMetricsText(last))}</p>
  ${last?'<p class="hint" id="trackingZones">'+escHtml(zoneText)+"</p>":""}
  ${last?'<p class="hint" id="trackingVerdict"><b>Veredicto frio:</b> '+escHtml(summary.verdict||last.verdict||"")+"</p>":""}
  ${last&&summary.truth&&summary.truth.duplicateIdentities?'<p class="warn" id="trackingDuplicateWarning">Aviso: '+summary.truth.duplicateIdentities+' atleta(s) identificada(s) em vários trilhos. Pode ser fragmentação; duplicadas não contam duas vezes para precisão/recall.</p>':""}
  ${warnings}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Início no vídeo<input id="trackingStart" placeholder="mm:ss" value="${fmtClock(settings.startSeconds)}"></label>
    <label>Duração do POC (5–60s)<input id="trackingDuration" type="number" min="5" max="60" step="1" value="${settings.durationSeconds}"></label>
    <label>Amostragem<select id="trackingInterval">${[0.25,0.5,1].map(v=>
      `<option value="${v}"${v===settings.sampleIntervalSeconds?" selected":""}>${String(v).replace(".",",")}s</option>`).join("")}</select></label>
    <label>Sensibilidade<select id="trackingSensitivity">${[["baixa","Baixa"],["media","Média"],["alta","Alta"]].map(([v,label])=>
      `<option value="${v}"${v===settings.sensitivity?" selected":""}>${label}</option>`).join("")}</select></label>
  </div>
  <fieldset class="clipEditCategories"><legend>Zonas do campo visíveis neste troço (declaração manual; o resto fica não observado)</legend>
    ${HandballPostgameSync.TRACKING_COURT_ZONES.map(zone=>
      `<label><input type="checkbox" data-tracking-zone="${zone.key}"${settings.visibleCourtZones.includes(zone.key)?" checked":""}> ${escHtml(zone.label)}</label>`).join("")}
  </fieldset>
  <fieldset class="clipEditCategories"><legend>Zonas do campo visíveis no fim do troço (com pan, declara início e fim)</legend>
    ${HandballPostgameSync.TRACKING_COURT_ZONES.map(zone=>
      `<label><input type="checkbox" data-tracking-zone-end="${zone.key}"${(settings.visibleCourtZonesEnd||[]).includes(zone.key)?" checked":""}> ${escHtml(zone.label)}</label>`).join("")}
  </fieldset>
  ${last?`<div class="localAnalysisControls">
    <label>Trilhos reais esperados (verdade manual)<input id="trackingExpected" type="number" min="1" max="40" step="1" value="${last.groundTruth?last.groundTruth.expectedTracks:""}"></label>
    <button type="button" id="trackingTruthBtn">Guardar verdade manual</button>
  </div>
  <p class="hint">Precisão/recall só com revisão manual dos trilhos e esperados: revê cada trilho como correcto, falso ou fragmentado. Sem isso, sem veredicto de precisão.</p>`:""}
  <p class="hint" id="trackingSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — POC local, sem upload."
    :"Selecciona o MP4 local na aba Vídeo nesta sessão. O YouTube não dá frames à app."}</p>
  <label class="videoConfirm"><input id="trackingConsent" type="checkbox"> Quero correr este POC curto de tracking anónimo neste Mac. Sei que é investigação parcial, sem upload, sem identidade automática e sem posições completas do campo.</label>
  <p class="row"><button id="trackingRunBtn" class="primary" style="flex:1;padding:14px" ${running?"disabled":""}>Correr POC curto de tracking</button>
  <button id="trackingCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar POC</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="trackingProgressBox">
    <progress id="trackingProgress" max="1" value="0"></progress>
    <span id="trackingStatus" class="hint">${escHtml(trackingPocState&&trackingPocState.gameId===g.id?trackingPocState.status||"A correr POC…":"A correr POC…")}</span>
  </div>`:""}
  ${last?'<p class="hint" id="trackingCache">Fonte do último POC: '+escHtml(last.sourceFingerprint?last.sourceFingerprint.name:"não registada (execução antiga)")+' · algoritmo '+escHtml(last.algorithmVersion||"antigo")+(last.cacheKey?' · cache '+escHtml(last.cacheKey):' · sem chave de cache')+'. Mesma fonte/definições reutilizam com confirmação; diferente corre de novo.</p>':""}
  ${canEdit&&last&&hasLocalVideo(g)?'<p class="row"><button type="button" id="trackingOverlayBtn" style="flex:1;padding:12px">'+(trackingOverlayOn?"Esconder trilhos no vídeo":"Mostrar trilhos no vídeo")+'</button></p><p class="hint">Anotação sobre o MP4 local: caixa, ponto dos pés, rótulo anónimo e confiança; tracejado amarelo = ponto estimado, não observado. Grupo de cor é sugestão corrigível, não equipa.</p>':""}
  <div id="trackingTracks">${trackingTrackRows(g,meta,canEdit)}</div>
  <p class="hint">Limites frios: movimento não é pessoa identificada; atletas juntas podem fundir-se, pan/zoom pode partir trilhos e trocas são apenas suspeitas por proximidade/cruzamento. Zonas não observadas nunca viram zero nem posição inventada.</p>
  </div>`;
}
function readTrackingSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  const start=parseVideoOffset(value("trackingStart"));
  return HandballPostgameSync.normalizeTrackingPocSettings({
    startSeconds:start===null?0:start,
    durationSeconds:Number(value("trackingDuration"))||30,
    sampleIntervalSeconds:Number(value("trackingInterval"))||0.5,
    sensitivity:value("trackingSensitivity")||"media",
    visibleCourtZones:[...document.querySelectorAll("[data-tracking-zone]:checked")]
      .map(box=>box.dataset.trackingZone),
    visibleCourtZonesEnd:[...document.querySelectorAll("[data-tracking-zone-end]:checked")]
      .map(box=>box.dataset.trackingZoneEnd),
    updatedAt:new Date().toISOString()
  });
}
function setTrackingProgress(fraction,text){
  const box=$("trackingProgressBox"),bar=$("trackingProgress"),status=$("trackingStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(trackingPocState)trackingPocState.status=text;
}
async function sampleTrackingFrames(g,plan,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  canvas.width=160; canvas.height=90;
  const context=canvas.getContext&&canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw new Error("Este Safari não deu canvas para amostrar frames do MP4 local.");
  const frames=[]; let failed=0,previous=null;
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    const times=plan.sampleTimes.filter(t=>duration===null||t<=duration);
    for(let index=0;index<times.length;index++){
      if(hooks.signal&&hooks.signal.aborted)
        throw new DOMException("POC cancelado.","AbortError");
      const second=times[index];
      try{
        video.currentTime=Math.max(0,second);
        await waitVideoEvent(video,"seeked",8000,hooks.signal);
        if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
          throw new Error("seek nao verificado");
        context.drawImage(video,0,0,canvas.width,canvas.height);
        const image=context.getImageData(0,0,canvas.width,canvas.height).data;
        const gray=new Float32Array(canvas.width*canvas.height);
        for(let i=0,p=0;i<image.length;i+=4,p++)
          gray[p]=(image[i]*0.299+image[i+1]*0.587+image[i+2]*0.114)/255;
        if(previous){
          const detected=HandballTrackingPoc.detectMotionBlobs(
            previous,gray,canvas.width,canvas.height,
            {sensitivity:plan.settings.sensitivity,colorData:image});
          frames.push({t:second,...detected});
        }
        previous=gray;
      }catch(error){
        if(error&&error.name==="AbortError")throw error;
        failed++; previous=null;
      }
      if(index%5===0||index===times.length-1){
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(times.length?(index+1)/times.length:1,index+1,times.length);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {frames,failed,durationSeconds:duration};
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
async function runTrackingPocForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O POC de tracking só se faz no Mac em Pós-jogo.");return null;}
  if(trackingPocState&&trackingPocState.running){
    mostrarMensagem("Já há um POC de tracking a correr. Cancela ou espera.");return null;}
  const consentEl=$("trackingConsent");
  if(!consentEl||!consentEl.checked){
    mostrarMensagem("Sem confirmação explícita o POC de tracking não corre. Marca a caixa do troço curto sem upload.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames à app.");return null;}
  const settings=readTrackingSettings();
  const metaBefore=postgameMeta(g);
  const plan=HandballTrackingPoc.buildTrackingPlan({...settings,consent:true,
    videoDurationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds});
  const entry=localVideoFiles.get(g.id);
  const source=entry&&entry.file?{name:entry.file.name,size:entry.file.size,
    lastModified:entry.file.lastModified||null,
    durationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds}:null;
  const cacheKey=HandballTrackingPoc.trackingCacheKey(source,settings);
  const previous=HandballPostgameSync.normalizeTrackingPoc(metaBefore.trackingPoc);
  const cached=cacheKey?previous.runs.find(run=>run.cacheKey===cacheKey):null;
  if(cached&&await confirmarNaApp("Já há POC guardado para esta fonte, definições e algoritmo ("+cacheKey+"). Reutilizar sem correr de novo? Cancelar corre outra vez.","Reutilizar")){
    mostrarMensagem("POC reutilizado da cache: "+cached.tracks.length+" trilho(s). Nada foi recalculado nem sobrescrito.");
    return {run:cached,cached:true};
  }
  writePostgameVideo(g,{trackingPoc:{...previous,settings,
    updatedAt:new Date().toISOString()}});
  save({touchGame:false});
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const runId="tracking-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  trackingPocState={gameId:g.id,running:true,controller,
    status:"A amostrar troço curto no Mac, sem upload…"};
  rerender();
  try{
    setTrackingProgress(0.02,"A amostrar "+plan.estimatedFrames+
      " frame(s) de "+plan.durationSeconds+"s, só neste Mac…");
    const sampled=await sampleTrackingFrames(g,plan,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setTrackingProgress(
        0.02+fraction*0.9,"Frames locais "+done+"/"+total+" · tracking anónimo…")});
    const tracked=HandballTrackingPoc.trackDetections(sampled.frames,settings);
    const finishedAt=new Date().toISOString();
    const warnings=[...plan.warnings,...tracked.warnings];
    if(sampled.failed)warnings.push(sampled.failed+
      " frame(s) falharam no MP4 local e ficaram fora, sem tempo inventado.");
    const run=HandballPostgameSync.normalizeTrackingPocRun({
      id:runId,status:sampled.failed?"parcial":"concluido",
      ...settings,durationSeconds:tracked.metrics.durationSeconds ?? settings.durationSeconds,
      frames:tracked.metrics.frames,
      failedFrames:sampled.failed,detections:tracked.metrics.detections,
      tracks:tracked.tracks,metrics:tracked.metrics,
      visibleCourtZones:tracked.visibleCourtZones,
      visibleCourtZonesEnd:tracked.visibleCourtZonesEnd,
      imageSectorsWithMotion:tracked.imageSectorsWithMotion,
      imageSectorsWithoutMotion:tracked.imageSectorsWithoutMotion,
      verdict:tracked.verdict,warnings,startedAt,finishedAt,
      algorithmVersion:tracked.algorithmVersion,cacheKey,
      sourceFingerprint:HandballTrackingPoc.trackingSourceFingerprint(source),
      updatedAt:finishedAt,deviceRole:"postgame"
    });
    const current=HandballPostgameSync.normalizeTrackingPoc(
      postgameMeta(g).trackingPoc);
    writePostgameVideo(g,{trackingPoc:{settings,
      runs:[...current.runs,run],updatedAt:finishedAt}});
    save({touchGame:false});
    trackingPocState={gameId:g.id,running:false,controller:null,
      status:"POC de tracking terminado."};
    rerender();
    mostrarMensagem("POC tracking "+run.status+": "+run.tracks.length+
      " trilho(s) anónimo(s), cobertura "+
      analysisPercent(run.metrics&&run.metrics.detectionCoverage)+
      ", continuidade "+analysisPercent(run.metrics&&run.metrics.meanContinuity)+
      ", "+(run.metrics?run.metrics.suspectedIdentitySwaps:0)+
      " troca(s) suspeita(s). "+run.verdict+
      " Identifica manualmente só se os trilhos fizerem sentido.");
    return {run,tracked};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    trackingPocState={gameId:g.id,running:false,controller:null,
      status:cancelled?"POC cancelado sem guardar trilhos.":"POC falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "POC de tracking cancelado. Não guardei trilhos parciais.":
      "POC de tracking falhou: "+String(error&&error.message||error)+
      " Cortes e dados intactos.");
    return null;
  }
}
function assignTrackingIdentityForGame(g,trackId,identity){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const last=poc.runs[poc.runs.length-1];
  if(!last)return {ok:false,error:"Sem POC de tracking."};
  const result=HandballTrackingPoc.assignManualIdentity(last,trackId,identity);
  if(!result.ok)return result;
  const runs=poc.runs.slice(0,-1).concat([result.run]);
  writePostgameVideo(g,{trackingPoc:{...poc,runs,
    updatedAt:result.run.updatedAt}});
  return result;
}
function drawTrackingOverlay(g){
  const player=$("localVideoPlayer"),canvas=$("trackingOverlay");
  if(!player||!canvas)return;
  canvas.hidden=!trackingOverlayOn;
  if(!trackingOverlayOn)return;
  const meta=postgameMeta(g),poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const run=poc.runs[poc.runs.length-1]; if(!run)return;
  const w=player.clientWidth,h=player.clientHeight; if(!w||!h)return;
  const dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx2=canvas.getContext("2d"); if(!ctx2)return; ctx2.scale(dpr,dpr);
  const vw=player.videoWidth||16,vh=player.videoHeight||9;
  const scale=Math.min(w/vw,h/vh),rw=vw*scale,rh=vh*scale,ox=(w-rw)/2,oy=(h-rh)/2;
  ctx2.clearRect(0,0,w,h);ctx2.font="700 12px system-ui";ctx2.lineWidth=2;
  HandballTrackingPoc.trackingAnnotationsAt(run,player.currentTime||0).forEach(a=>{
    const x=ox+(a.x-a.width/2)*rw,y=oy+(a.y-a.height/2)*rh;
    ctx2.strokeStyle=a.estimated?"#facc15":a.colorGroup===2?"#fb923c":"#38bdf8";
    ctx2.setLineDash(a.estimated?[5,4]:[]);
    ctx2.strokeRect(x,y,a.width*rw,a.height*rh);
    const fx=ox+a.footX*rw,fy=oy+a.footY*rh;
    ctx2.beginPath();ctx2.moveTo(fx-6,fy);ctx2.lineTo(fx+6,fy);
    ctx2.moveTo(fx,fy-6);ctx2.lineTo(fx,fy+6);ctx2.stroke();ctx2.setLineDash([]);
    const label=a.label+" "+Math.round(a.confidence*100)+"%"+(a.estimated?" est.":"");
    ctx2.fillStyle="rgba(0,0,0,.72)";ctx2.fillRect(x,Math.max(0,y-18),ctx2.measureText(label).width+8,16);
    ctx2.fillStyle="#fff";ctx2.fillText(label,x+4,Math.max(12,y-6));
  });
}
function bindTrackingPocSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("trackingRunBtn");
  if(runBtn)runBtn.onclick=()=>runTrackingPocForGame(g,rerender);
  const cancelBtn=$("trackingCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(trackingPocState&&trackingPocState.controller)
      trackingPocState.controller.abort();
    setTrackingProgress(0,"A cancelar POC de tracking…");};
  const overlayBtn=$("trackingOverlayBtn");
  if(overlayBtn)overlayBtn.onclick=()=>{trackingOverlayOn=!trackingOverlayOn;
    const player=$("localVideoPlayer");
    if(trackingOverlayOn&&player)player.scrollIntoView({behavior:"smooth",block:"center"});
    rerender();};
  const player=$("localVideoPlayer");
  if(player&&trackingOverlayOn){player.addEventListener("timeupdate",()=>drawTrackingOverlay(g));
    player.addEventListener("seeked",()=>drawTrackingOverlay(g));
    requestAnimationFrame(()=>drawTrackingOverlay(g));}
  document.querySelectorAll("[data-tracking-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.trackingPreview));});
  document.querySelectorAll("[data-tracking-assign]").forEach(btn=>{
    btn.onclick=()=>{
      const trackId=btn.dataset.trackingAssign;
      const select=document.querySelector(
        '[data-tracking-identity="'+trackId+'"]');
      const value=select?select.value:"";
      let identity=null;
      if(value==="__actual__"){
        const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
        const run=poc.runs[poc.runs.length-1];
        const track=run&&run.tracks.find(item=>item.id===trackId);
        identity=track?track.manualIdentity:null;
      }else if(value){
        const [team,index]=value.split("|");
        if(index===""||index===undefined)identity={team};
        else{
          const row=(g.rosters&&g.rosters[team]||[])[Number(index)];
          if(Array.isArray(row))
            identity={team,numero:row[0],nome:row[1]};
        }
      }
      const result=assignTrackingIdentityForGame(g,trackId,identity);
      if(!result||!result.ok){
        mostrarMensagem(result&&result.error?result.error:
          "Identidade manual não guardada.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem((identity?
        "Identidade manual guardada no trilho. Sincroniza para o iPad ver o resumo.":
        "Trilho voltou a anónimo. Sincroniza para o iPad ver o resumo.")+
        (result.warning?" "+result.warning:""));};});
  document.querySelectorAll("[data-tracking-review-save]").forEach(btn=>{
    btn.onclick=()=>{
      const trackId=btn.dataset.trackingReviewSave;
      const select=document.querySelector(
        '[data-tracking-review="'+trackId+'"]');
      const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
      const run=poc.runs[poc.runs.length-1];
      if(!run){mostrarMensagem("Sem POC de tracking.");return;}
      const result=HandballTrackingPoc.reviewManualTrack(
        run,trackId,select?select.value:"por-rever");
      if(!result.ok){mostrarMensagem(result.error);return;}
      writePostgameVideo(g,{trackingPoc:{...poc,
        runs:poc.runs.slice(0,-1).concat([result.run]),
        updatedAt:result.run.updatedAt}});
      save({touchGame:false}); rerender();
      mostrarMensagem("Revisão manual guardada: "+result.truth.reviewedTracks+
        " revisto(s), precisão "+analysisPercent(result.truth.precision)+
        ", recall "+analysisPercent(result.truth.recall)+".");};});
  const truthBtn=$("trackingTruthBtn");
  if(truthBtn)truthBtn.onclick=()=>{
    const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
    const run=poc.runs[poc.runs.length-1];
    if(!run){mostrarMensagem("Sem POC de tracking.");return;}
    const expectedEl=$("trackingExpected");
    const result=HandballTrackingPoc.setManualGroundTruth(
      run,expectedEl?Number(expectedEl.value):null);
    if(!result.ok){mostrarMensagem(result.error);return;}
    writePostgameVideo(g,{trackingPoc:{...poc,
      runs:poc.runs.slice(0,-1).concat([result.run]),
      updatedAt:result.run.updatedAt}});
    save({touchGame:false}); rerender();
    mostrarMensagem("Verdade manual guardada: "+result.truth.expectedTracks+
      " esperado(s), precisão "+analysisPercent(result.truth.precision)+
      ", recall "+analysisPercent(result.truth.recall)+".");};
}

// Etapa 7: consulta no iPad por timestamps YouTube, sequencia de cortes,
// filtros premium e Minha seleccao/listas guardadas. As seleccoes vivem
// nos metadados posjogo e sincronizam iPad <-> Mac; o MP4 nunca entra
// nesta consulta e nao e preciso no iPad.
let clipConsultFilters = { gameId:null, status:"ativos", category:"", team:"",
  athlete:"", zone:"", situation:"", system:"", seven:"", search:"",
  onlySelection:false };
let clipConsultVisibleIds = [];
let clipConsultSequence = null; // {gameId,queue,index,label,playing,lastAdvanceId,seekIssuedAt,seekArmed}
const CLIP_CONSULT_PAGE = 60;
let clipConsultRenderState = {gameId:null,signature:"",limit:CLIP_CONSULT_PAGE};
let clipConsultSearchTimer = null;
let clipConsultMessageBound = false;
function myClipSelection(meta){
  return (meta.selections||[]).find(s=>s.id===HandballPostgameSync.MY_CLIP_SELECTION_ID) ||
    {id:HandballPostgameSync.MY_CLIP_SELECTION_ID,name:"Minha selecção",clipIds:[],filters:{}};
}
function consultationFiltersFor(g){
  if(clipConsultFilters.gameId!==g.id)
    clipConsultFilters={gameId:g.id,status:"ativos",category:"",team:"",
      athlete:"",zone:"",situation:"",system:"",seven:"",search:"",
      onlySelection:false};
  return clipConsultFilters;
}
function consultationClipsForGame(g,filters){
  const meta=postgameMeta(g);
  return HandballClipConsultation.filterConsultationClips(
    meta.clips||{},filters||consultationFiltersFor(g),myClipSelection(meta).clipIds);
}
function consultationOption(value,label,current){
  return `<option value="${escHtml(value)}"${String(value)===String(current||"")?" selected":""}>${escHtml(label)}</option>`;
}
function consultationSectionHtml(g,meta,canEdit){
  const filters=consultationFiltersFor(g);
  const clips=Object.values(meta.clips||{});
  const options=HandballClipConsultation.consultationFilterOptions(
    clips,HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES);
  const mine=myClipSelection(meta);
  const mineResolved=HandballClipConsultation.selectionConsultationClips(clips,mine);
  const saved=(meta.selections||[]).filter(s=>s.id!==HandballPostgameSync.MY_CLIP_SELECTION_ID);
  const summary=HandballClipConsultation.consultationSummary(
    consultationClipsForGame(g,filters));
  const select=(id,label,allLabel,items,current)=>`<label class="clipConsultFilter"><span>${label}</span>
    <select id="${id}">${consultationOption("",allLabel,current)}${items.map(item=>
      consultationOption(item.key,item.label+" ("+item.count+")",current)).join("")}</select></label>`;
  const savedRows=saved.map(selection=>{
    const resolved=HandballClipConsultation.selectionConsultationClips(clips,selection);
    const dur=HandballClipConsultation.consultationSummary(resolved.clips).durationSeconds;
    return `<div class="clipSavedSelection"><span><b>${escHtml(selection.name)}</b>
      <small>${resolved.clips.length} lance(s) único(s) · ${fmtClock(dur)}${resolved.duplicateIds.length?" · "+resolved.duplicateIds.length+" duplicado(s) fora da sequência":""}${resolved.missingIds.length?" · "+resolved.missingIds.length+" apagado(s) fora":""}${resolved.rejectedIds.length?" · "+resolved.rejectedIds.length+" rejeitado(s) fora":""} · sincroniza como metadados</small></span>
      <span class="clipSavedActions">
      <button type="button" data-consult-saved-play="${escHtml(selection.id)}" ${resolved.clips.length&&meta.videoId?"":"disabled"}>▶ Sequência</button>
      <button type="button" data-consult-saved-load="${escHtml(selection.id)}">Carregar na Minha selecção</button>
      <button type="button" data-consult-saved-delete="${escHtml(selection.id)}">Apagar</button></span></div>`;
  }).join("");
  return `<div class="videoCard clipConsultCard"><div class="clipConsultHead">
  <div><h4>Ver cortes — Consulta iPad, timestamps e sequências</h4>
  <p class="hint">${canEdit?
    "A mesma consulta do iPad, para conferir listas e selecções sincronizadas. O MP4 continua só para exportação/análise neste Mac."
    :"Abre cada corte no timestamp YouTube ou reproduz a lista filtrada em sequência, sem MP4 neste aparelho. Junta cortes à Minha selecção e guarda listas; sincronizam para o Mac como metadados."}
  ${meta.videoId?"":"Liga primeiro o YouTube não listado no Mac e sincroniza; os filtros e selecções ficam guardados na mesma."}</p></div>
  <span class="clipConsultBadge">${canEdit?"Mac · sincronizado":"iPad · YouTube"}</span></div>
  <div class="clipConsultKpis">
    <span><b id="clipConsultFilteredCount">${summary.uniqueTotal}/${options.uniqueTotal}</b><small>lances únicos filtrados</small></span>
    <span><b id="clipConsultDuration">${fmtClock(summary.durationSeconds)}</b><small>duração da sequência</small></span>
    <span><b id="clipConsultXg">${summary.xg?summary.xg.toFixed(2).replace(".",",")+" (n="+summary.xgShots+")":"—"}</b><small>xG total filtrado</small></span>
    <span><b id="clipConsultMyCount">${mineResolved.clips.length}</b><small>lances na Minha selecção</small></span>
  </div>
  <div class="clipConsultPlayerWrap">
    <iframe id="clipConsultPlayer" title="Cortes YouTube do jogo" loading="lazy"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen hidden></iframe>
    <div id="clipConsultPlayerEmpty" class="clipConsultPlayerEmpty">
      <b>Sequência YouTube</b><span>Escolhe uma lista e toca Reproduzir. Cada corte abre no início da janela e avança sozinho no fim.</span>
    </div>
  </div>
  <p class="hint" id="clipConsultStatus" role="status" aria-live="polite">Sequência parada.</p>
  <div class="clipConsultControls">
    <button type="button" id="clipConsultPlayFiltered" class="primary" ${meta.videoId?"":"disabled"}>▶ Reproduzir filtrados</button>
    <button type="button" id="clipConsultPlayMine" class="primary" ${meta.videoId&&mineResolved.clips.length?"":"disabled"}>▶ Minha selecção</button>
    <button type="button" id="clipConsultPrev">Anterior</button>
    <button type="button" id="clipConsultNext">Seguinte</button>
    <button type="button" id="clipConsultStop">Parar</button>
  </div>
  <div class="clipConsultFilters" aria-label="Filtros de consulta dos cortes">
    ${select("clipConsultCategory","Lista","Todas as listas",options.categories,filters.category)}
    ${select("clipConsultAthlete","Atleta","Todas as atletas",options.athletes,filters.athlete)}
    ${select("clipConsultZone","Zona","Todas as zonas",options.zones,filters.zone)}
    ${select("clipConsultSituation","Situação","Todas as situações",options.situations,filters.situation)}
    ${select("clipConsultSystem","Sistema","Todos os sistemas",options.systems,filters.system)}
    ${select("clipConsultSeven","Sete","Todos os setes",options.sevens,filters.seven)}
    <label class="clipConsultFilter"><span>Equipa</span><select id="clipConsultTeam">
      ${consultationOption("","As duas equipas",filters.team)}
      ${consultationOption("MinhaEquipa",g.teamName,filters.team)}
      ${consultationOption("Adversário",g.oppName,filters.team)}</select></label>
    <label class="clipConsultFilter"><span>Estado</span><select id="clipConsultStatusFilter">
      ${consultationOption("ativos","Activos",filters.status)}
      ${consultationOption("confirmado","Confirmados",filters.status)}
      ${consultationOption("proposto","Por rever",filters.status)}
      ${consultationOption("rejeitado","Rejeitados",filters.status)}
      ${consultationOption("todos","Todos",filters.status)}</select></label>
    <label class="clipConsultFilter clipConsultSearch"><span>Pesquisa</span>
      <input id="clipConsultSearch" type="search" placeholder="atleta, lance, zona…" value="${escHtml(filters.search||"")}"></label>
    <label class="clipConsultOnly"><input id="clipConsultOnlySelection" type="checkbox" ${filters.onlySelection?"checked":""}> Só Minha selecção</label>
    <button type="button" id="clipConsultClearFilters">Limpar filtros</button>
  </div>
  <div id="clipConsultList" class="clipConsultList"></div>
  <div class="clipSelectionSave">
    <h5>Listas guardadas</h5>
    <p class="hint">Guarda a Minha selecção ou os cortes filtrados com um nome. A lista guarda IDs, ordem e filtros nos metadados <b>posjogo</b>; aparece no outro aparelho depois de sincronizar. O vídeo continua no YouTube e o MP4 no Mac.</p>
    <div class="row"><input id="clipSelectionName" type="text" maxlength="80"
      placeholder="Nome da lista, ex.: Ataques 6-0" style="flex:2;font-size:16px;padding:12px">
    <button type="button" id="clipSelectionSaveMine" style="flex:1;padding:12px">Guardar Minha selecção</button>
    <button type="button" id="clipSelectionSaveFiltered" style="flex:1;padding:12px">Guardar filtrados</button></div>
    <div id="clipSavedSelections">${savedRows||'<p class="hint">Ainda sem listas guardadas neste jogo.</p>'}</div>
  </div></div>`;
}
function consultationCardRows(g,clips,myIds,groupsByRepId){
  const meta=postgameMeta(g);
  const health=clipHealthFor(g,meta).byId;
  const selected=new Set(myIds||[]);
  const currentId=clipConsultSequence&&clipConsultSequence.gameId===g.id&&
    clipConsultSequence.queue[clipConsultSequence.index]
    ?clipConsultSequence.queue[clipConsultSequence.index].id:null;
  return clips.map((clip,index)=>{
    const windowLabel=fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
    const youtube=meta.videoUrl?HandballPostgameSync.youtubeTimestampUrl(meta.videoUrl,clip.startSeconds):"";
    const xg=clip.xg==null?"":("xG total "+Number(clip.xg).toFixed(2).replace(".",",")+" (n="+clip.xgShots+")");
    const seven=clip.sevenCoverage==="exacto"?("sete exacto "+clip.seven.length+"+"+clip.sevenDefesa.length):
      clip.sevenCoverage==="parcial"?("sete parcial "+clip.seven.length+"/"+(clip.sevenExpected?.ataque??"?")+"+"+clip.sevenDefesa.length+"/"+(clip.sevenExpected?.defesa??"?")):"sete sem cobertura";
    const people=HandballClipConsultation.consultationClipPeople(clip);
    const athletePerson=people.find(person=>person.role==="atleta");
    const counterpartPerson=people.find(person=>person.role==="contraparte");
    const context=[clip.teamName+(clip.defendingTeamName?" vs "+clip.defendingTeamName:""),
      (athletePerson?athletePerson.label:clipPersonText(clip.athlete))+
        (counterpartPerson?" · contra "+counterpartPerson.label:""),
      clip.outcome,clip.type].filter(Boolean).join(" · ");
    const chips=[...(clip.categories||[]).map(clipCategoryLabel),clip.zone,clip.situation,
      clip.system,seven,xg].filter(Boolean);
    const group=groupsByRepId&&groupsByRepId.get(clip.id);
    const groupIds=group?[clip.id,...group.duplicateIds]:[clip.id];
    const inMine=groupIds.some(id=>selected.has(id));
    return `<article class="clipConsultItem${clip.id===currentId?" current":""}" data-consult-card="${escHtml(clip.id)}">
      <div class="clipConsultItemHead"><span class="clipConsultOrder">${index+1}</span>
      <span><b>${escHtml(clip.label)}</b> ${clipStatusBadge(clip)}${clipHealthBadge(health[clip.id])}${group&&group.duplicateIds.length?` <span class="clipStatusBadge">${group.duplicateIds.length+1} representações · 1 lance</span>`:""}
      <small>${escHtml(context)}</small></span></div>
      <div class="automaticClipTags">${chips.map(chip=>`<i>${escHtml(chip)}</i>`).join("")}</div>
      <small class="clipConsultWindow">YouTube ${windowLabel} · ${Math.max(0,clip.endSeconds-clip.startSeconds)}s · ${escHtml(clipConfidenceText(clip))}</small>
      <div class="clipConsultItemActions">
        <button type="button" data-consult-play="${escHtml(clip.id)}" ${meta.videoId&&clip.status!=="rejeitado"?"":"disabled"}>${clip.status==="rejeitado"?"Rejeitado":"▶ Ver corte"}</button>
        ${youtube?`<a href="${escHtml(youtube)}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ${fmtClock(clip.startSeconds)}</a>`:""}
        <button type="button" data-consult-toggle="${escHtml(clip.id)}" aria-pressed="${inMine}">${inMine?"★ Na Minha selecção":"☆ Minha selecção"}</button>
      </div></article>`;
  }).join("");
}
function renderConsultationList(g){
  const el=$("clipConsultList"); if(!el)return;
  const meta=postgameMeta(g);
  const filters=consultationFiltersFor(g);
  const clips=consultationClipsForGame(g,filters);
  clipConsultVisibleIds=clips.map(c=>c.id);
  const signature=JSON.stringify(filters)+"|"+clips.length+"|"+
    (clips[0]?clips[0].id:"")+"|"+(clips[clips.length-1]?clips[clips.length-1].id:"");
  if(clipConsultRenderState.gameId!==g.id||
     clipConsultRenderState.signature!==signature)
    clipConsultRenderState={gameId:g.id,signature,limit:CLIP_CONSULT_PAGE};
  const uniqueGroups=HandballClipConsultation.uniqueConsultationClips(clips);
  const shownGroups=uniqueGroups.slice(0,clipConsultRenderState.limit);
  const shownClips=shownGroups.map(group=>group.clip);
  const groupsByRepId=new Map(shownGroups.map(group=>[group.clip.id,group]));
  const summary=HandballClipConsultation.consultationSummary(clips);
  const mine=HandballClipConsultation.selectionConsultationClips(
    meta.clips||{},myClipSelection(meta));
  const setText=(id,value)=>{const n=$(id);if(n)n.textContent=value;};
  const allSummary=HandballClipConsultation.consultationSummary(
    Object.values(meta.clips||{}));
  setText("clipConsultFilteredCount",summary.uniqueTotal+"/"+allSummary.uniqueTotal);
  setText("clipConsultDuration",fmtClock(summary.durationSeconds));
  setText("clipConsultXg",summary.xg?summary.xg.toFixed(2).replace(".",",")+" (n="+summary.xgShots+")":"—");
  setText("clipConsultMyCount",String(mine.clips.length));
  const playMine=$("clipConsultPlayMine");
  if(playMine)playMine.disabled=!meta.videoId||!mine.clips.length;
  el.innerHTML=`<p class="hint">${summary.uniqueTotal} lance(s) único(s) em ${clips.length} corte(s) · ${summary.confirmed} confirmado(s), ${summary.proposed} por rever${summary.rejected?", "+summary.rejected+" rejeitado(s)":""}${summary.duplicateTotal?" · "+summary.duplicateTotal+" representação(ões) do mesmo lance fora do xG/duração/sequência":""} · sequência ${fmtClock(summary.durationSeconds)} · a mostrar ${shownClips.length} cartão(ões)${meta.videoId?"":" · YouTube por ligar no Mac"}.</p>`+
    (clips.length?`<div class="clipConsultGrid">${consultationCardRows(g,shownClips,myClipSelection(meta).clipIds,groupsByRepId)}</div>`+
      (shownGroups.length<uniqueGroups.length?`<p class="row"><button type="button" id="clipConsultMore" style="flex:1;padding:12px">Mostrar mais cartões (${uniqueGroups.length-shownGroups.length} lance(s) restante(s))</button></p>`:"")
      :'<p class="hint">Nenhum corte com estes filtros. Limpa um filtro ou junta cortes à Minha selecção.</p>');
  const more=$("clipConsultMore");
  if(more)more.onclick=()=>{
    clipConsultRenderState.limit+=CLIP_CONSULT_PAGE;
    renderConsultationList(g);};
  el.querySelectorAll("[data-consult-toggle]").forEach(btn=>btn.onclick=()=>{
    const result=toggleMySelectionForGame(g,btn.dataset.consultToggle);
    if(!result){mostrarMensagem("Escolhe primeiro o papel deste aparelho em Definições.");return;}
    save({touchGame:false}); renderConsultationList(g);
    mostrarMensagem(result.inSelection?"Corte junto à Minha selecção.":"Corte retirado da Minha selecção.");
  });
  el.querySelectorAll("[data-consult-play]").forEach(btn=>btn.onclick=()=>{
    const visible=consultationClipsForGame(g);
    playConsultationSequence(g,visible,"Lista filtrada",0,btn.dataset.consultPlay);
  });
}
function writeClipSelections(g,selections,deletedSelections){
  return writePostgameVideo(g,{selections,
    deletedSelections:deletedSelections||postgameMeta(g).deletedSelections||{}});
}
function upsertClipSelection(g,selection){
  const meta=postgameMeta(g);
  const now=new Date().toISOString();
  const prev=(meta.selections||[]).find(s=>s.id===selection.id)||
    {clipIds:[],members:{}};
  const nextIds=[...new Set((selection.clipIds||[]).map(String).filter(Boolean))];
  const members={...(prev.members||{}),...(selection.members||{})};
  nextIds.forEach((id,index)=>{
    const old=members[id];
    members[id]={...(old||{}),addedAt:old&&!old.removedAt?old.addedAt||now:now,
      removedAt:null,updatedAt:old&&!old.removedAt&&old.order===index?old.updatedAt||now:now,
      order:index};
  });
  (prev.clipIds||[]).forEach(id=>{
    if(!nextIds.includes(String(id)))
      members[id]={...(members[id]||{}),removedAt:now,updatedAt:now};
  });
  const next={...selection,clipIds:nextIds,members,updatedAt:now,updatedByRole:deviceRole(),
    createdAt:selection.createdAt||prev.createdAt||now};
  const selections=[...(meta.selections||[]).filter(s=>s.id!==next.id),next];
  const deleted={...(meta.deletedSelections||{})};
  delete deleted[next.id];
  writeClipSelections(g,selections,deleted);
  return HandballPostgameSync.normalizeClipSelection(next);
}
function toggleMySelectionForGame(g,clipId){
  if(!deviceRole())return null;
  const meta=postgameMeta(g);
  const mine=myClipSelection(meta);
  const group=HandballClipConsultation.uniqueConsultationClips(
    Object.values(meta.clips||{})).find(gr=>gr.clip.id===String(clipId)||
      gr.duplicateIds.includes(String(clipId)));
  const groupIds=group?[group.clip.id,...group.duplicateIds]:[String(clipId)];
  const wasIn=groupIds.some(id=>mine.clipIds.includes(id));
  const clipIds=wasIn?mine.clipIds.filter(id=>!groupIds.includes(id))
    :[...mine.clipIds,group?group.clip.id:String(clipId)];
  const selection=upsertClipSelection(g,{...mine,clipIds});
  return {selection,inSelection:!wasIn};
}
function saveNamedSelectionForGame(g,name,clipIds,filters){
  if(!deviceRole())return null;
  const cleanName=String(name||"").trim().slice(0,80);
  const ids=[...new Set((clipIds||[]).map(String).filter(Boolean))];
  if(!cleanName||!ids.length)return null;
  const id="lista-"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  return upsertClipSelection(g,{id,name:cleanName,clipIds:ids,filters:filters||{}});
}
function deleteNamedSelectionForGame(g,selectionId){
  if(!deviceRole()||selectionId===HandballPostgameSync.MY_CLIP_SELECTION_ID)return false;
  const meta=postgameMeta(g);
  if(!(meta.selections||[]).some(s=>s.id===selectionId))return false;
  writeClipSelections(g,(meta.selections||[]).filter(s=>s.id!==selectionId),
    {...(meta.deletedSelections||{}),[selectionId]:new Date().toISOString()});
  return true;
}
function loadSavedSelectionIntoMine(g,selectionId){
  const meta=postgameMeta(g);
  const saved=(meta.selections||[]).find(s=>s.id===selectionId);
  if(!saved)return null;
  return upsertClipSelection(g,{...myClipSelection(meta),clipIds:[...saved.clipIds],
    filters:{...(saved.filters||{})}});
}
function youtubePlayerCommand(func,args){
  const player=$("clipConsultPlayer");
  if(!player||!player.contentWindow)return false;
  player.contentWindow.postMessage(JSON.stringify({
    event:"command",func,args:args||[]}),"https://www.youtube-nocookie.com");
  return true;
}
function consultationStatusText(){
  if(!clipConsultSequence)return "Sequência parada.";
  const clip=clipConsultSequence.queue[clipConsultSequence.index];
  if(!clip)return "Sequência terminada.";
  return (clipConsultSequence.playing?"A reproduzir":"Sequência em pausa")+" · "+
    clipConsultSequence.label+" · corte "+(clipConsultSequence.index+1)+"/"+
    clipConsultSequence.queue.length+" · "+clip.label+" · YouTube "+
    fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
}
function updateConsultationStatus(){
  const el=$("clipConsultStatus");
  if(el)el.textContent=consultationStatusText();
  document.querySelectorAll("[data-consult-card]").forEach(card=>{
    const current=clipConsultSequence&&
      clipConsultSequence.queue[clipConsultSequence.index]&&
      card.dataset.consultCard===clipConsultSequence.queue[clipConsultSequence.index].id;
    card.classList.toggle("current",!!current);
  });
}
function showConsultationClip(g,index,autoplay){
  const meta=postgameMeta(g);
  if(!clipConsultSequence||!meta.videoId)return false;
  clipConsultSequence.index=Math.max(0,Math.min(
    clipConsultSequence.queue.length-1,index));
  const clip=clipConsultSequence.queue[clipConsultSequence.index];
  const player=$("clipConsultPlayer"),empty=$("clipConsultPlayerEmpty");
  if(!clip||!player)return false;
  clipConsultSequence.playing=!!autoplay;
  clipConsultSequence.lastAdvanceId=null;
  clipConsultSequence.seekIssuedAt=Date.now();
  clipConsultSequence.seekArmed=false;
  if(player.hidden||!player.src){
    player.src=HandballClipConsultation.youtubeEmbedUrl(
      meta.videoId,clip.startSeconds,{autoplay:!!autoplay,
        origin:window.location.origin});
    player.hidden=false;
    if(empty)empty.hidden=true;
    player.onload=()=>{
      if(player.contentWindow)player.contentWindow.postMessage(JSON.stringify({
        event:"listening",id:"clipConsultPlayer"}),"https://www.youtube-nocookie.com");
      if(clipConsultSequence&&clipConsultSequence.playing){
        youtubePlayerCommand("seekTo",[clip.startSeconds,true]);
        youtubePlayerCommand("playVideo",[]);
      }
    };
  }else{
    youtubePlayerCommand("seekTo",[clip.startSeconds,true]);
    youtubePlayerCommand(autoplay?"playVideo":"pauseVideo",[]);
  }
  updateConsultationStatus();
  player.scrollIntoView({behavior:"smooth",block:"center"});
  return true;
}
function playConsultationSequence(g,clips,label,startIndex,startClipId){
  const meta=postgameMeta(g);
  if(startClipId){
    const wanted=(clips||[]).find(c=>String(c.id)===String(startClipId));
    if(wanted&&wanted.status==="rejeitado"){
      mostrarMensagem("Corte rejeitado não entra na sequência.");return false;}
  }
  const built=HandballClipConsultation.consultationPlaybackQueue(
    clips||[],startClipId||null);
  const queue=built.queue;
  if(!meta.videoId){
    mostrarMensagem("Liga primeiro o YouTube não listado no Mac e sincroniza para o iPad.");return false;}
  if(!queue.length){
    mostrarMensagem("Sem cortes activos nesta lista para reproduzir.");return false;}
  clipConsultSequence={gameId:g.id,queue,
    index:startClipId?built.index:Math.max(0,Math.min(queue.length-1,startIndex||0)),
    label:label||"Sequência",playing:true,lastAdvanceId:null,
    seekIssuedAt:Date.now(),seekArmed:false};
  return showConsultationClip(g,clipConsultSequence.index,true);
}
function stepConsultationSequence(g,delta){
  if(!clipConsultSequence||clipConsultSequence.gameId!==g.id){
    mostrarMensagem("Reproduz primeiro uma lista de cortes.");return false;}
  return showConsultationClip(g,clipConsultSequence.index+delta,true);
}
function stopConsultationSequence(){
  if(clipConsultSequence)clipConsultSequence.playing=false;
  youtubePlayerCommand("pauseVideo",[]);
  updateConsultationStatus();
}
function bindConsultationMessage(g){
  if(clipConsultMessageBound)return;
  clipConsultMessageBound=true;
  window.addEventListener("message",event=>{
    if(!/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(event.origin))return;
    if(!clipConsultSequence||!clipConsultSequence.playing)return;
    let data=event.data;
    if(typeof data==="string"){try{data=JSON.parse(data);}catch(e){return;}}
    const info=data&&data.info;
    if(!info||!Number.isFinite(Number(info.currentTime)))return;
    const current=clipConsultSequence.queue[clipConsultSequence.index];
    if(!current||clipConsultSequence.lastAdvanceId===current.id)return;
    const advance=HandballClipConsultation.consultationSequenceMessageDecision(
      clipConsultSequence,Number(info.currentTime),Date.now());
    clipConsultSequence.seekArmed=advance.seekArmed;
    if(advance.action==="next"){
      clipConsultSequence.lastAdvanceId=current.id;
      const game=ctx.store.games.find(x=>x.id===clipConsultSequence.gameId)||g;
      showConsultationClip(game,advance.index,true);
    }else if(advance.action==="done"&&Number(info.currentTime)>=current.endSeconds-0.25){
      clipConsultSequence.lastAdvanceId=current.id;
      clipConsultSequence.playing=false;
      youtubePlayerCommand("pauseVideo",[]);
      const el=$("clipConsultStatus");
      if(el)el.textContent="Sequência terminada · "+clipConsultSequence.queue.length+" corte(s).";
    }
  });
}
function readConsultationFilters(g){
  const filters=consultationFiltersFor(g);
  const value=id=>{const el=$(id);return el?el.value:"";};
  filters.category=value("clipConsultCategory");
  filters.athlete=value("clipConsultAthlete");
  filters.zone=value("clipConsultZone");
  filters.situation=value("clipConsultSituation");
  filters.system=value("clipConsultSystem");
  filters.seven=value("clipConsultSeven");
  filters.team=value("clipConsultTeam");
  filters.status=value("clipConsultStatusFilter")||"ativos";
  filters.search=value("clipConsultSearch");
  const only=$("clipConsultOnlySelection");
  filters.onlySelection=!!(only&&only.checked);
  return filters;
}
function bindConsultationSection(g,rerender){
  if(!$("clipConsultList"))return;
  bindConsultationMessage(g);
  renderConsultationList(g);
  ["clipConsultCategory","clipConsultAthlete","clipConsultZone",
   "clipConsultSituation","clipConsultSystem","clipConsultSeven",
   "clipConsultTeam","clipConsultStatusFilter","clipConsultOnlySelection"]
    .forEach(id=>{const el=$(id);if(el)el.onchange=()=>{
      readConsultationFilters(g);renderConsultationList(g);};});
  const search=$("clipConsultSearch");
  if(search)search.oninput=()=>{
    window.clearTimeout(clipConsultSearchTimer);
    clipConsultSearchTimer=window.setTimeout(()=>{
      readConsultationFilters(g);renderConsultationList(g);},140);};
  const clear=$("clipConsultClearFilters");
  if(clear)clear.onclick=()=>{
    clipConsultFilters={gameId:g.id,status:"ativos",category:"",team:"",
      athlete:"",zone:"",situation:"",system:"",seven:"",search:"",
      onlySelection:false};
    rerender();
  };
  const playFiltered=$("clipConsultPlayFiltered");
  if(playFiltered)playFiltered.onclick=()=>
    playConsultationSequence(g,consultationClipsForGame(g,readConsultationFilters(g)),
      "Lista filtrada",0);
  const playMine=$("clipConsultPlayMine");
  if(playMine)playMine.onclick=()=>{
    const meta=postgameMeta(g);
    const resolved=HandballClipConsultation.selectionConsultationClips(
      meta.clips||{},myClipSelection(meta));
    playConsultationSequence(g,resolved.clips,"Minha selecção",0);
  };
  const prev=$("clipConsultPrev"),next=$("clipConsultNext"),stop=$("clipConsultStop");
  if(prev)prev.onclick=()=>stepConsultationSequence(g,-1);
  if(next)next.onclick=()=>stepConsultationSequence(g,1);
  if(stop)stop.onclick=stopConsultationSequence;
  const saveSelection=(ids,filters)=>{
    const nameEl=$("clipSelectionName");
    const selection=saveNamedSelectionForGame(g,nameEl?nameEl.value:"",ids,filters);
    if(!selection){
      mostrarMensagem("Dá um nome à lista e junta pelo menos um corte activo.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem("Lista guardada: "+selection.name+" ("+selection.clipIds.length+
      " corte(s)). Sincroniza para aparecer no outro aparelho.");
  };
  const saveMine=$("clipSelectionSaveMine");
  if(saveMine)saveMine.onclick=()=>
    saveSelection(myClipSelection(postgameMeta(g)).clipIds,{});
  const saveFiltered=$("clipSelectionSaveFiltered");
  if(saveFiltered)saveFiltered.onclick=()=>{
    const filters=readConsultationFilters(g);
    saveSelection(HandballClipConsultation.uniqueConsultationClips(consultationClipsForGame(g,filters)).map(gr=>gr.clip.id),{...filters});
  };
  document.querySelectorAll("[data-consult-saved-play]").forEach(btn=>btn.onclick=()=>{
    const meta=postgameMeta(g);
    const selection=(meta.selections||[]).find(s=>s.id===btn.dataset.consultSavedPlay);
    if(!selection)return;
    const resolved=HandballClipConsultation.selectionConsultationClips(
      meta.clips||{},selection);
    playConsultationSequence(g,resolved.clips,selection.name,0);
  });
  document.querySelectorAll("[data-consult-saved-load]").forEach(btn=>btn.onclick=()=>{
    const selection=loadSavedSelectionIntoMine(g,btn.dataset.consultSavedLoad);
    if(!selection)return;
    save({touchGame:false}); rerender();
    mostrarMensagem("Lista carregada na Minha selecção. Sincroniza para o outro aparelho ver.");
  });
  document.querySelectorAll("[data-consult-saved-delete]").forEach(btn=>btn.onclick=async()=>{
    if(!(await confirmarNaApp("Apagar esta lista guardada? Os cortes e o vídeo ficam intactos.")))return;
    if(deleteNamedSelectionForGame(g,btn.dataset.consultSavedDelete)){
      save({touchGame:false}); rerender();
      mostrarMensagem("Lista apagada. A sincronização propaga o apagamento sem ressuscitar cópia antiga.");
    }
  });
  if(clipConsultSequence&&clipConsultSequence.gameId===g.id&&
     clipConsultSequence.queue.length){
    const player=$("clipConsultPlayer"),empty=$("clipConsultPlayerEmpty");
    const clip=clipConsultSequence.queue[clipConsultSequence.index];
    const meta=postgameMeta(g);
    if(player&&clip&&meta.videoId){
      player.src=HandballClipConsultation.youtubeEmbedUrl(
        meta.videoId,clip.startSeconds,{autoplay:false,origin:window.location.origin});
      player.hidden=false;
      if(empty)empty.hidden=true;
      clipConsultSequence.playing=false;
      updateConsultationStatus();
    }
  }
}

function sessionSectionHtml(g){
  return `<h3>Segundo registador</h3>
  <p class="hint">Sem servidor próprio não há tempo real seguro: cada aparelho tem a sua autorização Drive e sincronizar a base inteira durante o jogo arrisca conflitos. O caminho seguro é por ficheiro de sessão: 1) exporta a sessão deste jogo e envia o ficheiro ao segundo registador antes do apito; 2) ele importa em Mais/plantéis → Importar JSON/sessão e regista no mesmo jogo; 3) no fim exporta a sessão dele; 4) importas aqui e os eventos fundem por identidade, sem duplicar. Código da sessão: <b>${escHtml(sessionCode(g))}</b></p>
  <p class="row"><button id="sessionExportBtn" style="flex:1;padding:12px;font-weight:800">Exportar sessão (2.º registador)</button></p>`;
}
function selectedClipIds(){
  return [...document.querySelectorAll("[data-clip-select]:checked")]
    .map(el=>el.dataset.clipSelect);
}
function updateClipSelectedCount(){
  const el=$("clipSelectedCount");
  if(el)el.textContent=selectedClipIds().length+" seleccionado(s)";
}
function renderClipList(g){
  const el=$("clipList"); if(!el)return;
  const meta=postgameMeta(g);
  const estado=$("clipEstado")?$("clipEstado").value:"ativos";
  const category=$("clipCategoria")?$("clipCategoria").value:"";
  const equipa=$("clipEquipa")?$("clipEquipa").value:"";
  const jogadora=$("clipJogadora")?$("clipJogadora").value:"";
  const health=clipHealthFor(g,meta).byId;
  const clips=Object.values(meta.clips||{})
    .filter(clip=>(estado==="todos"||(estado==="ativos"
        ?(clip.status!=="rejeitado"&&HandballClipConsultation.isSupportedConsultationClip(clip)):(estado==="obsoleto"||estado==="orfao")
        ?health[clip.id]&&health[clip.id].state===estado
        :clip.status===estado))&&
      (!category||(clip.categories||[]).includes(category))&&
      (!equipa||clip.team===equipa||clip.defendingTeam===equipa)&&
      (!jogadora||clip.athlete&&clip.athlete.nome===jogadora||
        clip.counterpart&&clip.counterpart.nome===jogadora))
    .sort((a,b)=>a.startSeconds-b.startSeconds||a.id.localeCompare(b.id));
  const signature=[estado,category,equipa,jogadora,clips.length].join("|");
  if(clipReviewRenderState.gameId!==g.id||clipReviewRenderState.signature!==signature)
    clipReviewRenderState={gameId:g.id,signature,limit:60};
  const shownClips=clips.slice(0,clipReviewRenderState.limit);
  clipReviewVisibleIds=shownClips.map(c=>c.id);
  const proposedVisible=shownClips.filter(c=>c.status==="proposto").length;
  el.innerHTML=`<p class="hint">${clips.length} corte(s) no filtro, a mostrar ${shownClips.length} (${proposedVisible} por rever nesta página; acções em lote visíveis só tocam nesta página)${(meta.videoUrl||hasLocalVideo(g))?"":" — liga o YouTube no Mac ou selecciona o MP4 local para abrir cada timestamp"}.</p>`+
    automaticClipRows(g,shownClips)+
    (shownClips.length<clips.length?`<p class="row"><button type="button" id="clipReviewMore" style="flex:1;padding:12px">Mostrar mais cortes (${clips.length-shownClips.length} restante(s))</button></p>`:"");
  const moreBtn=$("clipReviewMore");
  if(moreBtn)moreBtn.onclick=()=>{clipReviewRenderState.limit+=60;renderClipList(g);};
  el.querySelectorAll("[data-local-clip]").forEach(b=>b.onclick=()=>seekLocalVideo(g,Number(b.dataset.localClip)));
  el.querySelectorAll("[data-clip-select]").forEach(box=>box.onchange=updateClipSelectedCount);
  updateClipSelectedCount();
  if(deviceRole()!=="postgame")return;
  const rerender=clipReviewRerender||(()=>renderClipList(g));
  el.querySelectorAll("[data-clip-confirm]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"confirmar",[b.dataset.clipConfirm],rerender));
  el.querySelectorAll("[data-clip-confirm-one]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"confirmar",[b.dataset.clipConfirmOne],rerender,{onlyProposed:false}));
  el.querySelectorAll("[data-clip-reject]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"rejeitar",[b.dataset.clipReject],rerender,{onlyProposed:false}));
  el.querySelectorAll("[data-clip-return]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"proposto",[b.dataset.clipReturn],rerender));
  el.querySelectorAll("[data-clip-edit]").forEach(b=>b.onclick=()=>
    openClipEditor(g,b.dataset.clipEdit));
}
// Etapa 5: toda a revisao grava so no fragmento posjogo (clips + padroes
// de margem aprendidos). Jogos/eventos nunca mudam ao rever.
function writeClipReview(g,clips){
  writePostgameVideo(g,{clips});
  const patterns=HandballClipReview.learnMarginPatterns(ctx.store.posjogo);
  ctx.store.posjogo=HandballPostgameSync.normalizePostgameMetadata(
    {...ctx.store.posjogo,marginPatterns:patterns});
  return patterns;
}
function reviewClipsForGame(g,action,ids,options){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const fn=action==="confirmar"?HandballClipReview.confirmClips
    :action==="rejeitar"?HandballClipReview.rejectClips
    :HandballClipReview.returnClipsToProposed;
  const result=fn(meta.clips||{},ids||[],options||{});
  if(result.changed)writeClipReview(g,result.clips);
  return result;
}
function reviewClipsAction(g,action,ids,rerender,options){
  const result=reviewClipsForGame(g,action,ids,options);
  if(!result){mostrarMensagem("A revisão dos cortes só se faz no Mac em Pós-jogo.");return;}
  if(!result.changed){
    mostrarMensagem(action==="confirmar"?"Nenhum corte por rever seleccionado para confirmar."
      :"Nenhum corte seleccionado para esta acção.");return;}
  save({touchGame:false}); rerender();
  mostrarMensagem(result.changed+" corte(s) "+
    (action==="confirmar"?"confirmado(s)":action==="rejeitar"?"rejeitado(s)":"devolvido(s) a por rever")+
    ". Sincroniza para o iPad ver os estados.");
}
function correctAutomaticClip(g,clipId,patch){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const result=HandballClipReview.correctClipInMap(meta.clips||{},clipId,patch);
  if(result.ok)writeClipReview(g,result.clips);
  return result;
}
function applyMarginPatternsForGame(g){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const patterns=ctx.store.posjogo&&ctx.store.posjogo.marginPatterns;
  const result=HandballClipReview.applyMarginPatterns(meta.margins,patterns);
  if(result.applied.length)writePostgameVideo(g,{margins:result.margins});
  return result;
}
function openClipEditor(g,clipId){
  const clip=(postgameMeta(g).clips||{})[clipId];
  const editor=$("clipEditor");
  if(!clip||!editor)return;
  clipReviewEditingId=clipId;
  editor.hidden=false;
  $("clipEditorTitle").textContent="Corrigir · "+clip.label;
  $("clipEditStart").value=fmtClock(clip.startSeconds);
  $("clipEditEnd").value=fmtClock(clip.endSeconds);
  const athleteSelect=$("clipEditAthlete");
  const options=[{value:"",label:"Por identificar"}];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (g.rosters&&g.rosters[team]||[]).forEach((row,index)=>{
      if(!Array.isArray(row))return;
      options.push({value:team+"|"+index,
        label:((row[0]??"")+" "+(row[1]||"")).trim()+" · "+
          (team==="MinhaEquipa"?g.teamName:g.oppName),
        numero:row[0],nome:row[1],cipa:row[2]||null});
    });
  });
  const current=clip.athlete;
  const currentTeam=clip.athleteTeam||
    HandballClipConsultation.consultationClipPeople(clip)
      .find(person=>person.role==="atleta")?.team||"";
  const match=options.find(o=>o.value&&currentTeam&&
      o.value.split("|")[0]===currentTeam&&(current&&
    ((current.cipa&&o.cipa===current.cipa)||
     (String(o.numero??"")===String(current.numero??"")&&o.nome===current.nome))))||
    options.find(o=>o.value&&(current&&
    ((current.cipa&&o.cipa===current.cipa)||
     (String(o.numero??"")===String(current.numero??"")&&o.nome===current.nome))));
  if(current&&!match)options.push({value:"__actual__",
    label:clipPersonText(current)+" · actual"});
  athleteSelect.innerHTML=options.map(o=>
    `<option value="${escHtml(o.value)}">${escHtml(o.label)}</option>`).join("");
  athleteSelect.value=match?match.value:(current?"__actual__":"");
  const typeSelect=$("clipEditType");
  if(clip.type&&![...typeSelect.options].some(o=>o.value===clip.type)){
    const extra=document.createElement("option");
    extra.value=clip.type; extra.textContent=clip.type;
    typeSelect.appendChild(extra);
  }
  typeSelect.value=clip.type||"";
  document.querySelectorAll("[data-clip-edit-category]").forEach(box=>{
    box.checked=(clip.categories||[]).includes(box.dataset.clipEditCategory);
  });
  editor.scrollIntoView({behavior:"smooth",block:"center"});
}
function saveClipEditor(g,rerender){
  const clipId=clipReviewEditingId;
  const clip=(postgameMeta(g).clips||{})[clipId];
  if(!clip){mostrarMensagem("Escolhe primeiro um corte para corrigir.");return;}
  const start=parseVideoOffset($("clipEditStart").value);
  const end=parseVideoOffset($("clipEditEnd").value);
  if(start===null||end===null){
    mostrarMensagem("Indica início e fim do corte em mm:ss.");return;}
  const athleteValue=$("clipEditAthlete").value;
  let athlete=null,athleteTeam="";
  if(athleteValue==="__actual__"){
    athlete=clip.athlete;
    athleteTeam=clip.athleteTeam||
      HandballClipConsultation.consultationClipPeople(clip)
        .find(person=>person.role==="atleta")?.team||"";
  }else if(athleteValue){
    const [team,index]=athleteValue.split("|");
    const row=(g.rosters&&g.rosters[team]||[])[Number(index)];
    if(Array.isArray(row)){
      athlete={numero:row[0],nome:row[1],cipa:row[2]||null};
      athleteTeam=team;
    }
  }
  const categories=[...document.querySelectorAll("[data-clip-edit-category]:checked")]
    .map(box=>box.dataset.clipEditCategory);
  const result=correctAutomaticClip(g,clipId,{
    startSeconds:start,endSeconds:end,athlete,athleteTeam,
    type:$("clipEditType").value,categories});
  if(!result){mostrarMensagem("A correcção dos cortes só se faz no Mac em Pós-jogo.");return;}
  if(!result.ok){mostrarMensagem(result.error);return;}
  clipReviewEditingId=null;
  save({touchGame:false}); rerender();
  mostrarMensagem("Corte corrigido e confirmado. Padrões de margem actualizados; sincroniza para o iPad ver o estado.");
}
function generateAutomaticClipsForGame(g){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const generated=automaticClipsPreview(g,meta);
  const merged=HandballAutomaticClips.mergeGeneratedClips(
    meta.clips||{},meta.deletedClips||{},generated.clips);
  writePostgameVideo(g,{clips:merged.clips});
  return {...generated,merge:merged.summary};
}
// Etapas 3-5: toda a configuracao de video, cortes e revisao vive nos metadados pos-jogo
// (fragmento proprio), espelhada no jogo so para leitura. Guardar video no
// Mac nao toca em jogos/eventos; e a unica escrita devolvida a Drive.
function writePostgameVideo(g,patch){
  const now=new Date().toISOString();
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(ctx.store.posjogo,{
    deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  // Jogo apagado nao ressuscita por escrita tardia da UI.
  if(g&&ctx.store.deletedGames&&ctx.store.deletedGames[g.id]&&
     !(ctx.store.games||[]).some(x=>x.id===g.id))return postgameMeta(g);
  const prev=postgameMeta(g);
  // Prioridade 3: carimba versoes so nos campos de configuracao que
  // mudaram (link/offsets/margens/MP4/calibracao com tombstones), para a
  // fusao por campo nao ressuscitar apagados nem pisar o outro aparelho.
  const next=HandballPostgameSync.applyPostgamePatch(prev,
    {clips:prev.clips||{},deletedClips:prev.deletedClips||{},
     selections:prev.selections||[],deletedSelections:prev.deletedSelections||{},
     ...patch},now);
  ctx.store.posjogo.games[g.id]=next;
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(ctx.store.posjogo,{
    deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  const cleanNext=ctx.store.posjogo.games[g.id]||next;
  if((ctx.store.games||[]).some(x=>x.id===g.id))
    delete ctx.store.posjogo.deletedGames[g.id];
  g.videoUrl=cleanNext.videoUrl; g.videoOffsetSeconds=cleanNext.videoOffsets[1]||0;
  g.videoOffsets={...cleanNext.videoOffsets};
  if(cleanNext.localMp4)g.videoLocal={...cleanNext.localMp4}; else delete g.videoLocal;
  return cleanNext;
}
function readVideoMarginsFromForm(){
  const margins={};
  document.querySelectorAll("[data-video-margin]").forEach(input=>{
    const [key,side]=input.dataset.videoMargin.split(":");
    margins[key]=margins[key]||{};
    margins[key][side]=input.value;
  });
  return HandballPostgameSync.normalizeVideoMargins(margins);
}
function bindVideoSection(g,rerender){
  const videoRoot=document.querySelector('[data-game-section="video"]');
  const goNvidiaSettings=()=>{
    setTab("definicoes");
    const card=$("nvidiaSettingsCard"),input=$("nvidiaApiKey");
    if(card)card.scrollIntoView({behavior:"smooth",block:"start"});
    if(input&&!input.disabled)input.focus({preventScroll:true});
  };
  HandballVideoTabs.bindVideoWorkTabs(videoRoot,g.id,
    {goSettings:goNvidiaSettings});
  if(videoRoot)videoRoot.querySelectorAll("[data-nvidia-settings-go]")
    .forEach(button=>button.onclick=goNvidiaSettings);
  const exp=$("sessionExportBtn");
  if(exp)exp.onclick=()=>download(sessionFileName(g),sessionContent(g),"application/json");
  clipReviewRerender=rerender;
  ["clipEstado","clipCategoria","clipEquipa","clipJogadora"].forEach(id=>{
    const el=$(id); if(el)el.onchange=()=>renderClipList(g);
  });
  renderClipList(g);
  const player=$("localVideoPlayer");
  if(player&&hasLocalVideo(g))player.src=localVideoFiles.get(g.id).url;
  const plPrev=$("localPlaylistPrev"),plNext=$("localPlaylistNext"),plStop=$("localPlaylistStop");
  if(plPrev)plPrev.onclick=()=>stepLocalPlaylist(g,-1);
  if(plNext)plNext.onclick=()=>stepLocalPlaylist(g,1);
  if(plStop)plStop.onclick=()=>stopLocalPlaylist(true);
  updatePlaylistStatus();
  bindExportSection(g,rerender);
  bindConsultationSection(g,rerender);
  bindLocalAnalysisSection(g,rerender);
  bindNvidiaSection(g,rerender);
  bindTrackingPocSection(g,rerender);
  if(deviceRole()!=="postgame")return;
  const selectVisibleBtn=$("clipSelectVisibleBtn");
  if(selectVisibleBtn)selectVisibleBtn.onclick=()=>{
    document.querySelectorAll("[data-clip-select]").forEach(box=>{box.checked=true;});
    updateClipSelectedCount();};
  const confirmSelectedBtn=$("clipConfirmSelectedBtn");
  if(confirmSelectedBtn)confirmSelectedBtn.onclick=()=>
    reviewClipsAction(g,"confirmar",selectedClipIds(),rerender);
  const confirmVisibleBtn=$("clipConfirmVisibleBtn");
  if(confirmVisibleBtn)confirmVisibleBtn.onclick=()=>
    reviewClipsAction(g,"confirmar",clipReviewVisibleIds,rerender);
  const rejectSelectedBtn=$("clipRejectSelectedBtn");
  if(rejectSelectedBtn)rejectSelectedBtn.onclick=()=>
    reviewClipsAction(g,"rejeitar",selectedClipIds(),rerender);
  const patternsBtn=$("marginPatternsApplyBtn");
  if(patternsBtn)patternsBtn.onclick=()=>{
    const result=applyMarginPatternsForGame(g);
    if(!result){mostrarMensagem("Os padrões de margem só se aplicam no Mac em Pós-jogo.");return;}
    if(!result.applied.length){
      mostrarMensagem("Sem padrões novos para aplicar: corrige início/fim de cortes primeiro, ou as margens já estão nos valores aprendidos.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem("Padrões aplicados às margens ("+result.applied.join(", ")+
      "). Regenera os cortes automáticos para actualizar os propostos; os revistos não são pisados.");};
  const editSaveBtn=$("clipEditSaveBtn");
  if(editSaveBtn)editSaveBtn.onclick=()=>saveClipEditor(g,rerender);
  const editCancelBtn=$("clipEditCancelBtn");
  if(editCancelBtn)editCancelBtn.onclick=()=>{
    clipReviewEditingId=null;
    const editor=$("clipEditor"); if(editor)editor.hidden=true;};
  const generateBtn=$("automaticClipsGenerateBtn");
  if(generateBtn)generateBtn.onclick=()=>{
    const result=generateAutomaticClipsForGame(g);
    if(!result){mostrarMensagem("Os cortes automáticos só se geram no Mac em Pós-jogo.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem(result.summary.total+" corte(s) automático(s) guardado(s): "+
      result.merge.added+" novo(s), "+result.merge.updated+" actualizado(s), "+
      result.merge.unchanged+" sem alteração, "+result.merge.preservedReviewed+
      " revisto(s) preservado(s). Revê abaixo e sincroniza para o iPad ver os estados.");
  };

  const urlInput=$("videoUrlInput"),privacyConfirm=$("videoPrivacyConfirm");
  if(urlInput&&privacyConfirm)urlInput.oninput=()=>{
    const parsed=HandballPostgameSync.parseYouTubeUrl(urlInput.value);
    const meta=postgameMeta(g);
    if(!parsed||parsed.videoId!==meta.videoId||parsed.playlistId!==meta.playlistId)
      privacyConfirm.checked=false;
  };
  const saveBtn=$("videoSaveBtn");
  if(saveBtn)saveBtn.onclick=()=>{
    const raw=$("videoUrlInput").value.trim();
    const parsed=raw?HandballPostgameSync.parseYouTubeUrl(raw):null;
    const off1Raw=$("videoOffset1Input").value.trim();
    const off2Raw=$("videoOffset2Input").value.trim();
    const off1=parseVideoOffset(off1Raw);
    const off2=parseVideoOffset(off2Raw);
    if(raw&&!parsed){mostrarMensagem("Link inválido para esta etapa. Cola um vídeo YouTube ou vídeo dentro de playlist YouTube; vídeo nunca fica na Drive.");return;}
    if(parsed&&!$("videoPrivacyConfirm").checked){
      mostrarMensagem("Confirma primeiro que o vídeo/playlist YouTube está não listado.");return;}
    if(off1===null||off2===null){mostrarMensagem("Offset inválido. Usa segundos ou mm:ss, por exemplo 750 ou 12:30.");return;}
    // Offset em branco nao vira zero em silencio: 0 tem de ser explicito.
    if(!off1Raw||!off2Raw){mostrarMensagem("Indica os dois offsets de início de parte. Escreve 0 se a parte começa no início do vídeo; em branco não é assumido.");return;}
    const offsetsCheck=HandballPostgameSync.validateVideoOffsets(off1,off2);
    if(!offsetsCheck.ok){mostrarMensagem(offsetsCheck.error);return;}
    const prev=postgameMeta(g);
    const sameVideoPlaylist=parsed&&prev.videoId===parsed.videoId&&
      prev.playlistId===parsed.playlistId;
    writePostgameVideo(g,{
      videoUrl:parsed?parsed.url:"",
      privacyConfirmedAt:parsed?(sameVideoPlaylist&&prev.privacyConfirmedAt
        ?prev.privacyConfirmedAt:new Date().toISOString()):null,
      privacyConfirmedFor:parsed
        ?HandballPostgameSync.privacyConfirmationKey(parsed.videoId,parsed.playlistId):"",
      videoOffsets:{1:offsetsCheck.offset1,2:offsetsCheck.offset2},videoOffsetDefined:{1:true,2:true},
      margins:readVideoMarginsFromForm()
    });
    save({touchGame:false}); rerender();
  };
  const rm=$("videoRemoveBtn");
  if(rm)rm.onclick=async()=>{ if(await confirmarNaApp("Remover o link YouTube deste jogo? O vídeo em si não é apagado e a calibração/margens ficam guardadas.")){
    writePostgameVideo(g,{videoUrl:"",privacyConfirmedAt:null}); save({touchGame:false}); rerender(); } };

  const calibrationAdd=$("calibrationAddBtn");
  if(calibrationAdd)calibrationAdd.onclick=()=>{
    const events=clipEvents(g,{});
    const event=events[Number($("calibrationEvent").value)];
    const videoSecond=parseVideoOffset($("calibrationVideoSecond").value);
    const at=HandballPostgameSync.eventPartAndSecond(event);
    if(!event||!at){mostrarMensagem("Escolhe um evento conhecido com tempo registado.");return;}
    if(videoSecond===null){mostrarMensagem("Indica o segundo do vídeo onde esse lance acontece, em mm:ss ou segundos.");return;}
    const now=new Date().toISOString();
    const point={id:"cal-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
      eventId:event.id||null,part:at.part,eventSecond:at.eventSecond,videoSecond,
      label:videoEventLabel(g,event),createdAt:now,updatedAt:now};
    const prev=postgameMeta(g);
    writePostgameVideo(g,{calibrationPoints:[...prev.calibrationPoints,point]});
    save({touchGame:false}); rerender();
  };
  document.querySelectorAll("[data-calibration-remove]").forEach(btn=>{
    btn.onclick=()=>{
      const prev=postgameMeta(g);
      writePostgameVideo(g,{calibrationPoints:prev.calibrationPoints.filter(p=>p.id!==btn.dataset.calibrationRemove)});
      save({touchGame:false}); rerender();
    };
  });
  const calibrationApply=$("calibrationApplyBtn");
  if(calibrationApply)calibrationApply.onclick=()=>{
    const prev=postgameMeta(g);
    const summary=HandballPostgameSync.calibrationSummary(prev.calibrationPoints);
    if(!summary.totalPoints){mostrarMensagem("Adiciona primeiro um ponto conhecido.");return;}
    const offsets={...prev.videoOffsets};
    [1,2].forEach(part=>{
      if(summary.byPart[part].offset!=null)offsets[part]=Math.max(0,summary.byPart[part].offset);
    });
    const offsetsCheck=HandballPostgameSync.validateVideoOffsets(offsets[1],offsets[2]);
    if(!offsetsCheck.ok){mostrarMensagem("Calibração não aplicada: "+offsetsCheck.error);return;}
    writePostgameVideo(g,{videoOffsets:{1:offsetsCheck.offset1,2:offsetsCheck.offset2},videoOffsetDefined:{1:true,2:true}});
    save({touchGame:false}); rerender();
  };

  const localFile=$("videoLocalFile");
  if(localFile)localFile.onchange=async()=>{
    const f=localFile.files&&localFile.files[0]; if(!f)return;
    if(postgameOperationRunning(g)){
      mostrarMensagem("Há uma operação pós-jogo a correr com o MP4 actual. Cancela ou espera antes de trocar/remover o ficheiro.");
      localFile.value=""; return;
    }
    if(!/\.mp4$/i.test(f.name)&&(f.type&&f.type!=="video/mp4")){
      mostrarMensagem("Selecciona um ficheiro MP4."); return; }
    const previousRef=postgameMeta(g).localMp4;
    if(previousRef&&(previousRef.name!==f.name||
        (previousRef.size&&Math.abs(f.size-previousRef.size)/previousRef.size>0.01))){
      const ok=await confirmarNaApp("Este MP4 não bate com a referência guardada ("+
        (previousRef.name||"referência")+" vs "+f.name+
        "). Substituir a referência deste jogo? Cortes/offsets passam a apontar para este ficheiro.");
      if(!ok){localFile.value="";return;}
    }
    const generation=(localVideoGenerations.get(g.id)||0)+1;
    localVideoGenerations.set(g.id,generation);
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    const objectUrl=URL.createObjectURL(f);
    localVideoFiles.set(g.id,{url:objectUrl,name:f.name,file:f,generation});
    const reference={name:f.name,size:f.size,lastModified:f.lastModified||null,
      durationSeconds:null,selectedAt:new Date().toISOString(),deviceRole:"postgame"};
    writePostgameVideo(g,{localMp4:reference});
    save({touchGame:false});
    const probe=document.createElement("video");
    probe.preload="metadata"; probe.src=objectUrl;
    probe.onloadedmetadata=()=>{
      if(localVideoGenerations.get(g.id)!==generation)return;
      const duration=Number.isFinite(probe.duration)?Math.round(probe.duration):null;
      if(duration!=null){
        writePostgameVideo(g,{localMp4:{...reference,durationSeconds:duration}});
        save({touchGame:false});
      }
      if(document.getElementById("videoLocalStatus"))rerender();
    };
    probe.onerror=()=>{
      if(localVideoGenerations.get(g.id)!==generation)return;
      if(document.getElementById("videoLocalStatus"))rerender();
    };
    rerender();
  };
  const localRm=$("videoLocalRemoveBtn");
  if(localRm)localRm.onclick=()=>{
    if(postgameOperationRunning(g)){
      mostrarMensagem("Há uma operação pós-jogo a correr com o MP4 actual. Cancela ou espera antes de remover o ficheiro.");
      return;
    }
    localVideoGenerations.set(g.id,(localVideoGenerations.get(g.id)||0)+1);
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    localVideoFiles.delete(g.id);
    writePostgameVideo(g,{localMp4:null});
    save({touchGame:false}); rerender(); };
}
// Sessao do segundo registador: ficheiro com o mesmo jogo (mesmo id/codigo).
function sessionCode(g){
  const base=String(g.id||"")+"|"+(g.date||"")+"|"+(g.teamName||"")+"|"+(g.oppName||"");
  let h=0; for(let i=0;i<base.length;i++)h=((h<<5)-h+base.charCodeAt(i))|0;
  return "HM-"+String(g.id||"").slice(-6).toUpperCase()+"-"+Math.abs(h).toString(36).toUpperCase().slice(0,4);
}
function sessionContent(g){
  return JSON.stringify({schema:"handball_muse_session",version:1,code:sessionCode(g),
    exportedAt:new Date().toISOString(),exportedByDevice:ctx.store.deviceId||null,
    instrucoes:"Importar em Importar JSON/sessao. Registar no mesmo jogo. No fim exportar sessao e devolver o ficheiro para fusao sem duplicar.",
    game:g},null,2);
}
function sessionFileName(g){
  return "handball_muse_sessao_"+sessionCode(g).toLowerCase()+"_"+(g.date||"jogo")+".json";
}
function mergeSessionGame(incoming){
  const g=incoming&&incoming.schema==="handball_muse_session"?incoming.game:incoming;
  if(!g||!Array.isArray(g.events)) throw new Error("formato");
  normalizeGameKeys(g); g.videoUrl=sanitizeVideoUrl(g.videoUrl);
  const existing=g.id&&ctx.store.games.find(x=>x.id===g.id);
  if(!existing){
    if(!g.id)g.id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    g.updatedAt=new Date().toISOString(); delete ctx.store.deletedGames[g.id];
    ctx.store.games.push(g); ctx.store.current=g.id; ctx.game=g;
    if(ctx.store.fap&&ctx.store.fap.escaloes)HandballPriority.migrateInvertedGames(ctx.store);
    return {added:(g.events||[]).length,total:(g.events||[]).length,created:true,code:sessionCode(g)};
  }
  const deletedIds=new Set([...(existing.deletedEventIds||[]),...(g.deletedEventIds||[])]);
  const key=e=>e.id||[e.t,e.parte,e.equipa,e.numero,e.resultado,e.tipo,e.zona,e.situacao].join("|");
  const keys=new Set(existing.events.filter(e=>!deletedIds.has(e.id)).map(key));
  let added=0;
  (g.events||[]).forEach(e=>{
    if(deletedIds.has(e.id))return;
    const k=key(e);
    if(!keys.has(k)){existing.events.push(e);keys.add(k);added++;}
    else if(e.cipa){ const cur=existing.events.find(x=>key(x)===k&&!x.cipa); if(cur)Object.assign(cur,e); }
  });
  existing.events=existing.events.filter(e=>!deletedIds.has(e.id))
    .sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0));
  existing.deletedEventIds=[...deletedIds];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    const have=new Set((existing.rosters[team]||[]).map(p=>p[0]+"|"+p[1]));
    (g.rosters&&g.rosters[team]||[]).forEach(p=>{if(!have.has(p[0]+"|"+p[1]))existing.rosters[team].push(p);});
  });
  existing.videoUrl=sanitizeVideoUrl(existing.videoUrl);
  if(!existing.videoUrl&&g.videoUrl){existing.videoUrl=sanitizeVideoUrl(g.videoUrl);existing.videoOffsetSeconds=g.videoOffsetSeconds||0;existing.videoOffsets=g.videoOffsets||{1:existing.videoOffsetSeconds,2:existing.videoOffsetSeconds};}
  if(g.finished)existing.finished=true;
  existing.updatedAt=new Date().toISOString(); delete ctx.store.deletedGames[existing.id];
  ctx.store.current=existing.id; ctx.game=existing;
  if(ctx.store.fap&&ctx.store.fap.escaloes)HandballPriority.migrateInvertedGames(ctx.store);
  return {added,total:existing.events.length,created:false,code:sessionCode(existing)};
}
export const api = registerModule("07-export-drive-config.mjs", { download, gameFileBase, csvContent, csvField, sanitizeDerivedValue, assertDerivedNoCipa, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, hasLocalVideo, localVideoMeta, seekLocalVideo, playLocalPlaylist, stopLocalPlaylist, stepLocalPlaylist, clipEvents, postgameMeta, eventWindow, automaticClipsPreview, generateAutomaticClipsForGame, reviewClipsForGame, correctAutomaticClip, applyMarginPatternsForGame, currentExportPlan, timestampsManifestForGame, downloadTimestamps, recordClipSegments, exportClipsAction, cancelClipExport, supportedMp4Mime, consultationClipsForGame, analyzeLocalMp4ForGame, applyLocalAnalysisForGame, ignoreLocalAnalysisForGame, localAnalysisSectionHtml, runNvidiaPocForGame, applyNvidiaForGame, ignoreNvidiaForGame, nvidiaPocSectionHtml, runTrackingPocForGame, assignTrackingIdentityForGame, trackingPocSectionHtml, toggleMySelectionForGame, saveNamedSelectionForGame, deleteNamedSelectionForGame, playConsultationSequence, videoSectionHtml, sessionSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame, deviceRole, deviceDisplayName, firstConnectionConfirmed, invalidateDriveTrust, credentialValues, assertNoLocalCredentials, assertNoLocalCredentialsInText });
export { download, gameFileBase, csvContent, csvField, sanitizeDerivedValue, assertDerivedNoCipa, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, hasLocalVideo, localVideoMeta, seekLocalVideo, playLocalPlaylist, stopLocalPlaylist, stepLocalPlaylist, clipEvents, postgameMeta, eventWindow, automaticClipsPreview, generateAutomaticClipsForGame, reviewClipsForGame, correctAutomaticClip, applyMarginPatternsForGame, currentExportPlan, timestampsManifestForGame, downloadTimestamps, recordClipSegments, exportClipsAction, cancelClipExport, supportedMp4Mime, consultationClipsForGame, analyzeLocalMp4ForGame, applyLocalAnalysisForGame, ignoreLocalAnalysisForGame, localAnalysisSectionHtml, runNvidiaPocForGame, applyNvidiaForGame, ignoreNvidiaForGame, nvidiaPocSectionHtml, runTrackingPocForGame, assignTrackingIdentityForGame, trackingPocSectionHtml, toggleMySelectionForGame, saveNamedSelectionForGame, deleteNamedSelectionForGame, playConsultationSequence, videoSectionHtml, sessionSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame };
