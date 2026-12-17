// handball_muse modulo 01-utils-xg.mjs - Constantes, utilidades e tabela xGolo.
// ES module do nucleo. Exports explicitos; globais de compatibilidade
// apenas para os modulos classicos ainda nao convertidos.
export const APP_VERSION="v8.25.3";
export const EMPTY_ROSTERS = () => ({MinhaEquipa:[], "Adversário":[]});
export const RESULTS = ["Golo","Defesa","Fora / Poste","Perda Bola","Falha Técnica","Falta Sofrida","Roubo Sofrido","Bloco","Roubo Feito","7m","Exclusão 2'","Time-out","Desqualificação"];
export const SHOT_RESULTS = ["Golo","Defesa","Fora / Poste"];
export const SITUACOES = ["Igualdade","Superioridade","Inferioridade","7x6"];
export const XG = {"CA":0.838,"Pivot Centro":0.833,"7m":0.740,"BA":0.654,"Penetração Dir":0.635,"6m Dir":0.635,
  "Penetração Esq":0.583,"6m Esq":0.583,"Ponta Esq":0.577,"Penetração Centro":0.544,"6m Centro":0.544,
  "Pivot Esq":0.500,"Ponta Dir":0.427,"9m Centro":0.411,"9m Dir":0.250,"9m Esq":0.214,
  // Etapa 2: Pivot Dir bruto 0,950 veio de n=9 (9/9), artefacto. Ate ao
  // refit de Jan/Mar fica limitado ao tecto credível de pivot (Centro).
  "Pivot Dir":0.833};
// Amostra do modelo: total conhecido e unica categoria com n documentado.
// Nao inventar n das restantes categorias; nos agregados mostra-se o n
// observado nesse recorte (remates), nao o n do ajustamento.
export const XG_MODEL = Object.freeze({ totalShots:459, source:"senior J1-J5",
  capped:{ "Pivot Dir":{ raw:0.950, used:0.833, n:9, goals:9,
    note:"Pivot Dir limitado a 0,833: valor bruto 0,950 de n=9 (9/9) e artefacto ate ao refit Jan/Mar" } } });
export const zoneOfEvent = ev => {
  if(!ev || !ev.tipo) return "";
  if(ev.tipo.startsWith("CA")) return "CA";
  if(ev.tipo==="7m" || ev.tipo==="BA") return ev.tipo;
  return (ev.tipo+" "+(ev.zona||"")).trim();
};
export const xgCategoryOf = ev => zoneOfEvent(ev);
export const ratingOfPoints = pts => Math.max(4,Math.min(10,6.5+((pts??100)-100)/18));
export const ZONES = [
  ["Ponta Esq","Ponta","Esq",10,10,100,80],["Penetração Esq","Penetração","Esq",120,10,115,80],
  ["Penetração Centro","Penetração","Centro",245,10,110,80],["Penetração Dir","Penetração","Dir",365,10,115,80],
  ["Ponta Dir","Ponta","Dir",490,10,100,80],
  ["Pivot Esq","Pivot","Esq",120,100,115,80],["Pivot Centro","Pivot","Centro",245,100,110,80],
  ["Pivot Dir","Pivot","Dir",365,100,115,80],
  ["6mt Esq","6m","Esq",120,190,115,80],["6mt Centro","6m","Centro",245,190,110,80],
  ["6mt Dir","6m","Dir",365,190,115,80],
  ["9mt Esq","9m","Esq",120,280,115,80],["9mt Centro","9m","Centro",245,280,110,80],
  ["9mt Dir","9m","Dir",365,280,115,80]
];
export const SPECIAL = ["CA 1ª","CA 2ª","CA 3ª","7m","BA"];
export const SISTEMAS = ["6-0","5-1","3-2-1","4-2","Individual","Outra"];

// Regra do André: nomes de jogadoras nunca levam acentos nem letras especiais,
// para os ficheiros criados não terem erros nos nomes.
export const semAcentos = txt => (txt||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/[^A-Za-z0-9 .'-]/g,"").replace(/\s+/g," ").trim();
export const seasonOf = date => { const d=new Date((date||new Date().toISOString().slice(0,10))+"T12:00:00");
  const y=d.getFullYear(), start=d.getMonth()>=6?y:y-1; return start+"-"+String(start+1).slice(2); };
export const COMPETITIONS = {};
// Etapa 3: escaloes sem fugas. FAP recolhido so existe para Senior/Sub18
// Feminino; outro escalao devolve null (estado vazio honesto), nunca cai
// para senior em silencio nem herda pelo nome da equipa.
export const ESCALOES = ["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"];
export const fapEscalaoKey = escalao =>
  escalao==="Sénior Feminino" ? "senior" :
  escalao==="Sub18 Feminino" ? "sub18" : null;
export const slugId = txt => semAcentos(txt||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

// Posses ligadas vivem no modulo encapsulado 12-etapa4-posses.mjs.

export const escHtml = txt => String(txt??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const escAttr = escHtml;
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

export function xgOf(ev){
  if(!SHOT_RESULTS.includes(ev.resultado)) return null;
  if(ev.tipo && ev.tipo.startsWith("CA")) return XG["CA"];
  return XG[ev.tipo+" "+ev.zona] ?? XG[ev.tipo] ?? null;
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
    const txt=document.createElement("p"); txt.textContent=String(message??"");
    const row=document.createElement("div"); row.className="row";
    const cancel=document.createElement("button"); cancel.type="button"; cancel.textContent="Cancelar";
    const ok=document.createElement("button"); ok.type="button"; ok.className="primary";
    ok.textContent=confirmLabel||"Confirmar";
    const done=value=>{document.removeEventListener("keydown",onKey);overlay.remove();resolve(value);};
    const onKey=e=>{if(e.key==="Escape")done(false);};
    cancel.onclick=()=>done(false); ok.onclick=()=>done(true);
    overlay.onclick=e=>{if(e.target===overlay)done(false);};
    document.addEventListener("keydown",onKey);
    row.append(cancel,ok); card.append(txt,row); overlay.appendChild(card);
    document.body.appendChild(overlay); cancel.focus();
  });
}
