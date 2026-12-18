// handball_muse modulo 08b-consulta-abas.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule, ensureLazy, normalizeEscalao, fapKeyForEscalao, captureFormState, restoreFormState } from "./contexto.mjs?v=v8.27.0";
import { escHtml, safeHttpUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.27.0";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.27.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.27.0";
const possessionHtml = HandballPossessions.html;
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const TABS = ctx.TABS;
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const deleteEmptyGame = (...args) => callModule("deleteEmptyGame", ...args);
const deleteGameWithTombstone = (...args) => callModule("deleteGameWithTombstone", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const fapEscalaoHtml = (...args) => tryCallModule("fapEscalaoHtml", "", ...args);
const fapHistoricoHtml = (...args) => tryCallModule("fapHistoricoHtml", "", ...args);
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
  const key = fapKeyForEscalao(esc);
  const escFap = key && ctx.store && ctx.store.fap && ctx.store.fap.escaloes
    ? ctx.store.fap.escaloes[key] : null;
  const match = escFap ? HandballIdentity.matchTeamIdentity(name, escFap.equipas || []).match : null;
  if (match && match.logoUrl) return match.logoUrl;
  const created = (ctx.store && ctx.store.equipas || []).find(t =>
    normalizeEscalao(t.escalao) === esc && HandballIdentity.sameTeamIdentity(t.name, name) &&
    (t.logoUrl || t.logo));
  return created ? (created.logoUrl || created.logo) : null;
};
function showLazyError(tab, err, retry) {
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
    btn.type = "button"; btn.textContent = "Tentar outra vez";
    btn.onclick = () => { status.hidden = true; retry(); };
    status.append(span, btn);
  }
  if (panel && !panel.innerHTML.trim()) {
    panel.hidden = false;
    panel.innerHTML = `<section class="card"><p class="sectionLead">Erro a carregar</p>
      <p class="sectionQuestion">${escHtml(msg)}</p>
      <p class="row"><button class="primary" data-lazy-retry style="flex:1;padding:14px">Tentar outra vez</button></p></section>`;
    const b = panel.querySelector("[data-lazy-retry]");
    if (b) b.onclick = () => retry();
  }
  if (typeof mostrarMensagem === "function") mostrarMensagem(msg);
}
// handball_muse modulo 08b-consulta-abas.js - Jogos, equipas, Mais e bloqueio de abas.
function renderGamesTab(){
  const preserved=captureFormState($("panel-jogos"));
  $("panel-jogos").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Jogos</span>
    <h2>Que jogo queres rever?</h2><p>Resultado grande primeiro. Filtra só se precisares.</p>
    <div class="heroStats"><div class="heroStat"><b>${ctx.store.games.filter(g=>!g.teste).length}</b><span>jogos na base</span></div>
    <div class="heroStat"><b>${ctx.store.games.filter(g=>g.finished&&!g.teste).length}</b><span>terminados</span></div>
    <div class="heroStat"><b>${ctx.store.games.reduce((n,g)=>n+g.events.length,0)}</b><span>eventos</span></div></div></div>
    <details class="detailBox"><summary>Estado da base</summary><p class="hint">Consulta da base sincronizada da Drive. Última sincronização: ${ctx.driveConfig.lastSync||"ainda não confirmada"}${ctx.store.pendingDriveSync?" · alterações por enviar":""}.</p></details>
    <div id="emptyGamesWarning"></div>
    ${filterHtml("games")}
    <div class="filters"><input id="gamesSearch" type="search" placeholder="Pesquisar por equipa, jornada ou data (ex.: J07, 2026-12)" style="flex:1;font-size:16px;padding:12px"></div>
    <div id="gamesSearchNotice"></div><div id="gamesList"></div><div id="gameDetail"></div></section>`;
  const draw=()=>{
    const vazios=emptyUnfinishedGames();
    $("emptyGamesWarning").innerHTML=vazios.length?`<div style="border:2px solid #b45309;border-radius:12px;padding:12px"><b>⚠ ${vazios.length} jogo(s) vazio(s) por terminar neste aparelho (0 eventos).</b><br>
    Ficam sempre visíveis aqui, mesmo fora dos filtros. Não bloqueiam sincronização se já houver jogos reais; ficam fora da base/fragmentos. Apaga cada casca aqui:
    ${vazios.map(g=>`<p class="row"><span style="flex:1">${escHtml(g.date||"")} · ${escHtml(g.escalao||"")} · ${escHtml(g.teamName||"A minha equipa")} x ${escHtml(g.oppName||"Adversário")}</span><button data-delete-empty-warning="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button></p>`).join("")}</div>`:"";
    document.querySelectorAll("[data-delete-empty-warning]").forEach(btn=>btn.onclick=async ev=>{
      ev.stopPropagation(); if(await deleteEmptyGame(btn.dataset.deleteEmptyWarning))draw();});
    const q=semAcentos(($("gamesSearch")&&$("gamesSearch").value)||"").toLowerCase().trim();
    const matchesQ=g=>!q||semAcentos([g.teamName,g.oppName,g.jornada,g.date,g.name,g.competition,normalizeEscalao(g.escalao),g.season].join(" ")).toLowerCase().includes(q);
    // Pesquisa atravessa epoca/escalao/campeonato: um jogo fora dos filtros
    // nunca fica escondido em silencio. O aviso diz que os filtros estao
    // ignorados enquanto houver texto de pesquisa.
    const filtered=q
      ? [...ctx.store.games].filter(matchesQ).sort((a,b)=>String(b.date).localeCompare(String(a.date)))
      : filteredGames("games",false);
    const notice=$("gamesSearchNotice");
    if(notice)notice.innerHTML=q
      ? `<p class="hint" role="status">Pesquisa em <b>todas as épocas, escalões e campeonatos</b> (${filtered.length} resultado(s)); os filtros acima estão ignorados enquanto pesquisares. Apaga a pesquisa para voltar aos filtros.</p>`
      : "";
    const games=[...vazios,...filtered.filter(g=>!vazios.some(v=>v.id===g.id))];
    const crest=(name,escalao)=>{const url=safeHttpUrl(logoEquipaUrl(name,escalao));
      const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
      return url?`<span class="crest"><img src="${escHtml(url)}" alt="" referrerpolicy="no-referrer" data-img-fallback></span>`
        :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
    const sideStats=(g,eq)=>{const shots=(g.events||[]).filter(e=>e.equipa===eq&&["Golo","Defesa","Fora / Poste"].includes(e.resultado));
      return {shots:shots.length,xg:shots.reduce((n,e)=>n+(xgOf(e)||0),0)};};
    $("gamesList").innerHTML=games.length?`<div class="gamesGrid">${games.map(g=>{
      const [a,b]=scoreOf(g);
      const sA=sideStats(g,"MinhaEquipa"),sB=sideStats(g,"Adversário");
      const estado=g.teste?"TESTE":isEmptyGame(g)?"Vazio por terminar":g.finished?"Terminado":"Por terminar";
      const estadoCls=g.teste?"stateTest":g.finished?"stateDone":"stateOpen";
      return `<article class="gameCard ${g.finished?"gameDone":"gameOpen"}" ${g.finished?`data-action="abrir-jogo" data-id="${escHtml(g.id)}" role="button" tabindex="0" aria-label="Abrir ${escHtml(g.teamName)} ${a}–${b} ${escHtml(g.oppName)}"`:''}>
        <div class="gameMeta"><span>${escHtml(g.date)}</span>${g.jornada?`<span>${escHtml(g.jornada)}</span>`:""}<span>${escHtml(normalizeEscalao(g.escalao))}</span>
        <span class="statePill ${estadoCls}">${estado}</span></div>
        <div class="matchup">
          <div class="matchTeam ${a>b?"winner":""}">${crest(g.teamName,g.escalao)}<b>${escHtml(g.teamName)}</b></div>
          <div class="scoreBig"><span class="scoreHome">${a}</span><span class="scoreDash">–</span><span class="scoreAway">${b}</span></div>
          <div class="matchTeam ${b>a?"winner":""}">${crest(g.oppName,g.escalao)}<b>${escHtml(g.oppName)}</b></div>
        </div>
        <div class="gameXg"><span>xG total</span><b>${sA.xg.toFixed(2).replace(".",",")} <small>(n=${sA.shots})</small></b>
        <span class="xgVs">·</span><b>${sB.xg.toFixed(2).replace(".",",")} <small>(n=${sB.shots})</small></b></div>
        ${vsBarHtml("Remates",sA.shots,sB.shots)}${vsBarHtml("xG",Math.round(sA.xg*100)/100,Math.round(sB.xg*100)/100)}
        <div class="gameFoot"><span>${g.events.length} eventos</span><span>${g.finished?"Toca para abrir →":"Retoma para continuar"}</span></div>
        ${g.finished?"":`<button class="primary" data-resume-game="${escHtml(g.id)}">Retomar Ao vivo</button>`}
        ${isEmptyGame(g)?`<button data-delete-empty-game="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button>`:""}
        ${g.teste&&!isEmptyGame(g)?`<button data-delete-test="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo teste</button>`:""}
      </article>`;
    }).join("")}</div>`:q?'<p class="emptyState">Sem jogos para esta pesquisa em todas as épocas/escalões.</p>':'<p class="emptyState">Sem jogos nestes filtros.</p>';
    document.querySelectorAll("[data-open-game]").forEach(btn=>btn.onclick=()=>{ctx.selectedGameId=btn.dataset.openGame;drawDetail();});
    document.querySelectorAll("[data-resume-game]").forEach(btn=>btn.onclick=()=>{
      ctx.game=ctx.store.games.find(g=>g.id===btn.dataset.resumeGame); ctx.store.current=ctx.game.id;
      ctx.store.activeGameId=ctx.game.id; save(); setTab("live"); render();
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
    const agg=aggregateEvents([g]);
    const rows=Object.values(agg.teams).map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td>
      <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td>
      <td>${t.perdas+t.roubos}</td><td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
    const players=Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(p=>
      `<tr><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(p.cipa)}" data-escalao="${escHtml(normalizeEscalao(g.escalao))}">${fotoHtml(p.cipa,p.name,false,normalizeEscalao(g.escalao))}${escHtml(p.team)} · ${p.numero} ${escHtml(p.name)}</span></td><td>${p.goals}</td><td>${p.shots}</td>
       <td>${p.xg.toFixed(2)} (n=${p.shots})</td><td>${p.perdas}</td><td>${p.pts.toFixed(1)}</td></tr>`).join("");
    const timeline=g.events.map(e=>`<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${
      escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>${
      e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}</span></div>`).join("");
    $("gameDetail").innerHTML=`<h3>${escHtml(g.teamName)} ${scoreOf(g)[0]}–${scoreOf(g)[1]} ${escHtml(g.oppName)}</h3>
      <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div>
      ${possessionHtml(g)}
    <h3>Jogadoras</h3>
    <div class="row" style="margin:8px 0">
      <button class="primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button data-player-tab="${escHtml(g.teamName)}" style="flex:1;padding:12px">${escHtml(g.teamName)}</button>
      <button data-player-tab="${escHtml(g.oppName)}" style="flex:1;padding:12px">${escHtml(g.oppName)}</button>
    </div>
    <div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Pontos/jogo</th></tr>${players}</table></div>
      <h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}`;
  };
  ["gamesSeason","gamesEscalao","gamesCompetition"].forEach(id=>$(id).onchange=draw);
  $("gamesSearch").oninput=draw;
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-jogos"),preserved);
  draw();
}
function renderTeamsTab(){
  const preserved=captureFormState($("panel-equipas"));
  $("panel-equipas").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Equipas</span>
    <h2>Quem está mais forte neste recorte?</h2><p>Plantéis com foto e posição primeiro. Tabela completa recolhida.</p>
    <div class="heroStats"><div class="heroStat"><b>${ctx.store.games.filter(g=>g.finished&&!g.teste).length}</b><span>jogos terminados</span></div>
    <div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas na base</span></div></div></div>
    ${filterHtml("teams")}<div id="teamsAgg"></div></section>`;
  const draw=()=>{
    const games=filteredGames("teams",true);
    const agg=aggregateEvents(games);
    const rows=Object.values(agg.teams).sort((a,b)=>b.wins-a.wins||b.goals-a.goals).map(t=>
      `<tr><td class="nomeClicavel" data-action="perfil-equipa" data-team="${escHtml(t.name)}" data-season="${escHtml(filterValues('teams').season)}" data-escalao="${escHtml(filterValues('teams').escalao)}">${escHtml(t.name)}</td><td>${t.games}</td><td>${t.wins}-${t.draws}-${t.losses}</td>
       <td>${t.goals}</td><td>${t.conceded}</td><td>${t.shots}</td>
       <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td>
       <td>${t.perdas+t.roubos}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td>
       <td>${t.games?(t.paceSimples/t.games).toFixed(1):"—"}</td>
       <td>${t.games?(t.paceCompleto/t.games).toFixed(1):"—"}</td></tr>`).join("");
    $("teamsAgg").innerHTML=games.length?`<p class="sectionLead">${games.length} jogo(s) neste recorte</p><p class="sectionQuestion">Sénior e Sub18 separados pelos filtros acima.</p>
      <details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table><tr><th>Equipa</th><th>J</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Rem.</th>
      <th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s./jogo</th><th>PACE c./jogo</th></tr>${rows}</table></div></details>`
      :'<p class="emptyState">Sem jogos terminados nestes filtros.</p>';
    const f=filterValues("teams");
    const byTeam={};
    const teamLabel=name=>Object.keys(byTeam).find(x=>HandballIdentity.sameTeamIdentity(x,name))||name;
    const addRoster=(team,item)=>{
      const label=teamLabel(team);byTeam[label]=byTeam[label]||[];
      const exists=byTeam[label].some(i=>(item.a.cipa&&String(i.a.cipa)===String(item.a.cipa))||
        (Number(i.numero)===Number(item.numero)&&HandballIdentity.athleteNameKey(i.a.nomeCurto)===HandballIdentity.athleteNameKey(item.a.nomeCurto)));
      if(!exists)byTeam[label].push(item);
    };
    Object.values(ctx.store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>{
      if(i.epoca===f.season&&normalizeEscalao(i.escalao)===normalizeEscalao(f.escalao))addRoster(i.equipa,{...i,a});
    }));
    const fapKey=fapKeyForEscalao(f.escalao);
    const fapEsc=fapKey&&ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap.escaloes[fapKey]:null;
    (fapEsc&&fapEsc.equipas||[]).forEach(t=>(t.plantel||[]).forEach(pl=>addRoster(t.nome,
      {equipa:t.nome,epoca:f.season,escalao:f.escalao,numero:pl.numero,
       a:(pl.cipa&&ctx.store.atletas[pl.cipa])||{cipa:pl.cipa||"",nomeCurto:pl.nomeCurto||pl.nome,posicao:pl.posicao||""}})));
    const cards=Object.entries(byTeam).sort().map(([team,list])=>`
      <div class="dashCard"><h3 class="nomeClicavel" data-action="perfil-equipa" data-team="${escHtml(team)}" data-season="${escHtml(f.season)}" data-escalao="${escHtml(f.escalao)}">${team} ›</h3>
      <div class="rosterGrid">${list.sort((x,y)=>x.numero-y.numero).map(i=>`
        <div class="rosterCard" data-action="perfil-jogadora" data-cipa="${escHtml(i.a.cipa)}" data-team="${escHtml(team)}" data-season="${escHtml(f.season)}" data-escalao="${escHtml(f.escalao)}">
        ${fotoHtml(i.a.cipa,i.a.nomeCurto,false,f.escalao)}<b>${i.numero}</b><span>${escHtml(i.a.nomeCurto)}</span><small>${escHtml(HandballIdentity.positionLabel(i.a,ctx.store.posicoesZerozero,i.a.cipa,f.escalao,{nome:i.a.nomeCurto,numero:i.numero,equipa:team}))}</small></div>`).join("")}
      </div></div>`).join("");
    if(cards)$("teamsAgg").innerHTML+=`<h3>Plantéis</h3><div class="teamCards">${cards}</div>`;
    $("teamsAgg").innerHTML+=fapEscalaoHtml(normalizeEscalao(f.escalao))||fapHistoricoHtml("",normalizeEscalao(f.escalao))||
      (ctx.lazyLoaded&&ctx.lazyLoaded.relatorios?"":'<p class="hint">Dados FAP oficiais carregam com a parte de relatórios; plantéis locais já estão visíveis acima.</p>');
  };
  ["teamsSeason","teamsEscalao","teamsCompetition"].forEach(id=>$(id).onchange=draw);
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-equipas"),preserved);
  draw();
}
function renderPlayersTab(){
  const preserved=captureFormState($("panel-jogadoras"));
  $("panel-jogadoras").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Atletas</span>
    <h2>Quem está a render mais?</h2><p>Comparação primeiro. Tabela completa recolhida.</p>
    <div class="heroStats"><div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas com CIPA</span></div>
    <div class="heroStat"><b>${ctx.store.games.filter(g=>g.finished&&!g.teste).length}</b><span>jogos terminados</span></div></div></div>
    ${filterHtml("players")}<div id="playersAgg"></div></section>`;
  const draw=()=>{
    const games=filteredGames("players",true);
    const agg=aggregateEvents(games);
    const rows=Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(p=>
      `<tr><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(p.cipa)}" data-team="${escHtml(p.team)}" data-season="${escHtml(filterValues('players').season)}" data-escalao="${escHtml(filterValues('players').escalao)}">${fotoHtml(p.cipa,p.name,false,filterValues('players').escalao)}${escHtml(p.team)} · ${p.numero} ${escHtml(p.name)}</span></td><td>${p.games.size}</td><td>${p.goals}</td>
       <td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
       <td>${escHtml(HandballIdentity.positionLabel(p.cipa&&ctx.store.atletas[p.cipa],ctx.store.posicoesZerozero,p.cipa,filterValues('players').escalao,{nome:p.name,numero:p.numero,equipa:p.team}))}</td>
       <td>${p.shots?(p.xg/p.shots).toFixed(3):"—"}</td><td>${p.perdas}</td><td>${p.faltas}</td>
       <td>${p.sete}</td><td>${p.excl}</td><td>${ratingHtml(p.pts)}</td>
       <td>${p.events?((p.pts-100)/p.events*10).toFixed(1):"—"}</td></tr>`).join("");
    const grs=Object.values(agg.goalkeepers).sort((a,b)=>b.saves-a.saves).map(gr=>
      `<tr><td>${escHtml(gr.team)} · ${escHtml(gr.name)}</td><td>${gr.saves}</td><td>${gr.faced}</td>
       <td>${gr.faced?Math.round(100*gr.saves/gr.faced)+"%":"—"}</td>
       <td>${(100+10*(gr.xgFaced-gr.conceded)).toFixed(1)}</td></tr>`).join("");
    const plist=Object.values(agg.players).sort((a,b)=>b.pts-a.pts);
    const teams=[...new Set(plist.map(pl=>pl.team))].sort();
    const teamOpts=sel=>teams.map(t=>`<option ${t===sel?"selected":""}>${t}</option>`).join("");
    const opts=(sel,team)=>plist.filter(pl=>!team||pl.team===team).map(pl=>`<option value="${escHtml(pl.cipa)}" ${pl.cipa===sel?"selected":""}>${pl.numero} ${escHtml(pl.name)}</option>`).join("");
    $("playersAgg").innerHTML=games.length?`<h3>Comparar atletas</h3>
      <div class="row"><select id="cmpTeamA" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[0]&&plist[0].team)}</select>
      <select id="cmpTeamB" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[1]&&plist[1].team)}</select></div>
      <div class="row"><select id="cmpA" style="flex:1;font-size:16px;padding:12px">${opts(plist[0]&&plist[0].cipa,plist[0]&&plist[0].team)}</select>
      <select id="cmpB" style="flex:1;font-size:16px;padding:12px">${opts(plist[1]&&plist[1].cipa,plist[1]&&plist[1].team)}</select></div>
      <div id="cmpResult"></div>
      <p class="sectionLead">${games.length} jogo(s) neste recorte</p>
      <details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table><tr><th>Jogadora</th><th>J</th><th>G</th><th>Rem.</th><th>Efic.</th><th>Posição</th>
      <th>xG/rem.</th><th>Perd.</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Pontos/jogo</th><th>/10 ev.</th></tr>${rows}</table></div></details>
      ${grs?`<details class="detailBox"><summary>Guarda-redes — tabela completa</summary><div class="tableWrap"><table><tr><th>GR</th><th>Defesas</th><th>Sofridos</th><th>Efic.</th><th>Pontos GR</th></tr>${grs}</table></div></details>`:""}`
      :'<p class="emptyState">Sem jogos terminados nestes filtros.</p>';
  };
  ["playersSeason","playersEscalao","playersCompetition"].forEach(id=>$(id).onchange=draw);
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-jogadoras"),preserved);
  draw();
  const cmpDraw=()=>{
    const A=agg0.players[$("cmpA")&&$("cmpA").value],B=agg0.players[$("cmpB")&&$("cmpB").value];
    if(!A||!B||!$("cmpResult"))return;
    const escCmp=filterValues("players").escalao;
    const pos=pl=>HandballIdentity.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa],ctx.store.posicoesZerozero,pl.cipa,escCmp,{nome:pl.name,numero:pl.numero,equipa:pl.team});
    $("cmpResult").innerHTML=`<div class="row" style="align-items:center;margin:10px 0">
      <div style="flex:1;text-align:center">${fotoHtml(A.cipa,A.name,false,escCmp)}<b>${escHtml(A.name)}</b><br><span class="hint">${escHtml(pos(A))}</span><br>${ratingHtml(A.pts)}</div>
      <b>VS</b>
      <div style="flex:1;text-align:center">${fotoHtml(B.cipa,B.name,false,escCmp)}<b>${escHtml(B.name)}</b><br><span class="hint">${escHtml(pos(B))}</span><br>${ratingHtml(B.pts)}</div></div>`
      +vsBarHtml("Golos",A.goals,B.goals)+vsBarHtml("Remates",A.shots,B.shots)
      +vsBarHtml("xG",Math.round(A.xg*100)/100,Math.round(B.xg*100)/100)
      +vsBarHtml("Perdas",A.perdas,B.perdas)+vsBarHtml("Faltas sofridas",A.faltas,B.faltas)
      +vsBarHtml("7m ganhos",A.sete,B.sete);
  };
  let agg0=aggregateEvents(filteredGames("players",true));
  if($("cmpA")){
    const refill=(teamId,selId)=>{const team=$(teamId).value;
      $(selId).innerHTML=Object.values(agg0.players).filter(pl=>pl.team===team)
        .sort((a,b)=>b.pts-a.pts).map(pl=>`<option value="${escHtml(pl.cipa)}">${pl.numero} ${escHtml(pl.name)}</option>`).join("");};
    $("cmpTeamA").onchange=()=>{refill("cmpTeamA","cmpA");cmpDraw();};
    $("cmpTeamB").onchange=()=>{refill("cmpTeamB","cmpB");cmpDraw();};
    $("cmpA").onchange=cmpDraw;$("cmpB").onchange=cmpDraw;cmpDraw();}
}

function renderMaisTab(){
  $("panel-mais").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Mais</span>
    <h2>O que queres consultar?</h2><p>Atletas, relatórios, treino ou definições. O registo continua só em Ao vivo.</p></div>
    <div class="maisGrid">
      <button class="maisBtn" data-mais-tab="jogadoras">Atletas<small>Jogadoras, comparação, guarda-redes e perfis</small></button>
      <button class="maisBtn" data-mais-tab="relatorios">Relatórios<small>Ficha de jogo, adversário e scouting pré-jogo</small></button>
      <button class="maisBtn" data-mais-tab="treino">Treino / Foco<small>Sessões, presença, carga e foco da semana</small></button>
      <button class="maisBtn" data-mais-tab="definicoes">Definições<small>Drive, backup, importação e diagnóstico</small></button>
    </div></section>`;
  document.querySelectorAll("[data-mais-tab]").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.maisTab));
}
function renderTreinoTab(){
  const last=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  $("panel-treino").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Treino / Foco</span>
    <h2>O que treinar a seguir?</h2><p>Foco nascido do último jogo, separado por escalão.</p>
    <div class="heroStats"><div class="heroStat"><b>${last?scoreOf(last).join("–"):"—"}</b><span>${last?escHtml(last.teamName)+" x "+escHtml(last.oppName):"sem jogo terminado"}</span></div>
    <div class="heroStat"><b>${(ctx.store.treinos||[]).length}</b><span>sessões registadas</span></div></div></div>
    ${last?`<p class="hint">Último jogo: ${escHtml(last.date)} · ${escHtml(last.escalao)}</p>
    <p class="row"><button class="primary" id="treinoFocoBtn" style="flex:1;padding:16px">Gerar foco de treino do último jogo</button></p>`
    :'<p class="emptyState">Sem jogos terminados registados. Sincroniza com a Drive ou regista um jogo.</p>'}
    <p class="row"><button id="treinoRelatoriosBtn" style="flex:1;padding:14px">Abrir Relatórios e scouting</button></p>
  </section><div id="trainingSessions"></div>`;
  const fb=$("treinoFocoBtn"); if(fb)fb.onclick=async()=>{
    const pending=ensureLazy(["relatorios","treino"]);
    try{ if(pending)await pending; treinoVisual(""); }
    catch(e){ showLazyError("treino",e,()=>fb.onclick()); } };
  $("treinoRelatoriosBtn").onclick=()=>setTab("relatorios");
  if(typeof ctx.renderTrainingSessions==="function")renderTrainingSessions();
}
function abrirRelatorios(gameId,teamName,escalao,season){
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
function activeUnfinishedGame(){
  return (ctx.store.games||[]).find(g=>g.id===ctx.store.activeGameId&&!g.finished)||null;
}
function normalizeLiveState(){
  const active=activeUnfinishedGame();
  if(active){ctx.game=active;ctx.store.current=active.id;ctx.currentTab="live";ctx.store.uiTab="live";return active;}
  // Jogo terminado/ausente nunca e activo, mesmo que activeGameId/uiTab
  // antigos tenham sobrevivido a actualizacao, sync ou restauro.
  ctx.store.activeGameId=null;
  if(ctx.currentTab==="live"||ctx.store.uiTab==="live"){
    ctx.currentTab=TABS.includes(ctx.store.uiTab)&&ctx.store.uiTab!=="live"?ctx.store.uiTab:"inicio";
    ctx.store.uiTab=ctx.currentTab;
  }
  return null;
}
function isLiveLocked(){return !!activeUnfinishedGame();}
function panelForTab(tab){
  return document.getElementById("panel-"+(tab==="live"?"live":tab));
}
function redrawPreserving(tab, draw){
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
function setTab(tab){
  const requestedTab=tab;
  if(isLiveLocked()&&tab!=="live") tab="live";
  if(tab==="live"&&!isLiveLocked()) tab="inicio";
  const sameTab=ctx.currentTab===tab;
  ctx.currentTab=tab; ctx.store.uiTab=tab;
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
  const lazyNeeds=tab==="equipas"||tab==="relatorios"?["relatorios"]:tab==="treino"?["relatorios","treino"]:[];
  const pending=lazyNeeds.length?ensureLazy(lazyNeeds):null;
  if(pending){
    pending.then(()=>{ if(ctx.currentTab===tab)setTab(tab); })
      .catch(e=>{
        if(ctx.currentTab!==tab)return;
        // Equipas/Treino tem leitura local util sem o lazy: mostrar essa
        // parte e o erro/retry, em vez de ecra vazio ou crash.
        if(tab==="equipas")redrawPreserving(tab,renderTeamsTab);
        if(tab==="treino")redrawPreserving(tab,renderTreinoTab);
        showLazyError(tab,e,()=>setTab(requestedTab));
      });
    return;
  }
  const draw=()=>{
    if(tab==="inicio")renderCreateTab();
    if(tab==="relatorios")renderReportsTab();
    if(tab==="definicoes")renderSettingsTab();
    if(tab==="jogos")renderGamesTab();
    if(tab==="equipas")renderTeamsTab();
    if(tab==="jogadoras")renderPlayersTab();
    if(tab==="mais")renderMaisTab();
    if(tab==="treino")renderTreinoTab();
  };
  try{
    if(sameTab)redrawPreserving(tab,draw); else draw();
  }catch(e){
    showLazyError(tab,e,()=>setTab(requestedTab));
    return;
  }
  if(!sameTab)window.scrollTo({top:0,behavior:"smooth"});
}
function renderTabs(){
  const locked=!!normalizeLiveState();
  const mainTab=["mais","jogadoras","relatorios","treino","definicoes"].includes(ctx.currentTab)?"mais":ctx.currentTab;
  document.querySelectorAll(".tabBtn").forEach(btn=>{
    const tab=btn.dataset.tab;
    btn.classList.toggle("sel",tab===mainTab);
    btn.setAttribute("aria-current",tab===mainTab?"page":"false");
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
    $("clockBtn"),$("partBtn"),$("endBtn"),$("undoBtn"),$("exportBtn"),$("jsonBtn"),$("xgChip")];
  liveHeader.forEach(el=>{ if(el)el.style.display=ctx.currentTab==="live"?"":"none"; });
  const snap=$("preGameSnapshot");
  if(snap)snap.innerHTML=ctx.game&&ctx.game.preGameSnapshot?`<p class="hint"><b>Antes do jogo:</b> ${escHtml(ctx.game.preGameSnapshot)}</p>`:"";
}
function setupTabs(){
  if(!ctx.store.equipas)ctx.store.equipas=[];
  const active=normalizeLiveState();
  if(!active&&!TABS.includes(ctx.currentTab))ctx.currentTab="inicio";
  // Separadores primeiro: se render do Hoje falhar, Ao vivo terminado
  // continua escondido e bloqueado em vez de ficar como HTML inicial.
  renderTabs();
  document.querySelectorAll(".tabBtn").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.tab));
  $("exitLiveBtn").onclick=async()=>{
    if(!await confirmarNaApp("Sair do Ao vivo sem terminar?\n\nO jogo fica guardado por terminar e pode ser retomado na aba Jogos. As outras abas desbloqueiam."))return;
    if(!await confirmarNaApp("Confirmas a saída de emergência? O relógio pára neste momento."))return;
    ctx.game.clockElapsed=partSec();ctx.game.clockStart=null;ctx.game.clockHeartbeatAt=null;setWakeLock(false);
    ctx.store.activeGameId=null;save();setTab("inicio");render();
  };
  renderCreateTab();renderTabs();
  const lazyNeeds=ctx.currentTab==="equipas"||ctx.currentTab==="relatorios"?["relatorios"]:
    ctx.currentTab==="treino"?["relatorios","treino"]:[];
  const pending=lazyNeeds.length?ensureLazy(lazyNeeds):null;
  const drawInitial=()=>{
    if(ctx.currentTab==="mais")renderMaisTab();
    if(ctx.currentTab==="treino")renderTreinoTab();
    if(ctx.currentTab==="jogadoras")renderPlayersTab();
    if(ctx.currentTab==="relatorios")renderReportsTab();
    if(ctx.currentTab==="definicoes")renderSettingsTab();
    if(ctx.currentTab==="jogos")renderGamesTab();
    if(ctx.currentTab==="equipas")renderTeamsTab();
  };
  if(pending)pending.then(drawInitial).catch(e=>{
    if(ctx.currentTab==="equipas")renderTeamsTab();
    if(ctx.currentTab==="treino")renderTreinoTab();
    showLazyError(ctx.currentTab,e,()=>setTab(ctx.currentTab));
  }); else drawInitial();
}
export const api = registerModule("08b-consulta-abas.mjs", { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError });
export { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError };
