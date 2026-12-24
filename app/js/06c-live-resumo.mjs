// handball_muse dominio ao-vivo: 06c-live-resumo.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.119.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.119.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.119.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.119.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.119.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.119.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.119.0";
import { HandballPlaybookEfficacy } from "./33-playbook-eficacia.mjs?v=v8.119.0";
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
const garantirOfficialCompleto = (...args) => callModule("garantirOfficialCompleto", ...args);
const officialCompletoDisponivel = (...args) => callModule("officialCompletoDisponivel", ...args);
const limparWizard = (...args) => callModule("limparWizard", ...args);
// handball_muse modulo 06b-live-leitura.js - Confronto, eficacia, blocos, timeline, alertas e intervalo.

// v8.45.0: leitura visual premium das tres vistas de consulta ao vivo.
// __HM_BODY__
// Apresentacao apenas: reutiliza os mesmos agregados e tabelas exactas.
export const livePct=(a,b)=>{a=Math.abs(Number(a)||0);b=Math.abs(Number(b)||0);const t=a+b;return t?Math.round(100*a/t):50;};
export const liveBarPct=(v,max)=>max>0?Math.max(0,Math.min(100,Math.round(100*(Number(v)||0)/max))):0;
export function liveCompare(label,left,right,leftText,rightText,note){
  const lp=livePct(left,right),rp=100-lp;
  return `<div class="liveCompare"><div class="liveCompareLabels"><span><small>${escHtml(homeLabel())}</small><b>${escHtml(leftText)}</b></span>`+
    `<strong>${escHtml(label)}</strong><span><small>${escHtml(oppLabel())}</small><b>${escHtml(rightText)}</b></span></div>`+
    `<div class="liveCompareTracks" aria-hidden="true"><span class="liveTrack liveTrackHome"><i style="width:${lp}%"></i></span>`+
    `<span class="liveTrack liveTrackAway"><i style="width:${rp}%"></i></span></div>`+
    (note?`<p>${escHtml(note)}</p>`:"")+`</div>`;
}
export function liveExact(title,html){return `<details class="detailBox liveExact"><summary>${escHtml(title)}</summary>${html}</details>`;}
export function liveKpi(value,label,sub,tone){return `<div class="liveKpi liveKpi-${tone||"blue"}"><b>${escHtml(value)}</b><span>${escHtml(label)}</span><small>${escHtml(sub||"")}</small></div>`;}
export function renderLiveHeader(){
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
export function renderSummary(){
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
    </div>`+liveExact("Ver posses exactas",possTable)+
    liveExact("Playbook — eficácia por jogada",HandballPlaybookEfficacy.playbookStatsHtml(ctx.game));
}
export function efficacyRows(keyFn, labels){
  const cell = (team,label) => {
    const shots = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team && SHOT_RESULTS.includes(e.resultado) && keyFn(e)===label);
    const g = shots.filter(e=>e.resultado==="Golo").length;
    return shots.length ? `${g}/${shots.length} · ${Math.round(100*g/shots.length)}%` : "—";
  };
  return labels.map(l=>`<tr><td>${l}</td><td>${cell("MinhaEquipa",l)}</td><td>${cell("Adversário",l)}</td></tr>`).join("");
}
export function renderEfficacy(){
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
      return `<div class="hm-card liveDimCard"><div class="liveDimTop"><b>${escHtml(shown)}</b><span>${h.g+a.g}/${h.t+a.t}</span></div>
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
export function renderBlocks(){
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
export const fmt2=v=>Number(v||0).toFixed(2).replace(".",",");
export const fmt1=v=>Number(v||0).toFixed(1).replace(".",",");
export function grField(team){return team==="MinhaEquipa"?"gr":"grAdv";}
export function grTeamLabel(team){return team==="MinhaEquipa"?homeLabel():oppLabel();}
export function grRosterPlayer(team,value){
  if(!value)return null;
  const raw=semAcentos(String(value)).toLowerCase().trim();
  return (ctx.game.rosters[team]||[]).find(x=>{
    const name=semAcentos(x[1]||"").toLowerCase().trim();
    return raw===name||raw===semAcentos(x[0]+" "+x[1]).toLowerCase().trim()||
      (x[2]&&String(value)===String(x[2]));
  })||null;
}
export function grIdentity(team,value){
  if(!value)return "nao-identificada";
  const pl=grRosterPlayer(team,value);
  return pl&&pl[2]?String(pl[2]):semAcentos(String(value)).toLowerCase().trim();
}
export function grDisplay(team,value){
  if(!value)return "GR não identificada";
  const pl=grRosterPlayer(team,value);
  return pl?pl[0]+" "+pl[1]:String(value).replace(/^\d+\s+/,"");
}
export function grForShot(e){
  if(!["Golo","Defesa"].includes(e.resultado))return null;
  const team=e.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  const value=e[grField(team)]||null;
  return {team,value,label:grDisplay(team,value),
    outcome:e.resultado==="Golo"?"golo sofrido":"defesa"};
}
export function grZoneLabel(e){return e.tipo?(e.zona?e.tipo+" "+e.zona:e.tipo):"sem zona";}
export function grShotEvents(team,value){
  const field=grField(team);
  return ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team&&["Golo","Defesa"].includes(e.resultado)&&
    (value===undefined||grIdentity(team,e[field]||null)===grIdentity(team,value)));
}
export function grMinutes(team,value){
  if(!value)return 0;
  const pl=grRosterPlayer(team,value);
  const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[team])||{};
  const keys=[pl&&pl[2],pl&&pl[1],value].filter(Boolean);
  for(const k of keys)if(byCourt[k]!=null)return (Number(byCourt[k])||0)/60;
  if(team==="MinhaEquipa")for(const k of keys)
    if(ctx.game.minutesByCipa&&ctx.game.minutesByCipa[k]!=null)return (Number(ctx.game.minutesByCipa[k])||0)/60;
  return 0;
}
export function grAggregate(evs,team,value,minutesOverride){
  const saves=evs.filter(e=>e.resultado==="Defesa").length;
  const conceded=evs.filter(e=>e.resultado==="Golo").length;
  const xg=evs.reduce((a,e)=>a+(xgOf(e)||0),0);
  const minutes=minutesOverride!=null?minutesOverride:(team&&value!==undefined?grMinutes(team,value):0);
  const rb=goalkeeperRatingBreakdown({xgFaced:xg,conceded,concededKnownXg:evs.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length,xgShots:evs.filter(e=>xgOf(e)!=null).length,faced:evs.length,minutes,games:1});
  return {faced:evs.length,saves,conceded,xg,xgShots:evs.filter(e=>xgOf(e)!=null).length,concededKnownXg:evs.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length,minutes,...rb,
    eff:evs.length?Math.round(100*saves/evs.length)+"%":"—",
    pontos:rb.pontosGR};
}
export function grZoneRows(evs){
  const zones={};
  evs.forEach(e=>{const z=grZoneLabel(e);(zones[z]=zones[z]||[]).push(e);});
  return Object.entries(zones).sort((a,b)=>b[1].length-a[1].length).map(([zone,list])=>{
    const a=grAggregate(list);
    return `<tr><td>${escHtml(zone)}</td><td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td><td>${fmt2(a.xg)} (n=${a.xgShots} com xG)</td></tr>`;
  }).join("");
}
export function grZoneTable(evs){
  const rows=grZoneRows(evs);
  return rows?`<div class="tableWrap"><table><tr><th>Zona enfrentada</th><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th></tr>${rows}</table></div>`
    :'<p class="hint">Sem remates enquadrados enfrentados ainda.</p>';
}
export function grZoneVisual(evs){
  const zones={};
  evs.forEach(e=>{const z=grZoneLabel(e);(zones[z]=zones[z]||[]).push(e);});
  const entries=Object.entries(zones).sort((a,b)=>b[1].length-a[1].length);
  if(!entries.length)return '<p class="hint">Sem remates enquadrados enfrentados ainda.</p>';
  return `<div class="liveGrZones">${entries.map(([zone,list])=>{
    const a=grAggregate(list),pct=a.faced?Math.round(100*(zoneRateStyle(a.saves,a.faced,{priorRate:0.35}).adjustedRate||0)):0;
    return `<div class="liveGrZone"><div><b>${escHtml(zone)}</b><span>${a.saves} defesas · ${a.conceded} sofridos · xG ${fmt2(a.xg)} (n=${a.xgShots})</span></div><strong>${a.eff}</strong><div class="liveMiniTrack gr"><i style="width:${pct}%"></i></div></div>`;
  }).join("")}</div>`;
}
export function grVisualCard(team,value,current){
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
export function grCollectiveMinutes(team,evs){
  const field=grField(team),seen=new Map();
  [...evs.map(e=>e[field]),ctx.game[field]].filter(Boolean).forEach(v=>{
    const id=grIdentity(team,v);if(!seen.has(id))seen.set(id,v);
  });
  return [...seen.values()].reduce((n,v)=>n+grMinutes(team,v),0);
}
export function renderGrGeneral(){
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
export function grIndividual(){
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
export const api = registerModule("06c-live-resumo.mjs", { renderSummary, efficacyRows, renderEfficacy, renderBlocks, grIndividual, renderGrGeneral, grForShot, grAggregate, renderLiveHeader }, "ao-vivo");
