// handball_muse modulo 07-export-drive-config.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { escHtml, semAcentos, xgOf } from "./01-utils-xg.mjs";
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
  a.href = URL.createObjectURL(new Blob([content],{type})); a.download = name; a.click(); }
const gameFileBase = () => "muse_andebol_"+ctx.game.date+"_"+semAcentos(ctx.game.name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function csvContent(g){ g=g||ctx.game;
  const head = "segundos,minuto,parte,equipa,numero,cipa,jogadora,resultado,tipo,zona,zona_baliza,jogada,situacao,sistema_defensivo,gr_minha_equipa,gr_adversario,xg\n";
  const body = g.events.map(e => [e.t,Math.floor(e.t/60),e.parte??"",e.equipa,e.numero??"",e.cipa??"",e.jogadora??"",
    e.resultado,e.tipo??"",e.zona??"",e.zonaBaliza??"",e.jogada??"",e.situacao,e.sistemaDefensivo??"",e.gr??"",e.grAdv??"",xgOf(e)??""].join(",")).join("\n");
  return head+body;
}
const jsonContent = g => { g=g||ctx.game; return JSON.stringify(Object.assign({},g,{
  _meta:{fonteCanonica:"handballmuse/00 - Base de Dados/handball_muse_base_dados.json",
    derivadoEm:new Date().toISOString(), revisaoBase:ctx.driveConfig.lastRevision||null,
    caminhoDrive:"handballmuse/"+driveGamePath(g).join("/")}
}),null,2); };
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
const driveStatus = msg => { $("driveStatus").textContent = msg; };
function saveDriveConfig(){
  localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(ctx.driveConfig));
}

// Etapa 2: video ligado a eventos. A app nao aloja video nem traz links:
// guarda apenas o link que o utilizador cola no jogo (sincroniza na Drive).
function validVideoUrl(url){
  try{ const u=new URL(String(url||"").trim()); return ["http:","https:"].includes(u.protocol)?u.href:""; }
  catch(e){ return ""; }
}
function parseVideoOffset(v){
  const s=String(v??"").trim(); if(!s) return 0;
  if(/^\d+$/.test(s)) return +s;
  const m=s.match(/^(?:(\d+):)?([0-5]?\d):([0-5]\d)$/);
  return m ? (+(m[1]||0))*3600+(+m[2])*60+(+m[3]) : null;
}
function videoSecond(g,e,preRoll){
  return Math.max(0,Math.round((Number(g&&g.videoOffsetSeconds)||0)+(Number(e&&e.t)||0)-(preRoll||0)));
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
  return [...(g.events||[])].sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0)).filter(e=>
    (!f.equipa||e.equipa===f.equipa)&&(!f.jogadora||(e.jogadora||"")===f.jogadora)&&
    (!f.resultado||e.resultado===f.resultado)&&(!f.tipo||(e.tipo||"")===f.tipo));
}
function videoSectionHtml(g){
  const players=[...new Set((g.events||[]).map(e=>e.jogadora).filter(Boolean))].sort();
  const results=[...new Set((g.events||[]).map(e=>e.resultado).filter(Boolean))].sort();
  const types=[...new Set((g.events||[]).map(e=>e.tipo).filter(Boolean))].sort();
  const opt=(v,label)=>`<option value="${escHtml(v)}">${escHtml(label||v)}</option>`;
  return `<h3>Vídeo do jogo</h3>
  <p class="hint">Cola o link do vídeo (YouTube, Vimeo, Drive ou outro). A app não aloja vídeo: guarda só o link neste jogo e sincroniza-o na Drive. Desfasamento = segundo do vídeo quando o relógio do jogo estava a 00:00 (ex.: 12:30 ou 750). Cada clip abre 5 segundos antes do evento; em alojamentos que ignoram o salto, salta manualmente para o minuto indicado.</p>
  <p class="row"><input id="videoUrlInput" type="url" inputmode="url" placeholder="Link do vídeo do jogo" value="${escHtml(g.videoUrl||"")}" style="flex:2;font-size:16px;padding:10px">
  <input id="videoOffsetInput" placeholder="Desfasamento mm:ss" value="${g.videoOffsetSeconds?fmtClock(g.videoOffsetSeconds):""}" style="flex:1;font-size:16px;padding:10px"></p>
  <p class="row"><button id="videoSaveBtn" class="primary" style="flex:1;padding:12px">Guardar link do vídeo</button>
  ${g.videoUrl?`<a href="${escHtml(validVideoUrl(g.videoUrl))}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;font-weight:900;padding:12px">▶ Abrir vídeo</a><button id="videoRemoveBtn" style="flex:1;padding:12px">Remover link</button>`:""}</p>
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
  el.innerHTML=`<p class="hint">${clips.length} clip(s)${g.videoUrl?"":" — guarda primeiro o link do vídeo para abrir cada clip"}.</p>`+
    clips.map(e=>`<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${e.numero??""} ${escHtml(e.jogadora||"")} · <b>${escHtml(e.resultado)}</b>${e.tipo?" · "+escHtml(e.tipo+(e.zona?" "+e.zona:"")):""}</span><span>${videoLinkHtml(g,e,"clip "+fmtClock(videoSecond(g,e,5)))}</span></div>`).join("");
}
function bindVideoSection(g,rerender){
  const saveBtn=$("videoSaveBtn"); if(!saveBtn)return;
  saveBtn.onclick=()=>{
    const url=validVideoUrl($("videoUrlInput").value);
    const off=parseVideoOffset($("videoOffsetInput").value);
    if($("videoUrlInput").value.trim()&&!url){alert("Link de vídeo inválido. Cola um endereço http/https completo.");return;}
    if(off===null){alert("Desfasamento inválido. Usa segundos ou mm:ss, por exemplo 750 ou 12:30.");return;}
    g.videoUrl=url; g.videoOffsetSeconds=off; g.updatedAt=new Date().toISOString();
    save(); rerender();
  };
  const rm=$("videoRemoveBtn");
  if(rm)rm.onclick=()=>{ if(confirm("Remover o link do vídeo deste jogo? O vídeo em si não é apagado.")){
    g.videoUrl=""; g.videoOffsetSeconds=0; g.updatedAt=new Date().toISOString(); save(); rerender(); } };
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
  normalizeGameKeys(g);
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
  if(!existing.videoUrl&&g.videoUrl){existing.videoUrl=g.videoUrl;existing.videoOffsetSeconds=g.videoOffsetSeconds||0;}
  if(g.finished)existing.finished=true;
  existing.updatedAt=new Date().toISOString(); delete ctx.store.deletedGames[existing.id];
  ctx.store.current=existing.id; ctx.game=existing;
  return {added,total:existing.events.length,created:false,code:sessionCode(existing)};
}
export const api = registerModule("07-export-drive-config.mjs", { download, gameFileBase, csvContent, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, clipEvents, videoSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame });
export { download, gameFileBase, csvContent, jsonContent, DRIVE_SCOPE, DRIVE_DATABASE_NAME, DRIVE_FAP_NAME, driveStatus, saveDriveConfig, validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, clipEvents, videoSectionHtml, renderClipList, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame };
