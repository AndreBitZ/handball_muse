// @ts-check
// handball_muse modulo 01a-nucleo-estatistico.mjs
// Arquitectura etapa 2: nucleo puro de estatistica, xGolo, rating,
// pontos individuais, posses/PACE (predicados) e regras de amostra.
// Sem browser, DOM, storage, rede, relogio de parede nem estado global:
// recebe eventos/jogos e devolve valores. A interface importa daqui;
// este modulo nunca importa interface. Testavel directamente em Node.
//
// @typedef {{equipa?:string,resultado?:string,tipo?:string,zona?:string,numero?:number|string|null,jogadora?:string,cipa?:string,contraparteNumero?:number|string|null,contraparteJogadora?:string,contraparteCipa?:string,anulado?:boolean}} StatisticalEvent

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
/** @param {{delta?:number,minutes?:number,events?:number,games?:number,faced?:number,priorMinutes?:number}} [input] */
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

export const escHtml = txt => {
  if(txt==null)return "";
  if(typeof txt==="number")return Number.isFinite(txt)?String(txt):"—";
  if(typeof txt==="object"||typeof txt==="function")return "";
  return String(txt).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
};
export const escAttr = escHtml;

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


// Pontos individuais: fonte unica para Ao vivo, agregados, perfil e
// relatorios. Antes havia duas copias (03-live-core e 14-fase4-core);
// uma formula alterada num sitio podia divergir silenciosamente no outro.
export function pointsOf(ev, priorExclusions){
  const xg=xgOf(ev);
  switch(ev&&ev.resultado){
    case "Golo": return xg==null?0:10*(1-xg)+1;
    case "Defesa": case "Fora / Poste": return xg==null?0:1-10*xg;
    case "Falha Técnica": case "Perda Bola": return -6;
    case "Roubo Sofrido": return -8;
    case "Bloco Sofrido": return -4;
    case "Bloco": return 4;
    case "Roubo Feito": return 6;
    case "Falta Sofrida": return 1;
    case "7m": return 4;
    case "Exclusão 2'": return -[3,4,6][Math.min(Math.max(0,Number(priorExclusions)||0),2)];
    case "Desqualificação": return -12;
    default: return 0;
  }
}

export const HandballStats=Object.freeze({
  RESULTS, RESULT_LABELS, resultLabel, PAIR_RESULTS, pairInfo, pairPoints,
  pairLabel, SHOT_RESULTS, SITUACOES, XG, XG_MODEL, zoneOfEvent,
  xgCategoryOf, xgOf, ratingOfPoints, RATING_MODEL, ratingBreakdown,
  goalkeeperRatingBreakdown, RATING_FORMULA_PT, SAMPLE_RULES, sampleLabel,
  zoneRateStyle, compareRatingRows, compareGoalkeeperRows, ZONES, SPECIAL,
  SISTEMAS, pointsOf, isAnnulledEvent, isStatisticalEvent, isShotEvent,
  knownXgOf, hasKnownXg, LOSS_RESULTS, isLossEventForTeam,
  isBlockedShotForTeam, paceTeamOfEvent, isPaceSimpleEvent,
  isPaceCompleteEvent, STATISTICAL_CONVENTIONS_PT
});
