// handball_muse modulo 01-utils-xg.mjs - Constantes, utilidades e tabela xGolo.
// ES module do nucleo. Exports explicitos; globais de compatibilidade
// apenas para os modulos classicos ainda nao convertidos.
export const APP_VERSION="v8.90.0";
export const EMPTY_ROSTERS = () => ({MinhaEquipa:[], "Adversário":[]});
export const RESULTS = ["Golo","Defesa","Fora / Poste","Perda Bola","Falha Técnica","Falta Sofrida","Roubo Sofrido","Bloco Sofrido","Bloco","Roubo Feito","7m","Exclusão 2'","Time-out","Desqualificação"];
// Bloco/Roubo sao eventos a pares num so registo: a jogadora principal
// (equipa/numero/jogadora/cipa) e a contraparte adversaria identificada
// depois (contraparte*). Semantica fixada pelo Andre (19 Dez 2026): tocar
// na atleta e escolher Bloco/Roubo significa que ESSA atleta sofreu; a
// adversaria escolhida a seguir fez. Na Recolha nao ha botoes Bloco Feito/
// Roubo Feito; esses valores ficam so para editor e eventos antigos.
// Os valores guardados nao mudam (Bloco Sofrido/Bloco/Roubo Sofrido/
// Roubo Feito), para eventos antigos nunca serem reinterpretados ao
// contrario; resultLabel e so a leitura no ecra. Sem identificacao, as
// equipas contam na mesma (fez/sofreu) e a individual fica por identificar.
export const RESULT_LABELS = {"Bloco Sofrido":"Bloco Sofrido","Bloco":"Bloco Feito",
  "Roubo Sofrido":"Roubo Sofrido","Roubo Feito":"Roubo Feito"};
export const resultLabel = r => RESULT_LABELS[r] || r;
export const PAIR_RESULTS = ["Bloco Sofrido","Bloco","Roubo Sofrido","Roubo Feito"];
export const pairInfo = ev => {
  if(!ev || !PAIR_RESULTS.includes(ev.resultado)) return null;
  const kind = ev.resultado.startsWith("Bloco") ? "bloco" : "roubo";
  const primaryRole = ev.resultado.endsWith("Sofrido") ? "sofreu" : "fez";
  const otherTeam = ev.equipa==="MinhaEquipa" ? "Adversário" : "MinhaEquipa";
  const primary = {equipa:ev.equipa,numero:ev.numero??null,jogadora:ev.jogadora||null,
    cipa:ev.cipa?String(ev.cipa):null,identified:!!(ev.jogadora||ev.numero!=null||ev.cipa)};
  const counterpart = {equipa:otherTeam,numero:ev.contraparteNumero??null,
    jogadora:ev.contraparteJogadora||null,cipa:ev.contraparteCipa?String(ev.contraparteCipa):null,
    identified:!!(ev.contraparteJogadora||ev.contraparteNumero!=null||ev.contraparteCipa)};
  const maker = primaryRole==="fez" ? primary : counterpart;
  const victim = primaryRole==="sofreu" ? primary : counterpart;
  return {kind,primaryRole,counterpartRole:primaryRole==="fez"?"sofreu":"fez",
    primary,counterpart,maker,victim,makerTeam:maker.equipa,victimTeam:victim.equipa};
};
export const pairPoints = (kind,role) =>
  kind==="bloco" ? (role==="fez"?4:-4) : (role==="fez"?6:-8);
