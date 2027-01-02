import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.183.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState, GENEROS, escalaoBase, escalaoComGenero, normalizeGenero } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.183.0";
import { coachOs, coachOsHtml, coachOsExportText } from "./35-coach-os.mjs?v=v8.183.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.183.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.183.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.183.0";
import { showLazyError } from "./08f-consulta-jogos-equipas.mjs?v=v8.183.0";
const $ = (...args) => callModule("$", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const download = (...args) => callModule("download", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const deleteEmptyGame = (...args) => callModule("deleteEmptyGame", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderVoicePanel = (...args) => callModule("renderVoicePanel", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const dashboardHtml = (...args) => callModule("dashboardHtml", ...args);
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
const localIsoDate = (d = new Date()) => {
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
const bindDashboard = (...args) => callModule("bindDashboard", ...args);
import { TABS, aggregateEvents, aplicarEquipasAoJogo, criarJogoComEquipas, officialCompletoDisponivel, filterHtml, filterValues, filteredGames, garantirOfficialCompleto, knownGoalkeeper, rosterForTeam, scoreOf, teamCatalog, uniqueRoster } from "./08a-equipas-catalogo.mjs?v=v8.183.0";
import { renderSettingsTab, weekendCacheRead, weekendCacheWrite } from "./08c-definicoes.mjs?v=v8.183.0";
// __HM_BODY__
const recoveryEditing = {};
let recoveryForceDefaults = false;
export function renderCreateTab(){
  const preserved=captureFormState($("panel-inicio"));
  if(recoveryForceDefaults&&preserved&&preserved.fields){
    Object.keys(preserved.fields).forEach(id=>{
      if(id.startsWith("recovery-"))delete preserved.fields[id];});
    recoveryForceDefaults=false;
  }
  const existingDriveCard=$("driveCard");
  if(existingDriveCard)existingDriveCard.remove();
  const teams=teamCatalog();
  const selectedSeason=HandballGestao.gestaoSeasonFor(ctx.store,localIsoDate());
  const selectedTeams=HandballGestao.myTeamsForSeason(ctx.store.gestao,selectedSeason);
  const primaryTeam=selectedTeams.find(t=>t.primary)||selectedTeams[0]||null;
  const defaultEscalao=primaryTeam?normalizeEscalao(primaryTeam.escalao):"Sénior Feminino";
  const defaultBase=primaryTeam?.escalaoBase||escalaoBase(defaultEscalao);
  const defaultGenero=primaryTeam?.genero||normalizeGenero("",defaultEscalao)||"feminino";
  const namesFor=(season,esc)=>[...new Set(teams.filter(t=>normalizeEscalao(t.escalao)===normalizeEscalao(esc)&&(!t.season||t.season===season)).map(t=>t.name))].sort();
  const compsForEsc=esc=>[...new Set(ctx.store.games.filter(g=>normalizeEscalao(g.escalao)===normalizeEscalao(esc)).map(g=>g.competitionName||g.competition).filter(Boolean)
    .concat(((ctx.store.fap&&ctx.store.fap.escaloes||{})[officialKeyForEscalao(esc)]?.competicao||[]))
    .concat(["Taça de Portugal"]))];
  const names=namesFor(primaryTeam?.season||seasonOf(localIsoDate()),defaultEscalao);
  const finished=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!g.analiseVideo||g.analise?.propria)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const last=finished[0];
  const jogosReais=realGames();
  const vaziosPorTerminar=emptyUnfinishedGames();
  const baseVazia=!ctx.store.games.length && !Object.keys(ctx.store.atletas||{}).length &&
    !(ctx.store.fap && ctx.store.fap.escaloes && Object.keys(ctx.store.fap.escaloes).length);
  const crest=(name,escalao,logoOverride)=>{const url=safeImageUrl(logoOverride||logoEquipaUrl(name,escalao));
    const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
    return url?`<span class="crest"><img src="${escHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-img-fallback></span>`
      :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
  const lastAgg=last?aggregateEvents([last]):null;
  const lastTeams=lastAgg?Object.values(lastAgg.teams):[];
  const formGames=last?finished.filter(g=>g.escalao===last.escalao&&g.teamName===last.teamName).slice(0,5):[];
  const formDots=formGames.map(g=>{const s=scoreOf(g);const r=s[0]>s[1]?"V":s[0]<s[1]?"D":"E";
    return `<span class="formPill form ${r}" title="${escHtml(g.date)} ${escHtml(g.oppName)} ${s.join("–")}">${r}</span>`;}).join("");
  const weekendCandidates=selectedTeams.flatMap(t=>[t.teamName,t.clubName,t.teamEntityName]).filter(Boolean);
  const weekendSuggestions=selectedTeams.length?[]:HandballGestao.suggestedMyTeams(ctx.store,selectedSeason);
  const fapTemCalendario=!!(ctx.store.fap&&ctx.store.fap.escaloes&&
    Object.values(ctx.store.fap.escaloes).some(e=>(e.calendario||[]).length));
  if(fapTemCalendario)weekendCacheWrite(ctx.store.fap);
  const weekendSource=fapTemCalendario?ctx.store.fap:(weekendCacheRead()||ctx.store.fap);
  let fimSemana=HandballPriority.weekendFixtures(weekendSource,weekendCandidates,new Date());
  fimSemana.jogos=(fimSemana.jogos||[]).map(j=>({...j,
    escalao:normalizeEscalao(j.escalao,j.escalaoKey)}));
  /** @type {any} */ const weekendDiag=fimSemana.diagnostico||{};
  if(selectedTeams.length){
    const ids=new Set(selectedTeams.map(t=>t.teamEntityId));
    fimSemana.jogos=fimSemana.jogos.filter(j=>{
      const casa=HandballOrganization.teamEntityFor(j.casa,j.escalao);
      const fora=HandballOrganization.teamEntityFor(j.fora,j.escalao);
      return ids.has(casa.teamEntityId)||ids.has(fora.teamEntityId);});
  } else fimSemana.jogos=[];
  const fmtData=d=>{const x=new Date(d+"T12:00:00");return x.toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"});};
  const weekendHtml=`<section class="hm-card hm-card-pad coachCard"><p class="sectionLead">Jogos do fim de semana</p>
    <p class="sectionQuestion">${escHtml(fmtData(fimSemana.janela.sabado))} e ${escHtml(fmtData(fimSemana.janela.domingo))}</p>
    ${fimSemana.jogos.length?fimSemana.jogos.map((j,i)=>`<article class="coachLast" style="margin:10px 0">
      <div class="coachTeam">${crest(j.casa,j.escalao,j.casaLogo)}<b>${escHtml(HandballOrganization.teamEntityFor(j.casa,j.escalao).teamEntityName)}</b></div>
      <div class="coachScore"><b>${j.realizado?escHtml(j.golosCasa)+"–"+escHtml(j.golosFora):escHtml(j.hora||"hora por confirmar")}</b>
      <span>${escHtml(fmtData(j.data))} · escalão ${escHtml(j.escalao)}${j.jornada?" · "+escHtml(j.jornada):""}</span>
      <span>${escHtml(j.countryName||"Portugal")} · ${escHtml(j.competicao||"")}${j.phaseLabel||j.zona?" · "+escHtml(j.phaseLabel||j.zona):""}${j.recinto?" · "+escHtml(j.recinto):""}</span>
      ${j.realizado?"":`<button class="hm-btn hm-btn-primary" data-weekend-prepare="${i}">Preparar jogo</button>
      <button class="hm-btn testBtn" data-weekend-test="${i}" style="margin-top:6px">Criar TESTE com estas equipas</button>`}</div>
      <div class="coachTeam">${crest(j.fora,j.escalao,j.foraLogo)}<b>${escHtml(HandballOrganization.teamEntityFor(j.fora,j.escalao).teamEntityName)}</b></div></article>`).join("")
      :`<div class="coachEmpty"><b>${!selectedTeams.length?"Sem equipas treinadas seleccionadas para "+escHtml(selectedSeason)+".":weekendDiag.semCalendario?"Calendário oficial futuro ainda não está neste aparelho.":"Sem jogos das equipas seleccionadas neste fim de semana."}</b><span>${!selectedTeams.length?"Escolhe em Gestão · As minhas equipas."+(weekendSuggestions.length?" "+weekendSuggestions.length+" sugestão(ões) por assumir.":""):""}</span>${!selectedTeams.length?`<button class="hm-btn hm-btn-primary" id="weekendMyTeamsBtn">Escolher As minhas equipas</button>`:`<button class="hm-btn hm-btn-primary" id="weekendSyncBtn">Sincronizar agora com a Drive</button>`}</div>`}
    ${!fapTemCalendario&&!fimSemana.jogos.length&&!ctx._deferredLoaded&&!ctx._deferredError?`<p class="hint">A carregar calendário FAP…</p>`:""}
    ${ctx._deferredError&&!ctx._deferredLoaded?`<p class="hint">⚠ FAP/treinos ainda não carregaram. Nada foi apagado. <button class="hm-btn" id="deferredRetryHoje">Tentar outra vez</button></p>`:""}
    <details class="diagBox"><summary>Diagnóstico da base e sincronização</summary><p>Diagnóstico neste aparelho: calendário FAP ${weekendDiag.totalCalendario||0} jogo(s), ${weekendDiag.calendarioNaJanela||0} nesta janela (${escHtml(fimSemana.janela.sabado)} a ${escHtml(fimSemana.janela.domingo)}), ${weekendDiag.futuros||0} futuro(s)${weekendDiag.equipaUsada?", equipa casada: "+escHtml(weekendDiag.equipaUsada):""}. Última sincronização confirmada: ${escHtml(ctx.driveConfig.lastSync||"ainda não confirmada")}${ctx.store.pendingDriveSync?" · alterações locais por enviar":""}${ctx.driveConfig.lastSyncAttempt?". Última tentativa: "+escHtml(ctx.driveConfig.lastSyncAttempt):""}${ctx.driveConfig.lastRemoteRevision?"; revisão Drive vista: "+escHtml(ctx.driveConfig.lastRemoteRevision)+", calendário remoto: "+escHtml(ctx.driveConfig.lastRemoteCalendarCount??"?")+" jogo(s)":""}${ctx.driveConfig.lastSyncError?". ⚠ Última tentativa parou: "+escHtml(ctx.driveConfig.lastSyncError):""}.</p></details></section>`;
  const coachPanel=last?`<div class="coachLast">
      <div class="coachTeam">${crest(last.teamName,last.escalao)}<b>${escHtml(last.teamEntityName||last.teamName)}</b></div>
      <div class="coachScore"><b>${scoreOf(last)[0]}–${scoreOf(last)[1]}</b>
        <span>${escHtml(last.date)}${last.jornada?" · "+escHtml(last.jornada):""} · ${escHtml(last.escalao)}</span>
        ${lastTeams.length===2?`<span>xG ${lastTeams[0].xg.toFixed(2).replace(".",",")} (n=${lastTeams[0].xgShots} com xG) · ${lastTeams[1].xg.toFixed(2).replace(".",",")} (n=${lastTeams[1].xgShots} com xG)</span>`:""}
      </div>
      <div class="coachTeam">${crest(last.oppName,last.escalao)}<b>${escHtml(last.oppTeamEntityName||last.oppName)}</b></div>
    </div>
    <div class="coachMeta"><span>Forma ${escHtml(last.teamEntityName||last.teamName)} · escalão ${escHtml(last.escalao)}</span><span class="formPills">${formDots}</span>
    <span class="syncPill ${ctx.store.pendingDriveSync?"syncPending":"syncOk"}">${ctx.store.pendingDriveSync?"Drive por enviar":"Drive em dia"}</span></div>`
    :`<div class="coachEmpty"><b>Sem jogo terminado ainda.</b><span>Sincroniza a Drive ou cria o primeiro jogo abaixo.</span></div>`;
  $("panel-inicio").innerHTML=`
  ${vaziosPorTerminar.length?`<section class="hm-card hm-card-pad warnCard"><h2>⚠ ${vaziosPorTerminar.length} jogo(s) vazio(s) por terminar</h2>
    <p>⚠ ${jogosReais.length?"Fora da base/fragmentos até serem apagadas.":"Apaga-as antes da primeira sincronização."}</p>
    ${vaziosPorTerminar.map(g=>`<p class="row"><span style="flex:1">${escHtml(g.date||"")} · ${escHtml(g.escalao||"")} · ${escHtml(g.teamName||"A minha equipa")} x ${escHtml(g.oppName||"Adversário")}</span><button class="hm-btn" data-delete-empty-hoje="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button></p>`).join("")}
    <p class="row"><button class="hm-btn hm-btn-primary" id="emptyGamesBtn" style="flex:1;padding:14px">Ir a Jogos</button></p>
  </section>`:""}
  ${baseVazia?`<section class="hm-card hm-card-pad warnCard"><h2>Base vazia neste aparelho</h2>
    <p><b>Sincroniza com a Drive antes de criar o jogo</b> ou escreve equipas e plantéis à mão.</p>
    <p class="row"><button class="hm-btn hm-btn-primary" id="emptySyncBtn" style="flex:1;padding:14px">Ir sincronizar com a Drive</button></p>
  </section>`:""}
  <section class="hm-card hm-card-pad coachCard"><div class="screenHero coachHero"><span class="screenEyebrow">Hoje · Painel do treinador</span>
    <h2>Hoje</h2>
    ${coachPanel}
    <div class="heroStats"><div class="heroStat"><b>${finished.length}</b><span>jogos terminados</span></div>
    <div class="heroStat"><b>${jogosReais.length}</b><span>jogos reais na base</span></div>
    <div class="heroStat"><b>${ctx.store.pendingDriveSync?"Por enviar":"Em dia"}</b><span>sincronização Drive</span></div></div></div>
    ${dashboardHtml()}</section>
  ${weekendHtml}
  <section class="hm-card hm-card-pad"><p class="sectionLead">Próximo jogo</p>
    <div class="filters">
      <input id="createCountry" value="${escHtml(primaryTeam?.countryName||"Portugal")}" placeholder="País" aria-label="País">
      <input id="createSeason" value="${escHtml(primaryTeam?.season||seasonOf(localIsoDate()))}" placeholder="Época">
      <label>Escalão<select id="createEscalaoBase">${["Sénior","Sub18","Sub16","Sub14","Sub12"].map(x=>`<option${x===defaultBase?" selected":""}>${x}</option>`).join("")}</select></label>
      <label>Género<select id="createGenero">${GENEROS.map(g=>`<option value="${g.key}"${g.key===defaultGenero?" selected":""}>${g.label}</option>`).join("")}</select></label>
      <input id="createEscalao" type="hidden" value="${escHtml(defaultEscalao)}">
      <label>Competição<input id="createCompetition" list="createCompetitionList" placeholder="Campeonato ou Taça de Portugal" aria-label="Competição"><datalist id="createCompetitionList">${compsForEsc(defaultEscalao).map(c=>`<option value="${escHtml(c)}">`).join("")}</datalist></label>
      <label><span id="createPhaseLabel">Fase/Zona</span><input id="createPhase" list="createPhaseList" placeholder="Fase/Zona (ex.: Fase 1 · Zona 2)" aria-label="Fase/Zona"><datalist id="createPhaseList"></datalist></label>
      <input id="createJornada" placeholder="Jornada">
      <input id="createDate" type="date" value="${localIsoDate()}">
      <input id="createFpa" placeholder="Jogo FPA: número / ID">
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="createHome" list="createTeamList" value="${escHtml(primaryTeam?.teamName||primaryTeam?.clubName||"")}" placeholder="Equipa (principal seleccionada por defeito)"><datalist id="createTeamList">${names.map(n=>`<option value="${escHtml(n)}">`).join("")}</datalist>
      <input id="createAway" list="createTeamList" placeholder="Adversário">
    </div>
    <details class="detailBox"><summary>Equipa nova que ainda não existe</summary><div class="filters">
      <input id="createNewTeam" placeholder="Nova equipa, se não existir">
      <button class="hm-btn" id="createTeamBtn">Criar equipa na base</button></div></details>
    <div id="createRosterPreview" class="hint" style="margin:10px 0"></div>
    <button id="createGameBtn" class="hm-btn hm-btn-primary" style="width:100%;padding:18px;font-size:18px">Criar jogo e abrir Ao vivo</button>
    <button class="hm-btn testBtn" id="createTestGameBtn" style="width:100%;padding:14px;margin-top:8px">Criar TESTE com estas equipas e plantéis</button>
  </section>`;
  if(existingDriveCard){const slot=document.createElement("div");slot.style.display="none";slot.appendChild(existingDriveCard);document.body.appendChild(slot);}
  const syncEscalao=()=>{const esc=escalaoComGenero($("createEscalaoBase").value,$("createGenero").value);
    $("createEscalao").value=esc;return esc;};
  const preview=()=>{
    const season=$("createSeason").value,esc=syncEscalao();
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    const rh=rosterForTeam(home,season,esc),ra=rosterForTeam(away,season,esc);
    $("createRosterPreview").innerHTML=
      `<b>${escHtml(home)}:</b> ${rh.length} atleta(s) na base · <b>${escHtml(away)}:</b> ${ra.length} atleta(s) na base.`+
      (rh.length&&ra.length?" Plantéis serão carregados por CIPA.":" Plantel em falta será editável no Ao vivo antes do apito.");
  };
  const refreshCreateStage=()=>{
    const comp=$("createCompetition")?.value||"";
    const parsed=HandballOrganization.parseCompetition(comp||"Campeonato",
      {season:$("createSeason")?.value,escalao:syncEscalao(),
       phaseLabel:$("createPhase")?.value||""});
    const label=HandballOrganization.stageFieldLabel(parsed.kind);
    const lab=$("createPhaseLabel"); if(lab)lab.textContent=label;
    const input=$("createPhase");
    if(input){input.placeholder=parsed.kind==="taca"
        ?"Eliminatória":"Fase/Zona (ex.: Fase 1 · Zona 2)";
      input.setAttribute("aria-label",label);
      if(parsed.kind==="taca"&&parsed.phaseLabel)input.value=parsed.phaseLabel;
      if(parsed.kind!=="taca"&&HandballOrganization.normalizeCupRound(input.value))
        input.value="";}
    const list=$("createPhaseList");
    if(list)list.innerHTML=(parsed.kind==="taca"
      ?HandballOrganization.TACA_ELIMINATORIAS.map(r=>r.label)
      :[...new Set(ctx.store.games.map(g=>g.phaseLabel).filter(Boolean)
          .filter(x=>!HandballOrganization.normalizeCupRound(x)))].sort())
      .map(x=>`<option value="${escHtml(x)}">`).join("");
  };
  const refreshLists=()=>{const season=$("createSeason").value,esc=syncEscalao();
    $("createTeamList").innerHTML=namesFor(season,esc).map(n=>`<option value="${escHtml(n)}">`).join("");
    $("createCompetitionList").innerHTML=compsForEsc(esc).map(c=>`<option value="${escHtml(c)}">`).join("");};
  ["createSeason","createEscalaoBase","createGenero","createHome","createAway"].forEach(id=>$(id).onchange=()=>{refreshLists();preview();});
  $("createCompetition").addEventListener("change",refreshCreateStage);
  $("createCompetition").addEventListener("input",refreshCreateStage);
  refreshLists(); refreshCreateStage(); preview();
  bindDashboard();

  const wsb=$("weekendSyncBtn"); if(wsb)wsb.onclick=async()=>{wsb.disabled=true;wsb.textContent="A sincronizar com a Drive…";
    try{await callModule("syncCloudDatabase",true);renderCreateTab();}
    catch(e){renderCreateTab();
      mostrarMensagem("Sincronização parada: "+(e.message||e)+"\nNada foi apagado. O diagnóstico no Hoje mostra a revisão/calendário vistos na Drive e a causa.");}};
  const wmb=$("weekendMyTeamsBtn"); if(wmb)wmb.onclick=async()=>{
    try{const pending=ensureLazy(["gestao"]);if(pending)await pending;setTab("gestao");
      document.querySelector('[data-gestao-tab="minhas-equipas"]')?.click();}
    catch(e){showLazyError("gestao",e,()=>wmb.click());}};
  const drh=$("deferredRetryHoje"); if(drh)drh.onclick=async()=>{drh.disabled=true;drh.textContent="A tentar…";
    const ok=typeof ctx.loadDeferredData==="function"?await ctx.loadDeferredData():false;
    if(ok)renderCreateTab(); else {drh.disabled=false;drh.textContent="Tentar outra vez";
      mostrarMensagem("FAP/treinos continuam sem carregar do IndexedDB. Nada foi apagado; fecha outras abas da app e tenta outra vez.");}};
  document.querySelectorAll("[data-weekend-prepare]").forEach(btn=>btn.onclick=()=>{
    const j=fimSemana.jogos[Number(btn.dataset.weekendPrepare)]; if(!j)return;
    const mineHome=selectedTeams.some(t=>[t.teamName,t.clubName].some(n=>HandballIdentity.sameTeamIdentity(n,j.casa)));
    $("createEscalaoBase").value=escalaoBase(j.escalao);
    $("createGenero").value=normalizeGenero(j.genero,j.escalao)||"feminino";
    $("createEscalao").value=normalizeEscalao(j.escalao,j.escalaoKey); $("createCompetition").value=j.competicao||"Campeonato";
    if($("createCountry"))$("createCountry").value=j.countryName||"Portugal";
    if($("createPhase"))$("createPhase").value=j.phaseLabel||j.zona||"";
    refreshCreateStage();
    $("createJornada").value=j.jornada||""; $("createDate").value=j.data;
    $("createFpa").value=[j.jogoNum,j.id].filter(Boolean).join(" / ");
    $("createHome").value=mineHome?j.casa:j.fora; $("createAway").value=mineHome?j.fora:j.casa;
    $("createGameBtn").dataset.preparadoFimSemana="1";
    refreshLists(); preview();
    $("createGameBtn").scrollIntoView({behavior:"smooth",block:"center"});
    mostrarMensagem("Jogo preparado no formulário abaixo. Confirma equipas e plantéis antes de criar; nenhum plantel foi inventado.");
  });
  document.querySelectorAll("[data-weekend-test]").forEach(btn=>btn.onclick=async()=>{
    const j=fimSemana.jogos[Number(btn.dataset.weekendTest)];if(!j)return;
    btn.disabled=true;btn.textContent="A carregar plantéis…";
    if(!officialCompletoDisponivel())await garantirOfficialCompleto();
    const mineHome=selectedTeams.some(t=>[t.teamName,t.clubName].some(n=>HandballIdentity.sameTeamIdentity(n,j.casa)));
    const mineAway=selectedTeams.some(t=>[t.teamName,t.clubName].some(n=>HandballIdentity.sameTeamIdentity(n,j.fora)));
    const home=mineAway?j.fora:j.casa,away=mineAway?j.casa:j.fora;
    const created=criarJogoComEquipas({season:seasonOf(j.data),escalao:normalizeEscalao(j.escalao,j.escalaoKey),
      home,away,countryName:j.countryName||"Portugal",competition:j.competicao||"Campeonato",
      phaseLabel:j.phaseLabel||j.zona||"",eliminatoria:j.eliminatoria||"",
      jornada:j.jornada||"",date:j.data,
      fpaGame:[j.jogoNum,j.id].filter(Boolean).join(" / "),
      fixtureHome:j.casa,fixtureAway:j.fora,fixtureHora:j.hora||"",fixtureRecinto:j.recinto||""},true);
    if(!created){btn.disabled=false;btn.textContent="Criar TESTE com estas equipas";
      return mostrarMensagem(ctx.lastCreateGameError||"Não foi possível criar o TESTE com estas equipas. Sincroniza com a Drive e tenta outra vez.");}
    mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+" jogadoras) x "+away+
      " ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
  });
  const egb=$("emptyGamesBtn"); if(egb)egb.onclick=()=>setTab("jogos");
  document.querySelectorAll("[data-delete-empty-hoje]").forEach(btn=>btn.onclick=async()=>{
    if(await deleteEmptyGame(btn.dataset.deleteEmptyHoje)){renderCreateTab();renderTabs();}});
  const esb=$("emptySyncBtn"); if(esb)esb.onclick=()=>{setTab("definicoes");
    const dd=$("driveDetails"); if(dd)dd.open=true; renderCloud();};
  $("createTeamBtn").onclick=()=>{
    const name=$("createNewTeam").value.trim(); if(!name)return mostrarMensagem("Escreve o nome da nova equipa.");
    if(!Array.isArray(ctx.store.equipas))
      ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,store=>{
        store.equipas=[];
      },{snapshotKeys:["equipas"]});
    const escNovo=escalaoComGenero($("createEscalaoBase").value,$("createGenero").value);
    const recEnt=HandballOrganization.teamEntityFor(name,escNovo,
      {genero:$("createGenero").value,countryName:$("createCountry")?.value});
    const rec={id:slugId(name),name,season:$("createSeason").value,escalao:escNovo,
      escalaoBase:$("createEscalaoBase").value,genero:$("createGenero").value,
      countryName:$("createCountry")?.value||"Portugal",
      competition:$("createCompetition").value,phaseLabel:$("createPhase")?.value||"",
      eliminatoria:HandballOrganization.normalizeCupRound($("createPhase")?.value||"")?.label||"",
      clubId:recEnt.clubId,clubName:recEnt.clubName,
      teamEntityId:recEnt.teamEntityId,teamEntityName:recEnt.teamEntityName};
    if(!ctx.store.equipas.some(t=>t.id===rec.id&&t.season===rec.season&&t.escalao===rec.escalao))
      ctx.mutateStore(ctx.domainActions.TEAM_UPDATED,store=>{
        store.equipas.push(rec); HandballOrganization.applyOrganization(store);
      },{snapshotKeys:["equipas","organizacao"]});
    save(); renderCreateTab(); renderTabs();
    mostrarMensagem("Equipa criada na base local e marcada para sincronizar com a Drive: "+name);
  };
  const criarDoFormulario=async(teste)=>{
    const season=$("createSeason").value,esc=escalaoComGenero($("createEscalaoBase").value,$("createGenero").value);
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    if(!home||!away)return mostrarMensagem("Escreve as duas equipas, ou sincroniza com a Drive para as carregar.");
    if(HandballIdentity.sameTeamIdentity(home,away))return mostrarMensagem("As duas equipas têm de ser diferentes.");
    if($("createGameBtn").dataset.preparadoFimSemana&&!officialCompletoDisponivel()&&
      (!rosterForTeam(home,season,esc).length||!rosterForTeam(away,season,esc).length))
      await garantirOfficialCompleto();
    const jornada=($("createJornada").value.match(/\d+/)||[""])[0];
    const created=criarJogoComEquipas({season,escalao:esc,
      escalaoBase:$("createEscalaoBase").value,genero:$("createGenero").value,home,away,
      countryName:$("createCountry")?.value.trim()||"Portugal",
      competition:$("createCompetition").value.trim()||"Campeonato",
      phaseLabel:$("createPhase")?.value.trim()||"",
      jornada:jornada?"J"+String(+jornada).padStart(2,"0"):"",
      date:$("createDate").value||localIsoDate(),fpaGame:$("createFpa").value.trim()},teste);
    if(!created)return mostrarMensagem(ctx.lastCreateGameError||"Não foi possível criar o jogo com estas equipas.");
    if(teste)mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+" jogadoras) x "+away+
      " ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
    else{
      const g=created.game;
      const prior=ctx.store.games.filter(x=>x.id!==g.id&&x.season===season&&normalizeEscalao(x.escalao)===esc&&x.finished&&!x.teste);
      const agg=Object.values(aggregateEvents(prior,{allowAnaliseVideo:true}).teams).find(t=>HandballIdentity.sameTeamIdentity(t.name,away));
      g.preGameSnapshot=agg?`Resumo ${away} antes do jogo: ${agg.games} jogo(s), ${agg.goals} golos marcados, ${agg.conceded} sofridos, xG ${agg.xg.toFixed(2).replace(".",",")}, ${agg.perdas+agg.roubos} perdas sem remate.`:
        `Sem jogos terminados de ${away} nesta época/escalão na base.`;
      save();render();
    }
  };
  $("createGameBtn").onclick=()=>criarDoFormulario(false);
  $("createTestGameBtn").onclick=()=>criarDoFormulario(true);
  if(preserved&&Object.keys(preserved.fields||{}).length){
    restoreFormState($("panel-inicio"),preserved);
    ["createSeason","createEscalaoBase","createGenero","createHome","createAway","createCompetition"].forEach(id=>{
      const el=$(id); if(el&&preserved.fields[id])el.dispatchEvent(new Event("change",{bubbles:true}));});
  }
}

const crestHtml=(name,escalao,logoOverride)=>{const url=safeImageUrl(logoOverride||logoEquipaUrl(name,escalao));
  const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
  return url?`<span class="crest"><img src="${escHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-img-fallback></span>`
    :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
export function renderCoachTab(){
  const panel=$("panel-coach");if(!panel)return;
  const preserved=captureFormState(panel);
  if(recoveryForceDefaults&&preserved&&preserved.fields){
    Object.keys(preserved.fields).forEach(id=>{
      if(id.startsWith("recovery-"))delete preserved.fields[id];});
    recoveryForceDefaults=false;
  }
  panel.innerHTML=`<section class="hm-card hm-card-pad coachCard"><div class="screenHero coachHero">
    <span class="screenEyebrow">Sistema Treinador · Coach OS</span><h2>Coach OS</h2>
    ${HandballGestao.activeTeamSelectorHtml(ctx.store.gestao,HandballGestao.gestaoSeasonFor(ctx.store,localIsoDate()))}
    <nav class="coachAnchors" aria-label="Âncoras Coach OS">${[["semana","Semana"],["carga","Carga"],["prioridades","Prioridades"],["recuperacao","Recuperação"],["cobertura","Cobertura"],["entrevista","Entrevista"]].map(([k,l])=>`<button type="button" class="hm-btn" data-coach-anchor="${k}">${l}</button>`).join("")}</nav></div></section>
  ${coachOsHtml(ctx.store,new Date(),crestHtml,{recoveryEditing})}
  ${HandballCoachCoverage.coachCoverageHtml(ctx.store,{
    driveConfigured:!!(ctx.driveConfig.clientId||ctx.driveConfig.apiKey||ctx.driveConfig.folderId),
    folderChosen:!!ctx.driveConfig.folderId,
    lastSync:ctx.driveConfig.lastSync||"",pending:!!ctx.store.pendingDriveSync,
    revision:ctx.driveConfig.lastRemoteRevision||ctx.driveConfig.lastRevision||"",
    lastSyncError:ctx.driveConfig.lastSyncError||""},new Date())}`;
  if(preserved&&Object.keys(preserved.fields||{}).length)restoreFormState(panel,preserved);
  ["semana","carga","prioridades","recuperacao"].forEach(k=>{
    const el=panel.querySelector(`[data-coach-section="${k}"]`);if(el)el.id="coach-"+k;});
  panel.querySelectorAll("[data-active-team]").forEach(btn=>btn.onclick=()=>{
    const season=HandballGestao.gestaoSeasonFor(ctx.store,localIsoDate());
    if(HandballGestao.currentMyTeamsForSeason(ctx.store.gestao,season)
      .some(t=>t.teamEntityId===btn.dataset.activeTeam)){
      HandballGestao.setActiveTeamForSeason(season,btn.dataset.activeTeam);
      Object.keys(recoveryEditing).forEach(k=>delete recoveryEditing[k]);
      recoveryForceDefaults=true;renderCoachTab();}});
  panel.querySelectorAll("[data-coach-anchor]").forEach(btn=>btn.onclick=()=>{
    const el=document.getElementById("coach-"+btn.dataset.coachAnchor);if(!el)return;
    if(el.tagName==="DETAILS")el.open=true;
    el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
    el.setAttribute("tabindex","-1");el.focus({preventScroll:true});});
  const recoveryEscalao=key=>coachOs(ctx.store,new Date()).escaloes.find(e=>e.key===key);
  document.querySelectorAll("[data-recovery-edit]").forEach(btn=>btn.onclick=()=>{
    recoveryEditing[btn.dataset.recoveryEdit]=btn.dataset.recoveryId;
    recoveryForceDefaults=true; renderCoachTab();
    document.querySelector(`[data-recovery-form="${CSS.escape(btn.dataset.recoveryEdit)}"]`)
      ?.scrollIntoView({behavior:"smooth",block:"center"});
  });
  document.querySelectorAll("[data-recovery-cancel]").forEach(btn=>btn.onclick=()=>{
    delete recoveryEditing[btn.dataset.recoveryCancel];
    recoveryForceDefaults=true; renderCoachTab();
  });
  document.querySelectorAll("[data-recovery-delete]").forEach(btn=>btn.onclick=async()=>{
    const key=btn.dataset.recoveryDelete,id=btn.dataset.recoveryId;
    const record=HandballRecovery.normalizeRecovery(ctx.store.recuperacao)
      .records.find(r=>r.id===id);
    if(!record)return;
    if(!await confirmarNaApp("Apagar o registo de recuperação de "+
      (record.numero!=null?record.numero+" ":"")+record.nome+" ("+record.date+
      ", "+record.escalao+")? Fica tombstone para não voltar na sincronização."))return;
    try{
      ctx.mutateStore(ctx.domainActions.RECOVERY_UPDATED,store=>{
        store.recuperacao=HandballRecovery.removeRecoveryRecord(store.recuperacao,id);
        store.pendingDriveSync=true;
      },{snapshotKeys:["recuperacao"],validate:"recuperacao"});
    }catch(e){return mostrarMensagem("Não foi possível apagar: "+(e.message||e));}
    delete recoveryEditing[key]; recoveryForceDefaults=true;
    save(); renderCoachTab();
    mostrarMensagem("Registo de recuperação apagado neste aparelho e marcado para sincronizar com a Drive.");
  });
  document.querySelectorAll("[data-recovery-save]").forEach(btn=>btn.onclick=()=>{
    const key=btn.dataset.recoverySave, esc=recoveryEscalao(key);
    if(!esc)return;
    const field=name=>$("recovery-"+key.replace(/[^a-zA-Z0-9_-]/g,"-")+"-"+name);
    const existingId=field("id").value;
    const existing=existingId?HandballRecovery.normalizeRecovery(ctx.store.recuperacao)
      .records.find(r=>r.id===existingId):null;
    const athleteIndex=field("athlete").value===""?-1:Number(field("athlete").value);
    const athlete=esc.recoveryAthletes[athleteIndex]||existing;
    if(!athlete)return mostrarMensagem("Escolhe a atleta. Sem plantel conhecido nesta equipa, sincroniza a Drive primeiro; nada foi inventado.");
    if(field("date").value>localIsoDate())
      return mostrarMensagem("Data futura não é registo de recuperação. Escolhe hoje ou um dia passado; nada foi guardado.");
    const numberOrNull=value=>value===""?null:Number(String(value).replace(",","."));
    const record={
      id:existingId||("rec-"+Date.now().toString(36)+"-"+
        Math.random().toString(36).slice(2,9)),
      date:field("date").value, escalao:esc.label,
      team:athlete.team||existing?.team||esc.teamName||esc.clubName||"",
      clubId:esc.clubId, clubName:esc.clubName,
      teamEntityId:esc.teamEntityId, teamEntityName:esc.teamEntityName,
      cipa:athlete.cipa||"", numero:athlete.numero??null, nome:athlete.nome,
      sleepHours:numberOrNull(field("sleep").value),
      sleepQuality:numberOrNull(field("quality").value),
      pain:numberOrNull(field("pain").value),
      painArea:field("area").value, availability:field("availability").value,
      readiness:field("readiness").value, notes:field("notes").value,
      createdAt:existing?.createdAt||"", updatedAt:""
    };
    try{
      ctx.mutateStore(ctx.domainActions.RECOVERY_UPDATED,store=>{
        store.recuperacao=HandballRecovery.upsertRecoveryRecord(store.recuperacao,record);
        store.pendingDriveSync=true;
      },{snapshotKeys:["recuperacao"],validate:"recuperacao"});
    }catch(e){return mostrarMensagem("Registo não guardado: "+(e.message||e));}
    delete recoveryEditing[key]; recoveryForceDefaults=true;
    save(); renderCoachTab();
    mostrarMensagem("Recuperação de "+record.nome+" guardada neste aparelho ("+
      esc.label+") e marcada para sincronizar com a Drive. Sem score nem diagnóstico.");
  });
  // Alerta/atalho Coach OS abre o registo exacto: o alvo fica em
  const openCoachGestao=async btn=>{
    const tab=btn.dataset.coachGestaoTab||"agenda";
    const occurrence=btn.dataset.coachGestaoOccurrence||btn.dataset.coachGestao||"";
    const record=btn.dataset.coachGestaoRecord||"";
    const target={tab,record,occurrence,
      escalao:btn.dataset.coachGestaoEscalao||"",
      team:btn.dataset.coachGestaoTeam||"",
      teamEntityId:btn.dataset.coachGestaoTeamEntity||"",
      season:btn.dataset.coachGestaoSeason||"",source:"coach-os"};
    try{sessionStorage.setItem("hmGestaoOpen",JSON.stringify(target));}catch{}
    try{const pending=ensureLazy(["gestao"]);if(pending)await pending;
      if(occurrence&&tab==="agenda"){
        try{callModule("openGestaoOccurrence",occurrence);}catch{setTab("gestao");}
      }else{
        setTab("gestao");
        document.querySelector(`[data-gestao-tab="${tab}"]`)?.click();
      }}
    catch(e){showLazyError("gestao",e,()=>btn.click());}};
  document.querySelectorAll("[data-coach-export],[data-coach-share],[data-coach-download]")
    .forEach(btn=>btn.onclick=async()=>{
      const key=btn.dataset.coachExport||btn.dataset.coachShare||btn.dataset.coachDownload;
      const text=coachOsExportText(ctx.store,key,new Date().toISOString().slice(0,10));
      if(btn.dataset.coachShare&&navigator.share){
        try{await navigator.share({title:"Coach OS",text});return;}catch{}}
      if(btn.dataset.coachDownload){
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob([text],{type:"text/plain"}));
        a.download="coach-os-"+key+".txt";a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;}
      try{await navigator.clipboard.writeText(text);
        mostrarMensagem("Resumo Coach OS copiado.");}
      catch{mostrarMensagem(text.slice(0,180));}});
  document.querySelectorAll("[data-coach-gestao-tab],[data-coach-gestao]")
    .forEach(btn=>btn.onclick=()=>openCoachGestao(btn));
  const interviewSave=document.querySelector("[data-coach-interview-save]");
  if(interviewSave)interviewSave.onclick=()=>{
    const field=(key,name)=>$("coach-interview-"+key.replace(/[^a-zA-Z0-9_-]/g,"-")+"-"+name);
    const teams=HandballCoachCoverage.selectedCoachTeams(ctx.store,localIsoDate()).teams;
    const escalaoPatch=team=>({
      clubId:team.clubId,clubName:team.clubName,
      teamEntityId:team.teamEntityId,teamEntityName:team.teamEntityName,
      objetivo:field(team.key,"objetivo").value,objetivoData:field(team.key,"data").value,
      meta:field(team.key,"meta").value,referencia:field(team.key,"referencia").value,
      habitos:field(team.key,"habitos").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),
      jogoDestaqueId:field(team.key,"destaque").value,
      habitChecks:HandballCoachCoverage.coachPrefsForTeam(ctx.store.coachOs,team).habitChecks});
    try{
      ctx.mutateStore(ctx.domainActions.COACH_OS_UPDATED,store=>{
        store.coachOs=HandballCoachCoverage.updateCoachOsPrefs(store.coachOs,{
          accent:$("coach-interview-accent").value,
          sections:[...document.querySelectorAll("[data-coach-section]:checked")]
            .map(x=>x.dataset.coachSection),
          escaloes:Object.fromEntries(teams.map(t=>[t.key,escalaoPatch(t)]))});
        store.pendingDriveSync=true;
      },{snapshotKeys:["coachOs"],validate:"coachOs"});
    }catch(e){return mostrarMensagem("Entrevista não guardada: "+(e.message||e));}
    save(); renderCoachTab();
    mostrarMensagem("Entrevista Coach OS da equipa activa guardada neste aparelho e marcada para sincronizar com a Drive. Outra equipa preservada; campo vazio fica vazio.");
  };
  document.querySelectorAll("[data-coach-habit]").forEach(box=>box.onchange=()=>{
    try{
      ctx.mutateStore(ctx.domainActions.COACH_OS_UPDATED,store=>{
        store.coachOs=HandballCoachCoverage.toggleCoachHabit(store.coachOs,
          box.dataset.coachHabit,box.dataset.coachHabitName,localIsoDate(),box.checked);
        store.pendingDriveSync=true;
      },{snapshotKeys:["coachOs"],validate:"coachOs"});
    }catch(e){return mostrarMensagem("Hábito não guardado: "+(e.message||e));}
    save(); renderCoachTab();
  });
}
export const api = registerModule("08e-criar-hoje.mjs", { renderCreateTab, renderCoachTab }, "equipas");
