// handball_muse dominio ao-vivo: 06g-live-render.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.183.0";
import { normalizeEscalao, GENEROS, escalaoBase, escalaoComGenero, normalizeGenero } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.183.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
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
import { fmt2, grForShot, grIndividual, grZoneLabel, renderBlocks, renderEfficacy, renderGrGeneral, renderLiveHeader, renderSummary } from "./06c-live-resumo.mjs?v=v8.183.0";
import { renderIndex, renderIndividual, renderScorers } from "./06d-live-individual.mjs?v=v8.183.0";
import { renderAlerts, renderDefSystems, renderEvents, renderIntervalo, renderTimeline } from "./06e-live-eventos.mjs?v=v8.183.0";
import { renderLiveMaps, renderPlusMinus } from "./06f-live-mapas-plusminus.mjs?v=v8.183.0";
// __HM_BODY__
const abrirReposicaoPosse = (...args) => { try{return callModule("abrirReposicaoPosse",...args);}catch(e){return false;} };
const fecharPosseIntervalo = (...args) => { try{return callModule("fecharPosseIntervalo",...args);}catch(e){return false;} };
const reverterPosseEvento = (...args) => { try{return callModule("reverterPosseEvento",...args);}catch(e){return false;} };
const markReal=(...a)=>callModule("markReal",...a);
const realStamp=(...a)=>callModule("realStamp",...a);
// Prioridade 4: cada vista Ao vivo constroi-se so quando esta visivel.
// Contentores dinamicos das vistas escondidas sao limpos para nao manter
// milhares de nos mortos no DOM; a estrutura/botoes estaticos ficam.
export const LIVE_PANEL_CONTAINERS={
  geral:["targets","targetEditor","alerts","intervalo","summary","efficacy","defSystems","blocks","grGeneral"],
  individual:["scorers","indexTable","individual","individualDetail","grIndividual"],
  mapas:["liveMaps","liveMapsGr"],
  plusminus:["livePlusMinus"],
  timeline:["liveReplay","tlFilters","timeline","events"]
};
export function clearHiddenLivePanels(view){
  Object.entries(LIVE_PANEL_CONTAINERS).forEach(([panel,ids])=>{
    if(panel===view)return;
    ids.forEach(id=>{const el=$(id);if(el&&el.innerHTML)el.innerHTML="";});
  });
}
export function renderLivePanel(view){
  if(view==="geral"){renderAlerts();renderIntervalo();renderSummary();renderEfficacy();renderDefSystems();renderBlocks();renderGrGeneral();}
  else if(view==="individual"){renderScorers();renderIndex();renderIndividual();grIndividual();}
  else if(view==="mapas"){renderLiveMaps();}
  else if(view==="plusminus"){renderPlusMinus();}
  else if(view==="timeline"){renderLiveReplay();renderTimeline();renderEvents();}
}
export function setLiveView(view,scroll,opts){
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
  if(!(opts&&opts.skipRender)&&ctx.game&&(ctx.currentTab==="live"||
      (ctx.currentTab==="analise-video"&&ctx.game.analiseVideo&&!ctx.game.finished))){
    if(view==="recolha")render();
    else {renderLiveHeader();renderLivePanel(view);}
  }
  if(scroll&&(window.scrollY||0)>8){
    const reduced=typeof window.matchMedia==="function"&&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:0,behavior:reduced?"auto":"smooth"});
  }
}
export function renderLiveReplay(){
  const el=$("liveReplay");if(!el)return;
  const evs=[...ctx.game.events].sort((a,b)=>{
    const at=a.t!=null,bt=b.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.t-b.t):0;
  });
  if(!evs.length){el.innerHTML='<p class="hint">Sem eventos para replay ainda.</p>';return;}
  ctx.liveReplayIndex=Math.max(0,Math.min(evs.length-1,ctx.liveReplayIndex||0));
  let gl=0,ga=0,xgl=0,xga=0;
  /** @type {any} */ let current=null;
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
    <button class="hm-btn" type="button" id="liveReplayPrev" style="flex:1">← Evento</button>
    <button type="button" id="liveReplayPlay" class="hm-btn hm-btn-primary" style="flex:1">${ctx._liveReplayTimer?"⏸ Pausa":"▶ Play"}</button>
    <button class="hm-btn" type="button" id="liveReplayNext" style="flex:1">Evento →</button></div>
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
export function captureLiveFocus(){
  const el=document.activeElement;
  if(!el||el===document.body||!el.closest||!el.closest("#panel-live,header"))return null;
  const attrs=["id","data-live-view","data-select-team","data-select-player","data-court","data-gr-team","data-gr-select","data-r","data-tipo","data-zona","data-s","data-sy","data-ind","data-ind-team-tab","data-pm-tab","data-live-map-dim","data-live-map-value","data-tl","data-edit-event"];
  const sel=attrs.filter(a=>el.getAttribute&&el.getAttribute(a)!=null)
    .map(a=>a==="id"?"#"+CSS.escape(el.id):`[${a}="${String(el.getAttribute(a)).replace(/"/g,'\\"')}"]`).join("");
  return sel?{el,sel}:null;
}
export function restoreLiveFocus(focus){
  if(!focus||focus.el.isConnected)return;
  const next=document.querySelector(focus.sel);
  if(next&&typeof next.focus==="function")next.focus({preventScroll:true});
}
export function render(){
  if(!ctx.game)return;
  if(ctx._liveViewGameId!==ctx.game.id){ctx._liveViewGameId=ctx.game.id;ctx.liveView="recolha";ctx.liveReplayIndex=0;ctx.liveEventsLimit=80;ctx.liveTimelineLimit=80;}
  const focus=captureLiveFocus();
  setLiveView(ctx.liveView||"recolha",false,{skipRender:true});
  renderTabs();
  const liveVisible=ctx.currentTab==="live"||
    (ctx.store.activeGameId===ctx.game.id&&!ctx.game.finished)||
    (ctx.currentTab==="analise-video"&&ctx.game.analiseVideo&&!ctx.game.finished&&
     ctx.store.activeAnalysisId===ctx.game.id);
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
    $("flowHint").textContent="";
  }else{
    renderLivePanel(ctx.liveView);
  }
  restoreLiveFocus(focus);
}

