// handball_muse modulo 08b-consulta-abas.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule, ensureLazy, normalizeEscalao, fapKeyForEscalao, captureFormState, restoreFormState } from "./contexto.mjs?v=v8.93.0";
import { escHtml, resultLabel, safeHttpUrl, safeImageUrl, fapCollectionSeason, fmtPt, semAcentos, xgOf, isAnnulledEvent, compareRatingRows, compareGoalkeeperRows , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.93.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.93.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.93.0";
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
function showRenderError(tab, err, retry) {
  const panel = $("panel-" + tab) || $("panel-inicio");
  const detail = String((err && err.message) || err || "erro desconhecido");
  const msg = "Erro interno ao desenhar esta parte da app. Nada foi apagado e os dados guardados continuam neste aparelho. Detalhe: " + detail;
  const status = document.getElementById("bootStatus");
  if (status) {
    status.hidden = false; status.innerHTML = "";
    const span = document.createElement("span"); span.textContent = "⚠ " + msg + " ";
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = "Tentar outra vez";
    btn.onclick = () => { status.hidden = true; retry(); };
    status.append(span, btn);
  }
  if (panel && !panel.querySelector("[data-team-identity],.gamesGrid,.screenHero")) {
    panel.hidden = false;
    panel.innerHTML = `<section class="card"><p class="sectionLead">Erro a desenhar</p>
      <p class="sectionQuestion">${escHtml(msg)}</p>
      <p class="row"><button class="primary" data-lazy-retry style="flex:1;padding:14px">Tentar outra vez</button></p></section>`;
    const b = panel.querySelector("[data-lazy-retry]");
    if (b) b.onclick = () => retry();
  }
  if (typeof mostrarMensagem === "function") mostrarMensagem(msg);
}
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
    <details class="detailBox"><summary>Estado da base</summary><p class="hint">Consulta da base sincronizada da Drive. Última sincronização: ${escHtml(ctx.driveConfig.lastSync||"ainda não confirmada")}${ctx.store.pendingDriveSync?" · alterações por enviar":""}.</p></details>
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
    const crest=(name,escalao)=>{const url=safeImageUrl(logoEquipaUrl(name,escalao));
      const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
      return url?`<span class="crest"><img src="${escHtml(url)}" alt="" referrerpolicy="no-referrer" data-img-fallback></span>`
        :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
    const sideStats=(g,eq)=>{const shots=(g.events||[]).filter(e=>!isAnnulledEvent(e)&&e.equipa===eq&&["Golo","Defesa","Fora / Poste"].includes(e.resultado));
      return {shots:shots.length,xgShots:shots.filter(e=>xgOf(e)!=null).length,xg:shots.reduce((n,e)=>n+(xgOf(e)||0),0)};};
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
        <div class="gameXg"><span>xG total</span><b>${sA.xg.toFixed(2).replace(".",",")} <small>(n=${sA.xgShots})</small></b>
        <span class="xgVs">·</span><b>${sB.xg.toFixed(2).replace(".",",")} <small>(n=${sB.xgShots} com xG)</small></b></div>
        ${vsBarHtml("Remates",sA.shots,sB.xgShots)}${vsBarHtml("xG",Math.round(sA.xg*100)/100,Math.round(sB.xg*100)/100)}
        <div class="gameFoot"><span>${g.events.length} eventos</span><span>${g.finished?"Toca para abrir →":"Retoma para continuar"}</span></div>
        ${g.finished?"":`<button class="primary" data-resume-game="${escHtml(g.id)}">Retomar Ao vivo</button>`}
        ${isEmptyGame(g)?`<button data-delete-empty-game="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button>`:""}
        ${g.teste&&!isEmptyGame(g)?`<button data-delete-test="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo teste</button>`:""}
      </article>`;
    }).join("")}</div>`:q?'<p class="emptyState">Sem jogos para esta pesquisa em todas as épocas/escalões.</p>':'<p class="emptyState">Sem jogos nestes filtros.</p>';
    document.querySelectorAll("[data-open-game]").forEach(btn=>btn.onclick=()=>{ctx.selectedGameId=btn.dataset.openGame;drawDetail();});
    document.querySelectorAll("[data-resume-game]").forEach(btn=>btn.onclick=()=>{
      if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame"){
        mostrarMensagem("Este aparelho está em modo Pós-jogo (Mac): não retoma registo ao vivo. Retoma no iPad (Ao vivo); aqui consultas e produzes o pós-jogo.");return;}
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
  const panel=$("panel-equipas");
  const draw=()=>{
    if(!$("teamSeason"))panel.innerHTML=`<h2>Equipas</h2>${filterHtml("team")}`;
    const f=filterValues("team"); const games=filteredGames("team",true); const agg=aggregateEvents(games);
    const escKey=f.escalao==="Sénior Feminino"?"senior":f.escalao==="Sub18 Feminino"?"sub18":null;
    const fapEscRaw=escKey&&ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap.escaloes[escKey]:null;
    const fapSeason=fapEscRaw?fapCollectionSeason(ctx.store.fap,fapEscRaw):"";
    const fapEsc=fapEscRaw&&(!f.season||!fapSeason||fapSeason===f.season)?fapEscRaw:null;
    const entities=[];
    const ensure=(name,season)=>{
      const clean=String(name||"").trim(); if(!clean)return null;
      const epoca=season||f.season||"";
      let e=entities.find(x=>(!x.season||!epoca||x.season===epoca)&&
        (HandballIdentity.sameTeamIdentity(x.name,clean)||x.aliases.some(a=>HandballIdentity.sameTeamIdentity(a,clean))));
      if(!e){e={name:clean,season:epoca,aliases:[],agg:null,created:false,fap:null,classificacao:null,roster:[]};entities.push(e);}
      if(!e.season&&epoca)e.season=epoca;
      if(clean!==e.name&&!e.aliases.includes(clean))e.aliases.push(clean);
      return e;
    };
    const addAthlete=(e,pl,origin)=>{
      if(!e||!pl)return;
      const cipa=pl.cipa||null;
      let hit=cipa?e.roster.find(x=>x.cipa===cipa):null;
      if(!hit){
        const m=HandballIdentity.matchAthleteIdentity(
          {cipa,nome:pl.nome||pl.nomeCurto||pl.name,numero:pl.numero},
          e.roster.map(x=>({cipa:x.cipa,nome:x.nome,numero:x.numero})));
        if(m.match)hit=e.roster.find(x=>(x.cipa||null)===(m.match.cipa||null)&&
          String(x.numero)===String(m.match.numero)&&
          HandballIdentity.normalizeIdentityText(x.nome)===HandballIdentity.normalizeIdentityText(m.match.nome));
      }
      if(!hit){hit={cipa,numero:pl.numero,nome:pl.nomeCurto||pl.nome||pl.name||"Jogadora",
        fotoUrl:pl.fotoUrl||"",posicao:pl.posicao||"",posicaoFap:pl.posicaoFap||"",origens:new Set()};e.roster.push(hit);}
      if(cipa&&!hit.cipa)hit.cipa=cipa;
      if((pl.numero!=null&&pl.numero!=="")&&(hit.numero==null||hit.numero===""))hit.numero=pl.numero;
      if(pl.fotoUrl&&!hit.fotoUrl)hit.fotoUrl=pl.fotoUrl;
      if(pl.posicao&&!hit.posicao)hit.posicao=pl.posicao;
      if(pl.posicaoFap&&!hit.posicaoFap)hit.posicaoFap=pl.posicaoFap;
      if(origin)hit.origens.add(origin);
    };
    Object.values(agg.teams).forEach(t=>{
      const e=ensure(t.name,f.season); if(!e)return;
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
    (ctx.store.equipas||[]).filter(t=>t.escalao===f.escalao&&(!f.season||!t.season||t.season===f.season))
      .forEach(t=>{const e=ensure(t.name,t.season||f.season);if(e)e.created=true;});
    Object.entries(ctx.store.atletas||{}).forEach(([cipa,a])=>{
      if((ctx.store.deletedAtletas||{})[cipa])return;
      (a.inscricoes||[]).filter(i=>i.escalao===f.escalao&&(!f.season||i.epoca===f.season))
        .forEach(i=>addAthlete(ensure(i.equipa,i.epoca),{cipa,numero:i.numero,
          nome:a.nomeCurto||a.nome,fotoUrl:a.fotoUrl},"app"));
    });
    if(fapEsc){
      (fapEsc.equipas||[]).forEach(ft=>{
        const e=ensure(ft.nome,fapSeason||f.season); if(!e)return;
        e.fap=ft;
        (ft.plantel||[]).forEach(pl=>addAthlete(e,pl,"FAP"));
      });
      (fapEsc.classificacao||[]).forEach(c=>{
        const e=ensure(c.equipa||c.nome,fapSeason||f.season); if(e)e.classificacao=c;
      });
    }
    entities.sort((a,b)=>{
      const am=HandballIdentity.sameTeamIdentity(a.name,ctx.store.minhaEquipa||"")?0:1;
      const bm=HandballIdentity.sameTeamIdentity(b.name,ctx.store.minhaEquipa||"")?0:1;
      return am-bm||a.name.localeCompare(b.name,"pt");
    });
    const crest=e=>{const url=safeImageUrl((e.fap&&e.fap.logoUrl)||logoEquipaUrl(e.name,f.escalao));
      const ini=String(e.name||"?").normalize("NFD").replace(/[\u0300-\u036f]/g,"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
      return url?`<span class="crest"><img src="${escHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-img-fallback></span>`
        :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
    const rows=entities.filter(e=>e.agg).map(e=>{const t=e.agg;
      return `<tr><td><button type="button" class="teamNameLink" data-action="perfil-equipa" data-team="${escHtml(e.name)}" data-season="${escHtml(e.season||f.season||"")}" data-escalao="${escHtml(f.escalao)}" data-competition="${escHtml(f.competition||"")}" title="Ver acumuladas colectivas de ${escHtml(e.name)}">${crest(e)} <b>${escHtml(e.name)}</b><span>Acumuladas colectivas ›</span></button>${e.fap&&!HandballIdentity.sameTeamIdentity(e.fap.nome,e.name)?`<span class="teamOfficialName">FAP: ${escHtml(e.fap.nome)}</span>`:""}</td><td>${Number.isFinite(t.games)?t.games:0}</td><td>${Number.isFinite(t.goals)?t.goals:0}</td><td>${Number.isFinite(t.shots)?t.shots:0}</td><td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${fmtPt(t.xg)} (n=${Number.isFinite(t.xgShots)?t.xgShots:0} com xG)</td><td>${fmtPt(t.xgPerShot)}</td><td>${Number.isFinite(t.perdas)?t.perdas:0}</td><td>${Number.isFinite(t.roubos)?t.roubos:0}</td><td>${Number.isFinite(t.excl)?t.excl:0}</td><td>${Number.isFinite(t.seteGoals)?t.seteGoals:0}/${Number.isFinite(t.seteShots)?t.seteShots:0}</td></tr>`;}).join("");
    const cards=entities.map(e=>{
      const official=e.fap&&e.fap.nome;
      const roster=e.roster.slice().sort((a,b)=>(Number(a.numero)||999)-(Number(b.numero)||999)||String(a.nome).localeCompare(String(b.nome),"pt"));
      const athlete=pl=>pl.cipa&&ctx.store.atletas?ctx.store.atletas[pl.cipa]:null;
      const rosterHtml=roster.length?`<div class="rosterGrid">${roster.map(pl=>{
        const pos=HandballIdentity.positionLabel(athlete(pl),{posicaoFap:pl.posicaoFap||pl.posicao});
        const origin=[...pl.origens].join(" + ");
        return `<div class="rosterCard${pl.cipa&&athlete(pl)?" nomeClicavel":""}"${pl.cipa&&athlete(pl)?` data-action="perfil-jogadora" data-cipa="${escHtml(pl.cipa)}" data-team="${escHtml(e.name)}" data-season="${escHtml(e.season||f.season||"")}" data-escalao="${escHtml(f.escalao)}" role="button" tabindex="0" title="Abrir perfil de ${escHtml(pl.nome)}"`:""}>
          ${fotoHtml(pl.cipa,pl.nome,false,f.escalao,pl.fotoUrl)}<b>${escHtml(pl.numero??"—")}</b>
          <span class="rosterName">${escHtml(nomeCurto(pl.nome))}</span>
          <span class="rosterPosition">${escHtml(pos)}${origin?" · "+escHtml(origin):""}</span></div>`;}).join("")}</div>`
        :'<p class="hint">Sem plantel registado.</p>';
      const obtained=e.agg?`${Number.isFinite(e.agg.games)?e.agg.games:0} jogo(s) registado(s) · ${e.agg.goals} golos · ${e.agg.shots} remates · xG total ${fmtPt(e.agg.xg)} (n=${e.agg.xgShots})`
        :(e.created?"Equipa criada, ainda sem jogos registados.":"Sem jogos registados na app.");
      const clas=e.classificacao;
      const fapInfo=e.fap||clas?`${escHtml((fapEsc&&fapEsc.competicao)||"Dados oficiais FAP")}${clas?` · ${escHtml(clas.posicao)}.º · ${escHtml(clas.pontos)} pts · ${escHtml(clas.jogos??"")} jogos · ${escHtml(clas.golosMarcados??"")}-${escHtml(clas.golosSofridos??"")}`:""}${e.fap&&e.fap.plantel?` · plantel FAP ${e.fap.plantel.length} atleta(s)`:""}`
        :"Sem correspondência FAP nesta época/escalão.";
      return `<div class="dashCard" data-team-identity="${escHtml(e.name)}"><h3><button type="button" class="teamNameLink" data-action="perfil-equipa" data-team="${escHtml(e.name)}" data-season="${escHtml(e.season||f.season||"")}" data-escalao="${escHtml(f.escalao)}" data-competition="${escHtml(f.competition||"")}" title="Ver acumuladas colectivas de ${escHtml(e.name)}">${crest(e)} ${escHtml(e.name)}<span>Acumuladas colectivas ›</span></button></h3>
        ${official&&official!==e.name?`<span class="teamOfficialName">Nome oficial FAP: ${escHtml(official)}</span>`:""}
        <p class="teamIdentityBadges">${e.agg||e.created?'<span>Dados obtidos</span>':""}${e.fap||clas?'<span>Dados FAP</span>':""}</p>
        <section class="teamSourceSection"><h4>Dados obtidos</h4><p>${escHtml(obtained)}</p></section>
        <section class="teamSourceSection"><h4>Dados FAP</h4><p>${fapInfo}</p></section>
        <section class="teamSourceSection"><h4>Plantel único</h4>${rosterHtml}</section></div>`;
    }).join("");
    panel.innerHTML=`<h2>Equipas</h2>${filterHtml("team",f)}
      <p class="hint">Uma equipa por identidade, época e escalão. Toca na equipa para acumuladas gerais colectivas; toca numa atleta para o perfil individual. A FAP complementa a equipa criada/registada; não cria outra equipa nem outro plantel.</p>
      ${rows?`<div class="tableWrap"><table><tr><th>Equipa</th><th>Jogos</th><th>Golos</th><th>Remates</th><th>Efic.</th><th>xG total</th><th>xG/remate</th><th>Perdas PB+FT</th><th>Roubos sofr.</th><th>Excl.</th><th>7m</th></tr>${rows}</table></div>`:'<p class="hint">Sem jogos registados neste filtro.</p>'}
      <h3>Equipas e plantéis</h3>${cards?`<div class="teamCards">${cards}</div>`:'<p class="hint">Sem equipas neste filtro.</p>'}`;
    ["teamSeason","teamEscalao","teamCompetition"].forEach(id=>{const el=$(id);if(el)el.onchange=draw;});
  };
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
  ["playersSeason","playersEscalao","playersCompetition"].forEach(id=>$(id).onchange=drawAndBind);
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState($("panel-jogadoras"),preserved);
  drawAndBind();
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
  // Mac Pos-jogo nunca fica preso no Ao vivo, mesmo que um jogo por
  // terminar tenha vindo por sincronizacao/restauro: fica guardado e
  // retoma-se no iPad.
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame"){
    ctx.store.activeGameId=null;
    if(ctx.currentTab==="live"||ctx.store.uiTab==="live"){ctx.currentTab="inicio";ctx.store.uiTab="inicio";}
    return null;
  }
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
function isLiveLocked(){
  // Mac Pos-jogo nunca fica bloqueado no Ao vivo (ver normalizeLiveState).
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="postgame")return false;
  return !!activeUnfinishedGame();
}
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
  // Etapa 3: navegacao muda por accao nomeada no estado central;
  // uiTab na store e so a copia persistida dessa mesma verdade.
  ctx.dispatch({type:ctx.centralActionTypes.TAB_CHANGED,payload:{tab}});
  ctx.store.uiTab=tab;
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
function renderTabs(){
  const locked=!!normalizeLiveState();
  const mainTab=["mais","jogadoras","relatorios","treino","definicoes"].includes(ctx.currentTab)?"mais":ctx.currentTab;
  document.querySelectorAll(".tabBtn").forEach(btn=>{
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
export const api = registerModule("08b-consulta-abas.mjs", { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError, showRenderError });
export { renderGamesTab, renderTeamsTab, renderPlayersTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving, showLazyError, showRenderError };
