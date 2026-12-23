// handball_muse modulo 06b-live-leitura.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule, normalizeEscalao } from "./contexto.mjs?v=v8.93.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.93.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.93.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.93.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.93.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.93.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.93.0";
const TEAMS_PM=["MinhaEquipa","Adversário"];
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const confrontoTable = (...args) => callModule("confrontoTable", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const isLiveLocked = (...args) => callModule("isLiveLocked", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const partSec = (...args) => callModule("partSec", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const renderCourt = (...args) => callModule("renderCourt", ...args);
const renderGames = (...args) => callModule("renderGames", ...args);
const renderPlayers = (...args) => callModule("renderPlayers", ...args);
const seleccionarGR = (...args) => callModule("seleccionarGR", ...args);
const renderResults = (...args) => callModule("renderResults", ...args);
const renderSystems = (...args) => callModule("renderSystems", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderTimers = (...args) => callModule("renderTimers", ...args);
const save = (...args) => callModule("save", ...args);
const deleteGameWithTombstone = (...args) => callModule("deleteGameWithTombstone", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamStats = (...args) => callModule("teamStats", ...args);
const wizardValido = (...args) => callModule("wizardValido", ...args);
const guidedLiveScroll = (...args) => { try{return callModule("guidedLiveScroll",...args);}catch(e){return false;} };
const cancelarWizard = (...args) => callModule("cancelarWizard", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
const rosterForTeam = (...args) => callModule("rosterForTeam", ...args);
const aplicarEquipasAoJogo = (...args) => callModule("aplicarEquipasAoJogo", ...args);
const criarJogoComEquipas = (...args) => callModule("criarJogoComEquipas", ...args);
const garantirFapCompleto = (...args) => callModule("garantirFapCompleto", ...args);
const fapCompletoDisponivel = (...args) => callModule("fapCompletoDisponivel", ...args);
const limparWizard = (...args) => callModule("limparWizard", ...args);
// handball_muse modulo 06b-live-leitura.js - Confronto, eficacia, blocos, timeline, alertas e intervalo.

// v8.45.0: leitura visual premium das tres vistas de consulta ao vivo.
// Apresentacao apenas: reutiliza os mesmos agregados e tabelas exactas.
const livePct=(a,b)=>{a=Math.abs(Number(a)||0);b=Math.abs(Number(b)||0);const t=a+b;return t?Math.round(100*a/t):50;};
const liveBarPct=(v,max)=>max>0?Math.max(0,Math.min(100,Math.round(100*(Number(v)||0)/max))):0;
function liveCompare(label,left,right,leftText,rightText,note){
  const lp=livePct(left,right),rp=100-lp;
  return `<div class="liveCompare"><div class="liveCompareLabels"><span><small>${escHtml(homeLabel())}</small><b>${escHtml(leftText)}</b></span>`+
    `<strong>${escHtml(label)}</strong><span><small>${escHtml(oppLabel())}</small><b>${escHtml(rightText)}</b></span></div>`+
    `<div class="liveCompareTracks" aria-hidden="true"><span class="liveTrack liveTrackHome"><i style="width:${lp}%"></i></span>`+
    `<span class="liveTrack liveTrackAway"><i style="width:${rp}%"></i></span></div>`+
    (note?`<p>${escHtml(note)}</p>`:"")+`</div>`;
}
function liveExact(title,html){return `<details class="detailBox liveExact"><summary>${escHtml(title)}</summary>${html}</details>`;}
function liveKpi(value,label,sub,tone){return `<div class="liveKpi liveKpi-${tone||"blue"}"><b>${escHtml(value)}</b><span>${escHtml(label)}</span><small>${escHtml(sub||"")}</small></div>`;}
function renderLiveHeader(){
  // Marcador/xG do cabecalho sempre actuais, sem construir a vista Geral
  // escondida: uma passagem pelos eventos, sem posses/tabelas/cartões.
  let gl=0,ga=0,xgl=0,xga=0,nl=0,na=0;
  (ctx.game.events||[]).forEach(e=>{
    if(isAnnulledEvent(e))return;
    const home=e.equipa==="MinhaEquipa";
    if(e.resultado==="Golo"){if(home)gl++;else ga++;}
    const xg=xgOf(e);
    if(xg!=null){if(home){xgl+=xg;nl++;}else{xga+=xg;na++;}}
  });
  $("scoreLus").textContent=gl; $("scoreAdv").textContent=ga;
  $("xgChip").textContent=`xG total ${xgl.toFixed(2)} (n=${nl}) – ${xga.toFixed(2)} (n=${na})`;
}
function renderSummary(){
  const L = teamStats("MinhaEquipa"), A = teamStats("Adversário");
  renderLiveHeader();
  const poss=HandballPossessions.stats(ctx.game);
  const prow=(label,a,b)=>`<tr><td>${label}</td><td>${a}</td><td>${b}</td></tr>`;
  const possTable=`<div class="tableWrap"><table>
    <tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th></tr>
    ${prow("Posses ligadas",poss.MinhaEquipa.posses,poss["Adversário"].posses)}
    ${prow("Golos/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.golosPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].golosPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("xG/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.xgPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].xgPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("Remates/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.rematesPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].rematesPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("Perdas/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.perdasPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].perdasPorPosse.toFixed(2).replace(".",","):"—")}
    </table></div><p class="hint">${escHtml(HandballPossessions.coverageText(poss.coverage))}</p>`;
  if(!ctx.game.events.length){
    $("summary").innerHTML='<div class="liveEmptyVisual"><b>Sem dados ainda</b><span>Regista o primeiro evento para abrir o confronto visual.</span></div>'+
      `<h3>Posses e eficiência ao vivo</h3>${possTable}`;
    return;
  }
  const exact=confrontoTable(
    [["Golos","goals"],["Remates","shots"],["Eficácia","efic"],["xG total (n=remates na linha Remates)","xg"],
     ["Perdas (PB+FT)","perdas"],["Roubos sofridos","roubosSofridos"],["Roubos feitos","roubosFeitos"],
     ["Blocos sofridos","blocosSofridos"],["Blocos feitos","blocosFeitos"],["Faltas sofridas","faltas"],
     ["7m (tent. / golos)","sete"],["PACE simples","paceSimples"],["PACE completo","paceCompleto"],
     ["Faltas e paragens","paragens"]], L, A);
  const diff=L.goals-A.goals, xgDiff=+(L.xg-A.xg).toFixed(2);
  const hero=`<div class="liveHero">
      <div class="liveHeroTeam liveHeroHome"><small>${escHtml(homeLabel())}</small><b>${L.goals}</b><span>xG total ${fmt2(L.xg)} (n=${L.xgShots})</span></div>
      <div class="liveHeroMid"><small>${ctx.game.part||1}.ª parte</small><strong>${diff>0?"+"+diff:diff}</strong><span>diferença de golos</span><em>xG ${xgDiff>0?"+"+fmt2(xgDiff):fmt2(xgDiff)}</em></div>
      <div class="liveHeroTeam liveHeroAway"><small>${escHtml(oppLabel())}</small><b>${A.goals}</b><span>xG total ${fmt2(A.xg)} (n=${A.xgShots})</span></div>
    </div>
    <div class="liveKpiGrid">
      ${liveKpi(L.shots+"–"+A.shots,"Remates",L.efic+" contra "+A.efic+" de eficácia","blue")}
      ${liveKpi(fmt2(L.xg)+"–"+fmt2(A.xg),"xG total","n="+L.xgShots+" com xG contra n="+A.xgShots+" com xG","violet")}
      ${liveKpi(poss.MinhaEquipa.posses+"–"+poss["Adversário"].posses,"Posses ligadas","golos/posse "+(poss.MinhaEquipa.posses?fmt2(poss.MinhaEquipa.golosPorPosse):"—")+" contra "+(poss["Adversário"].posses?fmt2(poss["Adversário"].golosPorPosse):"—"),"green")}
      ${liveKpi(L.paceSimples+"–"+A.paceSimples,"PACE simples","completo "+L.paceCompleto+"–"+A.paceCompleto,"amber")}
    </div>
    <div class="liveCompareList">
      ${liveCompare("Golos",L.goals,A.goals,L.goals,A.goals)}
      ${liveCompare("Remates",L.shots,A.shots,L.shots,A.shots,"Eficácia "+L.efic+" contra "+A.efic)}
      ${liveCompare("xG total",L.xg,A.xg,fmt2(L.xg),fmt2(A.xg),"n="+L.xgShots+" contra n="+A.xgShots+" remates")}
      ${liveCompare("Perdas sem remate",L.perdas+L.roubos,A.perdas+A.roubos,L.perdas+L.roubos,A.perdas+A.roubos,"PB+FT+roubos sofridos")}
      ${liveCompare("Blocos feitos / sofridos",L.blocosFeitos,A.blocosFeitos,L.blocosFeitos+"/"+L.blocosSofridos,A.blocosFeitos+"/"+A.blocosSofridos,"par feito-sofrido no mesmo evento")}
      ${liveCompare("Roubos feitos / sofridos",L.roubosFeitos,A.roubosFeitos,L.roubosFeitos+"/"+L.roubosSofridos,A.roubosFeitos+"/"+A.roubosSofridos,"par feito-sofrido no mesmo evento")}
      ${liveCompare("Posses ligadas",poss.MinhaEquipa.posses,poss["Adversário"].posses,poss.MinhaEquipa.posses,poss["Adversário"].posses)}
      ${liveCompare("PACE simples",L.paceSimples,A.paceSimples,L.paceSimples,A.paceSimples,"PACE completo "+L.paceCompleto+"–"+A.paceCompleto)}
    </div>`;
  $("summary").innerHTML=hero+liveExact("Ver confronto exacto",exact)+
    `<h3>Posses e eficiência ao vivo</h3>`+
    `<div class="livePossGrid">
      ${liveKpi(poss.MinhaEquipa.posses+"–"+poss["Adversário"].posses,"Posses ligadas",escHtml(HandballPossessions.coverageText(poss.coverage)),"green")}
      ${liveKpi((poss.MinhaEquipa.posses?fmt2(poss.MinhaEquipa.golosPorPosse):"—")+"–"+(poss["Adversário"].posses?fmt2(poss["Adversário"].golosPorPosse):"—"),"Golos / posse",homeLabel()+" contra "+oppLabel(),"blue")}
      ${liveKpi((poss.MinhaEquipa.posses?fmt2(poss.MinhaEquipa.xgPorPosse):"—")+"–"+(poss["Adversário"].posses?fmt2(poss["Adversário"].xgPorPosse):"—"),"xG / posse","criação por posse ligada","violet")}
      ${liveKpi((poss.MinhaEquipa.posses?fmt2(poss.MinhaEquipa.perdasPorPosse):"—")+"–"+(poss["Adversário"].posses?fmt2(poss["Adversário"].perdasPorPosse):"—"),"Perdas / posse","custo por posse ligada","red")}
    </div>`+liveExact("Ver posses exactas",possTable);
}
function efficacyRows(keyFn, labels){
  const cell = (team,label) => {
    const shots = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team && SHOT_RESULTS.includes(e.resultado) && keyFn(e)===label);
    const g = shots.filter(e=>e.resultado==="Golo").length;
    return shots.length ? `${g}/${shots.length} · ${Math.round(100*g/shots.length)}%` : "—";
  };
  return labels.map(l=>`<tr><td>${l}</td><td>${cell("MinhaEquipa",l)}</td><td>${cell("Adversário",l)}</td></tr>`).join("");
}
function renderEfficacy(){
  const head = `<table><tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th></tr>`;
  const shots=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&SHOT_RESULTS.includes(e.resultado));
  const cellData=(team,label,keyFn)=>{
    const list=shots.filter(e=>e.equipa===team&&keyFn(e)===label);
    const g=list.filter(e=>e.resultado==="Golo").length;
    return {g,t:list.length,pct:list.length?Math.round(100*g/list.length):0,bar:list.length?Math.round(100*(zoneRateStyle(g,list.length).adjustedRate||0)):0};
  };
  const visual=(keyFn,labels,unknownLabel)=>{
    const all=[...labels];
    if(shots.some(e=>!labels.includes(keyFn(e))))all.push("__unknown");
    return `<div class="liveDimGrid">${all.map(label=>{
      const shown=label==="__unknown"?unknownLabel:label;
      const fn=label==="__unknown"?(e=>labels.includes(keyFn(e))?"__known":"__unknown"):keyFn;
      const h=cellData("MinhaEquipa",label,fn),a=cellData("Adversário",label,fn);
      if(!h.t&&!a.t)return "";
      return `<div class="liveDimCard"><div class="liveDimTop"><b>${escHtml(shown)}</b><span>${h.g+a.g}/${h.t+a.t}</span></div>
        <div class="liveDimTeam"><span>${escHtml(homeLabel())}</span><b>${h.t?h.g+"/"+h.t+" · "+h.pct+"%":"—"}</b></div>
        <div class="liveMiniTrack home"><i style="width:${h.bar}%"></i></div>
        <div class="liveDimTeam"><span>${escHtml(oppLabel())}</span><b>${a.t?a.g+"/"+a.t+" · "+a.pct+"%":"—"}</b></div>
        <div class="liveMiniTrack away"><i style="width:${a.bar}%"></i></div></div>`;
    }).join("")}</div>`;
  };
  const dim=(titulo,keyFn,labels,unknownLabel)=>{
    const known=shots.filter(e=>labels.includes(keyFn(e))).length;
    const unknown=shots.length-known;
    const rows=efficacyRows(keyFn,labels)+
      (unknown?efficacyRows(e=>labels.includes(keyFn(e))?"__known":"__unknown",["__unknown"])
        .replace("<td>__unknown</td>","<td>"+unknownLabel+"</td>"):"");
    const aviso=!shots.length?`<p class="warn">Sem dados de ${titulo.toLowerCase()} registados: ainda não há remates. Não ler como zero.</p>`
      :!known?`<p class="warn">Sem dados de ${titulo.toLowerCase()} nos ${shots.length} remate(s) registados (dimensão não registada). Não ler como zero.</p>`:"";
    return `<div class="liveSubSection"><div class="liveSubHead"><h3>${escHtml(titulo)}</h3><span>n=${shots.length} remates</span></div>`+aviso+
      (shots.length?visual(keyFn,labels,unknownLabel):"")+
      liveExact("Ver tabela exacta — "+titulo,head+rows+"</table>")+`</div>`;
  };
  const perdas=ctx.game.events.filter(e=>isLossEventForTeam(e,"MinhaEquipa")||isLossEventForTeam(e,"Adversário")).length;
  $("efficacy").innerHTML =
    dim("Tipo de remate",e=>e.tipo,["Penetração","Ponta","Pivot","6m","9m","7m","CA 1ª","CA 2ª","CA 3ª","BA"],"Tipo não registado") +
    dim("Zona do remate",e=>e.zona,["Esq","Centro","Dir"],"Sem zona registada (CA/7m/BA ou não registado)") +
    dim("Situação numérica",e=>e.situacao,SITUACOES,"Situação desconhecida") +
    `<p class="hint">Perdas sem remate (${perdas}) têm tipo nulo e não entram neste mapa de remates: ausência aqui não é zero perdas; perdas estão no confronto e no PACE simples.</p>`;
}
function renderBlocks(){
  const blocks = {};
  let semTempo=0, anulados=0;
  ctx.game.events.forEach(e => {
    if(isAnnulledEvent(e)){ anulados++; return; }
    if(e.t==null||!isFinite(Number(e.t))){ semTempo++; return; }
    const b = Math.floor(e.t/300)*5;
    blocks[b] = blocks[b] || {gL:0,gA:0,pL:0,pA:0};
    const pair=pairInfo(e);
    const paceTeam=pair?pair.victim.equipa:e.equipa;
    const paceSimples = SHOT_RESULTS.includes(e.resultado) ||
      ["Perda Bola","Falha Técnica"].includes(e.resultado)||!!pair;
    if(e.resultado==="Golo") blocks[b][e.equipa==="MinhaEquipa"?"gL":"gA"]++;
    if(paceSimples) blocks[b][paceTeam==="MinhaEquipa"?"pL":"pA"]++;
  });
  const keys = Object.keys(blocks).map(Number).sort((a,b)=>a-b);
  const nota=(semTempo||anulados)?`<p class="hint">${semTempo?semTempo+" evento(s) sem tempo fora dos blocos (contam no marcador, posses assinaladas e PACE simples/PACE completo; tempo desconhecido, não 00:00). ":""}${anulados?anulados+" evento(s) anulado(s) fora dos blocos, das posses e de PACE simples/PACE completo.":""}</p>`:"";
  if(!keys.length){$("blocks").innerHTML='<div class="liveEmptyVisual"><b>Sem blocos ainda</b><span>Sem eventos com tempo registado.</span></div>'+nota;return;}
  const maxGoals=Math.max(1,...keys.flatMap(b=>[blocks[b].gL,blocks[b].gA]));
  const maxPace=Math.max(1,...keys.flatMap(b=>[blocks[b].pL,blocks[b].pA]));
  let cumL=0,cumA=0;
  const momentum=keys.map(b=>{cumL+=blocks[b].gL;cumA+=blocks[b].gA;return {b,d:cumL-cumA,score:cumL+"–"+cumA};});
  const maxDiff=Math.max(1,...momentum.map(x=>Math.abs(x.d)));
  const chart=`<div class="liveBlocksChart" aria-label="Golos por bloco de cinco minutos">${keys.map(b=>`
    <div class="liveBlockCol"><span class="liveBlockScore">${blocks[b].gL}–${blocks[b].gA}</span>
      <div class="liveBlockBars"><i class="home" style="height:${Math.max(4,liveBarPct(blocks[b].gL,maxGoals))}%"></i><i class="away" style="height:${Math.max(4,liveBarPct(blocks[b].gA,maxGoals))}%"></i></div>
      <small>${b}–${b+5}'</small><em>PACE simples ${blocks[b].pL}–${blocks[b].pA}</em>
      <span class="livePaceMini"><i class="home" style="width:${liveBarPct(blocks[b].pL,maxPace)}%"></i><i class="away" style="width:${liveBarPct(blocks[b].pA,maxPace)}%"></i></span>
    </div>`).join("")}</div>
    <div class="liveMomentum"><div class="liveSubHead"><h3>Momentum do marcador</h3><span>diferença acumulada</span></div>
    ${momentum.map(x=>`<div class="liveMomentumRow"><span>${x.b}–${x.b+5}'</span><div class="liveMomentumTrack"><i class="${x.d>=0?"home":"away"}" style="width:${liveBarPct(Math.abs(x.d),maxDiff)}%"></i></div><b>${x.score} (${x.d>0?"+"+x.d:x.d})</b></div>`).join("")}</div>`;
  const exact=`<table><tr><th>Bloco</th><th>Golos ${escHtml(homeLabel())}</th><th>Golos ${escHtml(oppLabel())}</th><th>PACE simples ${escHtml(homeLabel())}</th><th>PACE simples ${escHtml(oppLabel())}</th></tr>` +
    keys.map(b=>`<tr><td>${b}–${b+5}</td><td>${blocks[b].gL}</td><td>${blocks[b].gA}</td><td>${blocks[b].pL}</td><td>${blocks[b].pA}</td></tr>`).join("") +
    "</table>" + keys.map(b => {
      const tot = blocks[b].gL + blocks[b].gA || 1;
      return `<div class="bar"><span>${b}–${b+5}</span><div class="track">` +
        `<div class="fillL" style="width:${100*blocks[b].gL/tot}%"></div>` +
        `<div class="fillA" style="width:${100*blocks[b].gA/tot}%"></div></div>` +
        `<span>${blocks[b].gL}–${blocks[b].gA}</span></div>`; }).join("");
  $("blocks").innerHTML=chart+liveExact("Ver blocos exactos",exact)+nota;
}
const fmt2=v=>Number(v||0).toFixed(2).replace(".",",");
const fmt1=v=>Number(v||0).toFixed(1).replace(".",",");
function grField(team){return team==="MinhaEquipa"?"gr":"grAdv";}
function grTeamLabel(team){return team==="MinhaEquipa"?homeLabel():oppLabel();}
function grRosterPlayer(team,value){
  if(!value)return null;
  const raw=semAcentos(String(value)).toLowerCase().trim();
  return (ctx.game.rosters[team]||[]).find(x=>{
    const name=semAcentos(x[1]||"").toLowerCase().trim();
    return raw===name||raw===semAcentos(x[0]+" "+x[1]).toLowerCase().trim()||
      (x[2]&&String(value)===String(x[2]));
  })||null;
}
function grIdentity(team,value){
  if(!value)return "nao-identificada";
  const pl=grRosterPlayer(team,value);
  return pl&&pl[2]?String(pl[2]):semAcentos(String(value)).toLowerCase().trim();
}
function grDisplay(team,value){
  if(!value)return "GR não identificada";
  const pl=grRosterPlayer(team,value);
  return pl?pl[0]+" "+pl[1]:String(value).replace(/^\d+\s+/,"");
}
function grForShot(e){
  if(!["Golo","Defesa"].includes(e.resultado))return null;
  const team=e.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  const value=e[grField(team)]||null;
  return {team,value,label:grDisplay(team,value),
    outcome:e.resultado==="Golo"?"golo sofrido":"defesa"};
}
function grZoneLabel(e){return e.tipo?(e.zona?e.tipo+" "+e.zona:e.tipo):"sem zona";}
function grShotEvents(team,value){
  const field=grField(team);
  return ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team&&["Golo","Defesa"].includes(e.resultado)&&
    (value===undefined||grIdentity(team,e[field]||null)===grIdentity(team,value)));
}
function grMinutes(team,value){
  if(!value)return 0;
  const pl=grRosterPlayer(team,value);
  const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[team])||{};
  const keys=[pl&&pl[2],pl&&pl[1],value].filter(Boolean);
  for(const k of keys)if(byCourt[k]!=null)return (Number(byCourt[k])||0)/60;
  if(team==="MinhaEquipa")for(const k of keys)
    if(ctx.game.minutesByCipa&&ctx.game.minutesByCipa[k]!=null)return (Number(ctx.game.minutesByCipa[k])||0)/60;
  return 0;
}
function grAggregate(evs,team,value,minutesOverride){
  const saves=evs.filter(e=>e.resultado==="Defesa").length;
  const conceded=evs.filter(e=>e.resultado==="Golo").length;
  const xg=evs.reduce((a,e)=>a+(xgOf(e)||0),0);
  const minutes=minutesOverride!=null?minutesOverride:(team&&value!==undefined?grMinutes(team,value):0);
  const rb=goalkeeperRatingBreakdown({xgFaced:xg,conceded,concededKnownXg:evs.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length,xgShots:evs.filter(e=>xgOf(e)!=null).length,faced:evs.length,minutes,games:1});
  return {faced:evs.length,saves,conceded,xg,xgShots:evs.filter(e=>xgOf(e)!=null).length,concededKnownXg:evs.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length,minutes,...rb,
    eff:evs.length?Math.round(100*saves/evs.length)+"%":"—",
    pontos:rb.pontosGR};
}
function grZoneRows(evs){
  const zones={};
  evs.forEach(e=>{const z=grZoneLabel(e);(zones[z]=zones[z]||[]).push(e);});
  return Object.entries(zones).sort((a,b)=>b[1].length-a[1].length).map(([zone,list])=>{
    const a=grAggregate(list);
    return `<tr><td>${escHtml(zone)}</td><td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td><td>${fmt2(a.xg)} (n=${a.xgShots} com xG)</td></tr>`;
  }).join("");
}
function grZoneTable(evs){
  const rows=grZoneRows(evs);
  return rows?`<div class="tableWrap"><table><tr><th>Zona enfrentada</th><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th></tr>${rows}</table></div>`
    :'<p class="hint">Sem remates enquadrados enfrentados ainda.</p>';
}
function grZoneVisual(evs){
  const zones={};
  evs.forEach(e=>{const z=grZoneLabel(e);(zones[z]=zones[z]||[]).push(e);});
  const entries=Object.entries(zones).sort((a,b)=>b[1].length-a[1].length);
  if(!entries.length)return '<p class="hint">Sem remates enquadrados enfrentados ainda.</p>';
  return `<div class="liveGrZones">${entries.map(([zone,list])=>{
    const a=grAggregate(list),pct=a.faced?Math.round(100*(zoneRateStyle(a.saves,a.faced,{priorRate:0.35}).adjustedRate||0)):0;
    return `<div class="liveGrZone"><div><b>${escHtml(zone)}</b><span>${a.saves} defesas · ${a.conceded} sofridos · xG ${fmt2(a.xg)} (n=${a.xgShots})</span></div><strong>${a.eff}</strong><div class="liveMiniTrack gr"><i style="width:${pct}%"></i></div></div>`;
  }).join("")}</div>`;
}
function grVisualCard(team,value,current){
  const evs=grShotEvents(team,value);
  const minutes=value===undefined?grCollectiveMinutes(team,evs):undefined;
  const a=grAggregate(evs,team,value,minutes);
  const pct=a.faced?Math.round(100*(zoneRateStyle(a.saves,a.faced,{priorRate:0.35}).adjustedRate||0)):0;
  const label=value===undefined?grTeamLabel(team):grTeamLabel(team)+" · "+grDisplay(team,value);
  return `<article class="liveGrVisual ${team==="MinhaEquipa"?"home":"away"}">
    <div class="liveGrRing" style="--live-gr:${pct}"><div><b>${a.eff}</b><span>eficácia</span></div></div>
    <div class="liveGrMain"><h3>${escHtml(label)}</h3>
      <p>${current?"GR em campo · ":""}${a.faced} enfrentados · ${a.saves} defesas · ${a.conceded} golos sofridos</p>
      <div class="liveGrKpis"><span><b>${fmt2(a.xg)}</b><small>xG enfrentado (n=${a.xgShots})</small></span><span><b>${a.pontos==null?"—":fmt1(a.pontos)}</b><small>Pontos GR absolutos</small></span><span><b>${fmt1(a.rating)}</b><small>Rating GR ajustado</small></span><span><b>${a.confidencePct}%</b><small>confiança ${escHtml(a.confidenceLabel)} · ${Math.floor(a.minutes||0)} min</small></span></div>
      ${grZoneVisual(evs)}
    </div></article>`;
}
function grCollectiveMinutes(team,evs){
  const field=grField(team),seen=new Map();
  [...evs.map(e=>e[field]),ctx.game[field]].filter(Boolean).forEach(v=>{
    const id=grIdentity(team,v);if(!seen.has(id))seen.set(id,v);
  });
  return [...seen.values()].reduce((n,v)=>n+grMinutes(team,v),0);
}
function renderGrGeneral(){
  const rows=["MinhaEquipa","Adversário"].map(team=>{
    const evs=grShotEvents(team),a=grAggregate(evs,team,undefined,grCollectiveMinutes(team,evs));
    const current=ctx.game[grField(team)]||null;
    return `<tr><td><b>${escHtml(grTeamLabel(team))}</b><br><small>GR em campo: ${escHtml(grDisplay(team,current))}</small></td>`+
      `<td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td>`+
      `<td>${fmt2(a.xg)} (n=${a.xgShots} com xG)</td><td>${a.pontos==null?"—":fmt1(a.pontos)}</td><td>${fmt1(a.rating)}</td><td>${a.deltaPer60==null?"—":fmt1(a.deltaPer60)}</td><td>${a.confidencePct}% ${escHtml(a.confidenceLabel)}</td></tr>`;
  }).join("");
  const zones=["MinhaEquipa","Adversário"].map(team=>{
    const evs=grShotEvents(team);
    return `<p style="margin:12px 0 4px"><b>${escHtml(grTeamLabel(team))} — por zona enfrentada</b></p>${grZoneTable(evs)}`;
  }).join("");
  $("grGeneral").innerHTML=
    `<div class="liveGrGrid">${["MinhaEquipa","Adversário"].map(team=>grVisualCard(team,undefined,true)).join("")}</div>`+
    '<p class="hint">Golo do atacante conta como golo sofrido da GR adversária seleccionada; remate defendido conta como defesa dessa GR. Remates fora/poste não entram na eficácia da GR.</p>'+
    liveExact("Ver GR geral exacta",`<div class="tableWrap"><table><tr><th>Equipa / GR</th><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th><th>Pontos GR</th><th>Rating GR</th><th>Contrib./60</th><th>Confiança</th></tr>${rows}</table></div>${zones}`);
}
function grIndividual(){
  const blocks=[];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    const field=grField(team);
    const faced=grShotEvents(team);
    const byIdentity=new Map();
    [...faced.map(e=>e[field]||null),ctx.game[field]||null].forEach(v=>{
      const id=grIdentity(team,v);if(!byIdentity.has(id))byIdentity.set(id,v);
    });
    const values=[...byIdentity.values()];
    if(!values.length||(values.length===1&&!values[0]&&!faced.length)){
      blocks.push(`<p><b>${escHtml(grTeamLabel(team))}</b> — GR por escolher. Selecciona a GR no plantel da recolha para os remates enquadrados lhe serem atribuídos.</p>`);
      return;
    }
    values.forEach(value=>{
      const evs=grShotEvents(team,value),a=grAggregate(evs,team,value);
      const current=grIdentity(team,ctx.game[field]||null)===grIdentity(team,value);
      blocks.push(`<div class="grIndividualBlock">${grVisualCard(team,value,current)}`+liveExact("Ver GR individual exacta — "+grDisplay(team,value),`<p style="margin:12px 0 4px"><b>${escHtml(grTeamLabel(team))} · ${escHtml(grDisplay(team,value))}</b>${current?" · GR em campo":""}</p>`+
        `<div class="tableWrap"><table><tr><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th><th>Pontos GR</th><th>Rating GR</th><th>Contrib./60</th><th>Confiança</th></tr>`+
        `<tr><td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td><td>${fmt2(a.xg)} (n=${a.xgShots} com xG)</td><td>${a.pontos==null?"—":fmt1(a.pontos)}</td><td>${fmt1(a.rating)}</td><td>${a.deltaPer60==null?"—":fmt1(a.deltaPer60)}</td><td>${a.confidencePct}% ${escHtml(a.confidenceLabel)}</td></tr></table></div>`+
        grZoneTable(evs))+`</div>`);
    });
  });
  $("grIndividual").innerHTML=blocks.join("");
  return blocks.join("");
}
function renderScorers(){
  const scorerList = team => {
    const m = {};
    ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team && e.resultado==="Golo" && e.jogadora)
      .forEach(e => m[e.numero+" "+e.jogadora] = (m[e.numero+" "+e.jogadora]||0)+1);
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  };
  const scorers = team => scorerList(team).map(([n,g])=>`${n}: ${g}`).join(" · ") || "—";
  const disc = team => {
    const evs = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team);
    const excl = evs.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
    const seteConc = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="7m").length;
    const faltasComet = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="Falta Sofrida").length;
    return {excl, seteConc, faltasComet};
  };
  const dL=disc("MinhaEquipa"), dA=disc("Adversário");
  const teamCard=(team,label,tone)=>{
    const list=scorerList(team),max=Math.max(1,...list.map(x=>x[1]));
    return `<article class="liveScorerTeam ${tone}"><div class="liveSubHead"><h3>${escHtml(label)}</h3><span>${list.reduce((a,x)=>a+x[1],0)} golos</span></div>`+
      (list.length?list.map(([name,g],i)=>`<div class="liveScorerRow"><span class="liveRank">${i+1}</span><div><b>${escHtml(name)}</b><div class="liveMiniTrack ${tone}"><i style="width:${liveBarPct(g,max)}%"></i></div></div><strong>${g}</strong></div>`).join("")
        :'<p class="hint">Sem marcadoras registadas.</p>')+`</article>`;
  };
  const exact=`<p><b>Marcadoras ${escHtml(homeLabel())}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${escHtml(oppLabel())}:</b> ${scorers("Adversário")}</p>` +
    confrontoTable([["Exclusões + desqualificações","excl"],["7m concedidos","seteConc"],["Faltas cometidas","faltasComet"]], dL, dA);
  $("scorers").innerHTML =
    `<div class="liveScorerGrid">${teamCard("MinhaEquipa",homeLabel(),"home")}${teamCard("Adversário",oppLabel(),"away")}</div>
     <div class="liveCompareList">
       ${liveCompare("Exclusões + desqualificações",dL.excl,dA.excl,dL.excl,dA.excl)}
       ${liveCompare("7m concedidos",dL.seteConc,dA.seteConc,dL.seteConc,dA.seteConc)}
       ${liveCompare("Faltas cometidas",dL.faltasComet,dA.faltasComet,dL.faltasComet,dA.faltasComet)}
     </div>`+liveExact("Ver marcadoras e disciplina exactas",exact);
}
function renderIndex(){
  const idx = {};
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || isAnnulledEvent(ev)) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    idx[key] = idx[key] || {pts:100, excl:0, eventos:0, perdas:0};
    idx[key].pts += pointsOf(ev, idx[key].excl);
    if(ev.resultado==="Exclusão 2'") idx[key].excl++;
    if(ev.resultado!=="Time-out") idx[key].eventos++;
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) idx[key].perdas++;
    const pair=pairInfo(ev);
    if(pair&&pair.counterpart.identified){
      const c=pair.counterpart,ck=c.equipa+"|"+c.numero+" "+c.jogadora;
      idx[ck]=idx[ck]||{pts:100,excl:0,eventos:0,perdas:0};
      idx[ck].pts+=pairPoints(pair.kind,pair.counterpartRole);
      idx[ck].eventos++;
      if(pair.kind==="roubo"&&pair.counterpartRole==="sofreu")idx[ck].perdas++;
    }
  });
  Object.entries(idx).forEach(([k,v])=>{
    const team=k.startsWith("MinhaEquipa")?"MinhaEquipa":"Adversário";
    const nome=k.slice(team.length+1), bare=nome.replace(/^\d+\s+/,"");
    const pl=(ctx.game.rosters[team]||[]).find(x=>x[0]+" "+semAcentos(x[1])===nome);
    const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[team])||{};
    let secs=0; for(const key of [pl&&pl[2],bare,nome].filter(Boolean))
      if(byCourt[key]!=null){secs=Number(byCourt[key])||0;break;}
    v.minutos=secs/60;
    Object.assign(v,ratingBreakdown({delta:v.pts-100,minutes:v.minutos,events:v.eventos,games:1}));
    v.ptsAbsolute=v.absolutePoints;
  });
  const sorted = Object.entries(idx).sort((a,b)=>compareRatingRows(a[1],b[1])).slice(0,5);
  if(!sorted.length){$("indexTable").innerHTML='<div class="liveEmptyVisual"><b>Sem índice ainda</b><span>Sem eventos de jogadora registados.</span></div>';return;}
  const maxDelta=Math.max(1,...sorted.map(([,v])=>Math.abs(v.pts-100)));
  const exact="<table><tr><th>Jogadora</th><th>Rating ajustado</th><th>Min.</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th><th>Perdas</th></tr>" +
    sorted.map(([k,v])=>`<tr><td>${escHtml(k.replace("Adversário",oppLabel()).replace("MinhaEquipa",homeLabel()).replace("|"," · "))}</td>` +
      `<td>${fmt1(v.rating)}</td><td>${Math.floor(v.minutos||0)}'</td><td>${v.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${v.deltaPer60==null?"—":fmt1(v.deltaPer60)}</td><td>${v.confidencePct}% ${escHtml(v.confidenceLabel)}</td><td>${v.perdas}</td></tr>`).join("") +
    "</table>";
  $("indexTable").innerHTML=`<div class="liveIndexList">${sorted.map(([k,v],i)=>{
      const team=k.startsWith("MinhaEquipa")?"home":"away";
      const name=k.replace("Adversário",oppLabel()).replace("MinhaEquipa",homeLabel()).replace("|"," · ");
      const delta=v.pts-100;
      return `<div class="liveIndexRow ${team}"><span class="liveRank">${i+1}</span><div><b>${escHtml(name)}</b><small>${Math.floor(v.minutos||0)} min · ${v.eventos} eventos · ${v.perdas} perdas · contrib./60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}%</small><div class="liveMiniTrack ${team}"><i style="width:${liveBarPct(Math.abs(delta),maxDelta)}%"></i></div></div><strong>${fmt1(v.rating)}</strong></div>`;
    }).join("")}</div>`+liveExact("Ver índice exacto — 5 melhores",exact);
}
ctx.indSel= null;
ctx.indTeamTab="geral";
function playerStats(){
  const m = {};
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (ctx.game.rosters[team]||[]).forEach(pl=>{
      const key=team+"|"+pl[0]+" "+semAcentos(pl[1]);
      m[key]={equipa:team,numero:pl[0],cipa:pl[2]?String(pl[2]):null,nome:pl[0]+" "+semAcentos(pl[1]),pts:100,excl:0,
        eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,blocosFeitos:0,blocosSofridos:0,roubosFeitos:0,roubosSofridos:0,tipos:{},zonas:{},sits:{}};
    });
  });
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || isAnnulledEvent(ev)) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    const v = m[key] = m[key] || {equipa:ev.equipa, numero:ev.numero, cipa:ev.cipa||null, nome:ev.numero+" "+ev.jogadora, pts:100, excl:0,
      eventos:0, golos:0, remates:0, xg:0, xgShots:0, perdas:0, faltas:0, sete:0, exclN:0, blocosFeitos:0, blocosSofridos:0, roubosFeitos:0, roubosSofridos:0, tipos:{}, zonas:{}, sits:{}};
    v.pts += pointsOf(ev, v.excl);
    if(ev.resultado==="Exclusão 2'"){ v.excl++; v.exclN++; }
    if(ev.resultado==="Desqualificação") v.exclN++;
    if(ev.resultado!=="Time-out") v.eventos++;
    if(SHOT_RESULTS.includes(ev.resultado)){
      v.remates++; if(ev.resultado==="Golo") v.golos++;
      v.xg += xgOf(ev)||0; if(xgOf(ev)!=null)v.xgShots++;
      const t = ev.tipo||"—"; v.tipos[t]=v.tipos[t]||[0,0]; v.tipos[t][1]++;
      if(ev.resultado==="Golo") v.tipos[t][0]++;
      const z = ev.zona||"—"; v.zonas[z]=v.zonas[z]||[0,0]; v.zonas[z][1]++;
      if(ev.resultado==="Golo") v.zonas[z][0]++;
      const si = ev.situacao||"—"; v.sits[si]=v.sits[si]||[0,0]; v.sits[si][1]++;
      if(ev.resultado==="Golo") v.sits[si][0]++;
    }
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) v.perdas++;
    if(ev.resultado==="Falta Sofrida") v.faltas++;
    if(ev.resultado==="7m") v.sete++;
    const pair=pairInfo(ev);
    if(pair){
      if(pair.kind==="bloco")v[pair.primaryRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
      else v[pair.primaryRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
      if(pair.counterpart.identified){
        const c=pair.counterpart,ck=c.equipa+"|"+c.numero+" "+c.jogadora;
        const cv=m[ck]=m[ck]||{equipa:c.equipa,numero:c.numero,cipa:c.cipa||null,nome:c.numero+" "+c.jogadora,pts:100,excl:0,
          eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,blocosFeitos:0,blocosSofridos:0,
          roubosFeitos:0,roubosSofridos:0,tipos:{},zonas:{},sits:{}};
        cv.pts+=pairPoints(pair.kind,pair.counterpartRole);
        cv.eventos++;
        if(pair.kind==="bloco")cv[pair.counterpartRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
        else{cv[pair.counterpartRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
          if(pair.counterpartRole==="sofreu")cv.perdas++;}
      }
    }
  });
  Object.values(m).forEach(v=>{
    const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[v.equipa])||{};
    const keys=[v.cipa,v.nome.replace(/^\d+\s+/,""),v.nome].filter(Boolean);
    let secs=0;
    for(const k of keys){if(byCourt[k]!=null){secs=Number(byCourt[k])||0;break;}}
    if(!secs&&v.equipa==="MinhaEquipa"){
      for(const k of keys){if(ctx.game.minutesByCipa&&ctx.game.minutesByCipa[k]!=null){secs=Number(ctx.game.minutesByCipa[k])||0;break;}}
    }
    v.minutos=secs/60;
    Object.assign(v,ratingBreakdown({delta:v.pts-100,minutes:v.minutos,events:v.eventos,games:1}));
    v.ptsAbsolute=v.absolutePoints;
  });
  return m;
}
function bindIndividualTabs(){
  document.querySelectorAll("[data-ind-team-tab]").forEach(b=>b.onclick=()=>{
    ctx.indTeamTab=b.dataset.indTeamTab;
    if(ctx.indSel&&ctx.indTeamTab!=="geral"&&!ctx.indSel.startsWith(ctx.indTeamTab+"|"))ctx.indSel=null;
    renderIndividual();
  });
}
function renderIndividual(){
  const m = playerStats();
  const allRows = Object.entries(m).sort((a,b)=>compareRatingRows(a[1],b[1]));
  if(!["geral","MinhaEquipa","Adversário"].includes(ctx.indTeamTab))ctx.indTeamTab="geral";
  const rows = ctx.indTeamTab==="geral" ? allRows : allRows.filter(([,v])=>v.equipa===ctx.indTeamTab);
  const indTabs=`<div class="liveIndividualTabs" role="tablist" aria-label="Estatística individual por equipa">`+
    [["geral","Geral"],["MinhaEquipa",homeLabel()],["Adversário",oppLabel()]].map(([key,label])=>
      `<button type="button" role="tab" data-ind-team-tab="${escHtml(key)}" aria-selected="${ctx.indTeamTab===key?"true":"false"}" class="${ctx.indTeamTab===key?"sel":""}">${escHtml(label)}</button>`).join("")+`</div>`;
  if(!allRows.length){ $("individual").innerHTML=indTabs+'<div class="liveEmptyVisual"><b>Sem jogadoras ainda</b><span>Sem eventos ainda.</span></div>';
    $("individualDetail").innerHTML=""; bindIndividualTabs(); return; }
  if(!rows.length){ $("individual").innerHTML=indTabs+'<div class="liveEmptyVisual"><b>Sem jogadoras nesta equipa</b><span>Sem plantel nem eventos registados.</span></div>';
    $("individualDetail").innerHTML=""; bindIndividualTabs(); return; }
  const exactTable="<table><tr><th>Jogadora</th><th>G</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perd.</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Min.</th><th>Rating ajustado</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th></tr>" +
    rows.map(([k,v])=>`<tr data-ind="${escHtml(k)}" style="cursor:pointer${ctx.indSel===k?";font-weight:700":""}">`+
      `<td>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${escHtml(v.nome)}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2).replace(".",",")} (n=${v.xgShots} com xG)</td>`+
      `<td>${v.perdas}</td><td>${v.blocosFeitos}/${v.blocosSofridos}</td><td>${v.roubosFeitos}/${v.roubosSofridos}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.exclN}</td><td>${Math.floor(v.minutos||0)}'</td><td>${fmt1(v.rating||6.5)}</td>`+
      `<td>${v.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${v.deltaPer60==null?"—":fmt1(v.deltaPer60)}</td><td>${v.confidencePct}% ${escHtml(v.confidenceLabel)}</td></tr>`).join("") +
    "</table>";
  const cards=rows.map(([k,v],i)=>{
    const tone=v.equipa==="MinhaEquipa"?"home":"away";
    const separator=(v.ratingKnown===false||!(v.minutos>0))&&i>0&&(rows[i-1][1].ratingKnown!==false&&rows[i-1][1].minutos>0)
      ?'<p class="hint liveNoMinutesSeparator">Sem minutos — ordenadas por pontos absolutos, sem rating comparável.</p>':"";
    const eff=v.remates?Math.round(100*v.golos/v.remates):0;
    const rating=v.rating||6.5;
    return separator+`<button type="button" class="livePlayerStatCard ${tone}${ctx.indSel===k?" sel":""}" data-ind="${escHtml(k)}" aria-pressed="${ctx.indSel===k?"true":"false"}">
      <span class="livePlayerStatTop"><span class="liveRank">${i+1}</span><span class="liveRatingBadge">${fmt1(rating)}<small>rating</small></span></span>
      <b>${escHtml(v.nome)}</b><small>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${Math.floor(v.minutos||0)}' em campo</small>
      <span class="livePlayerStatKpis"><span><strong>${v.golos}</strong><small>golos</small></span><span><strong>${v.xgShots}</strong><small>remates</small></span><span><strong>${v.remates?eff+"%":"—"}</strong><small>eficácia</small></span><span><strong>${fmt2(v.xg)}</strong><small>xG (n=${v.xgShots})</small></span></span>
      <span class="liveMiniTrack ${tone}"><i style="width:${v.remates?Math.round(100*(zoneRateStyle(v.golos,v.remates).adjustedRate||0)):0}%"></i></span>
      <span class="livePlayerStatMeta">${v.perdas} perdas · blocos ${v.blocosFeitos} feitos/${v.blocosSofridos} sofridos · roubos ${v.roubosFeitos} feitos/${v.roubosSofridos} sofridos · ${v.faltas} faltas sofridas · ${v.sete} 7m ganhos · ${v.exclN} exclusões · ${fmt1(v.ptsAbsolute)} pontos absolutos · contrib./60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}%</span>
    </button>`;
  }).join("");
  $("individual").innerHTML=indTabs+`<div class="livePlayerStatGrid">${cards}</div>`+
    liveExact("Como é calculado o rating",`<p class="hint">${escHtml(RATING_FORMULA_PT)}</p>`)+
    liveExact("Ver estatística individual exacta",exactTable);
  bindIndividualTabs();
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    ctx.indSel = ctx.indSel===r.dataset.ind ? null : r.dataset.ind; renderIndividual(); });
  if(ctx.indSel && m[ctx.indSel]){
    const v = m[ctx.indSel];
    const tab = (title,obj) => `<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
      Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${escHtml(k)}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
    const visualDim=(title,obj)=>{
      const entries=Object.entries(obj);
      if(!entries.length)return `<div class="liveDimCard"><b>${escHtml(title)}</b><p class="hint">Sem remates nesta dimensão.</p></div>`;
      return `<div class="liveDimCard"><div class="liveDimTop"><b>${escHtml(title)}</b><span>${entries.reduce((a,[,[g]])=>a+g,0)}/${entries.reduce((a,[,[,t]])=>a+t,0)}</span></div>`+
        entries.map(([k,[g,t]])=>{const pct=t?Math.round(100*g/t):0;const bar=t?Math.round(100*(zoneRateStyle(g,t).adjustedRate||0)):0;return `<div class="liveDimTeam"><span>${escHtml(k)}</span><b>${g}/${t} · ${pct}%</b></div><div class="liveMiniTrack ${v.equipa==="MinhaEquipa"?"home":"away"}"><i style="width:${bar}%"></i></div>`;}).join("")+`</div>`;
    };
    const exactDetail=`<p style="margin:12px 0 2px"><b>Ficha: ${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${escHtml(v.nome)}</b> — `+
      `${v.golos} golos em ${v.remates} remates, xG total ${v.xg.toFixed(2).replace(".",",")} (n=${v.xgShots} com xG), ${v.perdas} perdas, `+
      `${v.blocosFeitos} blocos feitos, ${v.blocosSofridos} sofridos, ${v.roubosFeitos} roubos feitos, ${v.roubosSofridos} sofridos, ${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.exclN} exclusões, ${Math.floor(v.minutos||0)} minutos, rating ajustado ${fmt1(v.rating||6.5)}, ${v.ptsAbsolute.toFixed(1).replace(".",",")} pontos absolutos, contribuição/60 ${v.deltaPer60==null?"sem minutos":fmt1(v.deltaPer60)}, confiança ${v.confidencePct}% (${v.confidenceLabel}).</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits);
    $("individualDetail").innerHTML=
      `<article class="livePlayerDetail ${v.equipa==="MinhaEquipa"?"home":"away"}">
        <div class="livePlayerDetailHead"><div><small>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())}</small><h3>${escHtml(v.nome)}</h3><p>${Math.floor(v.minutos||0)} minutos · ${fmt1(v.ptsAbsolute)} pontos absolutos · contribuição/60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}% (${escHtml(v.confidenceLabel)}${v.ratingKnown===false?", sem minutos":""})</p></div>
        <div class="liveRatingRing" style="--live-rating:${Math.round((v.rating||6.5)*10)}"><div><b>${fmt1(v.rating||6.5)}</b><span>rating</span></div></div></div>
        <div class="liveKpiGrid">
          ${liveKpi(v.golos+"/"+v.remates,"Golos / remates",(v.remates?Math.round(100*v.golos/v.remates)+"%":"—")+" de eficácia","green")}
          ${liveKpi(fmt2(v.xg),"xG total","n="+v.xgShots+" remates","violet")}
          ${liveKpi(v.perdas,"Perdas",v.faltas+" faltas sofridas","red")}
          ${liveKpi(Math.floor(v.minutos||0)+"'","Minutos",v.sete+" 7m ganhos · "+v.exclN+" exclusões","blue")}
        </div>
        <div class="liveDimGrid">${visualDim("Por tipo de remate",v.tipos)}${visualDim("Por zona",v.zonas)}${visualDim("Por situação numérica",v.sits)}</div>
      </article>`+liveExact("Ver ficha individual exacta",exactDetail);
  } else $("individualDetail").innerHTML = "";
}

// Etapa 1: edicao geral de evento registado. Mesmo id (merge/tombstones
// intactos), confirmacao com resumo e auditoria antes/depois no evento.
const EDIT_SHOTS=["Ponta Esq","Ponta Centro","Ponta Dir","Penetração Esq","Penetração Centro","Penetração Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir",
  "CA 1ª","CA 2ª","CA 3ª","7m","BA"];
const escEdit=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function nomeEquipaJogo(game,equipa){
  if(equipa==="MinhaEquipa")
    return (game.homeName&&game.homeName!=="MinhaEquipa")?game.homeName:(game.teamName||"A minha equipa");
  return game.oppName||"Adversário";
}
function eventSummary(e,game){const gr=grForShot(e);const pair=pairLabel(e);return `${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(nomeEquipaJogo(game||ctx.game,e.equipa))} · ${e.numero??""} ${escHtml(e.jogadora??"")} · ${escHtml(resultLabel(e.resultado))}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:""}${pair?" · "+escHtml(pair):""}${e.situacao?" · "+escHtml(e.situacao):" · situação desconhecida"}`;}
function openEventEditor(index,opts={}){
  const game=opts.game||ctx.game, ev=game.events[index]; if(!ev)return;
  ctx.editingEventIndex=index;
  const semTempo=ev.t==null||!isFinite(Number(ev.t));
  const rosterOpts=team=>{
    const plantel=game.rosters[team]||[];
    const optsHtml=plantel.map(pl=>
      `<option value="${escEdit(pl[0])}" ${team===ev.equipa&&String(pl[0])===String(ev.numero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
    // Jogadora do evento fora do plantel actual (ex.: reconciliacao):
    // manter opcao propria para nao trocar de atleta em silencio.
    const fora=team===ev.equipa&&ev.numero!=null&&!plantel.some(pl=>String(pl[0])===String(ev.numero));
    return (fora?`<option value="${escEdit(ev.numero)}" selected>${escEdit(ev.numero)} ${escEdit(ev.jogadora||"")} (fora do plantel actual)</option>`:"")+optsHtml;
  };
  const pairOpts=(equipa,resultado,selectedNumero)=>{
    const pair=pairInfo({equipa,resultado});
    if(!pair)return '<option value="">Não se aplica</option>';
    const team=pair.counterpart.equipa;
    const plantel=game.rosters[team]||[];
    const fora=selectedNumero!=null&&selectedNumero!==""&&!plantel.some(pl=>String(pl[0])===String(selectedNumero));
    return '<option value="">Sem identificar</option>'+
      (fora?`<option value="${escEdit(selectedNumero)}" selected>${escEdit(selectedNumero)} ${escEdit(ev.contraparteJogadora||"")} (fora do plantel actual)</option>`:"")+
      plantel.map(pl=>`<option value="${escEdit(pl[0])}" ${String(pl[0])===String(selectedNumero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
  };
  const pairFieldLabel=(equipa,resultado)=>{
    const pair=pairInfo({equipa,resultado});
    if(!pair)return "Contraparte adversária";
    return "Contraparte adversária — quem "+pair.counterpartRole+" o "+pair.kind+
      " ("+nomeEquipaJogo(game,pair.counterpart.equipa)+")";
  };
  const shotVal=ev.tipo?(ev.zona?ev.tipo+" "+ev.zona:ev.tipo):"";
  const resultadoOpts=(RESULTS.includes(ev.resultado)?RESULTS:[ev.resultado,...RESULTS])
    .map(r=>`<option value="${escEdit(r)}" ${r===ev.resultado?"selected":""}>${escEdit(resultLabel(r))}</option>`).join("");
  (opts.container||$("events")).innerHTML=`<div class="card" id="eventEditor" style="border:2px solid var(--lus)">
    <h3>Editar evento</h3><p class="hint">Antes: ${escEdit(eventSummary(ev,game))}${ev.editadoEm?" · já editado "+escEdit(ev.editadoEm.slice(0,16).replace("T"," ")):""}</p>
    <label>Equipa <select id="editEquipa">
      <option value="MinhaEquipa" ${ev.equipa==="MinhaEquipa"?"selected":""}>${escEdit(nomeEquipaJogo(game,"MinhaEquipa"))}</option>
      <option value="Adversário" ${ev.equipa==="Adversário"?"selected":""}>${escEdit(nomeEquipaJogo(game,"Adversário"))}</option></select></label>
    <label>Jogadora <select id="editJogadora">${rosterOpts(ev.equipa)}</select></label>
    <label>Resultado <select id="editResultado">${resultadoOpts}</select></label>
    <label><span id="editContraparteLabel">${escEdit(pairFieldLabel(ev.equipa,ev.resultado))}</span>
      <select id="editContraparte" ${pairInfo(ev)?"":"disabled"}>${pairOpts(ev.equipa,ev.resultado,ev.contraparteNumero)}</select></label>
    <label>Tipo / zona <select id="editTipo"><option value="">Sem remate</option>
      ${EDIT_SHOTS.map(z=>`<option ${z===shotVal?"selected":""}>${z}</option>`).join("")}</select></label>
    <label>Situação <select id="editSituacao"><option value="" ${!ev.situacao?"selected":""}>Situação desconhecida</option>${SITUACOES.map(x=>`<option ${x===ev.situacao?"selected":""}>${x}</option>`).join("")}</select></label>
    <label>Tempo total mm:ss <input id="editTempo" value="${semTempo?"":fmtClock(ev.t)}" placeholder="${semTempo?"tempo desconhecido":""}" inputmode="numeric" style="width:150px"></label>
    <p class="hint">${semTempo
      ? "Este evento veio sem tempo (reconciliação): deixar vazio mantém tempo/parte desconhecidos, sem inventar. Só preencher se souberes o tempo real."
      : "A parte deriva do tempo total: antes de 30:00 é 1.ª parte, depois é 2.ª. Apagar o tempo marca-o como desconhecido."} Marcador e agregados recalculam ao gravar.</p>
    <p class="row"><button class="primary" id="editSave" style="flex:1;padding:14px">Gravar edição</button>
    <button id="editCancel" style="flex:1;padding:14px">Cancelar</button></p></div>`;
  const refreshPairField=()=>{
    const pair=pairInfo({equipa:$("editEquipa").value,resultado:$("editResultado").value});
    $("editContraparteLabel").textContent=pairFieldLabel($("editEquipa").value,$("editResultado").value);
    $("editContraparte").disabled=!pair;
    $("editContraparte").innerHTML=pairOpts($("editEquipa").value,$("editResultado").value,
      pair&&pair.counterpart.equipa===(ev.contraparteEquipa||pair.counterpart.equipa)?ev.contraparteNumero:"");
  };
  $("editEquipa").onchange=()=>{$("editJogadora").innerHTML=rosterOpts($("editEquipa").value);refreshPairField();};
  $("editResultado").onchange=refreshPairField;
  $("editCancel").onclick=()=>{ctx.editingEventIndex=null;if(opts.onDone)opts.onDone();else renderEvents();};
  $("editSave").onclick=()=>{
    const equipa=$("editEquipa").value;
    const pl=(game.rosters[equipa]||[]).find(x=>String(x[0])===$("editJogadora").value);
    const resultado=$("editResultado").value;
    const shot=$("editTipo").value;
    const situacao=$("editSituacao").value||null;
    const tempoTxt=String($("editTempo").value).trim();
    let t=null,parte=null;
    if(tempoTxt){
      const tm=tempoTxt.match(/^(\d{1,2}):([0-5]\d)$/);
      if(!tm){mostrarMensagem("Tempo inválido. Usa mm:ss, por exemplo 42:15, ou deixa vazio para tempo desconhecido.");return;}
      t=(+tm[1])*60+(+tm[2]);
      if(t>3599){mostrarMensagem("Tempo fora do jogo (máximo 59:59).");return;}
      parte=t<1800?1:2;
    }
    const anulado=String(resultado||"").includes("anulado");
    if(SHOT_RESULTS.includes(resultado)&&!shot){mostrarMensagem("Resultado de remate precisa de tipo/zona.");return;}
    if(resultado!=="Time-out"&&!pl&&!(equipa===ev.equipa&&String(ev.numero)===$("editJogadora").value)){
      mostrarMensagem("Escolhe a jogadora no plantel dessa equipa.");return;}
    let tipo=null,zona=null;
    if((SHOT_RESULTS.includes(resultado)||anulado)&&shot){
      const m=shot.match(/^(Ponta|Penetração|Pivot|6m|9m) (Esq|Centro|Dir)$/);
      if(m){tipo=m[1];zona=m[2];}else tipo=shot;
    }
    const pairDepois=pairInfo({equipa,resultado});
    const contraSel=pairDepois?$("editContraparte").value:"";
    const contraPl=pairDepois&&contraSel
      ? (game.rosters[pairDepois.counterpart.equipa]||[]).find(x=>String(x[0])===String(contraSel)) : null;
    const contraFora=pairDepois&&contraSel&&!contraPl&&String(ev.contraparteNumero)===String(contraSel);
    const depois={equipa,
      numero:pl?pl[0]:ev.numero,jogadora:pl?semAcentos(pl[1]):ev.jogadora,
      cipa:pl?(pl[2]?String(pl[2]):null):(ev.cipa||null),
      contraparteEquipa:pairDepois?pairDepois.counterpart.equipa:null,
      contraparteNumero:contraPl?contraPl[0]:(contraFora?ev.contraparteNumero:null),
      contraparteJogadora:contraPl?semAcentos(contraPl[1]):(contraFora?ev.contraparteJogadora:null),
      contraparteCipa:contraPl?(contraPl[2]?String(contraPl[2]):null):(contraFora?(ev.contraparteCipa||null):null),
      contrapartePapel:pairDepois?pairDepois.counterpartRole:null,
      resultado,tipo,zona,situacao,t,parte,tempoDesconhecido:t==null};
    const antes={equipa:ev.equipa,numero:ev.numero,jogadora:ev.jogadora,cipa:ev.cipa||null,
      contraparteEquipa:ev.contraparteEquipa||null,contraparteNumero:ev.contraparteNumero??null,
      contraparteJogadora:ev.contraparteJogadora||null,contraparteCipa:ev.contraparteCipa||null,
      contrapartePapel:ev.contrapartePapel||null,
      resultado:ev.resultado,tipo:ev.tipo||null,zona:ev.zona||null,situacao:ev.situacao||null,
      t:ev.t??null,parte:ev.parte??null,tempoDesconhecido:!!ev.tempoDesconhecido||ev.t==null};
    if(!confirm("Gravar edição?\n\nAntes: "+eventSummary(ev,game)+"\nDepois: "+eventSummary(Object.assign({},ev,depois),game)))return;
    Object.assign(ev,depois);
    if(!SHOT_RESULTS.includes(resultado)&&!anulado)ev.zonaBaliza=null;
    ev.editadoEm=new Date().toISOString();
    ev.edicoes=[...(ev.edicoes||[]),{em:ev.editadoEm,antes,depois}].slice(-10);
    // Sem tempo fica no fim, na ordem relativa: nunca ordenado como 00:00.
    const ordenados=game.events.map((e,i)=>({e,i})).sort((a,b)=>{
      const at=a.e.t!=null,bt=b.e.t!=null;
      if(at!==bt)return at?-1:1;
      if(!at)return a.i-b.i;
      return ((a.e.parte||1)-(b.e.parte||1))||(a.e.t-b.e.t)||(a.i-b.i);
    }).map(x=>x.e);
    game.events.splice(0,game.events.length,...ordenados);
    ctx.editingEventIndex=null; save(); if(opts.onDone)opts.onDone();else render();
  };
  $("eventEditor").scrollIntoView({behavior:"smooth",block:"center"});
}
function renderEvents(){
  const broken = ctx.game.events.map((e,i)=>({e,i})).filter(({e})=>!RESULTS.includes(e.resultado));
  const fixHtml = broken.length ?
    `<p class="warn">${broken.length} evento(s) sem resultado por causa do erro dos CA/7m. Corrige cada um, ou todos de uma vez:</p>` +
    `<p><button class="primary" id="fixAllGoals" style="width:100%;padding:14px">Corrigir todos os undefined como Golo CA 1ª</button></p>` +
    broken.map(({e,i}) =>
      `<div class="ev"><span>${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}</span></div>` +
      `<div class="row" style="flex-wrap:wrap;margin:4px 0 10px">` +
      ["Golo CA 1ª","Golo CA 2ª","Golo CA 3ª","Golo 7m","Golo BA","Defesa CA","Fora CA"].map(opt =>
        `<button class="chip" data-fix="${i}" data-opt="${opt}">${opt}</button>`).join("") + `</div>`).join("")
    : "";
  const eventLimit=Math.max(80,Number(ctx.liveEventsLimit)||80);
  const eventRows=[...ctx.game.events].map((e,i) => ({e,i})).reverse();
  $("events").innerHTML = fixHtml +
    (eventRows.length>eventLimit?`<p class="hint">A mostrar os ${eventLimit} eventos mais recentes de ${eventRows.length}. <button type="button" id="liveEventsMore">Mostrar mais 80</button></p>`:"") +
    `<div class="liveEventList">` + eventRows.slice(0,eventLimit).map(({e,i}) =>
    `<div class="ev liveEventCard ${e.equipa==="MinhaEquipa"?"home":"away"}"><span class="liveEventTime">${e.t==null?"tempo desconhecido":fmtClock(e.t)}</span><span class="liveEventMain"><b>${escHtml(resultLabel(e.resultado))}</b><small>${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${(()=>{const gr=grForShot(e);return gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:"";})()}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""} · ${escHtml(e.situacao||"situação desconhecida")}</small></span>` +
    (e.resultado==="Golo" ?
      ["CA 1ª","CA 2ª","CA 3ª","7m","BA"].filter(t=>t!==e.tipo).map(t =>
        `<button class="chip" data-edittipo="${i}" data-t="${t}">é ${t}</button>`).join("") : "") +
    `<button class="chip" data-edit-event="${i}">Editar</button>` +
    `<button class="del" data-i="${i}" aria-label="Apagar evento">✕</button></div>`).join("") + `</div>`;
  const eventsMore=$("liveEventsMore");
  if(eventsMore)eventsMore.onclick=()=>{ctx.liveEventsLimit=eventLimit+80;renderEvents();};
  const fixAll = $("fixAllGoals");
  if(fixAll) fixAll.onclick = () => {
    ctx.game.events.forEach(ev => { if(!RESULTS.includes(ev.resultado)){
      ev.resultado="Golo"; ev.tipo="CA 1ª"; ev.zona=null; } });
    save(); render(); };
  document.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => {
    const ev = ctx.game.events[+b.dataset.fix], opt = b.dataset.opt;
    if(opt.startsWith("Golo ")){ ev.resultado="Golo"; ev.tipo=opt.slice(5); }
    else if(opt==="Defesa CA"){ ev.resultado="Defesa"; ev.tipo="CA 1ª"; }
    else { ev.resultado="Fora / Poste"; ev.tipo="CA 1ª"; }
    save(); render(); });
  document.querySelectorAll("[data-edittipo]").forEach(b => b.onclick = () => {
    const ev = ctx.game.events[+b.dataset.edittipo];
    ev.tipo = b.dataset.t; ev.zona = null;
    save(); render(); });
  document.querySelectorAll("[data-edit-event]").forEach(b => b.onclick = () => openEventEditor(+b.dataset.editEvent));
  document.querySelectorAll(".del").forEach(b => b.onclick = () => {
    if(confirm("Apagar este evento?")){ const ev=ctx.game.events.splice(+b.dataset.i,1)[0];
      if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])];
      save(); render(); } });
}
ctx.tlFilter= "Todos";
function renderTimeline(){
  const filters = ["Todos","Golos","Exclusões","Time-outs"];
  $("tlFilters").innerHTML = filters.map(f =>
    `<button class="chip ${ctx.tlFilter===f?"sel":""}" data-tl="${f}">${f}</button>`).join("");
  document.querySelectorAll("[data-tl]").forEach(b => b.onclick = () => { ctx.tlFilter=b.dataset.tl; renderTimeline(); });
  let gl=0, ga=0, lastBlock=-1, html="";
  const evs=ctx.game.events.map((e,i)=>({e,i})).sort((a,b)=>{
    const at=a.e.t!=null,bt=b.e.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.e.t-b.e.t)||(a.i-b.i):a.i-b.i;
  }).map(x=>x.e);
  const goals=evs.filter(e=>e.resultado==="Golo");
  let runTeam=null,run=0,bestRun={team:null,n:0},leadChanges=0,lastLeader=0,hl=0,ha=0;
  goals.forEach(e=>{
    if(e.equipa==="MinhaEquipa")hl++;else ha++;
    const leader=Math.sign(hl-ha);
    if(leader&&lastLeader&&leader!==lastLeader)leadChanges++;
    if(leader)lastLeader=leader;
    if(runTeam===e.equipa)run++;else{runTeam=e.equipa;run=1;}
    if(run>bestRun.n)bestRun={team:runTeam,n:run};
  });
  const xgL=evs.filter(e=>e.equipa==="MinhaEquipa").reduce((a,e)=>a+(xgOf(e)||0),0);
  const xgA=evs.filter(e=>e.equipa!=="MinhaEquipa").reduce((a,e)=>a+(xgOf(e)||0),0);
  const hero=evs.length?`<div class="liveTimelineHero">
      <div><small>${escHtml(homeLabel())}</small><b>${hl}</b><span>xG total ${fmt2(xgL)}</span></div>
      <div class="liveTimelineMid"><strong>${evs.length}</strong><span>eventos</span><small>${leadChanges} mudança(s) de liderança</small></div>
      <div><small>${escHtml(oppLabel())}</small><b>${ha}</b><span>xG total ${fmt2(xgA)}</span></div>
    </div>
    <div class="liveKpiGrid">
      ${liveKpi(goals.length,"Golos",hl+"–"+ha+" no marcador","green")}
      ${liveKpi(bestRun.n||0,"Maior sequência",bestRun.team?(bestRun.team==="MinhaEquipa"?homeLabel():oppLabel()):"sem golos","amber")}
      ${liveKpi(fmt2(xgL-xgA),"Diferença xG total",fmt2(xgL)+" contra "+fmt2(xgA),"violet")}
      ${liveKpi(evs.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length,"Exclusões",evs.filter(e=>e.resultado==="Time-out").length+" time-out(s)","red")}
    </div>`:'<div class="liveEmptyVisual"><b>Sem eventos ainda</b><span>A timeline constrói-se à medida que registas.</span></div>';
  const timelineLimit=Math.max(80,Number(ctx.liveTimelineLimit)||80);
  const shownIndexes=evs.map((e,i)=>({e,i})).filter(({e})=>
    ctx.tlFilter==="Todos" ||
    (ctx.tlFilter==="Golos" && e.resultado==="Golo") ||
    (ctx.tlFilter==="Exclusões" && ["Exclusão 2'","Desqualificação"].includes(e.resultado)) ||
    (ctx.tlFilter==="Time-outs" && e.resultado==="Time-out")).map(x=>x.i);
  const shownSet=new Set(shownIndexes);
  const firstShown=shownIndexes.length>timelineLimit?shownIndexes[shownIndexes.length-timelineLimit]:0;
  evs.forEach((e,eventIndex)=>{
    if(e.resultado==="Golo"){ if(e.equipa==="MinhaEquipa") gl++; else ga++; }
    const show = shownSet.has(eventIndex);
    if(!show||eventIndex<firstShown) return;
    const block=e.t==null?-1:Math.floor(e.t/300);
    if(block!==lastBlock){ lastBlock=block;
      html+=block<0?`<div class="liveTimelineBlock"><span>Sem tempo registado</span></div>`
        :`<div class="liveTimelineBlock"><span>${block*5}–${block*5+5} min</span></div>`; }
    const score = e.resultado==="Golo" ? `<strong class="liveTimelineScore">${gl}–${ga}</strong>` : "";
    const xg = xgOf(e);
    const gr=grForShot(e);
    html+=`<article class="liveTimelineEvent ${e.equipa==="MinhaEquipa"?"home":"away"}${e.resultado==="Golo"?" goal":""}">
      <span class="liveTimelineDot" aria-hidden="true"></span>
      <span class="liveEventTime">${e.t==null?"tempo desconhecido":fmtClock(e.t)}</span>
      <span class="liveTimelineMain"><b>${escHtml(resultLabel(e.resultado))}</b><small>${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!==null?" · xG "+xg.toFixed(2).replace(".",","):""}${gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome+" · zona "+escHtml(grZoneLabel(e)):""}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""}</small></span>
      ${score}</article>`;
  });
  $("timeline").innerHTML = hero +
    (shownIndexes.length>timelineLimit?`<p class="hint">A mostrar os ${timelineLimit} eventos mais recentes de ${shownIndexes.length} neste filtro. <button type="button" id="liveTimelineMore">Mostrar mais 80</button></p>`:"") +
    (html?`<div class="liveTimelineRail">${html}</div>`:'<p class="hint">Sem eventos neste filtro.</p>');
  const timelineMore=$("liveTimelineMore");
  if(timelineMore)timelineMore.onclick=()=>{ctx.liveTimelineLimit=timelineLimit+80;renderTimeline();};
}
function renderTargets(){
  const progress=HandballDecision.targets(ctx.game);
  $("targets").innerHTML=progress.length?`<div class="liveTargetGrid">${progress.map(t=>{
      const pct=t.target?Math.max(0,Math.min(100,Math.round(100*(Number(t.value)||0)/Math.abs(Number(t.target)||1)))):0;
      return `<article class="liveTargetCard ${t.ok?"ok":"risk"}"><div><b>${escHtml(t.label)}</b><span>alvo ${t.target}${escHtml(t.unit)}</span></div><strong>${t.value}${escHtml(t.unit)}</strong><div class="liveMiniTrack ${t.ok?"gr":"away"}"><i style="width:${pct}%"></i></div><small>${escHtml(t.status)}</small></article>`;
    }).join("")}</div>`
    :'<p class="hint">Sem alvos definidos. Edita abaixo antes do jogo; ficam guardados neste jogo e sincronizam com ele.</p>';
  const dirtyTargets={};
  document.querySelectorAll("#targetEditor [data-target]").forEach(el=>{
    if(el.dataset.dirty==="1"&&el.dataset.dirtyGameId===String(ctx.game.id))dirtyTargets[el.dataset.target]=el.value;});
  $("targetEditor").innerHTML=HandballDecision.targetDefs.map(d=>
    `<label style="display:block;margin:8px 0">${escHtml(d.label)} (${escHtml(d.unit)})
     <input data-target="${d.key}" type="number" step="any" min="0" inputmode="decimal"
      value="${dirtyTargets[d.key]!=null?escHtml(dirtyTargets[d.key]):(ctx.game.targets&&ctx.game.targets[d.key]!=null?escHtml(ctx.game.targets[d.key]):"")}"${dirtyTargets[d.key]!=null?' data-dirty="1" data-dirty-game-id="'+escHtml(ctx.game.id)+'"':""} style="width:110px;font-size:16px;padding:10px"></label>`).join("");
  document.querySelectorAll("#targetEditor [data-target]").forEach(el=>{
    el.addEventListener("input",()=>{el.dataset.dirty="1";el.dataset.dirtyGameId=String(ctx.game.id);});});
}
function renderAlerts(){
  renderTargets();
  const out=HandballDecision.alerts(ctx.game);
  const idle=ctx._idleAlert?`<div class="dashCard" style="border-color:#b45309"><b>${escHtml(ctx._idleAlert.title)}</b><p class="hint">${escHtml(ctx._idleAlert.text)}</p></div>`:"";
  $("alerts").innerHTML=idle+(out.length?out.map(a=>
    `<p class="alert ${a.sev>=3?"red":a.sev===2?"amber":"green"}">${escHtml(a.text)}</p>`).join("")
    :'<p class="hint">Nenhum limiar cruzado com amostra suficiente.</p>');
}
function renderDefSystems(){
  const dataFor=equipaQueRemata=>{
    const systems=[...new Set(ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.sistemaDefensivo).map(e=>e.sistemaDefensivo))];
    return systems.map(sy=>{
      const shots=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===equipaQueRemata && e.sistemaDefensivo===sy &&
        SHOT_RESULTS.includes(e.resultado));
      const g=shots.filter(e=>e.resultado==="Golo").length;
      const xg=shots.reduce((a,e)=>a+(xgOf(e)||0),0);
      return {sy,shots:shots.length,g,xg,eff:shots.length?Math.round(100*g/shots.length):0};
    }).filter(x=>x.shots);
  };
  const table = (titulo, equipaQueRemata) => {
    const rows=dataFor(equipaQueRemata).map(x=>
      `<tr><td>${escHtml(x.sy)}</td><td>${x.shots}</td><td>${x.g}</td><td>${x.xg.toFixed(2).replace(".",",")}</td>` +
      `<td>${x.eff}%</td></tr>`).join("");
    return rows ? `<p class="hint">${escHtml(titulo)}</p><table><tr><th>Sistema</th><th>Remates</th><th>Golos</th><th>xG</th><th>Eficácia</th></tr>${rows}</table>` : "";
  };
  const visual=(titulo,equipaQueRemata,tone)=>{
    const rows=dataFor(equipaQueRemata);
    if(!rows.length)return "";
    return `<div class="liveSubSection"><div class="liveSubHead"><h3>${escHtml(titulo)}</h3><span>${rows.reduce((a,x)=>a+x.shots,0)} remates</span></div>
      <div class="liveDimGrid">${rows.map(x=>`<div class="liveDimCard"><div class="liveDimTop"><b>${escHtml(x.sy)}</b><span>${x.g}/${x.shots}</span></div>
        <div class="liveDimTeam"><span>Eficácia concedida</span><b>${x.eff}%</b></div><div class="liveMiniTrack ${tone}"><i style="width:${Math.round(100*(zoneRateStyle(x.g,x.shots).adjustedRate||0))}%"></i></div>
        <div class="liveDimMeta"><span>xG ${fmt2(x.xg)} (n=${x.xgShots})</span><span>${x.g} golos</span></div></div>`).join("")}</div></div>`;
  };
  const exact = table("Remates do "+oppLabel()+" contra cada sistema do "+homeLabel(),"Adversário") +
               table("Remates do "+homeLabel()+" contra cada sistema do "+oppLabel(),"MinhaEquipa");
  const html = visual("Defesa "+homeLabel(),"Adversário","home") + visual("Defesa "+oppLabel(),"MinhaEquipa","away");
  $("defSystems").innerHTML = html ? html+liveExact("Ver sistemas exactos",exact) :
    '<div class="liveEmptyVisual"><b>Sem sistemas ainda</b><span>Sem remates registados com sistema defensivo.</span></div>';
}
function renderIntervalo(){
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  const xgDiff=+(L.xg-A.xg).toFixed(2), scoreDiff=L.goals-A.goals;
  const exclL=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="MinhaEquipa"&&["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  const scorers={}; ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="Adversário"&&e.resultado==="Golo"&&e.jogadora)
    .forEach(e=>scorers[e.jogadora]=(scorers[e.jogadora]||0)+1);
  const trio=Object.values(scorers).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
  const trioPct=A.goals?Math.round(100*trio/A.goals):0;
  const faced=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="Adversário"&&["Golo","Defesa"].includes(e.resultado));
  const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
  const pontosGR=faced.length?+(100+10*(xgFaced-A.goals)).toFixed(1):null;
  const linha=(ok,txt)=>`<article class="liveIntervalRow ${ok?"ok":"risk"}"><span aria-hidden="true">${ok?"●":"●"}</span><p>${txt}</p></article>`;
  $("intervalo").innerHTML = `<div class="liveIntervalList">` +
    linha(xgDiff>=0, `xG total <b>${L.xg} contra ${A.xg}</b> — ${xgDiff>=0?"estrutura a criar mais que o adversário":"problema estrutural: muda o sistema"}`) +
    linha(scoreDiff>=xgDiff-2, `Resultado ${L.goals}–${A.goals} contra xG total ${L.xg}–${A.xg} (n=${L.xgShots}–${A.xgShots} com xG) — ${scoreDiff<xgDiff-2?"finalização/GR adversária a custar: não desmontar o plano":"resultado alinhado com o criado"}`) +
    linha(L.perdas+L.roubos<10, `Perdas sem remate <b>${L.perdas+L.roubos}</b> — ${L.perdas+L.roubos>=10?"acima do limiar: proteger a bola":"dentro do normal"}`) +
    linha(exclL<3, `Exclusões <b>${exclL}</b> — ${exclL>=3?"disciplina a custar o jogo":"disciplina controlada"}`) +
    linha(trioPct<60, `Trio adversário <b>${trioPct}%</b> dos golos — ${trioPct>=60?"defesa a falhar nas referências: ajustar marcações":"golos adversários repartidos"}`) +
    (pontosGR===null?"":linha(pontosGR>=92, `Pontos GR <b>${pontosGR}</b> — ${pontosGR<92?"quase 1 golo sofrido acima do xG":"guarda-redes ao nível ou acima do esperado"}`)) + `</div>`;
}

// Mapas ao vivo (v8.45.0): mesma leitura dos relatorios de jogo, sobre o
// jogo em curso. Campo sempre normal (Esq esquerda, Dir direita), nas
// duas partes; filtros por bloco/parte/sistema/situacao/tipo com uma
// fatia de cada vez. Calculo sincrono leve sobre os eventos actuais.
const LIVE_MAP_DIMS=[["bloco","Bloco 5 min"],["parte","Parte"],["sistema","Sistema defensivo"],
  ["situacao","Situação numérica"],["tipo","Tipo"]];
const LIVE_MAP_ZONES=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir",
  "9m Esq","9m Centro","9m Dir","CA","7m","BA"];
function liveMapZoneKey(e){
  if(!e.tipo)return null;
  if(String(e.tipo).startsWith("CA"))return "CA";
  if(e.tipo==="7m"||e.tipo==="BA")return e.tipo;
  const z=(e.tipo+" "+(e.zona||"")).trim();
  return LIVE_MAP_ZONES.includes(z)?z:null;
}
function liveMapDimValue(e,dim){
  if(dim==="bloco"){
    if(e.t==null||!isFinite(Number(e.t)))return ["sem-tempo","Sem tempo registado"];
    const b=Math.min(11,Math.floor(Number(e.t)/300));
    return [String(b),(b*5)+"-"+(b*5+5)+"'"];
  }
  if(dim==="parte"){
    const part=e.parte||(e.t!=null&&Number(e.t)>=1800?2:e.t!=null?1:null);
    return part?[String(part),part+".ª parte"]:["sem-parte","Parte desconhecida"];
  }
  if(dim==="sistema")return e.sistemaDefensivo?
    [e.sistemaDefensivo,"Contra "+e.sistemaDefensivo]:["sem-sistema","Sistema não registado"];
  if(dim==="situacao")return e.situacao?[e.situacao,e.situacao]:["sem-situacao","Situação desconhecida"];
  if(!e.tipo)return ["sem-tipo","Tipo não registado"];
  return String(e.tipo).startsWith("CA")?["CA","CA (1ª/2ª/3ª)"]:[e.tipo,e.tipo];
}
function liveMapOptions(events,dim){
  const counts=new Map();
  events.forEach(e=>{
    const [key,label]=liveMapDimValue(e,dim);
    const o=counts.get(key)||{key,label,n:0};
    if(SHOT_RESULTS.includes(e.resultado))o.n++;
    counts.set(key,o);
  });
  let slices;
  if(dim==="bloco"){
    slices=Array.from({length:12},(_,b)=>counts.get(String(b))||
      {key:String(b),label:(b*5)+"-"+(b*5+5)+"'",n:0});
    if(counts.has("sem-tempo"))slices.push(counts.get("sem-tempo"));
  }else if(dim==="parte"){
    slices=[1,2].map(part=>counts.get(String(part))||{key:String(part),label:part+".ª parte",n:0});
    if(counts.has("sem-parte"))slices.push(counts.get("sem-parte"));
  }else if(dim==="situacao"){
    const order=["Igualdade","Superioridade","Inferioridade","7x6","sem-situacao"];
    slices=[...counts.values()].sort((a,b)=>
      (order.indexOf(a.key)<0?99:order.indexOf(a.key))-(order.indexOf(b.key)<0?99:order.indexOf(b.key))||b.n-a.n);
  }else slices=[...counts.values()].sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label,"pt"));
  return [{key:"__todos",label:"Todos",n:slices.reduce((a,o)=>a+o.n,0)},...slices];
}
function liveMapSide(events,team){
  const shots=events.filter(e=>e.equipa===team&&SHOT_RESULTS.includes(e.resultado));
  const zones={};
  shots.forEach(e=>{
    const z=liveMapZoneKey(e);if(!z)return;
    const row=zones[z]=zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
    row.shots++;if(e.resultado==="Golo")row.goals++;row.xg+=xgOf(e)||0;if(xgOf(e)!=null)row.xgShots=(row.xgShots||0)+1;
  });
  return {shots:shots.length,goals:shots.filter(e=>e.resultado==="Golo").length,
    xg:shots.reduce((a,e)=>a+(xgOf(e)||0),0),xgShots:shots.filter(e=>xgOf(e)!=null).length,
    perdas:events.filter(e=>isLossEventForTeam(e,team)).length,
    unknown:shots.filter(e=>!liveMapZoneKey(e)).length,zones};
}
function liveMapCourt(side,grMode){
  return HandballCourt.shotZoneMapSvg(Object.fromEntries(LIVE_MAP_ZONES.map(z=>{
    const row=side.zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
    const made=grMode?(row.saves||0):row.goals;
    const eff=row.shots?made/row.shots:0;
    const style=zoneRateStyle(made,row.shots,{priorRate:grMode?0.35:0.5});
    return [z,{value:made+"/"+row.shots,bg:style.bg,
      title:grMode?z+": "+made+" defesas em "+row.shots+" remates enquadrados enfrentados · "+
          (row.shots?Math.round(100*eff)+"%":"—")+" · "+style.sample+" · cor encolhida pela amostra · xG enfrentado "+fmt2(row.xg)+" (n="+row.xgShots+")"
        :z+": "+row.goals+" golos em "+row.shots+" remates · "+
          (row.shots?Math.round(100*eff)+"%":"—")+" · "+style.sample+" · cor encolhida pela amostra · xG "+fmt2(row.xg)+" (n="+row.xgShots+")"}];
  })));
}
function liveMapRanking(side,tone){
  const rows=Object.entries(side.zones).sort((a,b)=>b[1].shots-a[1].shots||b[1].goals-a[1].goals).slice(0,5);
  if(!rows.length)return '<p class="hint">Sem remates nesta fatia.</p>';
  const max=Math.max(1,...rows.map(([,r])=>r.shots));
  return `<div class="liveMapRanking">${rows.map(([z,r])=>{
    const eff=r.shots?Math.round(100*r.goals/r.shots):0;
    return `<div class="liveMapRankRow"><span><b>${escHtml(z)}</b><small>${r.goals}/${r.shots} · ${eff}% · xG ${fmt2(r.xg)} (n=${r.xgShots})</small></span>
      <div class="liveMiniTrack ${tone}"><i style="width:${liveBarPct(r.shots,max)}%"></i></div></div>`;
  }).join("")}</div>`;
}
function renderLiveMaps(){
  const box=$("liveMaps"),grBox=$("liveMapsGr");
  if(!box||!grBox||!ctx.game)return;
  const events=(ctx.game.events||[]).filter(e=>!isAnnulledEvent(e));
  if(!LIVE_MAP_DIMS.some(([d])=>d===ctx.liveMapDim))ctx.liveMapDim="bloco";
  ctx.liveMapValueByDim=ctx.liveMapValueByDim||{};
  const dim=ctx.liveMapDim;
  const options=liveMapOptions(events,dim);
  const selected=options.find(o=>o.key===ctx.liveMapValueByDim[dim])||options[0];
  ctx.liveMapValueByDim[dim]=selected.key;
  const slice=selected.key==="__todos"?events:
    events.filter(e=>liveMapDimValue(e,dim)[0]===selected.key);
  const sides={MinhaEquipa:liveMapSide(slice,"MinhaEquipa"),
    "Adversário":liveMapSide(slice,"Adversário")};
  const teamCard=(team,label,tone)=>{
    const s=sides[team],eff=s.shots?Math.round(100*s.goals/s.shots):null;
    return `<article class="liveMapTeam ${tone}">
      <div class="liveMapTeamHead"><div><small>${team==="MinhaEquipa"?"A minha equipa":"Adversário"}</small>
        <h3>${escHtml(label)}</h3></div><strong>${s.goals}<small>/${s.shots}</small></strong></div>
      <div class="liveMapKpis"><span><b>${eff==null?"—":eff+"%"}</b><small>eficácia</small></span>
        <span><b>${fmt2(s.xg)}</b><small>xG total (n=${s.xgShots})</small></span>
        <span><b>${s.perdas}</b><small>perdas sem remate</small></span></div>
      <div class="liveMapCourt">${liveMapCourt(s,false)}</div>
      ${s.unknown?`<p class="hint">Tipo/zona não registado: <b>${s.unknown}</b> remate(s) fora do campo.</p>`:""}
      ${liveMapRanking(s,tone)}
    </article>`;
  };
  const exactRows=LIVE_MAP_ZONES.map(z=>{
    const h=sides.MinhaEquipa.zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
    const a=sides["Adversário"].zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
    if(!h.shots&&!a.shots)return "";
    return `<tr><td><b>${escHtml(z)}</b></td><td>${h.goals}/${h.shots}</td><td>${fmt2(h.xg)} (n=${h.xgShots} com xG)</td>
      <td>${a.goals}/${a.shots}</td><td>${fmt2(a.xg)} (n=${a.xgShots} com xG)</td></tr>`;
  }).join("");
  box.innerHTML=`
    <div class="liveMapsHero">
      <div><small>${escHtml(homeLabel())}</small><b>${sides.MinhaEquipa.goals}/${sides.MinhaEquipa.shots}</b>
        <span>xG total ${fmt2(sides.MinhaEquipa.xg)} (n=${sides.MinhaEquipa.xgShots})</span></div>
      <div class="liveMapsHeroMid"><strong>${escHtml(selected.label)}</strong><span>${selected.n} remate(s) na fatia</span>
        <small>Campo normal: Esq à esquerda · Dir à direita</small></div>
      <div><small>${escHtml(oppLabel())}</small><b>${sides["Adversário"].goals}/${sides["Adversário"].shots}</b>
        <span>xG total ${fmt2(sides["Adversário"].xg)} (n=${sides["Adversário"].xgShots})</span></div>
    </div>
    <div class="liveMapDims" role="group" aria-label="Dimensão dos mapas">
      ${LIVE_MAP_DIMS.map(([d,label])=>`<button type="button" data-live-map-dim="${d}"
        class="${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
    </div>
    <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas">
      ${options.map(o=>`<button type="button" data-live-map-value="${escHtml(o.key)}"
        class="${o.key===selected.key?"sel":""}${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">
        ${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
    </div>
    ${selected.n?"":'<p class="hint">Sem remates registados nesta fatia. Não ler como zero de desempenho.</p>'}
    <p class="hint">Cor das zonas encolhida pela amostra: cor pálida = amostra pequena; valor é golos/remates bruto.</p>
    <div class="liveMapsGrid">${teamCard("MinhaEquipa",homeLabel(),"home")}
      ${teamCard("Adversário",oppLabel(),"away")}</div>
    ${liveExact("Ver zonas exactas — "+selected.label,
      `<div class="tableWrap"><table><tr><th>Zona</th><th>${escHtml(homeLabel())} golos/remates</th><th>xG (n)</th>
       <th>${escHtml(oppLabel())} golos/remates</th><th>xG (n)</th></tr>${exactRows||
       '<tr><td colspan="5">Sem remates nesta fatia.</td></tr>'}</table></div>`)}`;
  box.querySelectorAll("[data-live-map-dim]").forEach(btn=>btn.onclick=()=>{
    ctx.liveMapDim=btn.dataset.liveMapDim;renderLiveMaps();
  });
  box.querySelectorAll("[data-live-map-value]").forEach(btn=>btn.onclick=()=>{
    ctx.liveMapValueByDim[dim]=btn.dataset.liveMapValue;renderLiveMaps();
  });

  const grCard=(team,label,tone)=>{
    const faced=slice.filter(e=>e.equipa!==team&&["Golo","Defesa"].includes(e.resultado));
    const zones={};
    faced.forEach(e=>{
      const z=liveMapZoneKey(e);if(!z)return;
      const row=zones[z]=zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
      row.shots++;if(e.resultado==="Defesa")row.saves++;else row.goals++;
      row.xg+=xgOf(e)||0;if(xgOf(e)!=null)row.xgShots=(row.xgShots||0)+1;
    });
    const side={shots:faced.length,goals:faced.filter(e=>e.resultado==="Golo").length,
      saves:faced.filter(e=>e.resultado==="Defesa").length,
      xg:faced.reduce((a,e)=>a+(xgOf(e)||0),0),xgShots:faced.filter(e=>xgOf(e)!=null).length,zones};
    const eff=side.shots?Math.round(100*side.saves/side.shots):null;
    const current=ctx.game[grField(team)]||null;
    const unknown=faced.filter(e=>!liveMapZoneKey(e)).length;
    return `<article class="liveMapTeam liveMapGrTeam ${tone}">
      <div class="liveMapTeamHead"><div><small>${escHtml(label)} · GR em campo</small>
        <h3>${escHtml(grDisplay(team,current))}</h3></div>
        <strong>${eff==null?"—":eff+"%"}</strong></div>
      <div class="liveMapKpis"><span><b>${side.shots}</b><small>enfrentados</small></span>
        <span><b>${side.saves}</b><small>defesas</small></span>
        <span><b>${side.goals}</b><small>golos sofridos</small></span>
        <span><b>${fmt2(side.xg)}</b><small>xG enfrentado (n=${side.xgShots})</small></span></div>
      <div class="liveMapCourt">${liveMapCourt(side,true)}</div>
      ${unknown?`<p class="hint">Tipo/zona não registado: <b>${unknown}</b> remate(s) enquadrado(s) fora do campo.</p>`:""}
      <p class="hint">Células: defesas/enfrentados · cor = eficácia da GR encolhida pela amostra (1/1 não parece 18/20). Golo do atacante é golo sofrido; remate defendido é defesa. Fora/poste não entra.</p>
    </article>`;
  };
  grBox.innerHTML=`<p class="hint">Mesma fatia dos mapas acima: <b>${escHtml(selected.label)}</b>. Se a GR mudou, o mapa junta as GR usadas nessa fatia; a ficha individual separa cada GR.</p>
    <div class="liveMapsGrid">${grCard("MinhaEquipa",homeLabel(),"home")}
    ${grCard("Adversário",oppLabel(),"away")}</div>`;
}
// Plus/Minus (v8.45.0): colectivo por sete exacto e individual, com
// minutos/xG/posses/taxas por 60. Destaques colectivos exigem amostra
// minima; sem ela sao provisórios e assinalados como ruido.
ctx.plusMinusTab="coletivo";
function pmSigned(v,d){return HandballPlusMinus.signed(v,d||0);}
function pmRate(v,d){return v==null?"—":pmSigned(v,d==null?1:d);}
function pmMinutes(sec){const s=Math.max(0,Math.round(sec||0));return Math.floor(s/60)+"'"+String(s%60).padStart(2,"0");}
function pmPlayersChips(c){return `<div class="pmChips">${c.players.map(p=>
  `<span><b>${escHtml(p.numero)}</b> ${escHtml(p.nome)}</span>`).join("")}</div>`;}
function pmComboMetrics(c){
  return `<div class="pmMetrics">
    <span><b>${pmMinutes(c.seconds)}</b><small>minutos · ${c.stints} período(s)</small></span>
    <span><b>${c.goalsFor}–${c.goalsAgainst}</b><small>golos marcados–sofridos</small></span>
    <span><b>${pmSigned(c.plusMinus)}</b><small>Plus/Minus · ${pmRate(c.plusMinusPer60)}/60</small></span>
    <span><b>${fmt2(c.xgFor)}–${fmt2(c.xgAgainst)}</b><small>xG a favor–contra (n=${c.xgShotsFor||0}–${c.xgShotsAgainst||0} com xG) · ${pmSigned(c.xgPlusMinus,2)}</small></span>
    <span><b>${c.possessionsFor}–${c.possessionsAgainst}</b><small>posses a favor–contra</small></span>
    <span><b>${pmRate(c.goalsForPer60)} / ${pmRate(c.goalsAgainstPer60)}</b><small>golos marcados/sofridos por 60</small></span>
  </div>`;
}
function pmDecisionBadge(row){
  return `<div class="pmDecisionBadge ${escHtml(row.decisionTone||"neutral")}">
    <b>${escHtml(row.decisionLabel||"Sem leitura")}</b>
    <span>${escHtml(row.decisionReason||"")}</span>
    <small>Confiança Plus/Minus ${row.pmConfidencePct||0}% (${escHtml(row.pmConfidenceLabel||"muito baixa")})</small>
    ${row.contextWarning?`<small class="pmContextWarn">${escHtml(row.contextWarning)}</small>`:""}
  </div>`;
}
function pmSituationChips(row){
  const sits=Object.values(row.situations||{}).sort((a,b)=>
    b.shotsFor+b.shotsAgainst-(a.shotsFor+a.shotsAgainst));
  return sits.length?`<div class="pmSituations">${sits.map(x=>
    `<span><b>${escHtml(x.situacao)}</b> ${x.goalsFor}–${x.goalsAgainst} golos · xG ${pmSigned(x.xgPlusMinus,2)}</span>`).join("")}</div>`:"";
}
function pmComboShort(c){
  return `<li><b>${pmSigned(c.plusMinus)}</b> <span>${c.players.map(x=>escHtml(x.numero+" "+x.nome)).join(", ")}</span>
    <small>${pmMinutes(c.seconds)} · ${c.stints} período(s) · xG ${pmSigned(c.xgPlusMinus,2)} · posses ${c.possessionsFor}–${c.possessionsAgainst} · confiança ${c.pmConfidencePct}%</small></li>`;
}
function pmPlayerShort(r){
  return `<li><b>${escHtml(r.numero+" "+r.nome)}</b> <span>${escHtml(r.decisionLabel)}</span>
    <small>${pmSigned(r.plusMinus)} (${pmRate(r.plusMinusPer60)}/60) · xG ${pmSigned(r.xgPlusMinus,2)} · rating ${r.rating==null?"—":fmt1(r.rating)} · ${pmMinutes(r.seconds)} · confiança ${r.pmConfidencePct}%</small></li>`;
}
function pmHighlight(label,c,metric,tone){
  if(!c)return `<article class="pmHighlight empty"><small>${escHtml(label)}</small><b>Sem sete exacto</b><span>Selecciona 7 em campo para começar a medir.</span></article>`;
  return `<article class="pmHighlight ${tone}"><small>${escHtml(label)}</small>
    <strong>${escHtml(metric(c))}</strong>${pmPlayersChips(c)}${pmComboMetrics(c)}
    <em class="${c.sampleOk?"ok":"warn"}">${c.sampleOk?"amostra mínima atingida":"amostra pequena — ruído, leitura provisória"}</em></article>`;
}
function plusMinusHtml(game,opts={}){
  if(!game)return "";
  const tab=["coletivo","individual"].includes(opts.tab)?opts.tab:"coletivo";
  const labelHome=opts.homeLabel||labelHome, labelAway=opts.awayLabel||labelAway;
  const poss=HandballPossessions.stats(game);
  const now=opts.nowSec!=null?opts.nowSec:(game.finished?3600:(game.part-1)*1800+partSec());
  let ratings=opts.ratings;
  if(!ratings){
    ratings={};
    Object.values(playerStats()).forEach(v=>{
      const value={rating:v.rating,confidencePct:v.confidencePct,
        pointsAbsolute:v.ptsAbsolute,contributionPer60:v.deltaPer60};
      ratings[v.equipa+"|"+v.numero+" "+v.nome.replace(/^\d+\s+/,"")]=value;
      if(v.cipa)ratings[v.equipa+"|"+v.cipa]=value;
    });
  }
  const st=HandballPlusMinus.plusMinusStats(game,
    {nowSec:now,possessions:poss.possessions,ratings});
  const tabs=`<div class="pmTabs" role="tablist" aria-label="Plus Minus colectivo ou individual">
    ${[["coletivo","Coletivo"],["individual","Individual"]].map(([k,label])=>
      `<button type="button" role="tab" data-pm-tab="${k}" aria-selected="${tab===k}" class="${tab===k?"sel":""}">${label}</button>`).join("")}</div>`;
  const hero=`<section class="card pmHero"><div><span class="pmEyebrow">Impacto em campo</span>
    <h2>Plus / Minus</h2><p>${escHtml(st.coverage.note)}</p>
    <p><b>Como ler:</b> golos e xG da equipa menos golos e xG sofridos enquanto o sete/atleta está em campo. Não prova causalidade: colegas, adversário, GR e situação numérica também contam.</p></div>
    <div class="pmHeroStats"><span><b>${st.coverage.exactSevenStints}</b><small>períodos de sete exacto</small></span>
    <span><b>${st.coverage.minRankMinutes}' + ${st.coverage.minRankPossessions}</b><small>minutos + posses: amostra mínima dos destaques</small></span>
    <span><b>${st.coverage.partial?"Parcial":"Completa"}</b><small>cobertura do histórico</small></span></div></section>`;
  let body="";
  if(!st.coverage.available){
    body=`<section class="card"><div class="liveEmptyVisual"><b>Sem histórico de sete em campo</b>
      <span>Este jogo é anterior ao registo de combinações. A partir de agora, Entrar/Sair e GR alimentam o Plus/Minus automaticamente.</span></div></section>`;
  }else if(tab==="coletivo"){
    body=TEAMS_PM.map(team=>{
      const label=team==="MinhaEquipa"?labelHome:labelAway;
      const tone=team==="MinhaEquipa"?"home":"away";
      const data=st.collective[team],h=data.highlights;
      const exact=data.combos.length?`<div class="tableWrap"><table>
        <tr><th>Sete exacto</th><th>Min.</th><th>GF–GS</th><th>+/-</th><th>+/-/60</th><th>xG F–C</th><th>xG +/-</th><th>xG +/−/60</th><th>Posses F–C</th><th>GF/60</th><th>GS/60</th><th>Amostra</th></tr>
        ${data.combos.map(c=>`<tr><td>${c.players.map(p=>escHtml(p.numero+" "+p.nome)).join(", ")}</td>
          <td>${pmMinutes(c.seconds)}</td><td>${c.goalsFor}–${c.goalsAgainst}</td><td><b>${pmSigned(c.plusMinus)}</b></td>
          <td>${pmRate(c.plusMinusPer60)}</td><td>${fmt2(c.xgFor)}–${fmt2(c.xgAgainst)} (n=${c.xgShotsFor||0}–${c.xgShotsAgainst||0})</td>
          <td>${pmSigned(c.xgPlusMinus,2)}</td><td>${pmRate(c.xgPlusMinusPer60,2)}</td>
          <td>${c.possessionsFor}–${c.possessionsAgainst}</td><td>${pmRate(c.goalsForPer60)}</td>
          <td>${pmRate(c.goalsAgainstPer60)}</td><td>${escHtml(c.sampleLabel)}</td></tr>`).join("")}</table></div>`
        :'<p class="hint">Sem sete exacto registado ainda.</p>';
      return `<section class="card pmTeam ${tone}"><div class="pmTeamHead"><div><small>${team==="MinhaEquipa"?"A minha equipa":"Adversário"}</small>
        <h2>${escHtml(label)}</h2></div><span>${data.combos.length} combinação(ões) exacta(s) · ${h.eligible} com amostra mínima · sete exacto ${st.coverage.teams[team].exactSevenPct==null?"—":Math.round(st.coverage.teams[team].exactSevenPct*100)+"% do tempo coberto"} · remates atribuídos ${st.coverage.teams[team].shotsAttributedExact}/${st.coverage.teams[team].shots}${st.coverage.teams[team].shotsConflict?" · "+st.coverage.teams[team].shotsConflict+" conflito(s) snapshot/stint":""}</span></div>
        ${h.provisional?'<p class="warn">Nenhum sete atingiu 5 minutos e 10 posses: os quatro destaques abaixo são provisórios e podem ser ruído.</p>':""}
        <div class="pmDecisionGrid">
          <article class="pmDecisionCard good"><small>Decisão colectiva</small>
            <h3>Vantagem repetida</h3>
            ${data.decision.repeatedAdvantage.length?`<ul>${data.decision.repeatedAdvantage.map(pmComboShort).join("")}</ul>`
              :'<p class="hint">Ainda nenhum sete positivo em golos e xG em períodos repetidos.</p>'}
            ${data.decision.advantageToConfirm.length?`<p class="hint"><b>A confirmar:</b> ${data.decision.advantageToConfirm.length} sete(s) positivo(s) sem repetição suficiente.</p>`:""}
          </article>
          <article class="pmDecisionCard bad"><small>Alerta colectivo</small>
            <h3>Sofre sem criar</h3>
            ${data.decision.suffersWithoutCreating.length?`<ul>${data.decision.suffersWithoutCreating.map(pmComboShort).join("")}</ul>`
              :'<p class="hint">Nenhum sete com amostra mínima está negativo em golos e xG com criação abaixo do concedido.</p>'}
            ${data.decision.resultWithoutCreation.length?`<p class="hint"><b>Resultado sem criação:</b> ${data.decision.resultWithoutCreation.length} sete(s) protegido(s) pelo marcador contra o xG.</p>`:""}
            ${data.decision.createsWithoutReturn.length?`<p class="hint"><b>Cria sem retorno:</b> ${data.decision.createsWithoutReturn.length} sete(s) com xG a favor sem vantagem no marcador.</p>`:""}
          </article>
        </div>
        <div class="pmHighlights">
          ${pmHighlight("Sete que marcou mais golos/60",h.mostScored,c=>c.goalsFor+" golos marcados",tone)}
          ${pmHighlight("Sete que marcou menos golos/60",h.leastScored,c=>c.goalsFor+" golos marcados",tone)}
          ${pmHighlight("Sete que sofreu menos golos/60",h.leastConceded,c=>c.goalsAgainst+" golos sofridos",tone)}
          ${pmHighlight("Sete que sofreu mais golos/60",h.mostConceded,c=>c.goalsAgainst+" golos sofridos",tone)}
        </div>
        <h3>Todos os setes exactos</h3>
        <div class="pmComboList">${data.combos.map(c=>`<article class="pmCombo ${tone}">
          <div class="pmComboTop"><strong>${pmSigned(c.plusMinus)} <small>Plus/Minus</small></strong>
          <span>${pmRate(c.plusMinusPer60)}/60 · xG ${pmSigned(c.xgPlusMinus,2)}</span></div>
          ${pmPlayersChips(c)}${pmDecisionBadge(c)}${pmComboMetrics(c)}${pmSituationChips(c)}
          <em class="${c.sampleOk?"ok":"warn"}">${escHtml(c.sampleLabel)}</em></article>`).join("")||
          '<p class="hint">Selecciona exactamente 7 em campo para criar a primeira combinação.</p>'}</div>
        ${liveExact("Ver sete exacto — tabela completa",exact)}</section>`;
    }).join("");
  }else{
    body=TEAMS_PM.map(team=>{
      const label=team==="MinhaEquipa"?labelHome:labelAway;
      const tone=team==="MinhaEquipa"?"home":"away";
      const rows=st.individual[team].filter(r=>r.seconds>0||r.shotsFor||r.shotsAgainst);
      const exact=rows.length?`<div class="tableWrap"><table>
        <tr><th>Atleta</th><th>Min.</th><th>GF–GS</th><th>+/-</th><th>+/-/60</th><th>xG F–C</th><th>xG +/-</th><th>xG +/−/60</th><th>Posses F–C</th><th>Rating</th><th>Confiança</th></tr>
        ${rows.map(r=>`<tr><td><b>${escHtml(r.numero+" "+r.nome)}</b></td><td>${pmMinutes(r.seconds)}</td>
          <td>${r.goalsFor}–${r.goalsAgainst}</td><td><b>${pmSigned(r.plusMinus)}</b></td><td>${pmRate(r.plusMinusPer60)}</td>
          <td>${fmt2(r.xgFor)}–${fmt2(r.xgAgainst)} (n=${r.xgShotsFor||0}–${r.xgShotsAgainst||0})</td><td>${pmSigned(r.xgPlusMinus,2)}</td>
          <td>${pmRate(r.xgPlusMinusPer60,2)}</td><td>${r.possessionsFor}–${r.possessionsAgainst}</td>
          <td>${r.rating==null?"—":fmt1(r.rating)}</td><td>${r.confidencePct==null?"—":r.confidencePct+"%"}</td></tr>`).join("")}</table></div>`
        :'<p class="hint">Sem minutos em campo registados.</p>';
      const dec=st.decision.individual[team];
      return `<section class="card pmTeam ${tone}"><div class="pmTeamHead"><div><small>Individual</small>
        <h2>${escHtml(label)}</h2></div><span>amostra mínima primeiro, depois evidência encolhida pela amostra</span></div>
        <div class="pmDecisionGrid">
          <article class="pmDecisionCard good"><small>Cruzamento com rating</small>
            <h3>Impacto confirma</h3>
            ${dec.confirms.length?`<ul>${dec.confirms.map(pmPlayerShort).join("")}</ul>`
              :'<p class="hint">Ainda sem atleta com Plus/Minus, xG e rating alinhados com amostra suficiente.</p>'}
          </article>
          <article class="pmDecisionCard warn"><small>Cruzamento com rating</small>
            <h3>Impacto contradiz — investigar</h3>
            ${dec.contradicts.length?`<ul>${dec.contradicts.map(pmPlayerShort).join("")}</ul>`
              :'<p class="hint">Sem contradição forte entre impacto colectivo, xG e produção individual.</p>'}
          </article>
        </div>
        <div class="pmPlayerGrid">${rows.map((r,i)=>{
          const sits=Object.values(r.situations||{}).sort((a,b)=>b.shotsFor+b.shotsAgainst-(a.shotsFor+a.shotsAgainst));
          return `<article class="pmPlayer ${tone}"><div class="pmPlayerTop"><span class="liveRank">${i+1}</span>
            <div><b>${escHtml(r.numero+" "+r.nome)}</b><small>${pmMinutes(r.seconds)} em campo · rating ${r.rating==null?"—":fmt1(r.rating)} · confiança ${r.confidencePct==null?"—":r.confidencePct+"%"}</small></div>
            <strong>${pmSigned(r.plusMinus)}</strong></div>
            <div class="pmMetrics">
              <span><b>${r.goalsFor}–${r.goalsAgainst}</b><small>golos com ela em campo</small></span>
              <span><b>${pmRate(r.plusMinusPer60)}</b><small>Plus/Minus por 60</small></span>
              <span><b>${pmSigned(r.xgPlusMinus,2)}</b><small>xG Plus/Minus · ${pmRate(r.xgPlusMinusPer60,2)}/60</small></span>
              <span><b>${fmt2(r.xgFor)}–${fmt2(r.xgAgainst)}</b><small>xG a favor–contra</small></span>
              <span><b>${r.possessionsFor}–${r.possessionsAgainst}</b><small>posses a favor–contra</small></span>
              <span><b>${r.pointsAbsolute==null?"—":fmt1(r.pointsAbsolute)}</b><small>pontos absolutos · contrib./60 ${r.contributionPer60==null?"—":pmRate(r.contributionPer60)}</small></span>
            </div>
            ${pmDecisionBadge(r)}${pmSituationChips(r)}
          </article>`;}).join("")||'<p class="hint">Sem minutos em campo registados.</p>'}</div>
        ${liveExact("Ver Plus/Minus individual exacto",exact)}</section>`;
    }).join("");
  }
  return hero+tabs+body+
    `<section class="card pmMethod"><h2>Como a decisão é classificada</h2>
      <div class="pmMethodGrid">
        <span><b>Vantagem repetida</b> positivo em golos e xG, pelo menos 5 minutos e 2 períodos.</span>
        <span><b>Sofre sem criar</b> negativo em golos e xG, criação por 60 abaixo do concedido.</span>
        <span><b>Confirma / contradiz</b> cruza Plus/Minus e xG por 60 com rating, contribuição/60 e confiança.</span>
        <span><b>Amostra curta</b> menos de 5 minutos ou 10 posses não decide rotação.</span>
      </div>
      <p class="hint">Confiança Plus/Minus combina minutos e posses. Situação numérica fora da igualdade é assinalada quando domina a amostra. Isto ordena perguntas de rotação; não prova causalidade — colegas, adversário, GR, exclusões e marcador continuam dentro do número.</p></section>`;
}
function renderPlusMinus(){
  const box=$("livePlusMinus");if(!box||!ctx.game)return;
  if(!["coletivo","individual"].includes(ctx.plusMinusTab))ctx.plusMinusTab="coletivo";
  box.innerHTML=plusMinusHtml(ctx.game,{tab:ctx.plusMinusTab,
    homeLabel:homeLabel(),awayLabel:oppLabel(),
    nowSec:(ctx.game.part-1)*1800+partSec()});
  box.querySelectorAll("[data-pm-tab]").forEach(b=>b.onclick=()=>{
    ctx.plusMinusTab=b.dataset.pmTab;renderPlusMinus();});
}
// liveView nasce "recolha" no estado central (etapa 3).
// Prioridade 4: cada vista Ao vivo constroi-se so quando esta visivel.
// Contentores dinamicos das vistas escondidas sao limpos para nao manter
// milhares de nos mortos no DOM; a estrutura/botoes estaticos ficam.
const LIVE_PANEL_CONTAINERS={
  geral:["targets","targetEditor","alerts","intervalo","summary","efficacy","defSystems","blocks","grGeneral"],
  individual:["scorers","indexTable","individual","individualDetail","grIndividual"],
  mapas:["liveMaps","liveMapsGr"],
  plusminus:["livePlusMinus"],
  timeline:["liveReplay","tlFilters","timeline","events"]
};
function clearHiddenLivePanels(view){
  Object.entries(LIVE_PANEL_CONTAINERS).forEach(([panel,ids])=>{
    if(panel===view)return;
    ids.forEach(id=>{const el=$(id);if(el&&el.innerHTML)el.innerHTML="";});
  });
}
function renderLivePanel(view){
  if(view==="geral"){renderAlerts();renderIntervalo();renderSummary();renderEfficacy();renderDefSystems();renderBlocks();renderGrGeneral();}
  else if(view==="individual"){renderScorers();renderIndex();renderIndividual();grIndividual();}
  else if(view==="mapas"){renderLiveMaps();}
  else if(view==="plusminus"){renderPlusMinus();}
  else if(view==="timeline"){renderLiveReplay();renderTimeline();renderEvents();}
}
function setLiveView(view,scroll,opts){
  if(!["recolha","geral","individual","mapas","plusminus","timeline"].includes(view))view="recolha";
  ctx.dispatch({type:ctx.centralActionTypes.LIVE_VIEW_CHANGED,payload:{view}});
  document.querySelectorAll("[data-live-panel]").forEach(el=>{el.hidden=el.dataset.livePanel!==view;});
  document.querySelectorAll("#liveViewNav [data-live-view]").forEach(b=>{
    const active=b.dataset.liveView===view;
    b.classList.toggle("sel",active);b.setAttribute("aria-pressed",active?"true":"false");
  });
  if(view!=="timeline"&&ctx._liveReplayTimer){clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;}
  clearHiddenLivePanels(view);
  // Navegacao do utilizador constroi a vista que acabou de abrir; render()
  // passa skipRender porque constroi ele proprio a vista visivel uma vez.
  if(!(opts&&opts.skipRender)&&ctx.game&&ctx.currentTab==="live"){
    if(view==="recolha")render();
    else {renderLiveHeader();renderLivePanel(view);}
  }
  if(scroll&&(window.scrollY||0)>8){
    const reduced=typeof window.matchMedia==="function"&&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:0,behavior:reduced?"auto":"smooth"});
  }
}
function renderLiveReplay(){
  const el=$("liveReplay");if(!el)return;
  const evs=[...ctx.game.events].sort((a,b)=>{
    const at=a.t!=null,bt=b.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.t-b.t):0;
  });
  if(!evs.length){el.innerHTML='<p class="hint">Sem eventos para replay ainda.</p>';return;}
  ctx.liveReplayIndex=Math.max(0,Math.min(evs.length-1,ctx.liveReplayIndex||0));
  let gl=0,ga=0,xgl=0,xga=0,current=null;
  evs.forEach((e,i)=>{
    if(e.resultado==="Golo"){if(e.equipa==="MinhaEquipa")gl++;else ga++;}
    const xg=xgOf(e);if(xg!=null){if(e.equipa==="MinhaEquipa")xgl+=xg;else xga+=xg;}
    if(i===ctx.liveReplayIndex)current={e,gl,ga,xgl,xga};
  });
  const e=current.e,gr=grForShot(e),xg=xgOf(e);
  const replayPct=evs.length>1?Math.round(100*ctx.liveReplayIndex/(evs.length-1)):100;
  el.innerHTML=`<div class="liveReplayHero ${e.equipa==="MinhaEquipa"?"home":"away"}">
      <div><small>${escHtml(homeLabel())}</small><b>${current.gl}</b><span>xG total ${fmt2(current.xgl)}</span></div>
      <div class="liveReplayMid"><strong>${e.t==null?"tempo desconhecido":fmtClock(e.t)}</strong><span>${ctx.liveReplayIndex+1}/${evs.length} eventos</span><div class="liveReplayProgress"><i style="width:${replayPct}%"></i></div></div>
      <div><small>${escHtml(oppLabel())}</small><b>${current.ga}</b><span>xG total ${fmt2(current.xga)}</span></div>
    </div><div class="row liveReplayControls">
    <button type="button" id="liveReplayPrev" style="flex:1">← Evento</button>
    <button type="button" id="liveReplayPlay" class="primary" style="flex:1">${ctx._liveReplayTimer?"⏸ Pausa":"▶ Play"}</button>
    <button type="button" id="liveReplayNext" style="flex:1">Evento →</button></div>
    <input id="liveReplayRange" type="range" min="0" max="${evs.length-1}" value="${ctx.liveReplayIndex}" style="width:100%;margin:12px 0" aria-label="Evento do replay">
    <article class="liveReplayEvent ${e.equipa==="MinhaEquipa"?"home":"away"}"><b>${escHtml(resultLabel(e.resultado))}</b>
      <span>${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!=null?" · xG "+fmt2(xg):""}</span>
      ${gr?`<small><b>GR adversária ${escHtml(gr.label)}:</b> ${gr.outcome} · zona ${escHtml(grZoneLabel(e))}</small>`:""}
      ${pairLabel(e)?`<small><b>Par:</b> ${escHtml(pairLabel(e))}</small>`:""}
      <small>Marcador ${current.gl}–${current.ga} · xG total ${fmt2(current.xgl)}–${fmt2(current.xga)}</small></article>`;
  $("liveReplayPrev").onclick=()=>{ctx.liveReplayIndex=Math.max(0,ctx.liveReplayIndex-1);renderLiveReplay();};
  $("liveReplayNext").onclick=()=>{ctx.liveReplayIndex=Math.min(evs.length-1,ctx.liveReplayIndex+1);renderLiveReplay();};
  $("liveReplayRange").oninput=ev=>{ctx.liveReplayIndex=Number(ev.target.value)||0;renderLiveReplay();};
  $("liveReplayPlay").onclick=()=>{
    if(ctx._liveReplayTimer){clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;renderLiveReplay();return;}
    if(ctx.liveReplayIndex>=evs.length-1)ctx.liveReplayIndex=0;
    ctx._liveReplayTimer=setInterval(()=>{
      if(ctx.liveView!=="timeline"||ctx.liveReplayIndex>=evs.length-1){
        clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;renderLiveReplay();return;
      }
      ctx.liveReplayIndex++;renderLiveReplay();
    },900);
    renderLiveReplay();
  };
}
document.querySelectorAll("[data-live-view]").forEach(b=>b.onclick=()=>setLiveView(b.dataset.liveView,true));
function captureLiveFocus(){
  const el=document.activeElement;
  if(!el||el===document.body||!el.closest||!el.closest("#panel-live,header"))return null;
  const attrs=["id","data-live-view","data-select-team","data-select-player","data-court","data-gr-team","data-gr-select","data-r","data-tipo","data-zona","data-s","data-sy","data-ind","data-ind-team-tab","data-pm-tab","data-live-map-dim","data-live-map-value","data-tl","data-edit-event"];
  const sel=attrs.filter(a=>el.getAttribute&&el.getAttribute(a)!=null)
    .map(a=>a==="id"?"#"+CSS.escape(el.id):`[${a}="${String(el.getAttribute(a)).replace(/"/g,'\\"')}"]`).join("");
  return sel?{el,sel}:null;
}
function restoreLiveFocus(focus){
  if(!focus||focus.el.isConnected)return;
  const next=document.querySelector(focus.sel);
  if(next&&typeof next.focus==="function")next.focus({preventScroll:true});
}
function render(){
  if(!ctx.game)return;
  if(ctx._liveViewGameId!==ctx.game.id){ctx._liveViewGameId=ctx.game.id;ctx.liveView="recolha";ctx.liveReplayIndex=0;ctx.liveEventsLimit=80;ctx.liveTimelineLimit=80;}
  const focus=captureLiveFocus();
  setLiveView(ctx.liveView||"recolha",false,{skipRender:true});
  renderTabs();
  const liveVisible=ctx.currentTab==="live"||
    (ctx.store.activeGameId===ctx.game.id&&!ctx.game.finished);
  if(!liveVisible){
    // Etapa 3: outra aba visivel nao constroi os paineis Ao vivo
    // escondidos. Cabecalho/selector sao chrome partilhado leve e ficam
    // actuais; a vista fica suja no scheduler e constroi uma vez ao
    // entrar em Ao vivo (flushVisibleRender no setTab).
    renderLiveHeader(); renderGames();
    ctx.requestRender("live");
    restoreLiveFocus(focus);
    return;
  }
  ctx._liveRenderDirty=false;
  renderLiveHeader(); renderGames();
  renderTestRepair(); renderClockPartButtons(); renderWizardButton(); renderTimers();
  if(ctx.liveView==="recolha"){
    renderPlayers(); renderSystems(); renderResults(); renderCourt();
    $("flowHint").textContent = "Evento sem remate grava logo. Remate: escolhe o resultado e toca no mapa.";
  }else{
    renderLivePanel(ctx.liveView);
  }
  restoreLiveFocus(focus);
}

function testePrecisaReparacao(g){
  if(!g||!g.teste||g.finished)return false;
  const generic=v=>["","MinhaEquipa","A minha equipa","Equipa Teste","Adversário"].includes(String(v||"").trim());
  return generic(g.teamName)||generic(g.oppName)||
    !(g.rosters&&g.rosters.MinhaEquipa&&g.rosters.MinhaEquipa.length)||
    !(g.rosters&&g.rosters["Adversário"]&&g.rosters["Adversário"].length);
}
function proximoJogoFimSemana(){
  const priority=ctx.HandballPriority;
  if(!priority||!ctx.store.fap)return null;
  const candidates=[ctx.store.minhaEquipa,...ctx.store.games.filter(g=>g.finished&&!g.teste).map(g=>g.teamName)].filter(Boolean);
  let jogos=priority.weekendFixtures(ctx.store.fap,candidates,new Date()).jogos.filter(j=>!j.realizado);
  if(!jogos.length)jogos=priority.weekendFixtures(ctx.store.fap,null,new Date()).jogos.filter(j=>!j.realizado);
  return jogos.find(j=>normalizeEscalao(j.escalao,j.escalaoKey)==="Sénior Feminino")||jogos[0]||null;
}
function renderTestRepair(){
  const el=$("testRepair");if(!el)return;
  const g=ctx.game;
  if(!testePrecisaReparacao(g)){el.innerHTML="";return;}
  const old={
    season:$("repairSeason")?.value,escalao:$("repairEscalao")?.value,
    home:$("repairHome")?.value,away:$("repairAway")?.value
  };
  const fixture=proximoJogoFimSemana();
  const fixtureEsc=fixture?normalizeEscalao(fixture.escalao,fixture.escalaoKey):normalizeEscalao(g.escalao);
  const season=old.season||(fixture?seasonOf(fixture.data):g.season||seasonOf(g.date));
  const escalao=normalizeEscalao(old.escalao||fixtureEsc||g.escalao);
  let defHome=g.teamName,defAway=g.oppName;
  if(fixture&&escalao===fixtureEsc){
    const mineAway=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,fixture.fora);
    defHome=mineAway?fixture.fora:fixture.casa;
    defAway=mineAway?fixture.casa:fixture.fora;
  }
  const home=old.home||defHome,away=old.away||defAway;
  const catalog=tryCallModule("teamCatalog",[])||[];
  const names=[...new Set(catalog.filter(t=>normalizeEscalao(t.escalao)===escalao&&(!t.season||t.season===season))
    .map(t=>t.name).concat([home,away,fixture&&fixture.casa,fixture&&fixture.fora].filter(Boolean)))].sort();
  const rh=tryCallModule("rosterForTeam",[],home,season,escalao)||[];
  const ra=tryCallModule("rosterForTeam",[],away,season,escalao)||[];
  const opts=sel=>names.map(n=>`<option value="${escHtml(n)}" ${n===sel?"selected":""}>${escHtml(n)}</option>`).join("");
  const escOpts=["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"]
    .map(x=>`<option ${x===escalao?"selected":""}>${x}</option>`).join("");
  el.innerHTML=`<section style="border:2px solid #b45309;border-radius:14px;padding:14px;margin:12px 0">
    <h3 style="margin:0 0 6px">TESTE sem plantéis — carregar equipas reais</h3>
    <p class="hint">Este TESTE nasceu genérico. Escolhe as equipas reais e carrega os plantéis únicos app + FAP neste mesmo jogo. <b>Os ${g.events.length} evento(s), relógio e marcador não são apagados.</b></p>
    <div class="filters">
      <input id="repairSeason" value="${escHtml(season)}" aria-label="Época">
      <select id="repairEscalao" aria-label="Escalão">${escOpts}</select>
    </div>
    <div class="filters" style="margin-top:8px">
      <select id="repairHome" aria-label="A minha equipa">${opts(home)}</select>
      <select id="repairAway" aria-label="Adversário">${opts(away)}</select>
    </div>
    <p class="hint"><b>${escHtml(home)}:</b> ${rh.length} jogadora(s) na base · <b>${escHtml(away)}:</b> ${ra.length} jogadora(s) na base.</p>
    <button id="repairTestBtn" class="primary" style="width:100%;padding:16px;font-weight:900">Carregar equipas e plantéis reais neste TESTE</button>
  </section>`;
  ["repairSeason","repairEscalao","repairHome","repairAway"].forEach(id=>{
    const input=$(id);if(input)input.onchange=()=>renderTestRepair();
  });
  $("repairTestBtn").onclick=async()=>{
    const btn=$("repairTestBtn");btn.disabled=true;btn.textContent="A carregar plantéis…";
    const selSeason=$("repairSeason").value.trim()||season;
    const selEsc=normalizeEscalao($("repairEscalao").value);
    const selHome=$("repairHome").value,selAway=$("repairAway").value;
    if(!fapCompletoDisponivel()&&(!rosterForTeam(selHome,selSeason,selEsc).length||
      !rosterForTeam(selAway,selSeason,selEsc).length))await garantirFapCompleto();
    const useFixture=fixture&&selEsc===fixtureEsc&&
      ((HandballIdentity.sameTeamIdentity(selHome,fixture.casa)&&HandballIdentity.sameTeamIdentity(selAway,fixture.fora))||
       (HandballIdentity.sameTeamIdentity(selHome,fixture.fora)&&HandballIdentity.sameTeamIdentity(selAway,fixture.casa)));
    const applied=aplicarEquipasAoJogo(g,{season:selSeason,escalao:selEsc,home:selHome,away:selAway,
      competition:useFixture?fixture.competicao:g.competition,
      jornada:useFixture?fixture.jornada:g.jornada,
      date:useFixture?fixture.data:g.date,
      fpaGame:useFixture?[fixture.jogoNum,fixture.id].filter(Boolean).join(" / "):g.fpaGame,
      fixtureHome:useFixture?fixture.casa:selHome,fixtureAway:useFixture?fixture.fora:selAway,
      fixtureHora:useFixture?fixture.hora:"",fixtureRecinto:useFixture?fixture.recinto:""});
    if(!applied){btn.disabled=false;btn.textContent="Carregar equipas e plantéis reais neste TESTE";
      return mostrarMensagem("Escolhe duas equipas reais diferentes para reparar este TESTE.");}
    if(!applied.rosterHome.length||!applied.rosterAway.length){
      save();render();
      return mostrarMensagem("Equipas assumidas, mas um plantel continua vazio na base. Sincroniza com a Drive e volta a carregar neste TESTE; os eventos ficaram guardados.");
    }
    save();render();
    mostrarMensagem("TESTE reparado: "+selHome+" ("+applied.rosterHome.length+" jogadoras) x "+selAway+
      " ("+applied.rosterAway.length+" jogadoras). Eventos preservados: "+g.events.length+".");
  };
}

