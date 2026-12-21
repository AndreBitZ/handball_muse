// handball_muse modulo 07-export-drive-config.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.48.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.48.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.48.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.48.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.48.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const driveGamePath = (...args) => callModule("driveGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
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
function csvContent(g){ g=g||ctx.game;
  const head = "segundos,minuto,parte,equipa,numero,jogadora,resultado,tipo,zona,zona_baliza,jogada,situacao,sistema_defensivo,gr_minha_equipa,gr_adversario,contraparte_equipa,contraparte_numero,contraparte_jogadora,contraparte_papel,xg\n";
  const body = (g.events||[]).map(e => [e.t,Number.isFinite(Number(e.t))?Math.floor(Number(e.t)/60):"",e.parte??"",e.equipa,e.numero??"",e.jogadora??"",
    e.resultado,e.tipo??"",e.zona??"",e.zonaBaliza??"",e.jogada??"",e.situacao,e.sistemaDefensivo??"",e.gr??"",e.grAdv??"",e.contraparteEquipa??"",e.contraparteNumero??"",e.contraparteJogadora??"",e.contrapartePapel??"",xgOf(e)??""]
    .map(csvField).join(",")).join("\n");
  return head+body;
}
const jsonContent = g => { g=g||ctx.game; return JSON.stringify(Object.assign({},g,{
  _meta:{fonteCanonica:"handballmuse/00 - Base de Dados/handball_muse_base_dados.json",
    derivadoEm:new Date().toISOString(), revisaoBase:ctx.driveConfig.lastRevision||null,
    caminhoDrive:"handballmuse/"+driveGamePath(g).join("/")}
})); };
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
  return !!(ctx.driveConfig.lastSync ||
    (ctx.driveConfig.firstConnection && ctx.driveConfig.firstConnection.status==="confirmed"));
}
function credentialValues(){
  return [ctx.driveConfig.clientId,ctx.driveConfig.apiKey,ctx.driveConfig.nvidiaApiKey]
    .filter(v=>typeof v==="string"&&v.length>=12);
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

// Etapa 2 + correccao fase 5: video NUNCA fica na Drive. Duas fontes:
// 1) link YouTube (ou outro online) com desfasamento, guardado no jogo;
// 2) ficheiro MP4 local seleccionado no aparelho/PC, sem upload nem
//    sincronizacao do ficheiro: guarda-se so metadados (nome/tamanho) como
//    referencia; o ficheiro nao viaja para outro aparelho pela Drive e tem
//    de ser seleccionado outra vez nesse aparelho. Object URL vive so em
//    memoria nesta sessao.
const localVideoFiles = new Map(); // gameId -> {url, name}
function hasLocalVideo(g){ return !!(g && localVideoFiles.has(g.id)); }
function localVideoMeta(g){ return (g && g.videoLocal) || null; }
function seekLocalVideo(g, seconds){
  const entry=g && localVideoFiles.get(g.id); if(!entry) return false;
  const player=document.getElementById("localVideoPlayer");
  if(!player) return false;
  if(player.src!==entry.url) player.src=entry.url;
  const go=()=>{ try{player.currentTime=Math.max(0,seconds||0); player.play();}catch(e){} };
  if(player.readyState>=1) go(); else player.addEventListener("loadedmetadata",go,{once:true});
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
    preRoll:opts.preRoll==null?5:opts.preRoll,clipSeconds:opts.clipSeconds||12,endAt:null};
  const player=document.getElementById("localVideoPlayer"); if(!player)return false;
  const startClip=()=>{
    if(!localPlaylist)return;
    const e=localPlaylist.queue[localPlaylist.index];
    const sec=videoSecond(g,e,localPlaylist.preRoll);
    localPlaylist.endAt=sec+localPlaylist.clipSeconds;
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
  const e=localPlaylist.queue[next],sec=videoSecond(g,e,localPlaylist.preRoll);
  localPlaylist.endAt=sec+localPlaylist.clipSeconds;seekLocalVideo(g,sec);updatePlaylistStatus();return true;
}
function validVideoUrl(url){ return sanitizeVideoUrl(url); }
function parseVideoOffset(v){
  const s=String(v??"").trim(); if(!s) return 0;
  if(/^\d+$/.test(s)) return +s;
  const m=s.match(/^(?:(\d+):)?(\d+):([0-5]\d)$/);
  return m ? (+(m[1]||0))*3600+(+m[2])*60+(+m[3]) : null;
}
function videoSecond(g,e,preRoll){
  return HandballPriority.videoSecond(g,e,preRoll||0);
}
function videoUrlAt(g,e,preRoll){
  const raw=validVideoUrl(g&&g.videoUrl); if(!raw) return "";
  const sec=videoSecond(g,e,preRoll), u=new URL(raw);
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
  const url=videoUrlAt(g,e,5);
  return url?` <a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ ${escHtml(label||"vídeo")}</a>`:"";
}
function clipEvents(g,f){
  f=f||{};
  return [...(g.events||[])].filter(e=>e.t!=null)
    .sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0)).filter(e=>
    (!f.equipa||e.equipa===f.equipa)&&(!f.jogadora||(e.jogadora||"")===f.jogadora)&&
    (!f.resultado||e.resultado===f.resultado)&&(!f.tipo||(e.tipo||"")===f.tipo));
}
function videoSectionHtml(g){
  const players=[...new Set((g.events||[]).map(e=>e.jogadora).filter(Boolean))].sort();
  const results=[...new Set((g.events||[]).map(e=>e.resultado).filter(Boolean))].sort();
  const types=[...new Set((g.events||[]).map(e=>e.tipo).filter(Boolean))].sort();
  const opt=(v,label)=>`<option value="${escHtml(v)}">${escHtml(label||v)}</option>`;
  return `<h3>Vídeo do jogo</h3>
  ${isYouthEscalao(g.escalao)?'<p class="warn">Escalão jovem/Sub18: sem partilha nova a partir da app. Privacidade do YouTube não verificada pela app; confirma que o vídeo não está público antes de guardar o link. MP4 local não sai deste aparelho.</p>':""}
  <p class="hint"><b>O vídeo nunca fica na Drive.</b> Ou cola o link do YouTube (online), ou selecciona o MP4 directo neste aparelho/PC. Do MP4 guarda-se só o nome/tamanho como referência: sem upload, sem sincronização do ficheiro — noutro aparelho tens de seleccionar o ficheiro outra vez. Desfasamentos por parte: segundo do vídeo no inicio da 1.ª parte e segundo do vídeo no inicio da 2.ª parte, para o intervalo nao deslocar os clips. Cada clip salta para 5 segundos antes do evento.</p>
  <p class="row"><input id="videoUrlInput" type="url" inputmode="url" placeholder="Link do vídeo do jogo" value="${escHtml(g.videoUrl||"")}" style="flex:2;font-size:16px;padding:10px"></p>
  <div class="row"><label style="flex:1">Inicio 1.ª parte no video<input id="videoOffset1Input" placeholder="mm:ss ou segundos" value="${HandballPriority.videoOffsets(g)[1]?fmtClock(HandballPriority.videoOffsets(g)[1]):""}" style="width:100%;font-size:16px;padding:10px"></label>
  <label style="flex:1">Inicio 2.ª parte no video<input id="videoOffset2Input" placeholder="mm:ss ou segundos" value="${HandballPriority.videoOffsets(g)[2]?fmtClock(HandballPriority.videoOffsets(g)[2]):""}" style="width:100%;font-size:16px;padding:10px"></label></div>
  <p class="row"><button id="videoSaveBtn" class="primary" style="flex:1;padding:12px">Guardar link do vídeo</button>
  ${g.videoUrl?`<a href="${escHtml(validVideoUrl(g.videoUrl))}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;font-weight:900;padding:12px">▶ Abrir vídeo</a><button id="videoRemoveBtn" style="flex:1;padding:12px">Remover link</button>`:""}</p>
  <p class="row"><label style="flex:1;padding:12px;font-weight:800;text-align:center;border:1px solid var(--border);border-radius:10px">Seleccionar MP4 local (sem upload)<input id="videoLocalFile" type="file" accept="video/mp4,.mp4" hidden></label>
  ${g.videoLocal?`<button id="videoLocalRemoveBtn" style="flex:1;padding:12px">Remover referência MP4</button>`:""}</p>
  <p class="hint" id="videoLocalStatus">${hasLocalVideo(g)?"MP4 local seleccionado neste aparelho: "+escHtml(localVideoFiles.get(g.id).name)+" — clips saltam no leitor abaixo."
    :(g.videoLocal?"Referência MP4 guardada: "+escHtml(g.videoLocal.name||"")+" — selecciona o ficheiro neste aparelho para ver clips. O ficheiro não viaja pela Drive."
    :"Sem MP4 local seleccionado.")}</p>
  <video id="localVideoPlayer" controls playsinline preload="metadata" style="width:100%;max-height:60vh;background:#000;border-radius:12px;${hasLocalVideo(g)?"":"display:none"}"></video>
  <p class="hint" id="localPlaylistStatus">Playlist continua MP4 parada. YouTube abre cada clip por timestamp.</p>
  <p class="row"><button id="localPlaylistPrev" style="flex:1;padding:12px">Clip anterior</button>
  <button id="localPlaylistNext" style="flex:1;padding:12px">Clip seguinte</button>
  <button id="localPlaylistStop" style="flex:1;padding:12px">Parar playlist</button></p>
  <h3>Clips por evento</h3>
  <div class="row">
    <select id="clipEquipa" style="flex:1"><option value="">As duas equipas</option>${opt("MinhaEquipa",g.teamName)}${opt("Adversário",g.oppName)}</select>
    <select id="clipJogadora" style="flex:1"><option value="">Todas as jogadoras</option>${players.map(x=>opt(x)).join("")}</select>
  </div>
  <div class="row" style="margin-top:6px">
    <select id="clipResultado" style="flex:1"><option value="">Todos os resultados</option>${results.map(x=>opt(x)).join("")}</select>
    <select id="clipTipo" style="flex:1"><option value="">Todos os tipos</option>${types.map(x=>opt(x)).join("")}</select>
  </div>
  <div id="clipList" style="margin-top:8px"></div>
  <h3>Segundo registador</h3>
  <p class="hint">Sem servidor próprio não há tempo real seguro: cada aparelho tem a sua autorização Drive e sincronizar a base inteira durante o jogo arrisca conflitos. O caminho seguro é por ficheiro de sessão: 1) exporta a sessão deste jogo e envia o ficheiro ao segundo registador antes do apito; 2) ele importa em Mais/plantéis → Importar JSON/sessão e regista no mesmo jogo; 3) no fim exporta a sessão dele; 4) importas aqui e os eventos fundem por identidade, sem duplicar. Código da sessão: <b>${escHtml(sessionCode(g))}</b></p>
  <p class="row"><button id="sessionExportBtn" style="flex:1;padding:12px;font-weight:800">Exportar sessão (2.º registador)</button></p>`;
}
function renderClipList(g){
  const el=$("clipList"); if(!el)return;
  const f={equipa:$("clipEquipa").value,jogadora:$("clipJogadora").value,
    resultado:$("clipResultado").value,tipo:$("clipTipo").value};
  const clips=clipEvents(g,f);
  el.innerHTML=`<p class="hint">${clips.length} clip(s)${(g.videoUrl||hasLocalVideo(g))?"":" — guarda o link YouTube ou selecciona o MP4 local para abrir cada clip"}.</p>
    ${hasLocalVideo(g)&&clips.length?'<p class="row"><button id="clipPlaylistPlay" class="primary" style="flex:1;padding:14px">▶ Ver playlist continua MP4</button></p>':""}`+
    clips.map(e=>`<div class="gameRow"><span>${escHtml(e.parte||1)}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${escHtml(e.numero??"")} ${escHtml(e.jogadora||"")} · <b>${escHtml(resultLabel(e.resultado))}</b>${e.tipo?" · "+escHtml(e.tipo+(e.zona?" "+e.zona:"")):""}</span><span>${hasLocalVideo(g)?`<button data-local-clip="${videoSecond(g,e,5)}" style="padding:8px;font-weight:900">▶ clip MP4</button>`:videoLinkHtml(g,e,"clip "+fmtClock(videoSecond(g,e,5)))}</span></div>`).join("");
  const playBtn=$("clipPlaylistPlay");
  if(playBtn)playBtn.onclick=()=>playLocalPlaylist(g,clips,{label:"clips filtrados"});
  el.querySelectorAll("[data-local-clip]").forEach(b=>b.onclick=()=>seekLocalVideo(g,Number(b.dataset.localClip)));
}
// Etapa 2: link/offsets vivem nos metadados pos-jogo (fragmento proprio),
// espelhados no jogo so para leitura. Guardar video nao toca no jogo nem
// nos eventos: no Mac isto e a unica escrita devolvida a Drive.
function writePostgameVideo(g,url,off1,off2){
  const now=new Date().toISOString();
  ctx.store.posjogo=HandballPostgameSync.normalizePostgameMetadata(ctx.store.posjogo);
  const prev=ctx.store.posjogo.games[g.id]||{clips:{},deletedClips:{}};
  ctx.store.posjogo.games[g.id]={videoUrl:url,videoOffsets:{1:off1,2:off2},
    clips:prev.clips||{},deletedClips:prev.deletedClips||{},updatedAt:now};
  delete ctx.store.posjogo.deletedGames[g.id];
  g.videoUrl=url; g.videoOffsetSeconds=off1; g.videoOffsets={1:off1,2:off2};
}
function bindVideoSection(g,rerender){
  const saveBtn=$("videoSaveBtn"); if(!saveBtn)return;
  saveBtn.onclick=()=>{
    const url=validVideoUrl($("videoUrlInput").value);
    const off1=parseVideoOffset($("videoOffset1Input").value);
    const off2=parseVideoOffset($("videoOffset2Input").value);
    if($("videoUrlInput").value.trim()&&!url){mostrarMensagem("Link de vídeo inválido. Cola um endereço http/https completo.");return;}
    if($("videoUrlInput").value.trim()&&!url){mostrarMensagem("O vídeo não fica na Drive nem aceita link inválido. Usa link YouTube ou selecciona o MP4 local neste aparelho.");return;}
    if(off1===null||off2===null){mostrarMensagem("Desfasamento inválido. Usa segundos ou mm:ss, por exemplo 750 ou 12:30.");return;}
    writePostgameVideo(g,url,off1,off2);
    save(); rerender();
  };
  const rm=$("videoRemoveBtn");
  if(rm)rm.onclick=async()=>{ if(await confirmarNaApp("Remover o link do vídeo deste jogo? O vídeo em si não é apagado.")){
    writePostgameVideo(g,"",0,0); save(); rerender(); } };
  const localFile=$("videoLocalFile");
  if(localFile)localFile.onchange=()=>{
    const f=localFile.files&&localFile.files[0]; if(!f)return;
    if(!/\.mp4$/i.test(f.name)&&(f.type&&f.type!=="video/mp4")){
      mostrarMensagem("Selecciona um ficheiro MP4."); return; }
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    localVideoFiles.set(g.id,{url:URL.createObjectURL(f),name:f.name});
    // So metadados/referencia; o ficheiro nunca e enviado nem sincronizado.
    g.videoLocal={name:f.name,size:f.size,lastModified:f.lastModified||null,type:f.type||"video/mp4"};
    save(); rerender();
  };
  const localRm=$("videoLocalRemoveBtn");
  if(localRm)localRm.onclick=()=>{
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    localVideoFiles.delete(g.id); delete g.videoLocal;
    save(); rerender(); };
  const player=$("localVideoPlayer");
  if(player&&hasLocalVideo(g))player.src=localVideoFiles.get(g.id).url;
  const plPrev=$("localPlaylistPrev"),plNext=$("localPlaylistNext"),plStop=$("localPlaylistStop");
  if(plPrev)plPrev.onclick=()=>stepLocalPlaylist(g,-1);
  if(plNext)plNext.onclick=()=>stepLocalPlaylist(g,1);
  if(plStop)plStop.onclick=()=>stopLocalPlaylist(true);
  updatePlaylistStatus();
  ["clipEquipa","clipJogadora","clipResultado","clipTipo"].forEach(id=>$(id).onchange=()=>renderClipList(g));
  renderClipList(g);
  const exp=$("sessionExportBtn");
  if(exp)exp.onclick=()=>download(sessionFileName(g),sessionContent(g),"application/json");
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
  return {added,total:existing.events.length,created:false,code:sessionCode(existing)};
}
export const api = registerModule("07-export-drive-config.mjs", { download, gameFileBase, csvContent, csvField, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, hasLocalVideo, localVideoMeta, seekLocalVideo, playLocalPlaylist, stopLocalPlaylist, stepLocalPlaylist, clipEvents, videoSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame, deviceRole, deviceDisplayName, firstConnectionConfirmed, credentialValues, assertNoLocalCredentials, assertNoLocalCredentialsInText });
export { download, gameFileBase, csvContent, csvField, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, hasLocalVideo, localVideoMeta, seekLocalVideo, playLocalPlaylist, stopLocalPlaylist, stepLocalPlaylist, clipEvents, videoSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame };
