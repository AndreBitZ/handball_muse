import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.183.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState, normalizeGenero, escalaoBase, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { escHtml, resultLabel, safeHttpUrl, safeImageUrl, officialCollectionSeason, fmtPt, semAcentos, xgOf, isAnnulledEvent, compareRatingRows, compareGoalkeeperRows , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.183.0";
const possessionHtml = HandballPossessions.html;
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
const matchesEscalaoGenero = (...args) => callModule("matchesEscalaoGenero", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const isEmptyGame = (...args) => callModule("isEmptyGame", ...args);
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
import { setTab } from "./08g-navegacao.mjs?v=v8.183.0";
export function showRenderError(tab, err, retry) {
  const panel = $("panel-" + tab) || $("panel-inicio");
  const detail = String((err && err.message) || err || "erro desconhecido");
  const msg = "Erro interno ao desenhar esta parte da app. Nada foi apagado e os dados guardados continuam neste aparelho. Detalhe: " + detail;
  const status = document.getElementById("bootStatus");
  if (status) {
    status.hidden = false; status.innerHTML = "";
    const span = document.createElement("span"); span.textContent = "⚠ " + msg + " ";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "hm-btn"; btn.textContent = "Tentar outra vez";
    btn.onclick = () => { status.hidden = true; retry(); };
    status.append(span, btn);
  }
  if (panel && !panel.querySelector("[data-team-identity],.gamesGrid,.screenHero")) {
    panel.hidden = false;
    panel.innerHTML = `<section class="hm-card hm-card-pad"><p class="sectionLead">Erro a desenhar</p>
      <p class="sectionQuestion">${escHtml(msg)}</p>
      <p class="row"><button class="hm-btn hm-btn-primary" data-lazy-retry style="flex:1;padding:14px">Tentar outra vez</button></p></section>`;
    const b = panel.querySelector("[data-lazy-retry]");
    if (b) b.onclick = () => retry();
  }
  if (typeof mostrarMensagem === "function") mostrarMensagem(msg);
}
export function showLazyError(tab, err, retry) {
  const panel = $("panel-" + tab) || $("panel-inicio");
  const msg = "Não foi possível carregar esta parte da app (sem ligação ou cache incompleta). " +
    "Nada foi apagado e os dados guardados continuam neste aparelho.";
  const status = document.getElementById("bootStatus");
  if (status) {
    status.hidden = false;
    status.innerHTML = "";
    const span = document.createElement("span");
    span.textContent = "⚠ " + msg + " ";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "hm-btn"; btn.textContent = "Tentar outra vez";
    btn.onclick = () => { status.hidden = true; retry(); };
    status.append(span, btn);
  }
  if (panel && !panel.innerHTML.trim()) {
    panel.hidden = false;
    panel.innerHTML = `<section class="hm-card hm-card-pad"><p class="sectionLead">Erro a carregar</p>
      <p class="sectionQuestion">${escHtml(msg)}</p>
      <p class="row"><button class="hm-btn hm-btn-primary" data-lazy-retry style="flex:1;padding:14px">Tentar outra vez</button></p></section>`;
    const b = panel.querySelector("[data-lazy-retry]");
    if (b) b.onclick = () => retry();
  }
  if (typeof mostrarMensagem === "function") mostrarMensagem(msg);
}
export function renderGamesTab(){
  HandballOrganization.applyOrganization(ctx.store);
  const preserved=captureFormState($("panel-jogos"));
  $("panel-jogos").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Jogos</span>
    <h2>Jogos</h2>
    <div class="heroStats"><div class="heroStat"><b>${ctx.store.games.filter(g=>!g.teste&&!g.analiseVideo).length}</b><span>jogos na base</span></div>
    <div class="heroStat"><b>${ctx.store.games.filter(g=>g.finished&&!g.teste&&!g.analiseVideo).length}</b><span>terminados</span></div>
    <div class="heroStat"><b>${ctx.store.games.filter(g=>g.analiseVideo).length}</b><span>análises de vídeo</span></div>
    <div class="heroStat"><b>${ctx.store.games.reduce((n,g)=>n+g.events.length,0)}</b><span>eventos</span></div></div></div>
    <details class="detailBox"><summary>Estado da base</summary><p class="hint">Última sincronização: ${escHtml(ctx.driveConfig.lastSync||"ainda não confirmada")}${ctx.store.pendingDriveSync?" · alterações por enviar":""}.</p></details>
    <div id="emptyGamesWarning"></div>
    ${filterHtml("games")}
    <div class="filters"><input id="gamesSearch" type="search" placeholder="Pesquisar por clube, equipa, jornada ou data (ex.: J07, 2026-12)" style="flex:1;font-size:16px;padding:12px"></div>
    <div id="gamesSearchNotice"></div><div id="gamesList"></div><div id="gameDetail"></div></section>`;
  const draw=()=>{
    const vazios=emptyUnfinishedGames();
    $("emptyGamesWarning").innerHTML=vazios.length?`<div class="hm-card warnCard"><b>⚠ ${vazios.length} jogo(s) vazio(s) por terminar (0 eventos).</b>
    ${vazios.map(g=>`<p class="row"><span style="flex:1">${escHtml(g.date||"")} · ${escHtml(g.escalao||"")} · ${escHtml(g.teamName||"A minha equipa")} x ${escHtml(g.oppName||"Adversário")}</span><button class="hm-btn" data-delete-empty-warning="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button></p>`).join("")}</div>`:"";
    document.querySelectorAll("[data-delete-empty-warning]").forEach(btn=>btn.onclick=async ev=>{
      ev.stopPropagation(); if(await deleteEmptyGame(btn.dataset.deleteEmptyWarning))draw();});
    const q=semAcentos(($("gamesSearch")&&$("gamesSearch").value)||"").toLowerCase().trim();
    const matchesQ=g=>!q||semAcentos([g.teamName,g.oppName,g.clubName,g.oppClubName,g.teamEntityName,g.oppTeamEntityName,g.jornada,g.date,g.name,g.countryName,g.competition,g.competitionName,g.phaseLabel,g.eliminatoria,normalizeEscalao(g.escalao),g.season].join(" ")).toLowerCase().includes(q);
    const filtered=q
      ? [...ctx.store.games].filter(matchesQ).sort((a,b)=>String(b.date).localeCompare(String(a.date)))
      : filteredGames("games",false);
    const notice=$("gamesSearchNotice");
    if(notice)notice.innerHTML=q
      ? `<p class="hint" role="status">${filtered.length} resultado(s) em todos os âmbitos; filtros ignorados.</p>`
      : "";
    const games=[...vazios,...filtered.filter(g=>!vazios.some(v=>v.id===g.id))];
    const crest=(name,escalao)=>{const url=safeImageUrl(logoEquipaUrl(name,escalao));
      const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
      return url?`<span class="crest"><img src="${escHtml(url)}" alt="" referrerpolicy="no-referrer" data-img-fallback></span>`
        :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
    const sideStats=(g,eq)=>{const shots=(g.events||[]).filter(e=>!isAnnulledEvent(e)&&e.equipa===eq&&["Golo","Defesa","Fora / Poste"].includes(e.resultado));
      return {shots:shots.length,xgShots:shots.filter(e=>xgOf(e)!=null).length,xg:shots.reduce((n,e)=>n+(xgOf(e)||0),0)};};
    $("gamesList").innerHTML=games.length?`<div class="gamesGrid">${games.map(g=>{
      const [a,b]=scoreOf(g);
      const sA=sideStats(g,"MinhaEquipa"),sB=sideStats(g,"Adversário");
      const estado=g.teste?"TESTE":g.analiseVideo?(g.finished?"Análise de vídeo terminada":"Análise de vídeo por terminar"):isEmptyGame(g)?"Vazio por terminar":g.finished?"Terminado":"Por terminar";
      const estadoCls=g.teste?"stateTest":g.finished?"stateDone":"stateOpen";
      const homeEnt=HandballOrganization.teamEntityFor(g.teamName,g.escalao,{clubId:g.clubId,clubName:g.clubName,teamEntityId:g.teamEntityId,teamEntityName:g.teamEntityName});
      const awayEnt=HandballOrganization.teamEntityFor(g.oppName,g.escalao,{clubId:g.oppClubId,clubName:g.oppClubName,teamEntityId:g.oppTeamEntityId,teamEntityName:g.oppTeamEntityName});
      return `<article class="hm-card gameCard ${g.finished?"gameDone":"gameOpen"}" ${g.finished?`data-action="abrir-jogo" data-id="${escHtml(g.id)}" role="button" tabindex="0" aria-label="Abrir ${escHtml(homeEnt.teamEntityName)} ${a}–${b} ${escHtml(awayEnt.teamEntityName)}"`:''}>
        <div class="gameMeta"><span>${escHtml(g.date)}</span>${g.jornada?`<span>${escHtml(g.jornada)}</span>`:""}<span>${escHtml(g.countryName||"Portugal")} · ${escHtml(g.season||"")}</span><span>${escHtml(homeEnt.clubName)} · ${escHtml(awayEnt.clubName)}</span><span>escalão ${escHtml(normalizeEscalao(g.escalao))}</span><span>${escHtml(g.competitionName||g.competition||"")}${g.phaseLabel?" · "+escHtml(g.phaseLabel):""}</span>
        <span class="statePill ${estadoCls}">${estado}</span></div>
        <div class="matchup">
          <div class="matchTeam ${a>b?"winner":""}">${crest(g.teamName,g.escalao)}<b>${escHtml(homeEnt.teamEntityName)}</b></div>
          <div class="scoreBig"><span class="scoreHome">${a}</span><span class="scoreDash">–</span><span class="scoreAway">${b}</span></div>
          <div class="matchTeam ${b>a?"winner":""}">${crest(g.oppName,g.escalao)}<b>${escHtml(awayEnt.teamEntityName)}</b></div>
        </div>
        <div class="gameXg"><span>xG total</span><b>${sA.xg.toFixed(2).replace(".",",")} <small>(n=${sA.xgShots})</small></b>
        <span class="xgVs">·</span><b>${sB.xg.toFixed(2).replace(".",",")} <small>(n=${sB.xgShots} com xG)</small></b></div>
        ${vsBarHtml("Remates",sA.shots,sB.shots)}${vsBarHtml("xG",Math.round(sA.xg*100)/100,Math.round(sB.xg*100)/100)}
        <div class="gameFoot"><span>${g.events.length} eventos</span><span>${g.finished?"Toca para abrir →":"Retoma para continuar"}</span></div>
        ${g.finished&&!g.teste?`<button class="hm-btn hm-btn-primary" data-action="abrir-jogo-video" data-id="${escHtml(g.id)}">${ctx.store.posjogo?.games?.[g.id]?.videoUrl?"Analisar vídeo":"Ligar vídeo"}</button>`:""}
        ${g.analiseVideo?`<button class="hm-btn hm-btn-primary" data-open-analise="${escHtml(g.id)}">${g.finished?"Consultar análise de vídeo":"Continuar análise de vídeo"}</button>`
          :g.finished?"":`<button class="hm-btn hm-btn-primary" data-resume-game="${escHtml(g.id)}">Retomar Ao vivo</button>`}
        ${isEmptyGame(g)?`<button class="hm-btn" data-delete-empty-game="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button>`:""}
        ${g.teste&&!isEmptyGame(g)?`<button class="hm-btn" data-delete-test="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo teste</button>`:""}
      </article>`;
    }).join("")}</div>`:q?'<p class="emptyState">Sem jogos para esta pesquisa em todos os países/épocas/escalões/competições/fases.</p>':'<p class="emptyState">Sem jogos nestes filtros.</p>';
    document.querySelectorAll("[data-open-game]").forEach(btn=>btn.onclick=()=>{ctx.selectedGameId=btn.dataset.openGame;drawDetail();});
    document.querySelectorAll("[data-open-analise]").forEach(btn=>btn.onclick=()=>{
      ctx._avOpenId=btn.dataset.openAnalise; setTab("analise-video");});
    document.querySelectorAll("[data-resume-game]").forEach(btn=>btn.onclick=()=>{
      const resumeGame=ctx.store.games.find(g=>g.id===btn.dataset.resumeGame);
      if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="principal"&&!(resumeGame&&resumeGame.teste)){
        mostrarMensagem("Mac Principal não retoma registo real ao vivo. Retoma no iPad Ao vivo/consulta; aqui geres, analisas, produzes pós-jogo e retomas TESTE local.");return;}
      ctx.game=ctx.store.games.find(g=>g.id===btn.dataset.resumeGame);
      ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED,store=>{
        store.current=ctx.game.id;store.activeGameId=ctx.game.id;
      },{snapshotKeys:["current","activeGameId"]});
      save(); setTab("live"); render();
    });
    document.querySelectorAll("[data-delete-empty-game]").forEach(btn=>btn.onclick=async ev=>{
      ev.stopPropagation();
      if(await deleteEmptyGame(btn.dataset.deleteEmptyGame))draw();});
    document.querySelectorAll("[data-delete-test]").forEach(btn=>btn.onclick=async ev=>{
      ev.stopPropagation();
      const tg=ctx.store.games.find(x=>x.id===btn.dataset.deleteTest);
      if(!tg||!tg.teste)return;
      if(!await confirmarNaApp("Apagar este jogo TESTE e os "+tg.events.length+" eventos de teste?"))return;
      if(!await confirmarNaApp("Confirmas apagar definitivamente o jogo TESTE? Fica marcado como apagado para não voltar na sincronização."))return;
      deleteGameWithTombstone(tg.id);draw();});
    drawDetail();
  };
  const drawDetail=()=>{
    const g=ctx.store.games.find(x=>x.id===ctx.selectedGameId);
    if(!g){$("gameDetail").innerHTML="";return;}
    const agg=aggregateEvents([g],{allowAnaliseVideo:true});
    const rows=Object.values(agg.teams).map(t=>`<tr><td>${escHtml(t.name)}</td><td>${Number.isFinite(t.goals)?t.goals:0}</td><td>${Number.isFinite(t.shots)?t.shots:0}</td>
      <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${fmtPt(t.xg)} (n=${Number.isFinite(t.xgShots)?t.xgShots:0} com xG)</td>
      <td>${t.perdas+t.roubos}</td><td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
    const players=Object.values(agg.players).sort(compareRatingRows).map(p=>
      `<tr><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(p.cipa)}" data-escalao="${escHtml(normalizeEscalao(g.escalao))}">${fotoHtml(p.cipa,p.name,false,normalizeEscalao(g.escalao))}${escHtml(p.team)} · ${p.numero} ${escHtml(p.name)}</span></td><td>${p.goals}</td><td>${p.shots}</td>
       <td>${p.xg.toFixed(2).replace(".",",")} (n=${p.xgShots} com xG)</td><td>${p.perdas}</td><td>${p.pts.toFixed(1).replace(".",",")}</td></tr>`).join("");
    const timeline=g.events.map(e=>`<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${
      escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(resultLabel(e.resultado))}</b>${
      e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}</span></div>`).join("");
    $("gameDetail").innerHTML=`<h3>${escHtml(g.teamName)} ${scoreOf(g)[0]}–${scoreOf(g)[1]} ${escHtml(g.oppName)}</h3>
      <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div>
      ${possessionHtml(g)}
    <h3>Jogadoras</h3>
    <div class="row" style="margin:8px 0">
      <button class="hm-btn hm-tab hm-btn-primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button class="hm-btn hm-tab" data-player-tab="${escHtml(g.teamName)}" style="flex:1;padding:12px">${escHtml(g.teamName)}</button>
      <button class="hm-btn hm-tab" data-player-tab="${escHtml(g.oppName)}" style="flex:1;padding:12px">${escHtml(g.oppName)}</button>
    </div>
    <div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Pontos/jogo</th></tr>${players}</table></div>
      <h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}`;
  };
  ["gamesCountry","gamesSeason","gamesGenero","gamesEscalao","gamesCompetition","gamesPhase"].forEach(id=>$(id).onchange=draw);
  $("gamesSearch").oninput=draw;
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-jogos"),preserved);
  draw();
}
export function renderTeamsTab(){
  const panel=$("panel-equipas");
  const draw=()=>{
    HandballOrganization.applyOrganization(ctx.store);
    if(!$("teamSeason"))panel.innerHTML=`<h2>Clubes</h2>${filterHtml("team")}`;
    const f=filterValues("team"); const games=filteredGames("team",true); const agg=aggregateEvents(games);
    const fapBlocks=Object.entries(ctx.store.fap?.escaloes||{})
      .map(([key,esc])=>({key,esc,escalao:normalizeEscalao(esc.label||esc.escalao,key),
        season:officialCollectionSeason(ctx.store.fap,esc)}))
      .filter(x=>matchesEscalaoGenero(x.escalao,"feminino",f)&&
        (!f.season||!x.season||x.season===f.season));
    const entities=[], org=ctx.store.organizacao||{};
    const ensure=(name,season,escalao,extra={})=>{
      const clean=String(name||"").trim(); if(!clean)return null;
      const epoca=season||f.season||"";
      const esc=normalizeEscalao(escalao||f.escalao||"Escalão desconhecido");
      const ent=HandballOrganization.teamEntityFor(clean,esc,extra);
      const cand={name:clean,season:epoca,escalaoBase:ent.escalaoBase,
        genero:ent.genero,variant:ent.variant,
        countryId:extra.countryId||ent.countryId||"pais:pt",
        teamEntityId:extra.teamEntityId||ent.teamEntityId,cipas:extra.cipas||[]};
      const tombTarget=HandballOrganization.organizationTombstoneTarget(
        org.deleted,entities,{...cand,clubId:extra.clubId||ent.clubId,
          clubName:extra.clubName||ent.clubName,clubKey:ent.clubKey,
          escalao:esc},org.manual,target=>{
          if(clean!==target.name&&!target.aliases.includes(clean))
            target.aliases.push(clean);
          target.cipas=[...new Set([...(target.cipas||[]),
            ...(extra.cipas||[])].map(String))];});
      if(tombTarget!==undefined)return tombTarget;
      const found=HandballIdentity.resolveTeamCandidate(entities,cand);
      let e=found.row;
      if(!e){e={name:clean,season:epoca,aliases:[...(extra.aliases||[])],cipas:[],
          ambiguous:found.ambiguous,agg:null,created:false,fap:null,
          classificacao:null,clubId:extra.clubId||ent.clubId,
          clubName:extra.clubName||ent.clubName,variant:ent.variant,
          teamEntityId:cand.teamEntityId,
          teamEntityName:extra.teamEntityName||ent.teamEntityName,
          escalao:esc,escalaoBase:ent.escalaoBase,genero:ent.genero,
          countryId:cand.countryId,
          countryName:extra.countryName||ent.countryName||"Portugal"};
        entities.push(e);}
      if(!e.season&&epoca)e.season=epoca;
      if(clean!==e.name&&!e.aliases.includes(clean))e.aliases.push(clean);
      e.cipas=[...new Set([...(e.cipas||[]),...(extra.cipas||[])].map(String))];
      return e;
    };
    (org.teams||[]).filter(t=>matchesEscalaoGenero(t.escalao,t.genero,f)&&
      (!f.country||t.countryId===f.country))
      .forEach(t=>(f.season?[f.season]:(t.seasons?.length?t.seasons:[""]))
        .filter(season=>!f.season||!t.seasons?.length||t.seasons.includes(season))
        .forEach(season=>{const e=ensure(t.clubName||t.name,season,t.escalao,
          {...t,teamEntityId:t.id,cipas:(org.memberships||[])
            .filter(m=>m.teamEntityId===t.id&&(!season||m.season===season))
            .map(m=>m.cipa)});if(e)e.created=true;}));
    Object.values(agg.teams).forEach(t=>{
      const e=ensure(t.name,t.season||f.season,t.escalao,{...t,cipas:Object.values(agg.players)
        .filter(p=>p.teamEntityId===t.teamEntityId).map(p=>p.cipa).filter(Boolean)}); if(!e)return;
      if(!e.agg)e.agg=JSON.parse(JSON.stringify({...t,name:e.name}));
      else{
        const merge=(dst,src)=>{for(const [k,v] of Object.entries(src||{})){
          if(typeof v==="number")dst[k]=(dst[k]||0)+v;
          else if(v&&typeof v==="object"&&!Array.isArray(v)){dst[k]=dst[k]||{};merge(dst[k],v);}}};
        merge(e.agg,t);e.agg.name=e.name;
      }
      e.agg.perdasSemRemate=(e.agg.perdas||0)+(e.agg.roubos||0);
      e.agg.xgPerShot=e.agg.xgShots?e.agg.xg/e.agg.xgShots:null;
      e.agg.xgAgainstPerShot=e.agg.xgShotsAgainst?e.agg.xgAgainst/e.agg.xgShotsAgainst:null;
    });
    (ctx.store.equipas||[]).filter(t=>matchesEscalaoGenero(t.escalao,t.genero,f)&&
      (!f.season||!t.season||t.season===f.season))
      .forEach(t=>{const e=ensure(t.name,t.season||f.season,t.escalao,t);if(e)e.created=true;});
    Object.values(ctx.store.atletas||{}).forEach(a=>{
      if((ctx.store.deletedAtletas||{})[a.cipa])return;
      (a.inscricoes||[]).filter(i=>matchesEscalaoGenero(i.escalao,i.genero,f)&&
        (!f.season||i.epoca===f.season))
        .forEach(i=>ensure(i.equipa,i.epoca,i.escalao,{...i,cipas:a.cipa?[a.cipa]:[]}));
    });
    fapBlocks.forEach(({esc:fapEsc,escalao:fapEscalao,season:fapSeason})=>{
      (fapEsc.equipas||[]).forEach(ft=>{
        const e=ensure(ft.nome,fapSeason||f.season,fapEscalao,
          {countryId:fapEsc.countryId,countryName:fapEsc.countryName||fapEsc.pais,
           cipas:(ft.plantel||[]).map(p=>p.cipa).filter(Boolean)}); if(!e)return;
        e.fap=ft;e.fapCompetition=fapEsc.competicao||"";
      });
      (fapEsc.classificacao||[]).forEach(c=>{
        const e=ensure(c.equipa||c.nome,fapSeason||f.season,fapEscalao);
        if(e)e.classificacao=c;
      });
    });
    const trainedIds=new Set(HandballGestao.myTeamIdsForSeason(
      ctx.store.gestao,f.season||""));
    entities.forEach(e=>e.trained=trainedIds.has(e.teamEntityId));
    entities.sort((a,b)=>{
      const am=a.trained?0:HandballIdentity.sameTeamIdentity(a.name,ctx.store.minhaEquipa||"")?1:2;
      const bm=b.trained?0:HandballIdentity.sameTeamIdentity(b.name,ctx.store.minhaEquipa||"")?1:2;
      return am-bm||a.clubName.localeCompare(b.clubName,"pt")||
        a.escalao.localeCompare(b.escalao,"pt")||a.name.localeCompare(b.name,"pt");
    });
    const crest=e=>{const url=safeImageUrl((e.fap&&e.fap.logoUrl)||logoEquipaUrl(e.name,e.escalao));
      const ini=String(e.name||"?").normalize("NFD").replace(/[\u0300-\u036f]/g,"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
      return url?`<span class="crest"><img src="${escHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-img-fallback></span>`
        :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
    const cardRows=entities.filter(e=>!f.club||e.clubId===f.club).map(e=>{
      const official=e.fap&&e.fap.nome;
      const obtained=e.agg?`${Number.isFinite(e.agg.games)?e.agg.games:0} jogo(s) registado(s) · ${e.agg.goals} golos · ${e.agg.shots} remates · xG total ${fmtPt(e.agg.xg)} (n=${e.agg.xgShots})`
        :(e.created?"Equipa criada, ainda sem jogos registados.":"Sem jogos registados na app.");
      const clas=e.classificacao;
      const participations=HandballOrganization.participationsForTeam(
        ctx.store.organizacao,e.teamEntityId)
        .filter(row=>(!f.country||row.countryId===f.country)&&
          (!f.season||row.season===f.season)&&
          (!f.competition||row.competitionId===f.competition)&&
          (!f.phase||row.phaseId===f.phase||f.phase==="eliminatoria:"+row.phaseLabel));
      if((f.competition||f.phase)&&!participations.length)return null;
      const participationHtml=participations.length?`<p class="teamIdentityBadges">${
        participations.map(row=>`<span>${escHtml(row.countryName)} · ${escHtml(row.season)} · ${escHtml(row.competitionName)}${row.phaseLabel?" · "+escHtml(row.phaseLabel):""}</span>`).join("")}</p>`:"";
      const fapInfo=e.fap||clas?`${escHtml(e.fapCompetition||"Dados oficiais FAP")}${clas?` · ${escHtml(clas.posicao)}.º · ${escHtml(clas.pontos)} pts · ${escHtml(clas.jogos??"")} jogos · ${escHtml(clas.golosMarcados??"")}-${escHtml(clas.golosSofridos??"")}`:""}`
        :"Sem correspondência FAP nesta época/escalão.";
      return {clubId:e.clubId,clubName:e.clubName,html:`<article class="hm-card dashCard clubTeamCard" data-team-identity="${escHtml(e.teamEntityId)}" data-club-identity="${escHtml(e.clubId)}" data-action="perfil-equipa" data-team="${escHtml(e.name)}" data-season="${escHtml(e.season||f.season||"")}" data-escalao="${escHtml(e.escalao)}" data-competition="${escHtml(f.competition||"")}" role="button" tabindex="0" aria-label="Abrir ${escHtml(e.teamEntityName)}: acumuladas colectivas e plantel" title="Abrir ${escHtml(e.teamEntityName)}"><h3><span class="teamNameStatic">${crest(e)} ${escHtml(e.teamEntityName)}<span>Acumuladas e plantel ›</span></span></h3>
        <p class="teamClubLine">${escHtml(participations[0]?.countryName||e.countryName||"Portugal")} · ${escHtml(e.clubName)} · ${escHtml(e.escalaoBase||escalaoBase(e.escalao))} · ${escHtml(generoLabel(e.genero,e.escalao))}${e.season?" · "+escHtml(e.season):""}</p>
        ${participationHtml}
        ${official&&official!==e.name?`<span class="teamOfficialName">Nome oficial FAP: ${escHtml(official)}</span>`:""}
        <p class="teamIdentityBadges">${e.trained?'<span>As minhas equipas</span>':""}${e.agg||e.created?'<span>Dados obtidos</span>':""}${e.fap||clas?'<span>Dados FAP</span>':""}${e.ambiguous?'<span>Identidade ambígua · rever na Base de dados</span>':""}</p>
        <section class="teamSourceSection"><h4>Dados obtidos</h4><p>${escHtml(obtained)}</p></section>
        <section class="teamSourceSection"><h4>Dados FAP</h4><p>${fapInfo}</p></section></article>`};    }).filter(Boolean);
    const cards=cardRows.length?`<div class="teamCards">${cardRows.map(r=>r.html).join("")}</div>`:"";
    panel.innerHTML=`<div class="pageHead"><span class="screenEyebrow">Clubes</span><h2>Clubes</h2>
      <p class="row"><button type="button" class="hm-btn" data-action="base-dados" data-type="teams">Gerir equipas/clubes na Base de dados</button></p></div>${filterHtml("team",f,entities.map(e=>({id:e.clubId,name:e.clubName})))}
      ${cards||'<p class="hint">Sem equipas neste filtro.</p>'}`;
    ["teamCountry","teamSeason","teamClub","teamGenero","teamEscalao","teamCompetition","teamPhase"].forEach(id=>{const el=$(id);if(el)el.onchange=draw;});
  };
  draw();
}
export function renderPlayersTab(){
  const preserved=captureFormState($("panel-jogadoras"));
  $("panel-jogadoras").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Atletas</span>
    <h2>Atletas</h2>
    <div class="heroStats"><div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas com CIPA</span></div>
    <div class="heroStat"><b>${ctx.store.games.filter(g=>g.finished&&!g.teste&&!g.analiseVideo).length}</b><span>jogos terminados</span></div></div></div>
    <p class="row"><button type="button" class="hm-btn" data-action="base-dados" data-type="athletes">Gerir atletas na Base de dados</button></p>
    ${filterHtml("players")}<div id="playersAgg"></div></section>`;
  const draw=()=>{
    const games=filteredGames("players",true);
    const agg=aggregateEvents(games);
    const rows=Object.values(agg.players).sort(compareRatingRows).map(p=>
      `<tr><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(p.cipa)}" data-team="${escHtml(p.team)}" data-season="${escHtml(filterValues('players').season)}" data-escalao="${escHtml(filterValues('players').escalao)}">${fotoHtml(p.cipa,p.name,false,filterValues('players').escalao)}${escHtml(p.team)} · ${p.numero} ${escHtml(p.name)}</span></td><td>${p.games.size}</td><td>${p.goals}</td>
       <td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
       <td>${escHtml(HandballIdentity.positionLabel(p.cipa&&ctx.store.atletas[p.cipa]))}</td>
       <td>${p.xgShots?(p.xg/p.xgShots).toFixed(3).replace(".",","):"—"}</td><td>${p.perdas}</td><td>${p.faltas}</td>
       <td>${p.sete}</td><td>${p.excl}</td><td>${ratingHtml(p.rating,p.ratingKnown)}</td>
       <td>${Math.floor(p.minutes||0)}'</td><td>${p.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${p.deltaPer60==null?"—":p.deltaPer60.toFixed(1).replace(".",",")}</td><td>${p.confidencePct}% ${escHtml(p.confidenceLabel)}</td></tr>`).join("");
    const grs=Object.values(agg.goalkeepers).sort(compareGoalkeeperRows).map(gr=>
      `<tr><td>${escHtml(gr.team)} · ${escHtml(gr.name)}</td><td>${gr.saves}</td><td>${gr.conceded}</td>
       <td>${gr.faced?Math.round(100*gr.saves/gr.faced)+"%":"—"}</td>
       <td>${gr.pontosGR==null?"—":gr.pontosGR.toFixed(1).replace(".",",")}</td><td>${ratingHtml(gr.rating,gr.ratingKnown)}</td><td>${Math.floor(gr.minutes||0)}'</td><td>${gr.confidencePct}% ${escHtml(gr.confidenceLabel)}</td></tr>`).join("");
    const plist=Object.values(agg.players).sort(compareRatingRows);
    const teams=[...new Set(plist.flatMap(pl=>pl.teams&&pl.teams.length?pl.teams:[pl.team]))].sort();
    const teamOpts=sel=>teams.map(t=>`<option value="${escHtml(t)}" ${t===sel?"selected":""}>${escHtml(t)}</option>`).join("");
    const opts=(sel,team)=>plist.filter(pl=>!team||(pl.teams||[pl.team]).includes(team)).map(pl=>`<option value="${escHtml(pl.key)}" ${pl.key===sel?"selected":""}>${pl.numero} ${escHtml(pl.name)}${pl.season?" · "+escHtml(pl.season):""}</option>`).join("");
    $("playersAgg").innerHTML=games.length?`<h3>Comparar atletas</h3>
      <div class="row"><select id="cmpTeamA" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[0]&&plist[0].team)}</select>
      <select id="cmpTeamB" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[1]&&plist[1].team)}</select></div>
      <div class="row"><select id="cmpA" style="flex:1;font-size:16px;padding:12px">${opts(plist[0]&&plist[0].key,plist[0]&&plist[0].team)}</select>
      <select id="cmpB" style="flex:1;font-size:16px;padding:12px">${opts(plist[1]&&plist[1].key,plist[1]&&plist[1].team)}</select></div>
      <div id="cmpResult"></div>
      <p class="sectionLead">${games.length} jogo(s) neste recorte</p>
      <details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table><tr><th>Jogadora</th><th>J</th><th>G</th><th>Rem.</th><th>Efic.</th><th>Posição</th>
      <th>xG/rem.</th><th>Perd.</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Rating ajustado</th><th>Min.</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th></tr>${rows}</table></div></details>
      ${grs?`<details class="detailBox"><summary>Guarda-redes — tabela completa</summary><div class="tableWrap"><table><tr><th>GR</th><th>Defesas</th><th>Sofridos</th><th>Efic.</th><th>Pontos GR</th><th>Rating GR</th><th>Min.</th><th>Confiança</th></tr>${grs}</table></div></details>`:""}`
      :'<p class="emptyState">Sem jogos terminados nestes filtros.</p>';
    return agg;
  };
  const bindCompare=agg=>{
    const cmpDraw=()=>{
      const A=agg.players[$("cmpA")&&$("cmpA").value],B=agg.players[$("cmpB")&&$("cmpB").value];
      if(!A||!B||!$("cmpResult"))return;
      const escCmp=filterValues("players").escalao;
      const pos=pl=>HandballIdentity.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa]);
      $("cmpResult").innerHTML=`<div class="row" style="align-items:center;margin:10px 0">
        <div style="flex:1;text-align:center">${fotoHtml(A.cipa,A.name,false,escCmp)}<b>${escHtml(A.name)}</b><br><span class="hint">${escHtml(pos(A))} · ${escHtml(A.season||"")} · ${escHtml(A.escalao||"")}</span><br>${ratingHtml(A.rating,A.ratingKnown)}</div>
        <b>VS</b>
        <div style="flex:1;text-align:center">${fotoHtml(B.cipa,B.name,false,escCmp)}<b>${escHtml(B.name)}</b><br><span class="hint">${escHtml(pos(B))} · ${escHtml(B.season||"")} · ${escHtml(B.escalao||"")}</span><br>${ratingHtml(B.rating,B.ratingKnown)}</div></div>`
        +vsBarHtml("Golos",A.goals,B.goals)+vsBarHtml("Remates",A.shots,B.shots)
        +vsBarHtml("xG",Math.round(A.xg*100)/100,Math.round(B.xg*100)/100)
        +vsBarHtml("Perdas sem remate",A.perdas,B.perdas)+vsBarHtml("Faltas sofridas",A.faltas,B.faltas)
        +vsBarHtml("7m ganhos",A.sete,B.sete);
    };
    if(!$("cmpA"))return;
    const refill=(teamId,selId)=>{const team=$(teamId).value;
      $(selId).innerHTML=Object.values(agg.players).filter(pl=>(pl.teams||[pl.team]).includes(team))
        .sort(compareRatingRows)
        .map(pl=>`<option value="${escHtml(pl.key)}">${pl.numero} ${escHtml(pl.name)}${pl.season?" · "+escHtml(pl.season):""}</option>`).join("");};
    $("cmpTeamA").onchange=()=>{refill("cmpTeamA","cmpA");cmpDraw();};
    $("cmpTeamB").onchange=()=>{refill("cmpTeamB","cmpB");cmpDraw();};
    $("cmpA").onchange=cmpDraw;$("cmpB").onchange=cmpDraw;cmpDraw();
  };
  const drawAndBind=()=>{const agg=draw();bindCompare(agg);};
  ["playersCountry","playersSeason","playersGenero","playersEscalao","playersCompetition","playersPhase"].forEach(id=>$(id).onchange=drawAndBind);
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-jogadoras"),preserved);
  drawAndBind();
}

export const api = registerModule("08f-consulta-jogos-equipas.mjs", { renderGamesTab, renderTeamsTab, renderPlayersTab, showLazyError, showRenderError }, "equipas");