function wizardHint(texto){
  $("wizardHint").innerHTML='<span class="warn">'+escHtml(texto)+'</span> '+
    '<button id="wizardCancel" style="padding:10px;font-weight:800">Cancelar 7m guiado</button>';
  $("wizardCancel").onclick=()=>{ cancelarWizard(); render(); guidedLiveScroll("#liveRostersCard"); };
}
function renderWizardButton(){
  const btn=$("seteGuiado"); if(!btn)return;
  const w=wizardValido();
  btn.textContent=!w?"7m + exclusão (guiado, 3 linhas)"
    :w.step===1?"Confirmar quem ganhou o 7m"
    :w.step===2?"Confirmar jogadora excluída"
    :"Cancelar 7m guiado (passo 3 de 3)";
}
function scheduleWizardExpiry(){
  clearTimeout(ctx._wizardTimer);
  const w=ctx.wizard; if(!w)return;
  ctx._wizardTimer=setTimeout(()=>{ if(wizardValido()===null) render(); },
    Math.max(0,Number(w.expiresAt)-Date.now())+50);
}
function novoWizard(step,team){
  const ttl=ctx.WIZARD_TTL_MS||120000;
  return {id:"wiz-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    step,team,gameId:ctx.game.id,part:ctx.game.part,expiresAt:Date.now()+ttl};
}
function wizardPlayerOk(equipaEsperada,quem){
  if(ctx.game.team!==equipaEsperada){
    mostrarMensagem("Equipa errada neste passo do 7m guiado: escolhe "+quem+" de "+
      (equipaEsperada==="MinhaEquipa"?homeLabel():oppLabel())+". Nada foi gravado."); return false;
  }
  if(!ctx.game.player){ mostrarMensagem("Escolhe primeiro a jogadora."); return false; }
  const plantel=ctx.game.rosters[equipaEsperada]||[];
  if(!plantel.some(pl=>String(pl[0])===String(ctx.game.player[0]) &&
      (!ctx.game.player[2]||!pl[2]||String(pl[2])===String(ctx.game.player[2])))){
    mostrarMensagem("A jogadora escolhida não está no plantel dessa equipa. Nada foi gravado."); return false;
  }
  return true;
}
$("seteGuiado").onclick = () => {
  const w=wizardValido();
  if(w&&(w.step===1||w.step===2)){ wizardAdvance(); return; }
  if(w&&w.step===3){ cancelarWizard(); render(); guidedLiveScroll("#liveRostersCard"); return; }
  if(ctx.game.finished){ mostrarMensagem("Jogo terminado: 7m guiado indisponível."); return; }
  if(ctx.game.focusPlayer){ mostrarMensagem("Modo uma jogadora activo: escolhe Sem jogadora focada ou desactiva o modo nas Definições antes do 7m guiado."); return; }
  ctx.wizard=novoWizard(1,ctx.game.team);
  scheduleWizardExpiry(); renderWizardButton();
  wizardHint("Passo 1 de 3: escolhe a jogadora que ganhou o 7m e toca outra vez no botão. Expira em 2 minutos sem confirmar.");
  guidedLiveScroll("#liveRostersCard");
};
function wizardAdvance(){
  const w=wizardValido();
  if(!w){ render(); return false; }
  if(w.step===1){
    if(!wizardPlayerOk(w.team,"quem ganhou o 7m")) return false;
    ctx.pendingResult="7m";
    if(!addEvent(null,null,{situacao:"Igualdade",wizardToken:w.id,wizardStep:1})){
      ctx.pendingResult=null; wizardHint("Passo 1 de 3 por confirmar: registo não gravado. Confirma outra vez ou cancela."); return false;
    }
    ctx.wizard={...w,step:2,expiresAt:Date.now()+(ctx.WIZARD_TTL_MS||120000)};
    ctx.game.team=w.team==="MinhaEquipa"?"Adversário":"MinhaEquipa"; ctx.game.player=null;
    scheduleWizardExpiry(); save(); render();
    wizardHint("Passo 2 de 3: escolhe a jogadora excluída da outra equipa e confirma.");
  }else if(w.step===2){
    const outra=w.team==="MinhaEquipa"?"Adversário":"MinhaEquipa";
    if(!wizardPlayerOk(outra,"a jogadora excluída")) return false;
    ctx.pendingResult="Exclusão 2'";
    if(!addEvent(null,null,{situacao:"Igualdade",wizardToken:w.id,wizardStep:2})){
      ctx.pendingResult=null; wizardHint("Passo 2 de 3 por confirmar: registo não gravado. Confirma outra vez ou cancela."); return false;
    }
    ctx.wizard={...w,step:3,expiresAt:Date.now()+(ctx.WIZARD_TTL_MS||120000)};
    ctx.game.team=w.team; ctx.game.player=null;
    scheduleWizardExpiry(); save(); render();
    wizardHint("Passo 3 de 3: escolhe quem executa o 7m, depois Golo, Defesa ou Fora / Poste, e toca em 7m no mapa. Outro registo cancela a sequência.");
  }
  return true;
}
$("saveTargets").onclick=()=>{const targets={};
  document.querySelectorAll("[data-target]").forEach(inp=>{if(inp.value!=="")targets[inp.dataset.target]=Number(inp.value);});
  ctx.game.targets=targets;save();renderAlerts();mostrarMensagem("Alvos guardados neste jogo.");};
async function setWakeLock(on){
  try{ if(on && "wakeLock" in navigator) ctx.wakeLock = await navigator.wakeLock.request("screen");
       else if(ctx.wakeLock){ await ctx.wakeLock.release(); ctx.wakeLock=null; } }catch(e){}
}
function renderClockPartButtons(){
  const g=ctx.game; if(!g)return;
  // Tecto 30:00 tambem no estado guardado, sem mudar a ordem dos botoes.
  if(Number(g.clockElapsed)>1800)g.clockElapsed=1800;
  if(g.clockStart&&partSec()>=1800){
    g.clockElapsed=1800; g.clockStart=null; g.clockHeartbeatAt=null;
    HandballPlusMinus.closeLineupStints(g,(g.part-1)*1800+1800);
    setWakeLock(false); save();
  }
  const cap=partSec()>=1800;
  $("partLabel").textContent=g.finished?"Fim do jogo":(g.part===1?"1.ª parte":"2.ª parte");
  $("partBtn").textContent=g.part===1?"Fim da 1.ª parte":"Fim do jogo";
  $("partBtn").disabled=!!g.finished;
  $("clockBtn").disabled=!!g.finished||cap;
  if($("timeOutBtn"))$("timeOutBtn").disabled=!!g.finished;
  if(g.finished)fecharTimeOutPicker();
  $("clockBtn").textContent=g.finished?"Relógio parado"
    :cap?"30:00 — fim da parte"
    :g.clockStart?"Pausar"
     :(Number(g.clockElapsed)>0||g._clockStarted?"Retomar":(g.part===2?"Iniciar 2.ª parte":"Iniciar"));
}
function scheduleClockCap(){
  clearTimeout(ctx._clockCapTimer);
  if(!ctx.game.clockStart)return;
  const restaMs=Math.max(0,(1800-partSec())*1000);
  ctx._clockCapTimer=setTimeout(()=>{
    if(ctx.game.clockStart&&partSec()>=1800){
      ctx.game.clockElapsed=1800; ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
      HandballPlusMinus.closeLineupStints(ctx.game,(ctx.game.part-1)*1800+1800);
      setWakeLock(false); save(); render();
      mostrarMensagem("⏰ 30:00 — fim da "+ctx.game.part+".ª parte. Relógio parado no tecto; toca "+
        (ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
    }
  },restaMs+50);
}
// Time Out: botao proprio abaixo da Time Line. Tocar pergunta de qual
// equipa; escolher regista o evento dessa equipa e pausa o relogio.
function fecharTimeOutPicker(){
  const picker=$("timeOutPicker"); if(picker){picker.hidden=true;picker.innerHTML="";}
  const btn=$("timeOutBtn"); if(btn)btn.setAttribute("aria-expanded","false");
}
function registarTimeOut(equipa){
  if(!ctx.game||ctx.game.finished||!["MinhaEquipa","Adversário"].includes(equipa))return false;
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  const t=Math.round((ctx.game.part-1)*1800+partSec());
  if(ctx.game.clockStart){
    ctx.game.clockElapsed=partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
    clearTimeout(ctx._clockCapTimer); setWakeLock(false);
  }
  ctx.game.events.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t, equipa, numero:null, jogadora:null, cipa:null, resultado:"Time-out",
    tipo:null, zona:null, zonaBaliza:null, jogada:null, situacao:ctx.game.situacao,
    gr:ctx.game.gr, grAdv:ctx.game.grAdv, parte:ctx.game.part,
    lineups:HandballPlusMinus.lineupSnapshot(ctx.game),
    sistemaDefensivo: equipa==="MinhaEquipa" ? ctx.game.defAdv : ctx.game.defLus,
    campoVirado:false, schemaVersion:1, origem:"app", confianca:"alta", confiancaScore:0.95});
  fecharTimeOutPicker(); save(); render();
  const le=$("lastEvent");
  $("lastEventTxt").textContent="Time-out · "+(equipa==="MinhaEquipa"?homeLabel():oppLabel())+" · relógio pausado";
  le.style.display="flex"; clearTimeout(le._t); le._t=setTimeout(()=>le.style.display="none",3500);
  mostrarMensagem("Time-out de "+(equipa==="MinhaEquipa"?homeLabel():oppLabel())+" registado. Relógio pausado em "+fmtClock(partSec())+".");
  return true;
}
$("timeOutBtn").onclick=()=>{
  if(!ctx.game||ctx.game.finished)return;
  const picker=$("timeOutPicker");
  if(!picker.hidden){fecharTimeOutPicker();return;}
  picker.innerHTML=`<p><b>Time Out de qual equipa?</b></p><div class="row">
    <button type="button" class="primary" data-timeout-team="MinhaEquipa">${escHtml(homeLabel())}</button>
    <button type="button" data-timeout-team="Adversário">${escHtml(oppLabel())}</button>
    <button type="button" data-timeout-cancel>Cancelar</button></div>`;
  picker.hidden=false;
  $("timeOutBtn").setAttribute("aria-expanded","true");
  picker.querySelectorAll("[data-timeout-team]").forEach(b=>b.onclick=()=>registarTimeOut(b.dataset.timeoutTeam));
  picker.querySelector("[data-timeout-cancel]").onclick=fecharTimeOutPicker;
  guidedLiveScroll("#timeOutPicker");
};
$("clockBtn").onclick = () => {
  if(ctx.game.finished)return;
  if(ctx.game.clockStart){
    ctx.game.clockElapsed=partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
    clearTimeout(ctx._clockCapTimer); setWakeLock(false);
  }else{
    if(partSec()>=1800){
      mostrarMensagem("30:00 — tecto da parte atingido. Toca "+(ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
      renderClockPartButtons(); return;
    }
    ctx.game._clockStarted=true; ctx.game.clockStart=Date.now(); ctx.game.clockHeartbeatAt=ctx.game.clockStart;
    ctx.game.clockRecoveredPaused=false; setWakeLock(true); scheduleClockCap();
  }
  save(); renderClockPartButtons();
};
$("partBtn").onclick = () => {
  if(ctx.game.finished)return;
  if(ctx.game.part===2){ $("endBtn").click(); return; }
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  clearTimeout(ctx._clockCapTimer);
  HandballPlusMinus.closeLineupStints(ctx.game,1800);
  ctx.game.part=2; ctx.game._clockStarted=false; ctx.game.clockElapsed=0; ctx.game.clockStart=null;
  ctx.game.clockHeartbeatAt=null; ctx.game.courtFlip=false; setWakeLock(false);
  save(); render();
};
$("endBtn").onclick = () => {
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  if(!confirm(`Terminar o jogo?\n\n${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}\n${ctx.game.events.length} eventos registados.\n\nAs outras abas desbloqueiam e o jogo abre em Jogos.`)) return;
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  clearTimeout(ctx._clockCapTimer);
  ctx.game.clockElapsed=partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
  HandballPlusMinus.closeLineupStints(ctx.game,(ctx.game.part-1)*1800+partSec());
  ctx.game.finished=true;
  ctx.store.activeGameId=null; ctx.selectedGameId=ctx.game.id;
  setWakeLock(false); setLiveView("recolha"); setTab("jogos"); save(); render();
  mostrarMensagem(`Fim do jogo: ${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}.\n\nAbas desbloqueadas. Sincroniza com a Drive e não apagues o jogo até a sincronização estar confirmada.`);
};
$("undoBtn").onclick = () => { const ev=ctx.game.events.pop(); if(ctx.pairPrompt&&ev&&ctx.pairPrompt.eventId===ev.id)ctx.pairPrompt=null;
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; save(); render(); };
$("lastUndo").onclick = () => { const ev=ctx.game.events.pop();
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; $("lastEvent").style.display="none"; save(); render(); };
$("gameSel").onchange = e => { if(isLiveLocked()){renderGames();return;} limparWizard(""); ctx.pendingResult=null; ctx.pendingShot=null; ctx.store.current = e.target.value;
  ctx.game = ctx.store.games.find(g=>g.id===ctx.store.current); ctx.pendingResult=null; save(); render(); };
$("minhaEquipaInput").value=ctx.store.minhaEquipa||"";
$("minhaEquipaBtn").onclick=()=>{ctx.store.minhaEquipa=$("minhaEquipaInput").value.trim()||"";save();mostrarMensagem("A minha equipa: "+ctx.store.minhaEquipa+". Jogos novos nascem com esta equipa; dados antigos intactos.");render();};
$("testGameBtn").onclick=async()=>{
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame")
    return mostrarMensagem("Este aparelho está em modo Pós-jogo (Mac): não cria jogos ao vivo nem TESTE. Testa o registo no iPad (Ao vivo).");
  const fixture=proximoJogoFimSemana();
  if(fixture){
    const mineAway=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,fixture.fora);
    const home=mineAway?fixture.fora:fixture.casa,away=mineAway?fixture.casa:fixture.fora;
    if(!fapCompletoDisponivel()&&(!rosterForTeam(home,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length||
      !rosterForTeam(away,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length))
      await garantirFapCompleto();
    const created=criarJogoComEquipas({season:seasonOf(fixture.data),
      escalao:normalizeEscalao(fixture.escalao,fixture.escalaoKey),home,away,
      competition:fixture.competicao||"Campeonato",jornada:fixture.jornada||"",date:fixture.data,
      fpaGame:[fixture.jogoNum,fixture.id].filter(Boolean).join(" / "),
      fixtureHome:fixture.casa,fixtureAway:fixture.fora,fixtureHora:fixture.hora||"",
      fixtureRecinto:fixture.recinto||""},true);
    if(created)return mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+
      " jogadoras) x "+away+" ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
  }
  const formHome=$("createHome")?.value.trim(),formAway=$("createAway")?.value.trim();
  if(formHome&&formAway&&!HandballIdentity.sameTeamIdentity(formHome,formAway)){
    const created=criarJogoComEquipas({season:$("createSeason")?.value||seasonOf(new Date().toISOString().slice(0,10)),
      escalao:normalizeEscalao($("createEscalao")?.value||"Sénior Feminino"),home:formHome,away:formAway,
      competition:$("createCompetition")?.value||"Campeonato",jornada:$("createJornada")?.value||"",
      date:$("createDate")?.value||new Date().toISOString().slice(0,10),fpaGame:$("createFpa")?.value||""},true);
    if(created)return mostrarMensagem("TESTE criado com as equipas do formulário e plantéis da base. Não conta para estatísticas.");
  }
  const g=newGame("TESTE "+new Date().toISOString().slice(0,16).replace("T"," "));
  g.teste=true;g.oppName="Equipa Teste";g.jornada="TESTE";
  ctx.store.games.push(g);ctx.game=g;ctx.store.current=g.id;ctx.store.activeGameId=g.id;
  save();setTab("live");render();
  mostrarMensagem("Jogo TESTE genérico criado porque ainda não há jogo do fim de semana nem equipas no formulário. Usa o painel de reparação no Ao vivo para carregar equipas reais sem apagar eventos.");
};
$("newGameBtn").onclick = () => setTab("inicio");
$("deleteGameBtn").onclick = () => {
  if(!ctx.store.games.some(g=>g.id===ctx.game.id))return mostrarMensagem("Sem jogo guardado para apagar. Cria um jogo ou sincroniza com a Drive.");
  if(!confirm(`Apagar definitivamente "${ctx.game.name}" e os ${ctx.game.events.length} eventos registados?`)) return;
  if(!confirm("Tens a certeza? Exporta o JSON antes se quiseres guardar uma cópia.")) return;
  // Prioridade 6: caminho unico apaga tambem link/cortes pos-jogo.
  deleteGameWithTombstone(ctx.game.id);
  render(); };
$("saveRosters").onclick = () => {
  const shortName = full => { const w=semAcentos(full).split(/\s+/).filter(Boolean);
    return w.length>1 ? w[0]+" "+w[w.length-1] : (w[0]||""); };
  const parse = (txt, oldRoster, teamLabel) => txt.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const parts = l.split("|").map(x=>x.trim());
    const m = parts[0].match(/^(\d+)\s+(.+)$/); if(!m) return null;
    const numero=+m[1], nomeCurto=shortName(m[2]);
    const old=(oldRoster||[]).find(p=>p[0]===numero&&
      HandballIdentity.athleteNameKey(p[1])===HandballIdentity.athleteNameKey(nomeCurto));
    let cipa=(parts[1]||(old&&old[2])||"").replace(/\D/g,"");
    const season=$("season").value.trim()||seasonOf(ctx.game.date),escalao=$("escalao").value;
    if(!cipa){
      // Atleta criada sem CIPA: complementar por identidade, sem nome exacto
      // de equipa. CIPA so entra com numero+nome unicos no mesmo escalao.
      const inscHits=Object.values(ctx.store.atletas||{}).filter(a=>(a.inscricoes||[]).some(i=>
        i.epoca===season&&i.escalao===escalao&&Number(i.numero)===numero&&
        HandballIdentity.sameTeamIdentity(i.equipa,teamLabel)&&
        HandballIdentity.athleteNameKey(a.nomeCurto)===HandballIdentity.athleteNameKey(nomeCurto)));
      if(inscHits.length===1)cipa=inscHits[0].cipa;
    }
    if(!cipa&&ctx.store.fap&&ctx.store.fap.escaloes){
      const key=escalao==="Sénior Feminino"?"senior":escalao==="Sub18 Feminino"?"sub18":null;
      const esc=key&&ctx.store.fap.escaloes[key];
      const tm=esc&&HandballIdentity.matchTeamIdentity(teamLabel,esc.equipas||[]);
      const hit=tm&&tm.match&&HandballIdentity.matchAthleteIdentity(
        {nome:nomeCurto,numero},tm.match.plantel||[]).match;
      if(hit&&hit.cipa)cipa=String(hit.cipa);
    }
    const nomeCompleto=parts[2]||"";
    const dataNascimento=/^\d{4}-\d{2}-\d{2}$/.test(parts[3]||"")?parts[3]:"";
    if(cipa){
      const prev=ctx.store.atletas[cipa]||{};
      const inscricoes=[...(prev.inscricoes||[])];
      const ins={equipa:teamLabel,epoca:season,escalao,numero,jornada:$("jornada").value.trim().toUpperCase()};
      if(!inscricoes.some(i=>i.epoca===season&&i.escalao===escalao&&Number(i.numero)===numero&&
        HandballIdentity.sameTeamIdentity(i.equipa,teamLabel)))inscricoes.push(ins);
      ctx.store.atletas[cipa]=Object.assign({},prev,{cipa,
        nomeCompleto:nomeCompleto||prev.nomeCompleto||"",
        nomeCurto:prev.nomeCurto||nomeCurto,inscricoes,
        anoNascimento:(dataNascimento||"").slice(0,4)||prev.anoNascimento||"",
        updatedAt:new Date().toISOString()});
    }
    return cipa ? [numero,nomeCurto,cipa] : [numero,nomeCurto];
  }).filter(Boolean);
  ctx.game.season=$("season").value.trim()||seasonOf(ctx.game.date);
  ctx.game.escalao=$("escalao").value; ctx.game.teamName=$("teamName").value.trim()||ctx.store.minhaEquipa||"A minha equipa";
  ctx.game.competition=$("competition").value.trim()||COMPETITIONS[ctx.game.escalao]||"Campeonato";
  ctx.game.jornada=$("jornada").value.trim().toUpperCase(); ctx.game.date=$("gameDate").value||ctx.game.date;
  ctx.game.fpaGame=$("fpaGame").value.trim();
  ctx.game.oppName = $("oppName").value.trim() || "Adversário";
  ctx.game.homeName = semAcentos($("homeName").value.trim()) || "MinhaEquipa";
  const lus = parse($("rosterLus").value,ctx.game.rosters.MinhaEquipa,ctx.game.teamName);
  const adv = parse($("rosterAdv").value,ctx.game.rosters["Adversário"],ctx.game.oppName);
  if(lus.length) ctx.game.rosters.MinhaEquipa = lus;
  if(adv.length) ctx.game.rosters["Adversário"] = adv;
  ctx.game.player = null; save(); render(); mostrarMensagem("Classificação e plantéis guardados. Na app ficam só número, primeiro e último nome."); };
// Etapa 3: Ao vivo e uma vista do scheduler central.
ctx.registerViewRenderer("live",render);
export const api = registerModule("06b-live-leitura.mjs", { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderGrGeneral, grForShot, grAggregate, setLiveView, renderLiveReplay, renderIndex, playerStats, renderIndividual, renderLiveMaps, renderPlusMinus, plusMinusHtml, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, renderLivePanel, renderLiveHeader, renderTestRepair, testePrecisaReparacao, proximoJogoFimSemana, wizardAdvance, setWakeLock, renderClockPartButtons, renderWizardButton });
export { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderGrGeneral, grForShot, grAggregate, setLiveView, renderLiveReplay, renderIndex, playerStats, renderIndividual, renderLiveMaps, renderPlusMinus, plusMinusHtml, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, renderLivePanel, renderLiveHeader, renderTestRepair, testePrecisaReparacao, proximoJogoFimSemana, wizardAdvance, setWakeLock, renderClockPartButtons, renderWizardButton };
