// handball_muse modulo 01-utils-xg.mjs - utilidades gerais e interface.
// Arquitectura etapa 2: estatistica/xG/rating vivem no nucleo puro
// 01a-nucleo-estatistico.mjs. Este modulo reexporta esses nomes apenas
// por compatibilidade dos ecras existentes; codigo novo de calculo deve
// importar directamente do nucleo puro.
import { semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.94.0";
export { APP_VERSION } from "./00b-versao.mjs?v=v8.94.0";
export {
  EMPTY_ROSTERS, RESULTS, RESULT_LABELS, resultLabel, PAIR_RESULTS,
  pairInfo, pairPoints, pairLabel, SHOT_RESULTS, SITUACOES, XG, XG_MODEL,
  zoneOfEvent, xgCategoryOf, ratingOfPoints, RATING_MODEL,
  ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT,
  SAMPLE_RULES, sampleLabel, zoneRateStyle, compareRatingRows,
  compareGoalkeeperRows, ZONES, SPECIAL, SISTEMAS, semAcentos, escHtml,
  escAttr, xgOf, isAnnulledEvent, isStatisticalEvent, isShotEvent,
  knownXgOf, hasKnownXg, LOSS_RESULTS, isLossEventForTeam,
  isBlockedShotForTeam, paceTeamOfEvent, isPaceSimpleEvent,
  isPaceCompleteEvent, STATISTICAL_CONVENTIONS_PT, pointsOf,
  HandballStats
} from "./01a-nucleo-estatistico.mjs?v=v8.94.0";
export const seasonOf = date => { const d=new Date((date||new Date().toISOString().slice(0,10))+"T12:00:00");
  const y=d.getFullYear(), start=d.getMonth()>=6?y:y-1; return start+"-"+String(start+1).slice(2); };
export const COMPETITIONS = {};
// Etapa 3: escaloes sem fugas. FAP recolhido so existe para Senior/Sub18
// Feminino; outro escalao devolve null (estado vazio honesto), nunca cai
// para senior em silencio nem herda pelo nome da equipa.
export const ESCALOES = ["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"];
export const fapEscalaoKey = escalao => {
  const k=semAcentos(escalao||"").toLowerCase().replace(/\s+/g,"");
  return k==="seniorfeminino" ? "senior" : k==="sub18feminino" ? "sub18" : null;
};
export const slugId = txt => semAcentos(txt||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// Decimal portugues unico para ecrã/texto: nunca ".replace" literal nem
// ponto decimal em xG, rating, PACE, posses ou medias.
export const fmtPt = (value,digits=2) => {
  const n=Number(value);
  return Number.isFinite(n)?n.toFixed(digits).replace(".",","):"—";
};

// Posses ligadas vivem no modulo encapsulado 12-etapa4-posses.mjs.

// Etapa 6: URLs vindos de Drive/FAP/backup/sessao nunca entram crus em
// href/src. So http/https; javascript:/data:/vbscript: caem para vazio.
export const safeHttpUrl = raw => {
  try{ const u=new URL(String(raw||"").trim());
    return ["http:","https:"].includes(u.protocol) ? u.href : ""; }
  catch(e){ return ""; }
};
export const isDriveVideoUrl = raw => {
  const url=safeHttpUrl(raw); if(!url) return false;
  const host=new URL(url).hostname.toLowerCase();
  return host==="drive.google.com" || host.endsWith(".drive.google.com") ||
    host==="docs.google.com" || host.endsWith(".docs.google.com");
};
// Invariante: video nunca fica na Drive, em import/merge/restore tambem.
export const sanitizeVideoUrl = raw => {
  const url=safeHttpUrl(raw);
  return url && !isDriveVideoUrl(url) ? url : "";
};
export const isYouthEscalao = escalao => /sub\s*(16|18)|juvenil|junior/i.test(String(escalao||""));
// Imagens (fotos/logos) so da FPA por https: um fotoUrl/logoUrl vindo de
// backup/Drive adulterado nao pode apontar para dominio arbitrario (nem
// servir de beacon de tracking). Espelha o img-src apertado pedido ao CSP.
export const safeImageUrl = raw => {
  const url=safeHttpUrl(raw); if(!url) return "";
  const u=new URL(url), host=u.hostname.toLowerCase();
  return u.protocol==="https:" && (host==="fpa.pt"||host.endsWith(".fpa.pt")) ? url : "";
};
// Epoca da coleccao FAP recolhida: o bloco nao traz epoca no escalao, por
// isso infere-se da data de recolha/jogos. Sem isto, a coleccao corrente
// era apresentada como se fosse de uma epoca antiga pedida no relatorio.
export const fapCollectionSeason = (fap,esc) => {
  const explicit=(esc&&(esc.epoca||esc.season))||(fap&&(fap.epoca||fap.season));
  if(explicit) return String(explicit);
  const parseDate=v=>{ const s=String(v||"").trim(); if(!s) return "";
    let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return m[1]+"-"+m[2]+"-"+m[3];
    m=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    return m?m[3]+"-"+String(m[2]).padStart(2,"0")+"-"+String(m[1]).padStart(2,"0"):""; };
  const dates=[fap&&fap.actualizadoEm,fap&&fap.actualizado,fap&&fap.dataRecolha,
    esc&&esc.actualizado,
    ...(((esc&&esc.jogos)||[]).map(j=>j&&j.data)),
    ...(((esc&&esc.calendario)||[]).map(j=>j&&j.data))]
    .map(parseDate).filter(Boolean).sort();
  return dates.length?seasonOf(dates[dates.length-1]):"";
};
// Cache de fotos FPA (Cache Storage "fotos-fpa", servida pelo service
// worker): limite de entradas + expiracao por idade (cabecalho Date da
// resposta guardada), limpeza por URL ao apagar atleta/desligar jovens.
// Tudo best-effort e assincrono: nunca bloqueia render nem lanca.
export const PHOTO_CACHE_NAME="fotos-fpa";
export const PHOTO_CACHE_MAX_ENTRIES=320;
export const PHOTO_CACHE_MAX_AGE_DAYS=30;
const photoCacheCleared=new Set();
let photoPrunePromise=null;
export async function clearPhotoCacheUrls(urls){
  try{
    if(typeof caches==="undefined") return 0;
    const list=[...new Set((urls||[]).map(u=>safeImageUrl(u)).filter(Boolean))];
    if(!list.length) return 0;
    const cache=await caches.open(PHOTO_CACHE_NAME);
    let removed=0;
    for(const url of list) if(await cache.delete(url)) removed++;
    return removed;
  }catch(e){ return 0; }
}
export async function clearPhotoCacheAll(){
  try{ if(typeof caches==="undefined") return false;
    return await caches.delete(PHOTO_CACHE_NAME); }catch(e){ return false; }
}
export function schedulePhotoCacheClear(url){
  const clean=safeImageUrl(url);
  if(!clean||photoCacheCleared.has(clean)) return;
  photoCacheCleared.add(clean);
  clearPhotoCacheUrls([clean]).catch(()=>{});
}
export function prunePhotoCache(force){
  if(typeof caches==="undefined"||typeof localStorage==="undefined") return Promise.resolve(0);
  if(photoPrunePromise) return photoPrunePromise;
  const KEY="muse_andebol_fotos_cache_prune_v1";
  try{
    const last=Number(localStorage.getItem(KEY)||0);
    if(!force && Date.now()-last<86400000) return Promise.resolve(0);
    localStorage.setItem(KEY,String(Date.now()));
  }catch(e){}
  photoPrunePromise=(async()=>{
    try{
      const cache=await caches.open(PHOTO_CACHE_NAME);
      const keys=await cache.keys();
      const cutoff=Date.now()-PHOTO_CACHE_MAX_AGE_DAYS*86400000;
      const dated=[];
      let removed=0;
      for(const req of keys){
        let at=0;
        try{ const hit=await cache.match(req);
          at=hit?Date.parse(hit.headers.get("date")||"")||0:0; }catch(e){}
        dated.push({req,at});
        if(at&&at<cutoff){ if(await cache.delete(req)) removed++; }
      }
      const alive=dated.filter(d=>!(d.at&&d.at<cutoff))
        .sort((a,b)=>(a.at||0)-(b.at||0));
      while(alive.length>PHOTO_CACHE_MAX_ENTRIES){
        const old=alive.shift();
        if(await cache.delete(old.req)) removed++;
      }
      return removed;
    }catch(e){ return 0; }
    finally{ photoPrunePromise=null; }
  })();
  return photoPrunePromise;
}

// Feedback nao bloqueante: mensagens e confirmacoes dentro da app, texto
// sempre via textContent (sem innerHTML de dados importados). Confirmacoes
// destrutivas continuam duplas onde ja eram; so muda a superficie.
let feedbackQueue=[], feedbackShowing=false, feedbackTimer=null;
function feedbackHost(){
  if(typeof document==="undefined") return null;
  let h=document.getElementById("appFeedback");
  if(!h){h=document.createElement("div");h.id="appFeedback";h.className="appFeedback";
    h.setAttribute("aria-live","polite");document.body.appendChild(h);}
  return h;
}
function showNextFeedback(){
  const h=feedbackHost(); if(!h||feedbackShowing||!feedbackQueue.length)return;
  feedbackShowing=true; const item=feedbackQueue.shift();
  const box=document.createElement("div"); box.className="appToast "+(item.kind||"info");
  box.setAttribute("role",item.kind==="erro"?"alert":"status");
  const txt=document.createElement("span"); txt.textContent=String(item.message??"");
  const close=document.createElement("button"); close.type="button"; close.textContent="Fechar";
  close.setAttribute("aria-label","Fechar mensagem");
  const done=()=>{clearTimeout(feedbackTimer);box.remove();feedbackShowing=false;showNextFeedback();};
  close.onclick=done; box.append(txt,close); h.replaceChildren(box);
  feedbackTimer=setTimeout(done,Math.min(12000,Math.max(3500,String(item.message||"").length*45)));
}
export function mostrarMensagem(message,kind){
  const text=String(message??"");
  if(typeof document==="undefined") return text;
  feedbackQueue=[{message:text,kind:kind||(/erro|falh|inv[aá]lid|não foi|nao foi/i.test(text)?"erro":"info")}];
  feedbackShowing=false; clearTimeout(feedbackTimer); showNextFeedback(); return text;
}
export function confirmarNaApp(message,confirmLabel){
  if(typeof document==="undefined") return Promise.resolve(false);
  return new Promise(resolve=>{
    const overlay=document.createElement("div"); overlay.className="appConfirmOverlay";
    overlay.setAttribute("role","dialog"); overlay.setAttribute("aria-modal","true");
    const card=document.createElement("div"); card.className="appConfirmCard";
    const txt=document.createElement("p"); txt.id="appConfirmText";
    txt.textContent=String(message??"");
    overlay.setAttribute("aria-describedby","appConfirmText");
    const previousFocus=document.activeElement;
    const row=document.createElement("div"); row.className="row";
    const cancel=document.createElement("button"); cancel.type="button"; cancel.textContent="Cancelar";
    const ok=document.createElement("button"); ok.type="button"; ok.className="primary";
    ok.textContent=confirmLabel||"Confirmar";
    const done=value=>{document.removeEventListener("keydown",onKey);overlay.remove();
      if(previousFocus&&previousFocus.focus)previousFocus.focus();resolve(value);};
    const onKey=e=>{if(e.key==="Escape")done(false);
      if(e.key==="Tab"){const f=[cancel,ok],i=f.indexOf(document.activeElement);
        e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();}};
    cancel.onclick=()=>done(false); ok.onclick=()=>done(true);
    overlay.onclick=e=>{if(e.target===overlay)done(false);};
    document.addEventListener("keydown",onKey);
    row.append(cancel,ok); card.append(txt,row); overlay.appendChild(card);
    document.body.appendChild(overlay); cancel.focus();
  });
}