export function testePrecisaReparacao(g){
  if(!g||!g.teste||g.finished)return false;
  const generic=v=>["","MinhaEquipa","A minha equipa","Equipa Teste","Adversário"].includes(String(v||"").trim());
  return generic(g.teamName)||generic(g.oppName)||
    !(g.rosters&&g.rosters.MinhaEquipa&&g.rosters.MinhaEquipa.length)||
    !(g.rosters&&g.rosters["Adversário"]&&g.rosters["Adversário"].length);
}
export function proximoJogoFimSemana(){
  const priority=ctx.HandballPriority;
  if(!priority||!ctx.store.fap)return null;
  const season=HandballGestao.gestaoSeasonFor(ctx.store,new Date().toISOString().slice(0,10));
  const selected=HandballGestao.myTeamsForSeason(ctx.store.gestao,season);
  if(!selected.length)return null;
  const candidates=selected.flatMap(t=>[t.teamName,t.clubName,t.teamEntityName]).filter(Boolean);
  const jogos=priority.weekendFixtures(ctx.store.fap,candidates,new Date()).jogos
    .filter(j=>!j.realizado);
  const primary=selected.find(t=>t.primary)||selected[0];
  return jogos.find(j=>normalizeEscalao(j.escalao,j.escalaoKey)===
    normalizeEscalao(primary.escalao))||jogos[0]||null;
}
export function renderTestRepair(){
  const el=$("testRepair");if(!el)return;
  const g=ctx.game;
  if(!testePrecisaReparacao(g)){el.innerHTML="";return;}
  const old={
    season:$("repairSeason")?.value,
    escalao:$("repairEscalaoBase")?escalaoComGenero($("repairEscalaoBase").value,$("repairGenero").value):$("repairEscalao")?.value,
    home:$("repairHome")?.value,away:$("repairAway")?.value
  };
  const fixture=proximoJogoFimSemana();
  const fixtureEsc=fixture?normalizeEscalao(fixture.escalao,fixture.escalaoKey):normalizeEscalao(g.escalao);
  const season=old.season||(fixture?seasonOf(fixture.data):g.season||seasonOf(g.date));
  const escalao=normalizeEscalao(old.escalao||fixtureEsc||g.escalao);
  let defHome=g.teamName,defAway=g.oppName;
  if(fixture&&escalao===fixtureEsc){
    const _sel=HandballGestao.myTeamsForSeason(ctx.store.gestao,HandballGestao.gestaoSeasonFor(ctx.store,new Date().toISOString().slice(0,10)));
    const mineAway=_sel.some(t=>[t.teamName,t.clubName].some(n=>HandballIdentity.sameTeamIdentity(n,fixture.fora)));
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
  const escOpts=["Sénior","Sub18","Sub16","Sub14","Sub12"]
    .map(x=>`<option ${x===escalaoBase(escalao)?"selected":""}>${x}</option>`).join("");
  const genOpts=GENEROS.map(g=>`<option value="${g.key}"${g.key===(normalizeGenero("",escalao)||"feminino")?" selected":""}>${g.label}</option>`).join("");
  el.innerHTML=`<section style="border:2px solid #b45309;border-radius:14px;padding:14px;margin:12px 0">
    <h3 style="margin:0 0 6px">TESTE sem plantéis — carregar equipas reais</h3>
    <p class="hint">Este TESTE nasceu genérico. Escolhe as equipas reais e carrega os plantéis únicos app + FAP neste mesmo jogo. <b>Os ${g.events.length} evento(s), relógio e marcador não são apagados.</b></p>
    <div class="filters">
      <input id="repairSeason" value="${escHtml(season)}" aria-label="Época">
      <label>Escalão<select id="repairEscalaoBase">${escOpts}</select></label><label>Género<select id="repairGenero">${genOpts}</select></label>
    </div>
    <div class="filters" style="margin-top:8px">
      <select id="repairHome" aria-label="A minha equipa">${opts(home)}</select>
      <select id="repairAway" aria-label="Adversário">${opts(away)}</select>
    </div>
    <p class="hint"><b>${escHtml(home)}:</b> ${rh.length} jogadora(s) na base · <b>${escHtml(away)}:</b> ${ra.length} jogadora(s) na base.</p>
    <button id="repairTestBtn" class="hm-btn hm-btn-primary" style="width:100%;padding:16px;font-weight:900">Carregar equipas e plantéis reais neste TESTE</button>
  </section>`;
  ["repairSeason","repairEscalaoBase","repairGenero","repairHome","repairAway"].forEach(id=>{
    const input=$(id);if(input)input.onchange=()=>renderTestRepair();
  });
  $("repairTestBtn").onclick=async()=>{
    const btn=$("repairTestBtn");btn.disabled=true;btn.textContent="A carregar plantéis…";
    const selSeason=$("repairSeason").value.trim()||season;
    const selEsc=escalaoComGenero($("repairEscalaoBase").value,$("repairGenero").value);
    const selHome=$("repairHome").value,selAway=$("repairAway").value;
    if(!officialCompletoDisponivel()&&(!rosterForTeam(selHome,selSeason,selEsc).length||
      !rosterForTeam(selAway,selSeason,selEsc).length))await garantirOfficialCompleto();
    const useFixture=fixture&&selEsc===fixtureEsc&&
      ((HandballIdentity.sameTeamIdentity(selHome,fixture.casa)&&HandballIdentity.sameTeamIdentity(selAway,fixture.fora))||
       (HandballIdentity.sameTeamIdentity(selHome,fixture.fora)&&HandballIdentity.sameTeamIdentity(selAway,fixture.casa)));
    const applied=aplicarEquipasAoJogo(g,{season:selSeason,escalao:selEsc,
      escalaoBase:$("repairEscalaoBase").value,genero:$("repairGenero").value,home:selHome,away:selAway,
      competition:useFixture?fixture.competicao:g.competition,
      phaseLabel:useFixture?fixture.phaseLabel:g.phaseLabel,
      eliminatoria:useFixture?fixture.eliminatoria:g.eliminatoria,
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

export function wizardHint(texto){
  $("wizardHint").innerHTML='<span class="warn">'+escHtml(texto)+'</span> '+
    '<button class="hm-btn" id="wizardCancel" style="padding:10px;font-weight:800">Cancelar 7m guiado</button>';
  $("wizardCancel").onclick=()=>{ cancelarWizard(); render(); guidedLiveScroll("#liveRostersCard"); };
}
export function renderWizardButton(){
  const btn=$("seteGuiado"); if(!btn)return;
  const w=wizardValido();
  btn.textContent=!w?"7m + exclusão (guiado, 3 linhas)"
    :w.step===1?"Confirmar quem ganhou o 7m"
    :w.step===2?"Confirmar jogadora excluída"
    :"Cancelar 7m guiado (passo 3 de 3)";
}
export function scheduleWizardExpiry(){
  clearTimeout(ctx._wizardTimer);
  const w=ctx.wizard; if(!w)return;
  const wizardId=w.id;
  ctx._wizardTimer=setTimeout(()=>{ if(ctx.wizard?.id===wizardId&&wizardValido()===null) render(); },
    Math.max(0,Number(w.expiresAt)-Date.now())+50);
}
export function novoWizard(step,team){
  const ttl=ctx.WIZARD_TTL_MS||120000;
  return {id:"wiz-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    step,team,gameId:ctx.game.id,part:ctx.game.part,expiresAt:Date.now()+ttl};
}
export function wizardPlayerOk(equipaEsperada,quem){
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
export function wizardAdvance(){
  const w=wizardValido();
  if(!w){ render(); return false; }
  if(w.step===1){
    if(!wizardPlayerOk(w.team,"quem ganhou o 7m")) return false;
    ctx.pendingResult="7m";
    if(!addEvent(null,null,{situacao:"Igualdade",wizardToken:w.id,wizardStep:1})){
      ctx.pendingResult=null; wizardHint("Passo 1 de 3 por confirmar: registo não gravado. Confirma outra vez ou cancela."); return false;
    }
    ctx.wizard={...w,step:2,expiresAt:Date.now()+(ctx.WIZARD_TTL_MS||120000)};
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.team=w.team==="MinhaEquipa"?"Adversário":"MinhaEquipa";g.player=null;
    },{validate:"lifecycle",snapshot:false});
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
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.team=w.team;g.player=null;
    },{validate:"lifecycle",snapshot:false});
    scheduleWizardExpiry(); save(); render();
    wizardHint("Passo 3 de 3: escolhe quem executa o 7m, toca em 7m na zona de campo e depois no destino na baliza (● Golo predefinido; moldura Poste, à volta Fora). Outro registo cancela a sequência.");
  }
  return true;
}
$("saveTargets").onclick=()=>{const targets={};
  document.querySelectorAll("[data-target]").forEach(inp=>{if(inp.value!=="")targets[inp.dataset.target]=Number(inp.value);});
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{g.targets=targets;},
    {validate:"lifecycle"});
  save();renderAlerts();mostrarMensagem("Alvos guardados neste jogo.");};
export async function setWakeLock(on){
  try{ if(on && "wakeLock" in navigator) ctx.wakeLock = await navigator.wakeLock.request("screen");
       else if(ctx.wakeLock){ await ctx.wakeLock.release(); ctx.wakeLock=null; } }catch(e){}
}
export function renderClockPartButtons(){
  const g=ctx.game; if(!g)return;
  // Tecto 30:00 tambem no estado guardado, sem mudar a ordem dos botoes.
  if(Number(g.clockElapsed)>1800)
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,x=>{x.clockElapsed=1800;},
      {game:g,validate:"lifecycle",snapshot:false});
  if(g.clockStart&&partSec()>=1800){
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,x=>{
      x.clockElapsed=1800; x.clockStart=null; x.clockHeartbeatAt=null;
      HandballPlusMinus.closeLineupStints(x,(x.part-1)*1800+1800);
    },{game:g,validate:"lifecycle"});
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
export function scheduleClockCap(){
  clearTimeout(ctx._clockCapTimer);
  if(!ctx.game.clockStart)return;
  const restaMs=Math.max(0,(1800-partSec())*1000), clockStart=ctx.game.clockStart;
  ctx._clockCapTimer=setTimeout(()=>{
    if(ctx.game.clockStart===clockStart&&partSec()>=1800){
      ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{
        g.clockElapsed=1800; g.clockStart=null; g.clockHeartbeatAt=null;
        HandballPlusMinus.closeLineupStints(g,(g.part-1)*1800+1800);
      },{validate:"lifecycle"});
      setWakeLock(false); save(); render();
      mostrarMensagem("⏰ 30:00 — fim da "+ctx.game.part+".ª parte. Relógio parado no tecto; toca "+
        (ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
    }
  },restaMs+50);
}
// Time Out: botao proprio abaixo da Time Line. Tocar pergunta de qual
// equipa; escolher regista o evento dessa equipa e pausa o relogio.
export function fecharTimeOutPicker(){
  const picker=$("timeOutPicker"); if(picker){picker.hidden=true;picker.innerHTML="";}
  const btn=$("timeOutBtn"); if(btn)btn.setAttribute("aria-expanded","false");
}
export function registarTimeOut(equipa){
  if(!ctx.game||ctx.game.finished||!["MinhaEquipa","Adversário"].includes(equipa))return false;
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  const t=Math.round((ctx.game.part-1)*1800+partSec());
  if(ctx.game.clockStart){
    const elapsed=partSec();
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{
      g.clockElapsed=elapsed; g.clockStart=null; g.clockHeartbeatAt=null;
      markReal(g,"time-out");
    },{validate:"lifecycle"});
    clearTimeout(ctx._clockCapTimer); setWakeLock(false);
  }
  const novoTimeout={id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t, ...realStamp(ctx.game),
    videoSegundo:ctx.game.analiseVideo&&typeof ctx._avVideoSegundo==="function"
      ?ctx._avVideoSegundo():null,
    equipa, numero:null, jogadora:null, cipa:null, resultado:"Time-out",
    tipo:null, zona:null, zonaBaliza:null, destinoBaliza:null, jogada:null, situacao:ctx.game.situacao,
    gr:ctx.game.gr, grAdv:ctx.game.grAdv, parte:ctx.game.part,
    lineups:HandballPlusMinus.lineupSnapshot(ctx.game),
    sistemaDefensivo: equipa==="MinhaEquipa" ? ctx.game.defAdv : ctx.game.defLus,
    campoVirado:false, schemaVersion:1, origem:"app", confianca:"alta", confiancaScore:0.95};
  try{
    ctx.mutateGame(ctx.domainActions.EVENT_ADDED,g=>{g.events.push(novoTimeout);},
      {focus:{eventId:novoTimeout.id},team:equipa});
  }catch(e){
    mostrarMensagem("Time-out recusado pelo contrato e nada foi gravado: "+e.message);
    return false;
  }
  fecharTimeOutPicker(); save(); render();
  if(ctx.game.analiseVideo&&typeof ctx._avAfterEvent==="function")ctx._avAfterEvent(novoTimeout);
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
    <button type="button" class="hm-btn hm-btn-primary" data-timeout-team="MinhaEquipa">${escHtml(homeLabel())}</button>
    <button class="hm-btn" type="button" data-timeout-team="Adversário">${escHtml(oppLabel())}</button>
    <button class="hm-btn" type="button" data-timeout-cancel>Cancelar</button></div>`;
  picker.hidden=false;
  $("timeOutBtn").setAttribute("aria-expanded","true");
  picker.querySelectorAll("[data-timeout-team]").forEach(b=>b.onclick=()=>registarTimeOut(b.dataset.timeoutTeam));
  picker.querySelector("[data-timeout-cancel]").onclick=fecharTimeOutPicker;
  guidedLiveScroll("#timeOutPicker");
};
$("clockBtn").onclick = () => {
  if(ctx.game.analiseVideo)return mostrarMensagem("Na análise de vídeo o relógio segue o vídeo pelas âncoras: usa Play/Pausa do vídeo.");
  if(ctx.game.finished)return;
  if(ctx.game.clockStart){
    const elapsed=partSec();
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{
      g.clockElapsed=elapsed; g.clockStart=null; g.clockHeartbeatAt=null;
      markReal(g,"pausa");
    },{validate:"lifecycle"});
    clearTimeout(ctx._clockCapTimer); setWakeLock(false);
  }else{
    if(partSec()>=1800){
      mostrarMensagem("30:00 — tecto da parte atingido. Toca "+(ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
      renderClockPartButtons(); return;
    }
    const startedAt=Date.now();
    const kind=!ctx.game.realStartedAt?"inicio":
      (ctx.game.part===2&&!(Number(ctx.game.clockElapsed)>0)&&
       !(ctx.game.realTimeline||[]).some(x=>x.kind==="inicio-parte2"))
       ?"inicio-parte2":"retoma";
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{
      g._clockStarted=true; g.clockStart=startedAt; g.clockHeartbeatAt=startedAt;
      g.clockRecoveredPaused=false; markReal(g,kind,startedAt);
    },{validate:"lifecycle"});
    setWakeLock(true); scheduleClockCap();
    abrirReposicaoPosse();
  }
  save(); renderClockPartButtons();
};
$("partBtn").onclick = () => {
  if(ctx.game.analiseVideo)return mostrarMensagem("Na análise de vídeo muda de parte nos controlos do vídeo (âncoras).");
  if(ctx.game.finished)return;
  if(ctx.game.part===2){ $("endBtn").click(); return; }
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  clearTimeout(ctx._clockCapTimer);
  fecharPosseIntervalo("Fim da parte",1800);
  ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED,g=>{
    HandballPlusMinus.closeLineupStints(g,1800);
    markReal(g,"fim-parte");
    g.part=2; g._clockStarted=false; g.clockElapsed=0; g.clockStart=null;
    g.clockHeartbeatAt=null; g.courtFlip=false;
  },{validate:"lifecycle"});
  setWakeLock(false);
  save(); render();
};
$("endBtn").onclick = () => {
  if(ctx.game.analiseVideo)return mostrarMensagem("Na análise de vídeo usa Terminar análise nos controlos do vídeo.");
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  if(!confirm(`Terminar o jogo?\n\n${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}\n${ctx.game.events.length} eventos registados.\n\nAs outras abas desbloqueiam e o jogo abre em Jogos.`)) return;
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  clearTimeout(ctx._clockCapTimer);
  const elapsed=partSec(), finishedGameId=ctx.game.id;
  fecharPosseIntervalo("Fim do jogo",(ctx.game.part-1)*1800+elapsed);
  ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED,g=>{
    g.clockElapsed=elapsed; g.clockStart=null; g.clockHeartbeatAt=null;
    markReal(g,"fim-jogo");
    HandballPlusMinus.closeLineupStints(g,(g.part-1)*1800+elapsed);
    g.finished=true;
  },{validate:"lifecycle"});
  ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
    store.activeGameId=null;
  },{focus:{gameId:finishedGameId},snapshotKeys:["activeGameId"]});
  ctx.selectedGameId=finishedGameId;
  setWakeLock(false); setLiveView("recolha"); setTab("jogos"); save(); render();
  mostrarMensagem(`Fim do jogo: ${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}.\n\nAbas desbloqueadas. Sincroniza com a Drive e não apagues o jogo até a sincronização estar confirmada.`);
};
const desfazerUltimoEvento=()=>{
  let ev=null;
  ctx.mutateGame(ctx.domainActions.EVENT_REMOVED,g=>{
    ev=g.events.pop()||null;
    if(ev&&ev.id)g.deletedEventIds=[...new Set([...(g.deletedEventIds||[]),ev.id])];
  });
  return ev;
};
$("undoBtn").onclick = () => { const ev=desfazerUltimoEvento(); if(ctx.pairPrompt&&ev&&ctx.pairPrompt.eventId===ev.id)ctx.pairPrompt=null;
  reverterPosseEvento(ev); save(); render(); };
$("lastUndo").onclick = () => { const ev=desfazerUltimoEvento(); reverterPosseEvento(ev);
  $("lastEvent").style.display="none";
  if($("lastTraj"))$("lastTraj").innerHTML="";
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  save(); render(); };
$("gameSel").onchange = e => { if(isLiveLocked()){renderGames();return;} limparWizard(""); ctx.pendingResult=null; ctx.pendingShot=null;
  ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
    store.current=e.target.value;
  },{snapshotKeys:["current"]});
  ctx.game = ctx.store.games.find(g=>g.id===ctx.store.current); ctx.pendingResult=null; save(); render(); };
$("minhaEquipaInput").value=ctx.store.minhaEquipa||"";
$("minhaEquipaBtn").onclick=()=>{
  ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
    store.minhaEquipa=$("minhaEquipaInput").value.trim()||"";
  },{snapshotKeys:["minhaEquipa"]});
  save();mostrarMensagem("A minha equipa: "+ctx.store.minhaEquipa+". Jogos novos nascem com esta equipa; dados antigos intactos.");render();};
$("testGameBtn").onclick=async()=>{
  const fixture=proximoJogoFimSemana();
  if(fixture){
    const _sel=HandballGestao.myTeamsForSeason(ctx.store.gestao,HandballGestao.gestaoSeasonFor(ctx.store,new Date().toISOString().slice(0,10)));
    const mineAway=_sel.some(t=>[t.teamName,t.clubName].some(n=>HandballIdentity.sameTeamIdentity(n,fixture.fora)));
    const home=mineAway?fixture.fora:fixture.casa,away=mineAway?fixture.casa:fixture.fora;
    if(!officialCompletoDisponivel()&&(!rosterForTeam(home,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length||
      !rosterForTeam(away,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length))
      await garantirOfficialCompleto();
    const created=criarJogoComEquipas({season:seasonOf(fixture.data),
      escalao:normalizeEscalao(fixture.escalao,fixture.escalaoKey),home,away,
      competition:fixture.competicao||"Campeonato",
      phaseLabel:fixture.phaseLabel||"",eliminatoria:fixture.eliminatoria||"",
      jornada:fixture.jornada||"",date:fixture.data,
      fpaGame:[fixture.jogoNum,fixture.id].filter(Boolean).join(" / "),
      fixtureHome:fixture.casa,fixtureAway:fixture.fora,fixtureHora:fixture.hora||"",
      fixtureRecinto:fixture.recinto||""},true);
    if(created)return mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+
      " jogadoras) x "+away+" ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
  }
  const formHome=$("createHome")?.value.trim(),formAway=$("createAway")?.value.trim();
  if(formHome&&formAway&&!HandballIdentity.sameTeamIdentity(formHome,formAway)){
    const created=criarJogoComEquipas({season:$("createSeason")?.value||seasonOf(new Date().toISOString().slice(0,10)),
      escalao:$("createEscalaoBase")?escalaoComGenero($("createEscalaoBase").value,$("createGenero").value)
        :normalizeEscalao($("createEscalao")?.value||"Escalão desconhecido"),
      escalaoBase:$("createEscalaoBase")?.value,genero:$("createGenero")?.value,home:formHome,away:formAway,
      competition:$("createCompetition")?.value||"Campeonato",
      phaseLabel:$("createPhase")?.value||"",jornada:$("createJornada")?.value||"",
      date:$("createDate")?.value||new Date().toISOString().slice(0,10),fpaGame:$("createFpa")?.value||""},true);
    if(created)return mostrarMensagem("TESTE criado com as equipas do formulário e plantéis da base. Não conta para estatísticas.");
  }
  const g=newGame("TESTE "+new Date().toISOString().slice(0,16).replace("T"," "));
  g.teste=true;g.oppName="Equipa Teste";g.jornada="TESTE";
  ctx.mutateStore(ctx.domainActions.GAME_ADDED,store=>{
    store.games.push(g);store.current=g.id;store.activeGameId=g.id;
  },{snapshotKeys:["games","current","activeGameId"]});
  ctx.game=g;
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
  const pendingAthletes=[];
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
      pendingAthletes.push([cipa,Object.assign({},prev,{cipa,
        nomeCompleto:nomeCompleto||prev.nomeCompleto||"",
        nomeCurto:prev.nomeCurto||nomeCurto,inscricoes,
        anoNascimento:(dataNascimento||"").slice(0,4)||prev.anoNascimento||"",
        updatedAt:new Date().toISOString()})]);
    }
    return cipa ? [numero,nomeCurto,cipa] : [numero,nomeCurto];
  }).filter(Boolean);
  const seasonNova=$("season").value.trim()||seasonOf(ctx.game.date);
  const escalaoNovo=$("escalao").value;
  const teamNameNovo=$("teamName").value.trim()||ctx.store.minhaEquipa||"A minha equipa";
  const oppNameNovo=$("oppName").value.trim() || "Adversário";
  const lus = parse($("rosterLus").value,ctx.game.rosters.MinhaEquipa,teamNameNovo);
  const adv = parse($("rosterAdv").value,ctx.game.rosters["Adversário"],oppNameNovo);
  if(pendingAthletes.length)ctx.mutateStore(
    ctx.domainActions.ATHLETE_UPDATED,store=>{
      if(!store.atletas)store.atletas={};
      pendingAthletes.forEach(([cipa,athlete])=>{store.atletas[cipa]=athlete;});
    },{snapshotKeys:["atletas"]});
  try{
    ctx.mutateGame(ctx.domainActions.ROSTER_REPLACED,g=>{
      g.season=seasonNova; g.escalao=escalaoNovo; g.teamName=teamNameNovo;
      g.competition=$("competition").value.trim()||COMPETITIONS[escalaoNovo]||"Campeonato";
      const parsedStage=HandballOrganization.parseCompetition(g.competition,
        {season:seasonNova,escalao:escalaoNovo,
         phaseLabel:$("competitionPhase")?.value.trim()||g.phaseLabel||"",
         eliminatoria:g.eliminatoria||"",
         competitionCode:g.competitionCode||""});
      g.competitionKind=parsedStage.kind; g.stageKind=parsedStage.stageKind;
      g.phaseLabel=parsedStage.phaseLabel; g.phaseName=parsedStage.phaseName;
      g.zone=parsedStage.zone; g.eliminatoria=parsedStage.eliminatoria;
      g.eliminatoriaOrder=parsedStage.eliminatoriaOrder;
      g.jornada=$("jornada").value.trim().toUpperCase(); g.date=$("gameDate").value||g.date;
      g.fpaGame=$("fpaGame").value.trim(); g.oppName=oppNameNovo;
      g.homeName=semAcentos($("homeName").value.trim()) || "MinhaEquipa";
      if(lus.length)g.rosters.MinhaEquipa=lus;
      if(adv.length)g.rosters["Adversário"]=adv;
      // Plantel novo pode deixar campo/GR apontados a quem saiu.
      ["MinhaEquipa","Adversário"].forEach(team=>{
        const keys=new Set((g.rosters[team]||[]).map(pl=>String(pl[2]||pl[1])));
        if(g.onCourtByTeam)g.onCourtByTeam[team]=(g.onCourtByTeam[team]||[]).filter(k=>keys.has(String(k)));
      });
      if(g.onCourtByTeam)g.onCourt=[...(g.onCourtByTeam.MinhaEquipa||[])];
      g.player=null;
    });
  }catch(e){
    mostrarMensagem("Plantéis recusados pelo contrato e nada foi alterado no jogo: "+e.message);
    return;
  }
  save(); render(); mostrarMensagem("Classificação e plantéis guardados. Na app ficam só número, primeiro e último nome."); };
// Etapa 3: Ao vivo e uma vista do scheduler central.
ctx.registerViewRenderer("live",render);
export const api = registerModule("06g-live-render.mjs", { setLiveView, renderLiveReplay, render, renderLivePanel, renderTestRepair, testePrecisaReparacao, proximoJogoFimSemana, wizardAdvance, setWakeLock, renderClockPartButtons, renderWizardButton }, "ao-vivo");