export const pairLabel = ev => {
  const p=pairInfo(ev); if(!p)return "";
  const who=x=>x.identified?((x.numero??"")+" "+(x.jogadora||"")).trim():"por identificar";
  return p.kind==="bloco"
    ? "bloco feito por "+who(p.maker)+" · sofrido por "+who(p.victim)
    : "roubo feito por "+who(p.maker)+" · sofrido por "+who(p.victim);
};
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
// Rating v2 (19 Dec 2026): pontos absolutos medem volume no recorte;
// contribuicao/60 mede ritmo; rating ajustado encolhe esse ritmo para
// 6,5 com um prior de 30 minutos equivalentes. Assim jogar muito nao
// inflaciona por si so, poucos minutos nao criam um 10 nem um 4 por
// ruido, e a confianca cresce com a exposicao real. Prioridade 2 da
// auditoria (22 Dec 2026): sem minutos registados nao se inventa
// exposicao a partir de eventos/enfrentados. Ficam os pontos absolutos;
// rating fica neutro 6,5, confianca 0 e ratingKnown=false.
export const RATING_MODEL = Object.freeze({ base:6.5, pointsPerRating:18,
  priorMinutes:30, min:4, max:10 });
export function ratingBreakdown({delta=0,minutes=0,events=0,games=0,faced=0,priorMinutes=RATING_MODEL.priorMinutes}={}){
  const d=Number(delta)||0, m=Math.max(0,Number(minutes)||0);
  const ev=Math.max(0,Number(events)||0), fc=Math.max(0,Number(faced)||0);
  const minutesKnown=m>0;
  const exposure=minutesKnown?m:0;
  const confidence=exposure/(exposure+priorMinutes);
  const deltaPer60=minutesKnown?d*60/m:null;
  const adjustedDelta60=exposure?d*60/(exposure+priorMinutes):0;
  return {
    delta:d, minutes:m, minutesKnown, exposureMinutes:exposure,
    exposureEstimated:false, ratingKnown:minutesKnown,
    confidence, confidencePct:Math.round(100*confidence),
    confidenceLabel:!exposure?"sem amostra":confidence>=0.75?"alta":confidence>=0.5?"média":"baixa",
    absolutePoints:100+d,
    pointsPerGame:100+(games?d/games:0),
    deltaPer60, pointsPer60:deltaPer60==null?null:100+deltaPer60,
    adjustedDelta60, adjustedPoints60:100+adjustedDelta60,
    rating:Math.max(RATING_MODEL.min,Math.min(RATING_MODEL.max,
      RATING_MODEL.base+adjustedDelta60/RATING_MODEL.pointsPerRating)),
    rawRatingPer60:deltaPer60==null?null:ratingOfPoints(100+deltaPer60)
  };
}
export const goalkeeperRatingBreakdown = ({xgFaced=0,conceded=0,concededKnownXg=null,
  faced=0,xgShots=null,minutes=0,games=0}={}) => {
  // Delta GR so compara xG conhecido com golos sofridos nesses mesmos
  // remates. Um golo sem tipo/xG conta na eficacia (faced), mas nao pode
  // valer -10 pontos como se o xG fosse zero.
  const knownShots=xgShots==null?Number(faced)||0:Math.max(0,Number(xgShots)||0);
  const knownConceded=concededKnownXg==null?Number(conceded)||0:
    Math.max(0,Number(concededKnownXg)||0);
  const delta=10*((Number(xgFaced)||0)-knownConceded);
  return {...ratingBreakdown({delta,minutes,faced,games,priorMinutes:60}),
    pontosGR:knownShots?100+delta:null, deltaGR:delta,
    xgShots:knownShots, concededKnownXg:knownConceded};
};
export const RATING_FORMULA_PT =
  "Pontos absolutos = 100 + soma dos pontos dos eventos. Contribuição/60 = pontos dos eventos × 60 / minutos em campo. Rating ajustado = 6,5 + [pontos dos eventos × 60 / (minutos + 30)] / 18, limitado a 4–10. Os 30 minutos são um prior: com poucos minutos o rating fica perto de 6,5 e a confiança é baixa; com mais tempo, aproxima-se do ritmo real/60. Sem minutos registados não há rating nem confiança inventados: ficam os pontos absolutos, rating neutro 6,5 e confiança 0%. GR: delta = 10 × (xG enfrentado conhecido − golos sofridos nesses remates com xG) e prior de 60 minutos, porque poucos remates enquadrados são mais voláteis; Pontos GR = 100 + delta. Eficácia GR usa todos os Golo/Defesa enfrentados.";
