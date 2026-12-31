// handball_muse dominio ao-vivo: 06f-live-mapas-plusminus.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.160.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.160.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.160.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.160.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.160.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.160.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.160.0";
const TEAMS_PM=["MinhaEquipa","Adversário"];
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
import { fmt1, fmt2, grDisplay, grField, liveBarPct, liveExact } from "./06c-live-resumo.mjs?v=v8.160.0";
import { playerStats } from "./06d-live-individual.mjs?v=v8.160.0";
// __HM_BODY__
// Mapas ao vivo (v8.45.0): mesma leitura dos relatorios de jogo, sobre o
// jogo em curso. Campo sempre normal (Esq esquerda, Dir direita), nas
// duas partes; filtros por bloco/parte/sistema/situacao/tipo com uma
// fatia de cada vez. Calculo sincrono leve sobre os eventos actuais.
export const LIVE_MAP_DIMS=[["bloco","Bloco 5 min"],["parte","Parte"],["sistema","Sistema defensivo"],
  ["situacao","Situação numérica"],["tipo","Tipo"]];
export const LIVE_MAP_ZONES=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir",
  "9m Esq","9m Centro","9m Dir","CA","7m","BA"];
export function liveMapZoneKey(e){
  if(!e.tipo)return null;
  if(String(e.tipo).startsWith("CA"))return "CA";
  if(e.tipo==="7m"||e.tipo==="BA")return e.tipo;
  const z=(e.tipo+" "+(e.zona||"")).trim();
  return LIVE_MAP_ZONES.includes(z)?z:null;
}
export function liveMapDimValue(e,dim){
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
export function liveMapOptions(events,dim){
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
export function liveMapSide(events,team){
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
export function liveMapCourt(side,grMode){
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
  })),{interactive:true});
}
export function liveMapRanking(side,tone){
  const rows=Object.entries(side.zones).sort((a,b)=>b[1].shots-a[1].shots||b[1].goals-a[1].goals).slice(0,5);
  if(!rows.length)return '<p class="hint">Sem remates nesta fatia.</p>';
  const max=Math.max(1,...rows.map(([,r])=>r.shots));
  return `<div class="liveMapRanking">${rows.map(([z,r])=>{
    const eff=r.shots?Math.round(100*r.goals/r.shots):0;
    return `<div class="liveMapRankRow"><span><b>${escHtml(z)}</b><small>${r.goals}/${r.shots} · ${eff}% · xG ${fmt2(r.xg)} (n=${r.xgShots})</small></span>
      <div class="liveMiniTrack ${tone}"><i style="width:${liveBarPct(r.shots,max)}%"></i></div></div>`;
  }).join("")}</div>`;
}
export function renderLiveMaps(){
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
      <div class="hm-map liveMapCourt">${liveMapCourt(s,false)}</div>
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
        class="hm-btn ${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
    </div>
    <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas">
      ${options.map(o=>`<button type="button" data-live-map-value="${escHtml(o.key)}"
        class="hm-btn ${o.key===selected.key?"sel":""} ${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">
        ${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
    </div>
    ${selected.n?"":'<p class="hint">Sem remates registados nesta fatia. Não ler como zero de desempenho.</p>'}
    <p class="hint">Cor das zonas encolhida pela amostra: cor pálida = amostra pequena; valor é golos/remates bruto.</p>
    <div class="liveMapsGrid">${teamCard("MinhaEquipa",homeLabel(),"home")}
      ${teamCard("Adversário",oppLabel(),"away")}</div>
    ${liveExact("Ver zonas exactas — "+selected.label,
      `<div class="tableWrap"><table><tr><th>Zona</th><th>${escHtml(homeLabel())} golos/remates</th><th>xG (n)</th>
       <th>${escHtml(oppLabel())} golos/remates</th><th>xG (n)</th></tr>${exactRows||
       '<tr><td colspan="5">Sem remates nesta fatia.</td></tr>'}</table></div>`)}
    <p class="hint">Toca numa zona de campo acima para filtrar o destino na baliza dessa zona.</p>
    <div id="liveGoalConsult"></div>`;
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
      <div class="hm-map liveMapCourt">${liveMapCourt(side,true)}</div>
      ${unknown?`<p class="hint">Tipo/zona não registado: <b>${unknown}</b> remate(s) enquadrado(s) fora do campo.</p>`:""}
      <p class="hint">Células: defesas/enfrentados · cor = eficácia da GR encolhida pela amostra (1/1 não parece 18/20). Golo do atacante é golo sofrido; remate defendido é defesa. Fora/poste não entra.</p>
    </article>`;
  };
  const consultOpts={title:"Destino na baliza — "+selected.label,
    teamLabels:{MinhaEquipa:homeLabel(),"Adversário":oppLabel()}};
  const consultBox=box.querySelector("#liveGoalConsult");
  HandballCourt.mountGoalConsult(consultBox,"live",slice,consultOpts,box);
  grBox.innerHTML=`<p class="hint">Mesma fatia dos mapas acima: <b>${escHtml(selected.label)}</b>. Se a GR mudou, o mapa junta as GR usadas nessa fatia; a ficha individual separa cada GR.</p>
    <div class="liveMapsGrid">${grCard("MinhaEquipa",homeLabel(),"home")}
    ${grCard("Adversário",oppLabel(),"away")}</div>`;
  HandballCourt.mountGoalConsult(consultBox,"live",slice,consultOpts,grBox);
}
// Plus/Minus (v8.45.0): colectivo por sete exacto e individual, com
// minutos/xG/posses/taxas por 60. Destaques colectivos exigem amostra
// minima; sem ela sao provisórios e assinalados como ruido.
ctx.plusMinusTab="coletivo";
export function pmSigned(v,d){return HandballPlusMinus.signed(v,d||0);}
export function pmRate(v,d){return v==null?"—":pmSigned(v,d==null?1:d);}
export function pmMinutes(sec){const s=Math.max(0,Math.round(sec||0));return Math.floor(s/60)+"'"+String(s%60).padStart(2,"0");}
export function pmPlayersChips(c){return `<div class="pmChips">${c.players.map(p=>
  `<span><b>${escHtml(p.numero)}</b> ${escHtml(p.nome)}</span>`).join("")}</div>`;}
export function pmComboMetrics(c){
  return `<div class="pmMetrics">
    <span><b>${pmMinutes(c.seconds)}</b><small>minutos · ${c.stints} período(s)</small></span>
    <span><b>${c.goalsFor}–${c.goalsAgainst}</b><small>golos marcados–sofridos</small></span>
    <span><b>${pmSigned(c.plusMinus)}</b><small>Plus/Minus · ${pmRate(c.plusMinusPer60)}/60</small></span>
    <span><b>${fmt2(c.xgFor)}–${fmt2(c.xgAgainst)}</b><small>xG a favor–contra (n=${c.xgShotsFor||0}–${c.xgShotsAgainst||0} com xG) · ${pmSigned(c.xgPlusMinus,2)}</small></span>
    <span><b>${c.possessionsFor}–${c.possessionsAgainst}</b><small>posses a favor–contra</small></span>
    <span><b>${pmRate(c.goalsForPer60)} / ${pmRate(c.goalsAgainstPer60)}</b><small>golos marcados/sofridos por 60</small></span>
  </div>`;
}
export function pmDecisionBadge(row){
  return `<div class="pmDecisionBadge ${escHtml(row.decisionTone||"neutral")}">
    <b>${escHtml(row.decisionLabel||"Sem leitura")}</b>
    <span>${escHtml(row.decisionReason||"")}</span>
    <small>Confiança Plus/Minus ${row.pmConfidencePct||0}% (${escHtml(row.pmConfidenceLabel||"muito baixa")})</small>
    ${row.contextWarning?`<small class="pmContextWarn">${escHtml(row.contextWarning)}</small>`:""}
  </div>`;
}
export function pmSituationChips(row){
  const sits=Object.values(row.situations||{}).sort((a,b)=>
    b.shotsFor+b.shotsAgainst-(a.shotsFor+a.shotsAgainst));
  return sits.length?`<div class="pmSituations">${sits.map(x=>
    `<span><b>${escHtml(x.situacao)}</b> ${x.goalsFor}–${x.goalsAgainst} golos · xG ${pmSigned(x.xgPlusMinus,2)}</span>`).join("")}</div>`:"";
}
export function pmComboShort(c){
  return `<li><b>${pmSigned(c.plusMinus)}</b> <span>${c.players.map(x=>escHtml(x.numero+" "+x.nome)).join(", ")}</span>
    <small>${pmMinutes(c.seconds)} · ${c.stints} período(s) · xG ${pmSigned(c.xgPlusMinus,2)} · posses ${c.possessionsFor}–${c.possessionsAgainst} · confiança ${c.pmConfidencePct}%</small></li>`;
}
export function pmPlayerShort(r){
  return `<li><b>${escHtml(r.numero+" "+r.nome)}</b> <span>${escHtml(r.decisionLabel)}</span>
    <small>${pmSigned(r.plusMinus)} (${pmRate(r.plusMinusPer60)}/60) · xG ${pmSigned(r.xgPlusMinus,2)} · rating ${r.rating==null?"—":fmt1(r.rating)} · ${pmMinutes(r.seconds)} · confiança ${r.pmConfidencePct}%</small></li>`;
}
export function pmHighlight(label,c,metric,tone){
  if(!c)return `<article class="pmHighlight empty"><small>${escHtml(label)}</small><b>Sem sete exacto</b><span>Selecciona 7 em campo para começar a medir.</span></article>`;
  return `<article class="pmHighlight ${tone}"><small>${escHtml(label)}</small>
    <strong>${escHtml(metric(c))}</strong>${pmPlayersChips(c)}${pmComboMetrics(c)}
    <em class="${c.sampleOk?"ok":"warn"}">${c.sampleOk?"amostra mínima atingida":"amostra pequena — ruído, leitura provisória"}</em></article>`;
}
export function plusMinusHtml(game,opts={}){
  if(!game)return "";
  const tab=["coletivo","individual"].includes(opts.tab)?opts.tab:"coletivo";
  const labelHome=opts.homeLabel||homeLabel(), labelAway=opts.awayLabel||oppLabel();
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
  const tabs=`<div class="hm-tabs pmTabs" role="tablist" aria-label="Plus Minus colectivo ou individual">
    ${[["coletivo","Coletivo"],["individual","Individual"]].map(([k,label])=>
      `<button type="button" role="tab" data-pm-tab="${k}" aria-selected="${tab===k}" class="hm-btn hm-tab ${tab===k?"sel":""}">${label}</button>`).join("")}</div>`;
  const hero=`<section class="hm-card hm-card-pad pmHero"><div><span class="pmEyebrow">Impacto em campo</span>
    <h2>Plus / Minus</h2><p>${escHtml(st.coverage.note)}</p>
    <p><b>Como ler:</b> golos e xG da equipa menos golos e xG sofridos enquanto o sete/atleta está em campo. Não prova causalidade: colegas, adversário, GR e situação numérica também contam.</p></div>
    <div class="pmHeroStats"><span><b>${st.coverage.exactSevenStints}</b><small>períodos de sete exacto</small></span>
    <span><b>${st.coverage.minRankMinutes}' + ${st.coverage.minRankPossessions}</b><small>minutos + posses: amostra mínima dos destaques</small></span>
    <span><b>${st.coverage.partial?"Parcial":"Completa"}</b><small>cobertura do histórico</small></span></div></section>`;
  let body="";
  if(!st.coverage.available){
    body=`<section class="hm-card hm-card-pad"><div class="liveEmptyVisual"><b>Sem histórico de sete em campo</b>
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
      return `<section class="hm-card hm-card-pad pmTeam ${tone}"><div class="pmTeamHead"><div><small>${team==="MinhaEquipa"?"A minha equipa":"Adversário"}</small>
        <h2>${escHtml(label)}</h2></div><span>${data.combos.length} combinação(ões) exacta(s) · ${h.eligible} com amostra mínima · sete exacto ${st.coverage.teams[team].exactSevenPct==null?"—":Math.round(st.coverage.teams[team].exactSevenPct*100)+"% do tempo coberto"} · remates atribuídos ${st.coverage.teams[team].shotsAttributedExact}/${st.coverage.teams[team].shots}${st.coverage.teams[team].shotsConflict?" · "+st.coverage.teams[team].shotsConflict+" conflito(s) snapshot/stint":""}</span></div>
        ${h.provisional?'<p class="warn">Nenhum sete atingiu 5 minutos e 10 posses: os quatro destaques abaixo são provisórios e podem ser ruído.</p>':""}
        <div class="pmDecisionGrid">
          <article class="hm-card pmDecisionCard good"><small>Decisão colectiva</small>
            <h3>Vantagem repetida</h3>
            ${data.decision.repeatedAdvantage.length?`<ul>${data.decision.repeatedAdvantage.map(pmComboShort).join("")}</ul>`
              :'<p class="hint">Ainda nenhum sete positivo em golos e xG em períodos repetidos.</p>'}
            ${data.decision.advantageToConfirm.length?`<p class="hint"><b>A confirmar:</b> ${data.decision.advantageToConfirm.length} sete(s) positivo(s) sem repetição suficiente.</p>`:""}
          </article>
          <article class="hm-card pmDecisionCard bad"><small>Alerta colectivo</small>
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
      return `<section class="hm-card hm-card-pad pmTeam ${tone}"><div class="pmTeamHead"><div><small>Individual</small>
        <h2>${escHtml(label)}</h2></div><span>amostra mínima primeiro, depois evidência encolhida pela amostra</span></div>
        <div class="pmDecisionGrid">
          <article class="hm-card pmDecisionCard good"><small>Cruzamento com rating</small>
            <h3>Impacto confirma</h3>
            ${dec.confirms.length?`<ul>${dec.confirms.map(pmPlayerShort).join("")}</ul>`
              :'<p class="hint">Ainda sem atleta com Plus/Minus, xG e rating alinhados com amostra suficiente.</p>'}
          </article>
          <article class="hm-card pmDecisionCard warn"><small>Cruzamento com rating</small>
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
    `<section class="hm-card hm-card-pad pmMethod"><h2>Como a decisão é classificada</h2>
      <div class="pmMethodGrid">
        <span><b>Vantagem repetida</b> positivo em golos e xG, pelo menos 5 minutos e 2 períodos.</span>
        <span><b>Sofre sem criar</b> negativo em golos e xG, criação por 60 abaixo do concedido.</span>
        <span><b>Confirma / contradiz</b> cruza Plus/Minus e xG por 60 com rating, contribuição/60 e confiança.</span>
        <span><b>Amostra curta</b> menos de 5 minutos ou 10 posses não decide rotação.</span>
      </div>
      <p class="hint">Confiança Plus/Minus combina minutos e posses. Situação numérica fora da igualdade é assinalada quando domina a amostra. Isto ordena perguntas de rotação; não prova causalidade — colegas, adversário, GR, exclusões e marcador continuam dentro do número.</p></section>`;
}
export function renderPlusMinus(){
  const box=$("livePlusMinus");if(!box||!ctx.game)return;
  if(!["coletivo","individual"].includes(ctx.plusMinusTab))ctx.plusMinusTab="coletivo";
  box.innerHTML=plusMinusHtml(ctx.game,{tab:ctx.plusMinusTab,
    homeLabel:homeLabel(),awayLabel:oppLabel(),
    nowSec:(ctx.game.part-1)*1800+partSec()});
  box.querySelectorAll("[data-pm-tab]").forEach(b=>b.onclick=()=>{
    ctx.plusMinusTab=b.dataset.pmTab;renderPlusMinus();});
}
// liveView nasce "recolha" no estado central (etapa 3).
export const api = registerModule("06f-live-mapas-plusminus.mjs", { renderLiveMaps, renderPlusMinus, plusMinusHtml }, "ao-vivo");
