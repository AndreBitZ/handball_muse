// handball_muse dominio definicoes: 08g-navegacao.mjs (etapa 4, extraido de 08b-consulta-abas.mjs sem mudar comportamento).
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.149.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState, GENEROS, escalaoBase, normalizeGenero, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.149.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.149.0";
import { escHtml, resultLabel, safeHttpUrl, safeImageUrl, officialCollectionSeason, fmtPt, semAcentos, xgOf, isAnnulledEvent, compareRatingRows, compareGoalkeeperRows , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.149.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.149.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.149.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.149.0";
import { HandballGestao, gestaoOccurrences, gestaoAddDays, GESTAO_TYPES } from "./39-gestao.mjs?v=v8.149.0";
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
import { renderGamesTab, renderPlayersTab, renderTeamsTab, showLazyError, showRenderError } from "./08f-consulta-jogos-equipas.mjs?v=v8.149.0";
// __HM_BODY__

// Redesign etapa 1: uma so navegacao, barra lateral recolhivel em
// landscape largo (iPad/Mac) e barra inferior em portrait/telemovel.
// Icones SVG de traco, sem emoji; Mais so existe na barra inferior.
const NAV_ICONS={
 inicio:'<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
 calendario:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v5M16 3v5M4 10h16"/>',
 live:'<circle cx="12" cy="12" r="3"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4.5 4.5a11 11 0 0 0 0 15M19.5 4.5a11 11 0 0 1 0 15"/>',
 jogos:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v4M8 21h8M12 18v3"/>',
 equipas:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 1 3 3 3 5"/>',
 video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
 relatorios:'<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 16v-4M12 16V9M15 16v-2"/>',
 definicoes:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 mais:'<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
 jogadoras:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
 treino:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
 gestao:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 15h3M8 18h6"/>',
 coach:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 15v-3M12 15V8M16 15v-5"/>',
 campeonatos:'<circle cx="12" cy="14" r="5"/><path d="M8.5 10 6 3h4l2 4 2-4h4l-2.5 7"/>'
};
// Menu exacto: Principal / Sistema Treinador / Ferramentas (fundo).
// Portrait: Hoje Ao vivo Jogos Clubes Mais; resto vive no Mais agrupado.
const NAV_PRIMARY=[["inicio","Hoje"],["calendario","Calendário","wide"],["live","Ao vivo"],
 ["jogos","Jogos"],["equipas","Clubes"],["campeonatos","Campeonatos","wide"],
 ["video","Vídeo","wide"],["relatorios","Relatórios","wide"],["mais","Mais","narrow"]];
const NAV_SECONDARY=[["gestao","Gestão"],["coach","Coach OS"],["jogadoras","Atletas"],["treino","Treino/Foco"]];
const NAV_TOOLS=[["definicoes","Definições"]];
const navButton=([tab,label,scope])=>`<button class="hm-tab hm-tab-nav hm-btn${scope==="wide"?" navWideOnly":scope==="narrow"?" navNarrowOnly":""}" id="tab-${tab}" data-tab="${tab}" title="${label}" aria-label="${label}"><svg class="navIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${NAV_ICONS[tab]||""}</svg><span class="navLabel">${label}</span><span class="navLock" aria-hidden="true" hidden>🔒</span></button>`;
export function buildNavigation(){
  const primary=$("navPrimary"),secondary=$("navSecondary"),tools=$("navTools"),toggle=$("sidebarToggle");
  if(!primary||primary.dataset.built)return;
  primary.innerHTML=NAV_PRIMARY.map(navButton).join("");
  if(secondary)secondary.innerHTML=NAV_SECONDARY.map(navButton).join("");
  if(tools)tools.innerHTML=NAV_TOOLS.map(navButton).join("");
  primary.dataset.built="1";
  let collapsed=null;
  try{const saved=localStorage.getItem("hm_sidebar_collapsed");
    collapsed=saved==null?window.matchMedia("(max-width:1180px)").matches:saved==="1";}catch(e){collapsed=false;}
  const apply=()=>{
    document.body.classList.toggle("sidebar-collapsed",!!collapsed);
    if(toggle){toggle.textContent=collapsed?"›":"‹";
      toggle.setAttribute("aria-expanded",collapsed?"false":"true");
      toggle.setAttribute("aria-label",collapsed?"Expandir menu":"Recolher menu");
      toggle.title=collapsed?"Expandir menu":"Recolher menu";}
  };
  if(toggle)toggle.onclick=()=>{collapsed=!collapsed;apply();
    try{localStorage.setItem("hm_sidebar_collapsed",collapsed?"1":"0");}catch(e){}};
  apply();
}
let calendarRows=[],calendarMonth="",calendarDay="",calendarReposition=false,calendarScope="minhas";
const isoFixtureDate=value=>{
  const raw=String(value||"").trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(raw))return raw.slice(0,10);
  const m=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:"";
};
export function renderCalendarTab(){
  const panel=$("panel-calendario");if(!panel)return;
  const selected=($("calendarTeam")&&$("calendarTeam").value)||($("calendarEscalao")&&$("calendarEscalao").value)||"";
  const selectedCountry=($("calendarCountry")&&$("calendarCountry").value)||"";
  const selectedCompetition=($("calendarCompetition")&&$("calendarCompetition").value)||"";
  const selectedPhase=($("calendarPhase")&&$("calendarPhase").value)||"";
  const selectedType=($("calendarType")&&$("calendarType").value)||"";
  const selectedGenero=($("calendarGenero")&&$("calendarGenero").value)||"";
  const selectedBase=($("calendarEscalaoBase")&&$("calendarEscalaoBase").value)||"";
  const scopeEl=$("calendarScope"); if(scopeEl)calendarScope=scopeEl.value||calendarScope;
  const today0=new Date();today0.setMinutes(today0.getMinutes()-today0.getTimezoneOffset());
  const selectedSeason=HandballGestao.gestaoSeasonFor(ctx.store,today0.toISOString().slice(0,10));
  const selectedTeams=HandballGestao.myTeamsForSeason(ctx.store.gestao,selectedSeason);
  const selectedIds=new Set(selectedTeams.map(t=>t.teamEntityId));
  const seen=new Set();calendarRows=[];
  Object.entries((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(([key,esc])=>{
    const escalao=normalizeEscalao(esc&&esc.label||esc&&esc.escalao,key);
    [...((esc&&esc.calendario)||[]),...((esc&&esc.jogos)||[])].forEach(j=>{
      if(!j)return;const data=isoFixtureDate(j.data);
      const casaEnt=HandballOrganization.teamEntityFor(j.casa,escalao);
      const foraEnt=HandballOrganization.teamEntityFor(j.fora,escalao);
      const season=j.epoca||j.season||esc.epoca||esc.season||
        (()=>{const y=+data.slice(0,4),m=+data.slice(5,7),start=m>=7?y:y-1;
          return data?`${start}-${String(start+1).slice(2)}`:"";})();
      const parsed=HandballOrganization.parseCompetition(
        j.competicao||esc.competicao||"",{season,escalao,
          countryId:j.countryId||esc.countryId,countryName:j.countryName||j.pais||esc.countryName||esc.pais,
          phaseName:j.faseNome||esc.faseNome,zone:j.zona||esc.zona,
          officialCompetitionId:esc.prova});
      const row={...j,data,escalao,escalaoBase:escalaoBase(escalao),
        genero:normalizeGenero(j.genero||esc.genero,escalao),season,countryId:parsed.country.id,
        countryName:parsed.country.name,competicao:j.competicao||esc.competicao||"",
        competitionEntityId:parsed.competitionId,competitionName:parsed.name,
        phaseEntityId:parsed.phaseId,phaseName:parsed.phaseName,zone:parsed.zone,
        phaseLabel:parsed.phaseLabel,
        casaClubId:casaEnt.clubId,casaClubName:casaEnt.clubName,
        casaTeamEntityId:casaEnt.teamEntityId,casaTeamEntityName:casaEnt.teamEntityName,
        foraClubId:foraEnt.clubId,foraClubName:foraEnt.clubName,
        foraTeamEntityId:foraEnt.teamEntityId,foraTeamEntityName:foraEnt.teamEntityName};
      const id=[data,String(row.casa||"").toLowerCase(),String(row.fora||"").toLowerCase(),escalao].join("|");
      if(!data||seen.has(id))return;seen.add(id);calendarRows.push(row);
    });
  });
  const todayForRange=new Date();todayForRange.setMinutes(
    todayForRange.getMinutes()-todayForRange.getTimezoneOffset());
  const anchorMonth=calendarMonth||todayForRange.toISOString().slice(0,7);
  const [ay,am]=anchorMonth.split("-").map(Number);
  const firstCell=new Date(ay,am-1,1-((new Date(ay,am-1,1).getDay()+6)%7));
  const gestaoFrom=firstCell.toISOString().slice(0,10);
  const gestaoTo=gestaoAddDays(gestaoFrom,41);
  const gestaoRows=gestaoOccurrences(ctx.store,gestaoFrom,gestaoTo,{includeFap:false})
    .map(o=>({gestao:o,data:o.date,hora:o.startTime,escalao:o.escalao,
      escalaoBase:o.escalaoBase||escalaoBase(o.escalao),genero:o.genero||normalizeGenero("",o.escalao),
      season:o.season,
      casa:o.title,fora:"",casaTeamEntityId:o.teamEntityId,
      casaTeamEntityName:o.teamEntityName,foraTeamEntityId:"",
      foraTeamEntityName:"",casaClubName:o.clubName,foraClubName:"",
      countryId:o.countryId,countryName:o.countryName,competitionEntityId:"",
      competitionName:"",phaseEntityId:"",phaseLabel:"",type:o.type,
      recinto:o.location,jornada:""}));
  const fapOverlay=new Map(gestaoOccurrences(ctx.store,gestaoFrom,gestaoTo,{includeFap:true})
    .filter(o=>o.source==="fap").map(o=>[o.fapRef,o]));
  calendarRows.forEach(j=>{j.type="jogo";
    j.gestao=fapOverlay.get(HandballGestao.gestaoOfficialRef(j.escalao,j))||null;});
  calendarRows=calendarRows.concat(gestaoRows);
  const today=new Date();today.setMinutes(today.getMinutes()-today.getTimezoneOffset());
  const todayIso=today.toISOString().slice(0,10);
  const teamOptions=[...new Map(calendarRows.flatMap(j=>[
    [j.casaTeamEntityId,{id:j.casaTeamEntityId,name:j.casaTeamEntityName,club:j.casaClubName,escalao:j.escalao}],
    [j.foraTeamEntityId,{id:j.foraTeamEntityId,name:j.foraTeamEntityName,club:j.foraClubName,escalao:j.escalao}]])).values()]
    .sort((a,b)=>a.club.localeCompare(b.club,"pt")||a.escalao.localeCompare(b.escalao,"pt"));
  const countryOptions=[...new Map(calendarRows.map(j=>[j.countryId,
    {id:j.countryId,name:j.countryName}])).values()];
  const competitionOptions=[...new Map(calendarRows.map(j=>[j.competitionEntityId,
    {id:j.competitionEntityId,label:j.competitionName+" · "+j.season}])).values()]
    .sort((a,b)=>a.label.localeCompare(b.label,"pt"));
  const phaseOptions=[...new Map(calendarRows.filter(j=>j.phaseLabel)
    .map(j=>[j.phaseEntityId,{id:j.phaseEntityId,label:j.phaseLabel}])).values()]
    .sort((a,b)=>a.label.localeCompare(b.label,"pt"));
  const rows=calendarRows.filter(j=>(calendarScope!=="minhas"||
      (j.season===selectedSeason&&(selectedIds.has(j.casaTeamEntityId)||
        selectedIds.has(j.foraTeamEntityId))))&&
    (!selected||j.casaTeamEntityId===selected||
    j.foraTeamEntityId===selected||j.escalao===selected)&&
    (!selectedGenero||j.genero===selectedGenero)&&
    (!selectedBase||j.escalaoBase===selectedBase)&&
    (!selectedCountry||j.countryId===selectedCountry)&&
    (!selectedType||j.type===selectedType)&&
    (!selectedCompetition||j.competitionEntityId===selectedCompetition)&&
    (!selectedPhase||j.phaseEntityId===selectedPhase));
  if(!calendarMonth)calendarMonth=todayIso.slice(0,7);
  if(!calendarDay)calendarDay=todayIso;
  if(calendarReposition){calendarReposition=false;
    if(rows.length&&!rows.some(j=>j.data.startsWith(calendarMonth))){
      const sorted=[...rows].sort((a,b)=>a.data.localeCompare(b.data));
      const pick=sorted.find(j=>j.data>=todayIso)||sorted[sorted.length-1];
      calendarDay=pick.data;calendarMonth=pick.data.slice(0,7);}}
  const monthRows=rows.filter(j=>j.data.startsWith(calendarMonth));
  const dayRows=rows.filter(j=>j.data===calendarDay)
    .sort((a,b)=>String(a.hora).localeCompare(String(b.hora)));
  const fmt=d=>new Date(d+"T12:00:00").toLocaleDateString("pt-PT",
    {weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const rowHtml=j=>{const i=calendarRows.indexOf(j),played=j.golosCasa!=null&&j.golosFora!=null;
    if(j.gestao&&j.type!=="jogo"){const o=j.gestao,c=o.counts;
      return `<article class="calendarRow agendaDetailRow"><div class="calendarWhen"><b>${escHtml(j.hora||"hora por definir")}</b><span>${escHtml(j.escalao)}</span></div>
      <div class="calendarMatch"><b>${escHtml(o.title)}</b>
      <small>${escHtml(GESTAO_TYPES.find(t=>t.key===o.type)?.label||o.type)} · ${escHtml(o.teamEntityName||o.teamName)}${o.location?" · "+escHtml(o.location):""} · convocadas ${c.convocadas} · não responderam ${c.intencao["nao-respondeu"]}/${c.intencaoDenominador??c.convocadas} · presentes ${c.presentes}/${c.presencaDenominador??c.convocadas}</small></div>
      <button class="hm-btn" data-calendar-gestao="${escHtml(o.occurrenceId)}">Abrir Gestão</button></article>`;}
    const c=j.gestao?.counts;
    return `<article class="calendarRow agendaDetailRow"><div class="calendarWhen"><b>${escHtml(j.hora||"hora por confirmar")}</b><span>${escHtml(j.escalao)}</span></div>
    <div class="calendarMatch"><b>${escHtml(j.casaTeamEntityName||j.casa||"?")} <span>x</span> ${escHtml(j.foraTeamEntityName||j.fora||"?")}</b>
    <small>${escHtml(j.casaClubName||"")} · ${escHtml(j.foraClubName||"")}${j.jornada?" · "+escHtml(j.jornada):""}${j.competitionName?" · "+escHtml(j.competitionName):""}${j.phaseLabel?" · "+escHtml(j.phaseLabel):""}${j.recinto?" · "+escHtml(j.recinto):""}${c?" · convocadas "+c.convocadas+" · não responderam "+c.intencao["nao-respondeu"]+"/"+(c.intencaoDenominador??c.convocadas):""}</small></div>
    <span class="row">${played?`<strong class="calendarScore">${escHtml(j.golosCasa)}–${escHtml(j.golosFora)}</strong>`
      :`<button class="hm-btn" data-calendar-prepare="${i}">Preparar</button>`}
    ${j.gestao?`<button class="hm-btn" data-calendar-gestao="${escHtml(j.gestao.occurrenceId)}">Convocatória</button>`:""}</span></article>`;};
  const [my,mm]=calendarMonth.split("-").map(Number);
  const first=new Date(my,mm-1,1),startOffset=(first.getDay()+6)%7;
  const monthTitle=first.toLocaleDateString("pt-PT",{month:"long",year:"numeric"});
  const byDay=new Map();rows.forEach(j=>{if(!byDay.has(j.data))byDay.set(j.data,[]);byDay.get(j.data).push(j);});
  const cells=Array.from({length:42},(_,n)=>{
    const d=new Date(my,mm-1,1-startOffset+n);
    const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const evs=(byDay.get(iso)||[]).sort((a,b)=>String(a.hora).localeCompare(String(b.hora)));
    const cls=["agendaDay",d.getMonth()!==mm-1?"agendaOutside":"",iso===todayIso?"agendaToday":"",iso===calendarDay?"agendaSelected":""].join(" ");
    const chips=evs.slice(0,3).map(j=>`<span class="agendaChip ${j.escalao.includes("Sub18")?"agendaSub18":j.escalao.includes("Sénior")?"agendaSenior":"agendaOther"}">${escHtml(j.hora||"")} ${j.type==="jogo"?escHtml(j.casaTeamEntityName||j.casa||"")+" x "+escHtml(j.foraTeamEntityName||j.fora||""):escHtml((GESTAO_TYPES.find(t=>t.key===j.type)?.label||j.type)+" · "+j.casa)}</span>`).join("");
    return `<button type="button" class="hm-btn ${cls}" data-calendar-day="${iso}" aria-pressed="${iso===calendarDay}" aria-label="${escHtml(fmt(iso))}, ${evs.length} evento(s)"><b>${d.getDate()}</b>${chips}${evs.length>3?`<small>+${evs.length-3}</small>`:""}</button>`;
  }).join("");
  panel.innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Calendário · Agenda</span>
    <h2>Agenda mensal</h2><p>Toca num dia para ver jogos e eventos de gestão e preparar. <b>As minhas equipas</b> mostra só equipas treinadas de ${escHtml(selectedSeason)}; <b>Todas</b> é contexto de análise (países, épocas, clubes, géneros, escalões e campeonatos).</p>
    <div class="heroStats"><div class="heroStat"><b>${selectedTeams.length}</b><span>equipas treinadas em ${escHtml(selectedSeason)}</span></div>
    <div class="heroStat"><b>${monthRows.length}</b><span>eventos neste mês no filtro</span></div>
    <div class="heroStat"><b>${calendarScope==="minhas"?"As minhas":"Todas"}</b><span>contexto do calendário</span></div></div></div>
    ${calendarScope==="minhas"&&!selectedTeams.length?`<p class="hint">Sem equipas treinadas seleccionadas para ${escHtml(selectedSeason)}; nada foi assumido. Escolhe em Gestão · As minhas equipas ou muda para Todas para análise.</p>`:""}
    <div class="filters">
    <label>Contexto <select id="calendarScope">
      <option value="minhas"${calendarScope==="minhas"?" selected":""}>As minhas equipas</option>
      <option value="todas"${calendarScope==="todas"?" selected":""}>Todas</option></select></label>
    <label>Género <select id="calendarGenero"><option value="">Todos os géneros</option>
    ${GENEROS.map(g=>`<option value="${g.key}"${g.key===selectedGenero?" selected":""}>${g.label}</option>`).join("")}</select></label>
    <label>Escalão <select id="calendarEscalaoBase"><option value="">Todos os escalões</option>
    ${["Sénior","Sub18","Sub16","Sub14","Sub12"].map(x=>`<option${x===selectedBase?" selected":""}>${x}</option>`).join("")}</select></label>
    <label>País <select id="calendarCountry"><option value="">Todos os países</option>
    ${countryOptions.map(t=>`<option value="${escHtml(t.id)}" ${t.id===selectedCountry?"selected":""}>${escHtml(t.name)}</option>`).join("")}</select></label>
    <label>Equipa <select id="calendarTeam"><option value="">Todas as equipas</option>
    ${teamOptions.map(t=>`<option value="${escHtml(t.id)}" ${t.id===selected?"selected":""}>${escHtml(t.name)} · ${escHtml(t.escalao)}</option>`).join("")}</select></label>
    <label>Competição <select id="calendarCompetition"><option value="">Todas as competições</option>
    ${competitionOptions.map(t=>`<option value="${escHtml(t.id)}" ${t.id===selectedCompetition?"selected":""}>${escHtml(t.label)}</option>`).join("")}</select></label>
    <label>Fase/zona <select id="calendarPhase"><option value="">Todas as fases/zonas</option>
    ${phaseOptions.map(t=>`<option value="${escHtml(t.id)}" ${t.id===selectedPhase?"selected":""}>${escHtml(t.label)}</option>`).join("")}</select></label>
    <label>Tipo <select id="calendarType"><option value="">Jogos e gestão</option>
    ${GESTAO_TYPES.map(t=>`<option value="${t.key}" ${t.key===selectedType?"selected":""}>${t.label}</option>`).join("")}</select></label></div>
    <div class="agendaHead"><button class="hm-btn" data-calendar-month="-1" aria-label="Mês anterior">‹</button>
    <h3>${escHtml(monthTitle)}</h3><button class="hm-btn" data-calendar-month="today">Hoje</button>
    <button class="hm-btn" data-calendar-month="1" aria-label="Mês seguinte">›</button></div>
    <div class="agendaWeek">${["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d=>`<span>${d}</span>`).join("")}</div>
    <div class="agendaGrid" role="grid" aria-label="Agenda de ${escHtml(monthTitle)}">${cells}</div>
    <section class="agendaDetail"><h3>${escHtml(fmt(calendarDay))}</h3>
    ${dayRows.length?[...new Set(dayRows.map(j=>j.escalao))].sort().map(esc=>
      `<section data-calendar-escalao-group="${escHtml(esc)}"><h4>${escHtml(esc)}</h4>
      <div class="calendarList">${dayRows.filter(j=>j.escalao===esc).map(rowHtml).join("")}</div></section>`).join("")
      :'<p class="emptyState">Sem eventos neste dia com os filtros actuais.</p>'}</section>
    ${calendarRows.length?"":'<p class="emptyState">Calendário oficial ainda não está neste aparelho. Sincroniza com a Drive em Definições; nada é inventado.</p>'}
    </section>`;
  panel.querySelectorAll("[data-calendar-day]").forEach(btn=>btn.onclick=()=>{
    calendarDay=btn.dataset.calendarDay;calendarMonth=calendarDay.slice(0,7);renderCalendarTab();});
  panel.querySelectorAll("[data-calendar-month]").forEach(btn=>btn.onclick=()=>{
    if(btn.dataset.calendarMonth==="today"){calendarDay=todayIso;calendarMonth=todayIso.slice(0,7);}
    else{const d=new Date(my,mm-1+Number(btn.dataset.calendarMonth),1);
      calendarMonth=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
      calendarDay=calendarMonth+"-01";}
    renderCalendarTab();});
  ["calendarScope","calendarGenero","calendarEscalaoBase","calendarCountry","calendarTeam","calendarCompetition","calendarPhase","calendarType"].forEach(id=>{
    const filter=$(id);if(filter)filter.onchange=()=>{calendarReposition=true;renderCalendarTab();};});
  panel.querySelectorAll("[data-calendar-gestao]").forEach(btn=>btn.onclick=async()=>{
    const pending=ensureLazy(["gestao"]);
    try{if(pending)await pending;callModule("openGestaoOccurrence",btn.dataset.calendarGestao);}
    catch(e){showLazyError("gestao",e,()=>btn.click());}});
  panel.querySelectorAll("[data-calendar-prepare]").forEach(btn=>btn.onclick=()=>{
    const j=calendarRows[Number(btn.dataset.calendarPrepare)];if(!j)return;
    setTab("inicio");
    const mineHome=selectedIds.has(j.casaTeamEntityId)||(!selectedIds.has(j.foraTeamEntityId)&&HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,j.casa));
    const y=+j.data.slice(0,4),m=+j.data.slice(5,7),start=m>=7?y:y-1;
    if($("createSeason"))$("createSeason").value=`${start}-${String(start+1).slice(2)}`;
    if($("createEscalao"))$("createEscalao").value=j.escalao;
    if($("createEscalaoBase"))$("createEscalaoBase").value=j.escalaoBase||escalaoBase(j.escalao);
    if($("createGenero"))$("createGenero").value=j.genero||normalizeGenero("",j.escalao)||"feminino";
    if($("createCountry"))$("createCountry").value=j.countryName||"Portugal";
    if($("createCompetition"))$("createCompetition").value=j.competitionName||j.competicao||"Campeonato";
    if($("createPhase"))$("createPhase").value=j.phaseLabel||"";
    if($("createJornada"))$("createJornada").value=j.jornada||"";
    if($("createDate"))$("createDate").value=j.data;
    if($("createFpa"))$("createFpa").value=[j.jogoNum,j.id].filter(Boolean).join(" / ");
    if($("createHome"))$("createHome").value=mineHome?j.casa:j.fora;
    if($("createAway"))$("createAway").value=mineHome?j.fora:j.casa;
    if($("createGameBtn")){$("createGameBtn").dataset.preparadoFimSemana="1";
      $("createGameBtn").dataset.clubId=mineHome?j.casaClubId:j.foraClubId;
      $("createGameBtn").dataset.teamEntityId=mineHome?j.casaTeamEntityId:j.foraTeamEntityId;
      $("createGameBtn").dataset.oppClubId=mineHome?j.foraClubId:j.casaClubId;
      $("createGameBtn").dataset.oppTeamEntityId=mineHome?j.foraTeamEntityId:j.casaTeamEntityId;
      $("createGameBtn").scrollIntoView({behavior:"smooth",block:"center"});}
    mostrarMensagem("Jogo preparado no Hoje. Confirma equipas e plantéis antes de criar; nenhum plantel foi inventado.");
  });
}
export function renderVideoTab(){
  const panel=$("panel-video");if(!panel)return;
  const games=(ctx.store.games||[]).filter(g=>g.finished&&!g.teste)
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const metaOf=g=>((ctx.store.posjogo&&ctx.store.posjogo.games)||{})[g.id]||{};
  const withVideo=games.filter(g=>{const m=metaOf(g);
    return m.videoUrl||Object.keys(m.clips||{}).length;});
  panel.innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Vídeo</span>
    <h2>Pós-jogo, cortes e revisão</h2><p>Abre directamente a aba Vídeo do jogo terminado. O vídeo continua só pós-jogo e nunca vai para a Drive.</p>
    <div class="heroStats"><div class="heroStat"><b>${games.length}</b><span>jogos terminados</span></div>
    <div class="heroStat"><b>${withVideo.length}</b><span>com YouTube ou cortes</span></div></div></div>
    ${games.length?`<div class="calendarList">${games.map(g=>{const m=metaOf(g),
      clips=Object.values(m.clips||{}),confirmed=clips.filter(c=>c.status==="confirmado").length,
      proposed=clips.filter(c=>c.status==="proposto").length;
      return `<article class="calendarRow"><div class="calendarWhen"><b>${escHtml(g.date||"")}</b><span>${escHtml(normalizeEscalao(g.escalao))}</span></div>
      <div class="calendarMatch"><b>${escHtml(g.teamName)} x ${escHtml(g.oppName)}</b>
      <small>${m.videoUrl?"YouTube ligado":"Sem YouTube ligado"} · ${clips.length} corte(s) · ${confirmed} confirmado(s) · ${proposed} por rever</small></div>
      <button class="hm-btn hm-btn-primary" data-action="abrir-jogo-video" data-id="${escHtml(g.id)}">Abrir vídeo</button></article>`;}).join("")}</div>`
    :'<p class="emptyState">Sem jogos terminados. O vídeo abre depois do Fim do jogo, a partir dos eventos registados.</p>'}
    </section>`;
}

export function renderMaisTab(){
  // Mais agrupado como a sidebar, sem duplicar Hoje/Ao vivo/Jogos/Clubes
  // que ja vivem na barra inferior portrait.
  const group=(title,items)=>`<h3 class="maisGroupLabel">${title}</h3><div class="maisGrid">${items.map(([tab,label,sub])=>
    `<button class="hm-btn maisBtn" data-mais-tab="${tab}">${label}<small>${sub}</small></button>`).join("")}</div>`;
  $("panel-mais").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Mais</span>
    <h2>O que queres consultar?</h2><p>Principal, Sistema Treinador e Ferramentas, como na barra lateral. O registo continua só em Ao vivo.</p></div>
    ${group("Principal",[["calendario","Calendário","Agenda mensal, dia tocado e preparar jogo"],
      ["campeonatos","Campeonatos","Cada campeonato isolado: classificação, confronto, atletas, mapas e tendências"],
      ["video","Vídeo","Pós-jogo, cortes e revisão"],
      ["relatorios","Relatórios","Ficha de jogo, adversário e scouting pré-jogo"]])}
    ${group("Sistema Treinador",[["gestao","Gestão","Semana, agenda, convocatórias e presenças"],
      ["coach","Coach OS","Semana, carga, prioridades, recuperação, cobertura e entrevista"],
      ["jogadoras","Atletas","Jogadoras, comparação, guarda-redes e perfis"],
      ["treino","Treino/Foco","Sessões, presença, carga e foco da semana"]])}
    ${group("Ferramentas",[["definicoes","Definições","Drive, backup, importação e diagnóstico"]])}
    </section>`;
  document.querySelectorAll("[data-mais-tab]").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.maisTab));
}
export function renderTreinoTab(){
  const last=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  $("panel-treino").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Sistema Treinador · Treino/Foco</span>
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
  const lazyNeeds=tab==="relatorios"?["relatorios"]:tab==="treino"?["relatorios","treino"]:tab==="gestao"?["gestao"]:tab==="campeonatos"?["campeonatos"]:[]; // Clubes/Hoje/Jogos: leitura local, sem lazy
  const pending=lazyNeeds.length?ensureLazy(lazyNeeds):null;
  if(pending){
    pending.then(()=>{ if(ctx.currentTab===tab)setTab(tab); })
      .catch(e=>{
        if(ctx.currentTab!==tab)return;
        // Clubes/Treino tem leitura local util sem o lazy: mostrar essa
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
  const mainTab=ctx.currentTab;
  document.querySelectorAll(".hm-tab-nav").forEach(btn=>{
    const tab=btn.dataset.tab;
    btn.classList.toggle("sel",tab===mainTab||(tab==="mais"&&["mais","calendario","campeonatos","video","relatorios","gestao","coach","jogadoras","treino","definicoes"].includes(mainTab)));
    if(tab===mainTab)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");
    btn.disabled=locked?tab!=="live":tab==="live";
    const label=(btn.querySelector(".navLabel")||{}).textContent||tab;
    const isLocked=(locked&&tab!=="live")||(!locked&&tab==="live");
    const lock=btn.querySelector(".navLock");if(lock)lock.hidden=!isLocked;
    btn.setAttribute("title",isLocked?label+" (bloqueado)":label);
    btn.setAttribute("aria-label",isLocked?label+" bloqueado":label);
  });
  $("liveLockBar").style.display=locked?"block":"none";
  $("panel-live").hidden=ctx.currentTab!=="live";
  $("panel-inicio").hidden=ctx.currentTab!=="inicio";
  $("panel-calendario").hidden=ctx.currentTab!=="calendario";
  $("panel-video").hidden=ctx.currentTab!=="video";
  $("panel-relatorios").hidden=ctx.currentTab!=="relatorios";
  $("panel-definicoes").hidden=ctx.currentTab!=="definicoes";
  $("panel-jogos").hidden=ctx.currentTab!=="jogos";
  $("panel-equipas").hidden=ctx.currentTab!=="equipas";
  $("panel-campeonatos").hidden=ctx.currentTab!=="campeonatos";
  $("panel-jogadoras").hidden=ctx.currentTab!=="jogadoras";
  $("panel-mais").hidden=ctx.currentTab!=="mais";
  $("panel-treino").hidden=ctx.currentTab!=="treino";
  $("panel-coach").hidden=ctx.currentTab!=="coach";
  $("panel-gestao").hidden=ctx.currentTab!=="gestao";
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
  buildNavigation();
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
    ctx.currentTab==="treino"?["relatorios","treino"]:
    ctx.currentTab==="gestao"?["gestao"]:
    ctx.currentTab==="campeonatos"?["campeonatos"]:[];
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
ctx.registerViewRenderer("calendario",renderCalendarTab);
ctx.registerViewRenderer("video",renderVideoTab);
ctx.registerViewRenderer("relatorios",renderReportsTab);
ctx.registerViewRenderer("definicoes",renderSettingsTab);
ctx.registerViewRenderer("jogos",renderGamesTab);
ctx.registerViewRenderer("equipas",renderTeamsTab);
ctx.registerViewRenderer("campeonatos",(...args)=>callModule("renderCampeonatosTab",...args));
ctx.registerViewRenderer("jogadoras",renderPlayersTab);
ctx.registerViewRenderer("mais",renderMaisTab);
ctx.registerViewRenderer("treino",renderTreinoTab);
ctx.registerViewRenderer("coach",(...args)=>callModule("renderCoachTab",...args));
ctx.registerViewRenderer("gestao",(...args)=>callModule("renderGestaoTab",...args));
export const api = registerModule("08g-navegacao.mjs", { buildNavigation, renderCalendarTab, renderVideoTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving }, "definicoes");