// Prioridade 5 da auditoria (22 Dec 2026): ranking/percentil nao ganha
// autoridade com meia hora nem com duas atletas. Os limiares sao de
// leitura, nao apagam dados: valores brutos continuam visiveis e o
// cartao diz exactamente o que falta. Universo de ranking e sempre
// epoca+escalao+competicao; posicao e a registada na app, nunca um
// ranking oficial da competicao.
export const SAMPLE_RULES = Object.freeze({
  rankingMinutes:120, rankingPoolMin:5,
  percentileMinutes:120, percentilePoolMin:10,
  finishingShots:20, plusMinusSeconds:3600,
  goalkeeperFaced:30, mapSmallSample:5, mapShortSample:10
});
export const sampleLabel = n => {
  const v=Math.max(0,Number(n)||0);
  return v===0?"sem amostra":v<SAMPLE_RULES.mapSmallSample?"amostra muito pequena":
    v<SAMPLE_RULES.mapShortSample?"amostra curta":"amostra utilizável";
};
// Cor de zona encolhida pela amostra: 1/1 nao pode parecer 18/20.
// Taxa ajustada com prior fraco e saturacao crescente com n; o valor
// bruto made/n continua no mapa e no title.
export function zoneRateStyle(made,total,{priorRate=0.5,priorWeight=4}={}){
  const n=Math.max(0,Number(total)||0), m=Math.max(0,Math.min(n,Number(made)||0));
  if(!n)return {bg:"var(--hm-surface-3)",rate:null,adjustedRate:null,confidence:0,
    sample:"sem amostra",small:true};
  const rate=m/n;
  const adjustedRate=(m+priorRate*priorWeight)/(n+priorWeight);
  const confidence=n/(n+10);
  const hue=Math.round(adjustedRate*125);
  const saturation=Math.round(18+54*confidence);
  const lightness=Math.round(86-14*confidence);
  return {bg:`hsl(${hue} ${saturation}% ${lightness}%)`,rate,adjustedRate,confidence,
    sample:sampleLabel(n),small:n<SAMPLE_RULES.mapShortSample};
}
const ratingKnownRow = row => !!row && row.ratingKnown!==false &&
  (Number(row.minutes??row.minutos)||0)>0;
const ratingTier = row => !ratingKnownRow(row)?2:row.ratingPartial?1:0;
const rowPoints = row => Number(row&&(row.ptsAbsolute??row.absolutePoints??row.pts))||100;
const rowName = row => String(row&&(row.name||row.nome||"")||"");
// Sem minutos, rating neutro 6,5 e ausencia de leitura: nunca fica acima
// de quem jogou mal com minutos reais. Dentro de cada grupo manda rating,
// confianca e pontos; sem leitura manda volume absoluto, assinalado.
export function compareRatingRows(a,b){
  const ta=ratingTier(a), tb=ratingTier(b);
  if(ta!==tb)return ta-tb;
  if(ta<2){
    return (Number(b.rating)||0)-(Number(a.rating)||0)||
      (Number(b.confidence)||0)-(Number(a.confidence)||0)||
      rowPoints(b)-rowPoints(a)||rowName(a).localeCompare(rowName(b),"pt");
  }
  return rowPoints(b)-rowPoints(a)||
    (Number(b.events??b.eventos)||0)-(Number(a.events??a.eventos)||0)||
    rowName(a).localeCompare(rowName(b),"pt");
}
export function compareGoalkeeperRows(a,b){
  const ta=ratingTier(a), tb=ratingTier(b);
  if(ta!==tb)return ta-tb;
  if(ta<2)return (Number(b.rating)||0)-(Number(a.rating)||0)||
    (Number(b.confidence)||0)-(Number(a.confidence)||0)||
    (Number(b.faced)||0)-(Number(a.faced)||0)||rowName(a).localeCompare(rowName(b),"pt");
  return (Number(b.faced)||0)-(Number(a.faced)||0)||
    (Number(b.saves)||0)-(Number(a.saves)||0)||rowName(a).localeCompare(rowName(b),"pt");
}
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

export const escHtml = txt => {
  if(txt==null)return "";
  if(typeof txt==="number")return Number.isFinite(txt)?String(txt):"—";
  if(typeof txt==="object"||typeof txt==="function")return "";
  return String(txt).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
};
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

export function xgOf(ev){
  if(!SHOT_RESULTS.includes(ev.resultado)) return null;
  if(ev.tipo && ev.tipo.startsWith("CA")) return XG["CA"];
  return XG[ev.tipo+" "+ev.zona] ?? XG[ev.tipo] ?? null;
}

// Nucleo estatistico unico (prioridade 2, 22 Dec 2026). Todas as vistas
// usam estes predicados: anulado tem duas representacoes historicas e
// nenhuma entra em marcador, xG, perdas, GR, posses, PACE ou rating.
export const isAnnulledEvent = ev => !!ev &&
  (ev.anulado===true || String(ev.resultado||"").toLowerCase().includes("anulado"));
export const isStatisticalEvent = ev => !!ev && !isAnnulledEvent(ev);
export const isShotEvent = ev => isStatisticalEvent(ev) &&
  SHOT_RESULTS.includes(ev.resultado);
export const knownXgOf = ev => isShotEvent(ev) ? xgOf(ev) : null;
export const hasKnownXg = ev => knownXgOf(ev)!=null;
export const LOSS_RESULTS = Object.freeze(["Perda Bola","Falha Técnica","Roubo Sofrido"]);
export const isLossEventForTeam = (ev,team) => {
  if(!isStatisticalEvent(ev))return false;
  const pair=pairInfo(ev);
  if(pair)return pair.kind==="roubo" && pair.victimTeam===team;
  return ev.equipa===team && ["Perda Bola","Falha Técnica"].includes(ev.resultado);
};
export const isBlockedShotForTeam = (ev,team) => {
  if(!isStatisticalEvent(ev))return false;
  const pair=pairInfo(ev);
  return !!pair && pair.kind==="bloco" && pair.victimTeam===team;
};
// PACE simples = remates + perdas sem remate + blocos sofridos (tentativa
// bloqueada). O par conta uma vez, na equipa que sofreu, registe quem
// registar. PACE completo = todos os registos estatisticos excepto
// Time-out/exclusao/desqualificacao, com o mesmo dono do par: a equipa
// que sofreu. Assim completo >= simples e Ao vivo/terminado/posses batem.
export const paceTeamOfEvent = ev => {
  if(!isStatisticalEvent(ev))return null;
  const pair=pairInfo(ev);
  return pair ? pair.victimTeam : ev.equipa;
};
export const isPaceSimpleEvent = ev => isStatisticalEvent(ev) &&
  (SHOT_RESULTS.includes(ev.resultado) ||
   ["Perda Bola","Falha Técnica"].includes(ev.resultado) || !!pairInfo(ev));
export const isPaceCompleteEvent = ev => isStatisticalEvent(ev) &&
  !["Time-out","Exclusão 2'","Desqualificação"].includes(ev.resultado);
export const STATISTICAL_CONVENTIONS_PT =
  "Anulados fora de todas as leituras estatísticas. xG total soma só remates com xG conhecido e o n é esse número; xG/remate divide por remates com xG. Perdas sem remate = Perda Bola + Falha Técnica + Roubo Sofrido canónico. PACE simples = remates + perdas sem remate + blocos sofridos. PACE completo = todos os registos excepto Time-out, exclusão e desqualificação. Bloco/Roubo contam uma vez na equipa que sofreu nos dois PACE.";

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
