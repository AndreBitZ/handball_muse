// handball_muse dominio definicoes: 08g-navegacao.mjs (etapa 4, extraido de 08b-consulta-abas.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.106.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState } from "./00f-ecra-escalao.mjs?v=v8.106.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.106.0";
import { escHtml, resultLabel, safeHttpUrl, safeImageUrl, officialCollectionSeason, fmtPt, semAcentos, xgOf, isAnnulledEvent, compareRatingRows, compareGoalkeeperRows , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.106.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.106.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.106.0";
const possessionHtml = HandballPossessions.html;
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const TABS = ctx.TABS;
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const deleteEmptyGame = (...args) => callModule("deleteEmptyGame", ...args);
const deleteGameWithTombstone = (...args) => callModule("deleteGameWithTombstone", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const officialEscalaoHtml = (...args) => tryCallModule("officialEscalaoHtml", "", ...args);
const officialHistoricoHtml = (...args) => tryCallModule("officialHistoricoHtml", "", ...args);
const fecharPerfil = (...args) => callModule("fecharPerfil", ...args);
const filterHtml = (...args) => callModule("filterHtml", ...args);
const filterValues = (...args) => callModule("filterValues", ...args);
const filteredGames = (...args) => callModule("filteredGames", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const isEmptyGame = (...args) => callModule("isEmptyGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const partSec = (...args) => callModule("partSec", ...args);
const ratingHtml = (...args) => callModule("ratingHtml", ...args);
const render = (...args) => callModule("render", ...args);
const renderCreateTab = (...args) => callModule("renderCreateTab", ...args);
const renderReportsTab = (...args) => callModule("renderReportsTab", ...args);
const renderSettingsTab = (...args) => callModule("renderSettingsTab", ...args);
const renderTrainingSessions = (...args) => tryCallModule("renderTrainingSessions", undefined, ...args);
const save = (...args) => callModule("save", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const setWakeLock = (...args) => callModule("setWakeLock", ...args);
const treinoVisual = (...args) => callModule("treinoVisual", ...args);
const vsBarHtml = (...args) => callModule("vsBarHtml", ...args);
// Como no Hoje: logo vive no lazy de relatorios; Jogos usa fallback local
// no FAP adoptado e iniciais, nunca crasha por lazy ainda nao carregado.
const logoEquipaUrl = (name, escalao) => {
  const esc = normalizeEscalao(escalao);
  const fromLazy = tryCallModule("logoEquipaUrl", null, name, esc);
  if (fromLazy) return fromLazy;
  const key = officialKeyForEscalao(esc);
  const escFap = key && ctx.store && ctx.store.fap && ctx.store.fap.escaloes
    ? ctx.store.fap.escaloes[key] : null;
  const match = escFap ? HandballIdentity.matchTeamIdentity(name, escFap.equipas || []).match : null;
  if (match && match.logoUrl) return match.logoUrl;
  const created = (ctx.store && ctx.store.equipas || []).find(t =>
    normalizeEscalao(t.escalao) === esc && HandballIdentity.sameTeamIdentity(t.name, name) &&
    (t.logoUrl || t.logo));
  return created ? (created.logoUrl || created.logo) : null;
};
import { renderGamesTab, renderPlayersTab, renderTeamsTab, showLazyError, showRenderError } from "./08f-consulta-jogos-equipas.mjs?v=v8.106.0";
// __HM_BODY__
export function renderMaisTab(){
  $("panel-mais").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Mais</span>
    <h2>O que queres consultar?</h2><p>Atletas, relatórios, treino ou definições. O registo continua só em Ao vivo.</p></div>
    <div class="maisGrid">
      <button class="hm-btn maisBtn" data-mais-tab="jogadoras">Atletas<small>Jogadoras, comparação, guarda-redes e perfis</small></button>
      <button class="hm-btn maisBtn" data-mais-tab="relatorios">Relatórios<small>Ficha de jogo, adversário e scouting pré-jogo</small></button>
      <button class="hm-btn maisBtn" data-mais-tab="treino">Treino / Foco<small>Sessões, presença, carga e foco da semana</small></button>
      <button class="hm-btn maisBtn" data-mais-tab="definicoes">Definições<small>Drive, backup, importação e diagnóstico</small></button>
    </div></section>`;
  document.querySelectorAll("[data-mais-tab]").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.maisTab));
}
export function renderTreinoTab(){
  const last=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  $("panel-treino").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Treino / Foco</span>
    <h2>O que treinar a seguir?</h2><p>Foco nascido do último jogo, separado por escalão.</p>
    <div class="heroStats"><div class="heroStat"><b>${last?scoreOf(last).join("–"):"—"}</b><span>${last?escHtml(last.teamName)+" x "+escHtml(last.oppName):"sem jogo terminado"}</span></div>
    <div class="heroStat"><b>${(ctx.store.treinos||[]).length}</b><span>sessões registadas</span></div></div></div>
    ${last?`<p class="hint">Último jogo: ${escHtml(last.date)} · ${escHtml(last.escalao)}</p>
    <p class="row"><button class="hm-btn hm-btn-primary" id="treinoFocoBtn" style="flex:1;padding:16px">Gerar foco de treino do último jogo</button></p>`
    :'<p class="emptyState">Sem jogos terminados registados. Sincroniza com a Drive ou regista um jogo.</p>'}
    <p class="row"><button class="hm-btn" id="treinoRelatoriosBtn" style="flex:1;padding:14px">Abrir Relatórios e scouting</button></p>
  </section><div id="trainingSessions"></div>`;
  const fb=$("treinoFocoBtn"); if(fb)fb.onclick=async()=>{
    const pending=ensureLazy(["relatorios","treino"]);
    try{ if(pending)await pending; treinoVisual(""); }
    catch(e){ showLazyError("treino",e,()=>fb.onclick()); } };
  $("treinoRelatoriosBtn").onclick=()=>setTab("relatorios");
  if(typeof ctx.renderTrainingSessions==="function")renderTrainingSessions();
}
export function abrirRelatorios(gameId,teamName,escalao,season){
  fecharPerfil();
  const apply=()=>{ setTab("relatorios");
    if(season&&$("reportSeason")){
      if(![...$("reportSeason").options].some(o=>o.value===season)){
        const o=document.createElement("option");o.value=season;o.textContent=season;$("reportSeason").appendChild(o);}
      $("reportSeason").value=season;}
    if(escalao&&$("reportEscalao")){$("reportEscalao").value=normalizeEscalao(escalao);
      $("reportEscalao").dispatchEvent(new Event("change",{bubbles:true}));}
    if(gameId&&$("reportGame")&&[...$("reportGame").options].some(o=>o.value===gameId)){
      $("reportGame").value=gameId;
      $("reportGame").dispatchEvent(new Event("change",{bubbles:true}));}
    if(teamName&&$("reportTeam")){
      const opt=[...$("reportTeam").options].find(o=>HandballIdentity.sameTeamIdentity(o.value,teamName));
      if(opt)$("reportTeam").value=opt.value;
    } };
  const pending=ensureLazy(["relatorios"]);
  if(pending)pending.then(apply).catch(e=>showLazyError("relatorios",e,
    ()=>abrirRelatorios(gameId,teamName,escalao,season))); else apply();
}
export function activeUnfinishedGame(){
  return (ctx.store.games||[]).find(g=>g.id===ctx.store.activeGameId&&!g.finished)||null;
}
export function normalizeLiveState(){
  // Mac Pos-jogo nunca fica preso no Ao vivo, mesmo que um jogo por
  // terminar tenha vindo por sincronizacao/restauro: fica guardado e
  // retoma-se no iPad.
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame") {
    if(ctx.store.activeGameId!==null||ctx.store.uiTab==="live")
      ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
        store.activeGameId=null;
        if(store.uiTab==="live")store.uiTab="inicio";
      },{snapshotKeys:["activeGameId","uiTab"]});
    if(ctx.currentTab==="live")ctx.currentTab="inicio";
    return null;
  }
  const active=activeUnfinishedGame();
  if(active){
    ctx.game=active;
    if(ctx.store.current!==active.id||ctx.store.uiTab!=="live")
      ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
        store.current=active.id;store.uiTab="live";
      },{snapshotKeys:["current","uiTab"]});
    ctx.currentTab="live";return active;
  }
  // Jogo terminado/ausente nunca e activo, mesmo que activeGameId/uiTab
  // antigos tenham sobrevivido a actualizacao, sync ou restauro.
  const nextTab=ctx.currentTab==="live"||ctx.store.uiTab==="live"
    ? (TABS.includes(ctx.store.uiTab)&&ctx.store.uiTab!=="live"
      ? ctx.store.uiTab:"inicio")
    : ctx.currentTab;
  const liveTab=ctx.currentTab==="live"||ctx.store.uiTab==="live";
  if(ctx.store.activeGameId!==null||liveTab)
    ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
      store.activeGameId=null;
      if(liveTab)store.uiTab=nextTab;
    },{snapshotKeys:["activeGameId","uiTab"]});
  ctx.currentTab=nextTab;
  return null;
}
export function isLiveLocked(){
  // Mac Pos-jogo nunca fica bloqueado no Ao vivo (ver normalizeLiveState).
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame")return false;
  return !!activeUnfinishedGame();
}
export function panelForTab(tab){
  return document.getElementById("panel-"+(tab==="live"?"live":tab));
}
export function redrawPreserving(tab, draw){
  const panel=panelForTab(tab);
  const state=panel?captureFormState(panel):null;
  draw();
  if(panel&&state){
    restoreFormState(panel,state);
    // Reaplicar estado derivado sem apagar o que o utilizador escreveu.
    if(tab==="inicio")["createSeason","createEscalao","createHome","createAway"].forEach(id=>{
      const el=document.getElementById(id);
      if(el&&state.fields[id])el.dispatchEvent(new Event("change",{bubbles:true}));});
    if(tab==="jogos"){
      const search=document.getElementById("gamesSearch");
      if(search&&state.fields.gamesSearch)search.dispatchEvent(new Event("input",{bubbles:true}));
    }
    if(tab==="equipas"||tab==="jogadoras"){
      const prefix=tab==="equipas"?"teams":"players";
      [prefix+"Season",prefix+"Escalao",prefix+"Competition"].forEach(id=>{
        const el=document.getElementById(id);
        if(el&&state.fields[id])el.dispatchEvent(new Event("change",{bubbles:true}));});
    }
  }
}
export function setTab(tab){
  const requestedTab=tab;
  if(isLiveLocked()&&tab!=="live") tab="live";
  if(tab==="live"&&!isLiveLocked()) tab="inicio";
  const sameTab=ctx.currentTab===tab;
  // Etapa 3: navegacao muda por accao nomeada no estado central;
  // uiTab na store e so a copia persistida dessa mesma verdade.
  ctx.dispatch({type:ctx.centralActionTypes.TAB_CHANGED,payload:{tab}});
  if(ctx.store.uiTab!==tab)
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.uiTab=tab;
    },{snapshotKeys:["uiTab"]});
  renderTabs();
  // Diferidos: render ja com o nucleo; quando FAP/treinos adoptarem,
  // redesenhar a mesma aba preservando formulario/pesquisa/filtros.
  // Falha nao entra em loop nem marca carregado: erro visivel + retry.
  if(tab!=="live"&&typeof ctx.loadDeferredData==="function"&&!ctx._deferredLoaded&&ctx._coreAdopted){
    ctx.loadDeferredData().then(ok=>{
      if(ctx.currentTab!==tab)return;
      if(ok)setTab(tab);
      else showLazyError(tab,ctx._deferredError,()=>setTab(tab));
    }).catch(e=>{ if(ctx.currentTab===tab)showLazyError(tab,e,()=>setTab(tab)); });
  }
  const lazyNeeds=tab==="relatorios"?["relatorios"]:tab==="treino"?["relatorios","treino"]:[]; // Equipas/Hoje/Jogos: leitura local, sem lazy
  const pending=lazyNeeds.length?ensureLazy(lazyNeeds):null;
  if(pending){
    pending.then(()=>{ if(ctx.currentTab===tab)setTab(tab); })
      .catch(e=>{
        if(ctx.currentTab!==tab)return;
        // Equipas/Treino tem leitura local util sem o lazy: mostrar essa
        // parte e o erro/retry, em vez de ecra vazio ou crash.
        try{ if(tab==="treino")redrawPreserving(tab,renderTreinoTab); }
        catch(renderErr){ showRenderError(tab,renderErr,()=>setTab(requestedTab)); return; }
        showLazyError(tab,e,()=>setTab(requestedTab));
      });
    return;
  }
  // Etapa 3: so a aba visivel constroi; as outras ficam sujas no
  // scheduler e constroem uma vez quando forem abertas.
  const draw=()=>{ ctx.requestRender(tab); };
  try{
    if(sameTab)redrawPreserving(tab,draw); else draw();
  }catch(e){
    showRenderError(tab,e,()=>setTab(requestedTab));
    return;
  }
  if(tab==="live")ctx.flushVisibleRender();
  if(!sameTab)window.scrollTo({top:0,behavior:"smooth"});
}
export function renderTabs(){
  const locked=!!normalizeLiveState();
  const mainTab=["mais","jogadoras","relatorios","treino","definicoes"].includes(ctx.currentTab)?"mais":ctx.currentTab;
  document.querySelectorAll(".hm-tab-nav").forEach(btn=>{
    const tab=btn.dataset.tab;
    btn.classList.toggle("sel",tab===mainTab);
    if(tab===mainTab)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");
    btn.disabled=locked?tab!=="live":tab==="live";
    btn.textContent=({inicio:"Hoje",live:"Ao vivo",jogos:"Jogos",equipas:"Equipas",mais:"Mais"}[tab]||tab)+
      ((locked&&tab!=="live")||(!locked&&tab==="live")?" 🔒":"");
  });
  $("liveLockBar").style.display=locked?"block":"none";
  $("panel-live").hidden=ctx.currentTab!=="live";
  $("panel-inicio").hidden=ctx.currentTab!=="inicio";
  $("panel-relatorios").hidden=ctx.currentTab!=="relatorios";
  $("panel-definicoes").hidden=ctx.currentTab!=="definicoes";
  $("panel-jogos").hidden=ctx.currentTab!=="jogos";
  $("panel-equipas").hidden=ctx.currentTab!=="equipas";
  $("panel-jogadoras").hidden=ctx.currentTab!=="jogadoras";
  $("panel-mais").hidden=ctx.currentTab!=="mais";
  $("panel-treino").hidden=ctx.currentTab!=="treino";
  ["clockBtn","partBtn","endBtn","undoBtn","exportBtn","jsonBtn"].forEach(id=>{
    if($(id))$(id).disabled=ctx.currentTab!=="live";
  });
  // Controlos do jogo só existem visualmente na aba Ao vivo.
  const liveHeader=[document.querySelector(".score"),$("clock"),$("partLabel"),
    $("clockBtn"),$("partBtn"),$("endBtn"),$("undoBtn"),$("exportBtn"),$("jsonBtn"),$("xgChip"),$("liveViewNav")];
  liveHeader.forEach(el=>{ if(el)el.style.display=ctx.currentTab==="live"?(el.id==="liveViewNav"?"grid":""):"none"; }); if($("liveViewNav"))$("liveViewNav").hidden=ctx.currentTab!=="live";
  const snap=$("preGameSnapshot");
  if(snap)snap.innerHTML=ctx.game&&ctx.game.preGameSnapshot?`<p class="hint"><b>Antes do jogo:</b> ${escHtml(ctx.game.preGameSnapshot)}</p>`:"";
}
export function setupTabs(){
  if(!Array.isArray(ctx.store.equipas))
    ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,store=>{
      store.equipas=[];
    },{snapshotKeys:["equipas"]});
  const active=normalizeLiveState();
  if(!active&&!TABS.includes(ctx.currentTab))ctx.currentTab="inicio";
  // Separadores primeiro: se render do Hoje falhar, Ao vivo terminado
  // continua escondido e bloqueado em vez de ficar como HTML inicial.
  renderTabs();
  document.querySelectorAll(".hm-tab-nav").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.tab));
  $("exitLiveBtn").onclick=async()=>{
    if(!await confirmarNaApp("Sair do Ao vivo sem terminar?\n\nO jogo fica guardado por terminar e pode ser retomado na aba Jogos. As outras abas desbloqueiam."))return;
    if(!await confirmarNaApp("Confirmas a saída de emergência? O relógio pára neste momento."))return;
    const elapsed=partSec(),exitGameId=ctx.game.id;
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{
      g.clockElapsed=elapsed;g.clockStart=null;g.clockHeartbeatAt=null;
    },{validate:"lifecycle"});
    setWakeLock(false);
    ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
      store.activeGameId=null;
    },{focus:{gameId:exitGameId},snapshotKeys:["activeGameId"]});
    save();setTab("inicio");render();
  };
  renderCreateTab();renderTabs();
  const lazyNeeds=ctx.currentTab==="relatorios"?["relatorios"]:
    ctx.currentTab==="treino"?["relatorios","treino"]:[];
  const pending=lazyNeeds.length?ensureLazy(lazyNeeds):null;
  const drawInitial=()=>{ ctx.requestRender(ctx.currentTab); };
  if(pending)pending.then(drawInitial).catch(e=>{
    try{ if(ctx.currentTab==="treino")renderTreinoTab(); }
    catch(renderErr){ showRenderError(ctx.currentTab,renderErr,()=>setTab(ctx.currentTab)); return; }
    showLazyError(ctx.currentTab,e,()=>setTab(ctx.currentTab));
  }); else { try{drawInitial();}catch(e){showRenderError(ctx.currentTab,e,()=>setTab(ctx.currentTab));} }
}
// Etapa 3: registo dos renderers por vista no scheduler central.
ctx.registerViewRenderer("inicio",renderCreateTab);
ctx.registerViewRenderer("relatorios",renderReportsTab);
ctx.registerViewRenderer("definicoes",renderSettingsTab);
ctx.registerViewRenderer("jogos",renderGamesTab);
ctx.registerViewRenderer("equipas",renderTeamsTab);
ctx.registerViewRenderer("jogadoras",renderPlayersTab);
ctx.registerViewRenderer("mais",renderMaisTab);
ctx.registerViewRenderer("treino",renderTreinoTab);
export const api = registerModule("08g-navegacao.mjs", { renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving }, "definicoes");
