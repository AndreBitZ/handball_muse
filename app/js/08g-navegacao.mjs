import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.170.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState, GENEROS, escalaoBase, normalizeGenero, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.170.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.170.0";
import { escHtml, resultLabel, safeHttpUrl, safeImageUrl, officialCollectionSeason, fmtPt, semAcentos, xgOf, isAnnulledEvent, compareRatingRows, compareGoalkeeperRows, RATING_FORMULA_PT, STATISTICAL_CONVENTIONS_PT, SAMPLE_RULES , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.170.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.170.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.170.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.170.0";
import { HandballGestao, gestaoOccurrences, gestaoAddDays, GESTAO_TYPES } from "./39-gestao.mjs?v=v8.170.0";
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
import { renderGamesTab, renderPlayersTab, renderTeamsTab, showLazyError, showRenderError } from "./08f-consulta-jogos-equipas.mjs?v=v8.170.0";
// __HM_BODY__

const NAV_ICONS={
 inicio:'<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
 calendario:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v5M16 3v5M4 10h16"/>',
 live:'<circle cx="12" cy="12" r="3"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4.5 4.5a11 11 0 0 0 0 15M19.5 4.5a11 11 0 0 1 0 15"/>',
 jogos:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v4M8 21h8M12 18v3"/>',
 equipas:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 1 3 3 3 5"/>',
 video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
 playbook:'<path d="M5 4h13v16H5zM9 4v16M12 9h3M12 13h3"/>',
 relatorios:'<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 16v-4M12 16V9M15 16v-2"/>',
 faq:'<path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7"/><circle cx="12" cy="17" r=".5"/><circle cx="12" cy="12" r="9"/>',
 definicoes:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 mais:'<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
 jogadoras:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
 treino:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
 gestao:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 15h3M8 18h6"/>',
 coach:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 15v-3M12 15V8M16 15v-5"/>',
 campeonatos:'<circle cx="12" cy="14" r="5"/><path d="M8.5 10 6 3h4l2 4 2-4h4l-2.5 7"/>'
};
const NAV_PRIMARY=[["inicio","Hoje"],["calendario","Calendário","wide"],["live","Ao vivo"],
 ["jogos","Jogos"],["equipas","Clubes"],["campeonatos","Campeonatos","wide"],
 ["video","Vídeo","wide"],["playbook","Playbook","wide"],
 ["relatorios","Relatórios","wide"],["mais","Mais","narrow"]];
const NAV_SECONDARY=[["gestao","Gestão"],["coach","Coach OS"],["jogadoras","Atletas"],["treino","Treino/Foco"]];
const NAV_TOOLS=[["definicoes","Definições"],["faq","FAQ"]];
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
const finishedGameForFixture=j=>{
  const refs=[j.jogoNum,j.id].filter(Boolean).map(String);
  const same=(a,b)=>HandballIdentity.sameTeamIdentity(a||"",b||"");
  const candidates=(ctx.store.games||[]).filter(g=>g.finished&&!g.teste&&
    normalizeEscalao(g.escalao)===normalizeEscalao(j.escalao)&&
    (!g.season||!j.season||g.season===j.season)&&
    ((same(g.teamName,j.casa)&&same(g.oppName,j.fora))||
     (same(g.teamName,j.fora)&&same(g.oppName,j.casa))));
  return candidates.find(g=>refs.length&&refs.some(r=>String(g.fpaGame||"").includes(r)))||
    candidates.find(g=>g.date===j.data)||
    (candidates.length===1?candidates[0]:null);
};
const videoActionHtml=g=>g?`<button class="hm-btn hm-btn-primary" data-action="abrir-jogo-video" data-id="${escHtml(g.id)}">${ctx.store.posjogo?.games?.[g.id]?.videoUrl?"Analisar vídeo":"Ligar vídeo"}</button>`:"";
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
    <span class="row">${played?`<strong class="calendarScore">${escHtml(j.golosCasa)}–${escHtml(j.golosFora)}</strong>${videoActionHtml(finishedGameForFixture(j))}`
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
    <h2>Agenda mensal</h2><p>${escHtml(selectedSeason)}</p>
    <div class="heroStats"><div class="heroStat"><b>${selectedTeams.length}</b><span>equipas treinadas em ${escHtml(selectedSeason)}</span></div>
    <div class="heroStat"><b>${monthRows.length}</b><span>eventos neste mês no filtro</span></div>
    <div class="heroStat"><b>${calendarScope==="minhas"?"As minhas":"Todas"}</b><span>contexto do calendário</span></div></div></div>
    ${calendarScope==="minhas"&&!selectedTeams.length?`<p class="hint">⚠ Sem equipas treinadas seleccionadas para ${escHtml(selectedSeason)}.</p>`:""}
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
    ${calendarRows.length?"":'<p class="emptyState">Calendário oficial ainda não está neste aparelho. Sincroniza com a Drive em Definições.</p>'}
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
    <h2>Vídeo</h2>
    <div class="heroStats"><div class="heroStat"><b>${games.length}</b><span>jogos terminados</span></div>
    <div class="heroStat"><b>${withVideo.length}</b><span>com YouTube ou cortes</span></div></div></div>
    ${games.length?`<div class="calendarList">${games.map(g=>{const m=metaOf(g),
      clips=Object.values(m.clips||{}),confirmed=clips.filter(c=>c.status==="confirmado").length,
      proposed=clips.filter(c=>c.status==="proposto").length;
      return `<article class="calendarRow"><div class="calendarWhen"><b>${escHtml(g.date||"")}</b><span>${escHtml(normalizeEscalao(g.escalao))}</span></div>
      <div class="calendarMatch"><b>${escHtml(g.teamName)} x ${escHtml(g.oppName)}</b>
      <small>${m.videoUrl?"YouTube ligado":"Sem YouTube ligado"} · ${clips.length} corte(s) · ${confirmed} confirmado(s) · ${proposed} por rever</small></div>
      ${videoActionHtml(g)}</article>`;}).join("")}</div>`
    :"<p class=\"emptyState\">Sem jogos terminados.</p>"}
    </section>`;
}


// FAQ v8.167.0: unico local das explicacoes. As vistas ficam com
// labels, valores, denominadores e avisos accionaveis. Conteudo vem
// dos textos/regras que ja existiam nas vistas e no nucleo (formula
// do rating e convencoes estatisticas sao as constantes do nucleo,
// sem copia). Busca sem acentos, acordeao nativo (teclado), sem
// animacao: Ao vivo continua estatico e reduced-motion respeitado.
/** @type {[string,[string,string][]][]} */
const FAQ_GROUPS=[
 ["Começar e navegar",[
  ["O que mostra o Hoje?","Jogos do fim de semana das equipas treinadas seleccionadas, sénior e Sub18 em separado; à segunda-feira passa ao próximo fim de semana. Preparar jogo não inventa plantel: confirma equipas e plantéis antes de criar."],
  ["Calendário: As minhas equipas ou Todas?","As minhas equipas mostra só equipas treinadas da época; Todas é contexto de análise (países, épocas, clubes, géneros, escalões e campeonatos). Toca num dia para ver jogos e eventos de gestão e preparar."],
  ["Porque está o Ao vivo bloqueado?","Sem jogo activo, Ao vivo fica bloqueada e as restantes abertas. Ao criar/preparar/retomar um jogo, abre Ao vivo e bloqueia as restantes — FAQ incluída — até ao Fim do jogo. Sair sem terminar é emergência com dupla confirmação; o jogo fica guardado por terminar e retoma-se em Jogos."],
  ["Onde está cada coisa no telemóvel/portrait?","Barra inferior: Hoje, Ao vivo, Jogos, Clubes e Mais. Em Mais, os mesmos grupos da barra lateral: Principal, Sistema Treinador e Ferramentas (Definições e FAQ). O registo continua só em Ao vivo."]]],
 ["Ao vivo e registo",[
  ["Plantéis: tocar, Entrar/Sair e GR","Em Definições, Plantéis no Ao vivo: Ambos plantéis mostra os dois plantéis lado a lado (adversária à esquerda, a tua à direita), Em campo x/7 em cima e banco abaixo; Foco posse (predefinido) mostra só a equipa com posse. Tocar no cartão selecciona equipa e jogadora para registar; Entrar/Sair mexe só no campo (máximo 7 por equipa, GR incluída) e GR escolhe a guarda-redes em campo. Substituição: Entrar no banco e tocar em quem sai; GR só entra marcada como GR."],
  ["Foco posse e popup da adversária","Foco posse é o predefinido no Ao vivo (Ambos plantéis só fica com escolha explícita em Definições). Mostra só o plantel da equipa com posse (7 em campo + banco), a faixa Posse com equipa, tempo da posse e situação, e o botão ⇄ Trocar posse. O botão Plantel da outra equipa abre um popup opaco com as 7 em campo (GR identificada), separador Banco e substituições (Entrar/Sair/GR); Cancelar fecha sem seleccionar e tocar numa atleta selecciona-a e continua o registo (eventos defensivos, bloco/roubo sofrido, falta, cartões e GR da adversária registam-se assim). A posse troca automaticamente só em roubo, perda de bola/falha técnica, defesa da GR e golo após a reposição (Trocar posse ou retomar o relógio abre a posse de quem repõe); ressalto, poste/fora, bloco, falta sofrida, 7m ganho e cartões não trocam. Cada posse fechada guarda início, fim, equipa, duração, resultado e situação; as estatísticas de posse registada (total, tempo e média por situação e por resultado) aparecem no Ao vivo (Geral), jogo terminado, equipa, perfil da atleta e relatórios, separadas das posses ligadas derivadas. Jogos antigos sem posse aberta ou em Ambos plantéis explícito ficam sem posse registada — não é reconstruída. Desfazer o último evento repõe a posse anterior; editar/apagar eventos antigos na Time Line não reescreve posses já fechadas, corrige com ⇄ Trocar posse."],
  ["Fluxo de um evento","Contexto (situação/sistema/posse) antes dos plantéis; resultado/acção ao lado do mapa. Evento sem remate grava logo. Remate: atleta → zona de campo → destino na baliza, sem botões Golo/Defesa/Fora-Poste: a baliza só aparece depois de tocar onde foi o remate e concluir volta aos plantéis. O sistema defensivo em campo muda só quando o sistema muda e fica registado em cada evento. A situação numérica (Igualdade, Superioridade, Inferioridade, 7x6) deriva das exclusões e pode ser corrigida manualmente."],
  ["Bloco Sofrido e Roubo Sofrido","Na recolha só existem Bloco Sofrido e Roubo Sofrido: a atleta tocada sofreu, depois escolhes a adversária que fez. Um evento conta para as duas (bloco +4/−4, roubo +6/−8) e no PACE conta uma vez, na equipa que sofreu."],
  ["7m com exclusão (guiado)","Três linhas por esta ordem: 7m ganho (Igualdade), exclusão (Igualdade, fora do PACE) e remate de 7m executado em Superioridade."],
  ["Cartões amarelo, 2' e vermelho","Na Recolha, com a atleta seleccionada: cartão amarelo grava Advertência, cartão escuro 2' grava Exclusão 2' e cartão vermelho grava Desqualificação (pede confirmação). Cada cartão mostra contadores da atleta e da equipa e avisa na segunda advertência, na terceira exclusão e na desqualificação — o aviso não grava nada sozinho. Advertência, exclusão e desqualificação ficam fora do PACE completo e das posses; a situação numérica deriva das exclusões activas. Pontos no rating: advertência −2, exclusões −3/−4/−6, desqualificação −12. Desfazer e editar o evento corrigem qualquer cartão."],
  ["Registo rápido, uma jogadora e voz","Registo rápido e modo uma jogadora (scouting focado) só se activam/desactivam em Definições. A voz é opcional em pt-PT, nunca substitui o toque e nunca grava sem confirmação visual."],
  ["Segundo registador","Sem tempo real seguro entre aparelhos: exporta a sessão deste jogo e envia o ficheiro ao segundo registador antes do apito; ele importa (Importar JSON/sessão) e regista no mesmo jogo; no fim exporta a sessão dele e importas aqui — os eventos fundem por identidade, sem duplicar."],
  ["Mac Principal e iPad Ao vivo/consulta?","Mac Principal: gestão, base de dados, análise, pós-jogo, TESTE local e sincronização completa estrutural. iPad Ao vivo/consulta: regista jogos reais/eventos e consulta, sem gestão estrutural, base de dados destrutiva ou edição pós-jogo. Papel antigo Pós-jogo migra para Principal sem perder dados; muda em Definições com confirmação."],["O que é o TESTE?","Jogo de teste local com equipas/plantéis reais, também no Mac Principal, com selo TESTE e apagar num toque. Não sincroniza para a Drive e fica fora de estatísticas, relatórios, perfis, scouting, foco, resumos e snapshots; só aparece em Jogos. Jogo real continua no iPad Ao vivo/consulta."]]],
 ["Baliza, mapas e destino do remate",[
  ["Baliza 1–9: como se regista?","Antes de tocar a zona de campo a baliza não está visível. Depois da zona de campo, a baliza grande 3×3 está numerada 7 8 9 / 4 5 6 / 1 2 3. A bola verde Golo vem predefinida; tocar alterna para o X vermelho Defesa, a palavra está sempre visível e volta a Golo após cada remate. Tocar 1–9 grava o interruptor; tocar na moldura grava Poste; tocar fora esquerda/direita/cima grava Fora. Botões explícitos Poste/Fora são o recurso."],
  ["Desligado, opcional ou obrigatório?","Em Definições: desligado não mostra a baliza e pede só o resultado de emergência (Golo/Defesa/Poste/Fora) depois da zona de campo; opcional (predefinido) mostra o destino com Saltar destino — Saltar pede esse mesmo resultado de emergência; obrigatório não tem Saltar."],
  ["Como ler heatmap e linhas do destino?","Tocar numa zona de campo filtra o destino dessa zona. Células: golos/defesas e eficácia com denominador n; postes na moldura, foras à volta; linhas zona→destino com espessura = quantidade (verde golo, vermelho defesa, âmbar poste, cinzento fora). A cobertura mostra remates com destino/total: remate antigo ou saltado sem destino não é inventado nem repartido. GR só conta Golo/Defesa; poste/fora não entra no denominador da GR."],
  ["Campo e cor dos mapas","Campo sempre normal, nunca espelhado: Esq à esquerda, Dir à direita nas duas partes. A cor das zonas é encolhida pela amostra (cor pálida = amostra pequena; 1/1 não parece 18/20) e o valor mostrado é golos/remates bruto, com denominador. Sem remates numa fatia não é zero de desempenho."]]],
 ["Números: xG, PACE, rating, Plus/Minus e amostras",[
  ["O que é o xG?","xG por remate entre 0 e 1, sempre positivo. xG total soma só remates com xG conhecido e mostra sempre n = remates desse recorte; xG/remate divide pelos remates com xG. Sem golos menos xG nem valores negativos nos relatórios."],
  ["PACE simples, PACE completo e posses",STATISTICAL_CONVENTIONS_PT+" Posses ligadas são ataques derivados dos eventos: exclusão, desqualificação e Time-out não criam posse; 7m ganho + exclusão + remate de 7m é uma só posse; Falta Sofrida continua o ataque; a recuperação real da bola não é registada. Usa posses para eficiência e PACE para volume/ritmo; não somes os três nem compares PACE completo com contagens antigas sem dizer qual é. A posse registada do modo Foco posse é outra leitura (posse observada com início/fim/duração/resultado/situação) e nunca se soma às posses ligadas."],
  ["Rating, contribuição/60 e confiança",RATING_FORMULA_PT+" Confiança = minutos/(minutos+30). No Ao vivo, o índice individual mostra só o top 5."],
  ["Como ler o Plus/Minus?","Golos e xG da equipa menos golos e xG sofridos enquanto o sete exacto/atleta está em campo, com minutos, posses e confiança. Não prova causalidade: colegas, adversário, GR, exclusões, situação numérica e marcador também contam. Sem histórico de sete em campo, não é inventado a partir do plantel actual. Classificação: Vantagem repetida = positivo em golos e xG, pelo menos 5 minutos e 2 períodos; Sofre sem criar = negativo em golos e xG, criação por 60 abaixo do concedido; Confirma/contradiz cruza Plus/Minus e xG por 60 com rating, contribuição/60 e confiança; amostra curta (menos de 5 minutos ou 10 posses) não decide rotação."],
  ["Amostras, rankings e percentis",`Ranking sério exige amostra: rating/golos ≥${SAMPLE_RULES.rankingMinutes} min e ${SAMPLE_RULES.rankingPoolMin} elegíveis; percentil ≥${SAMPLE_RULES.percentilePoolMin} elegíveis; finalização ≥${SAMPLE_RULES.finishingShots} remates; Plus/Minus ≥60 min de sete real; GR ≥${SAMPLE_RULES.goalkeeperFaced} enfrentados com minutos e ${SAMPLE_RULES.rankingPoolMin} elegíveis. Sem amostra, o valor bruto e o denominador ficam visíveis e o ranking/percentil não é inventado. Um jogo só é ruído.`]]],
 ["Jogos, Clubes, Campeonatos e Relatórios",[
  ["Como se organiza a base?","País → Época → Clube → Equipa do escalão → Competições → Fases/zonas → Jogos. Campeonato e Taça são participações da mesma equipa, sem duplicar plantel nem histórico. Escalão é atributo/filtro; sénior e Sub18 nunca se misturam. Clubes mostra só cards: tocar numa equipa abre acumuladas colectivas e plantel; tocar numa atleta abre só o individual."],
  ["Dados obtidos vs Dados FAP","Dados obtidos são os registados na app; Dados FAP são oficiais (portal/boletins) e ficam sempre separados, nunca somados. Plantéis FAP são acumulados dos boletins de jogos realizados, não plantéis inscritos completos. Divergências internas da FPA ficam guardadas como estão e assinaladas. A FAP complementa equipas criadas (CIPA primeiro) sem duplicar; o nome não tem de coincidir com o da federação."],
  ["Posições: manual ou FAP?","Posição manual manda sempre, incluindo manual vazia; sem manual, só a FAP preenche quando tem posição. Sem posição registada fica posição por definir — nada é inventado."],
  ["Campeonatos e Relatórios","Campeonatos começa em cards, um âmbito de cada vez: classificação e acumuladas só desse campeonato/fase, sem limitar às minhas equipas. A classificação obtida usa só jogos registados na app (pontos 3/2/1) e não é a oficial. Relatórios: ficha de jogo, ficha de adversário/scouting, resumo e foco da semana, sempre com as duas equipas confrontadas e Dados obtidos separados dos Dados FAP."]]],
 ["Vídeo e Playbook",[
  ["Vídeo: o que faz e onde fica?","Só pós-jogo e só YouTube (link não listado): os cortes automáticos nascem dos eventos, usando tempo de jogo e tempo real contínuo (paragens incluídas), e são revistos depois. O vídeo nunca vai para a Drive; sincronizam só metadados (cortes, listas, calibração). Sem tempo real antigo, usam-se âncoras com confiança menor, sem inventar paragens. Filmagem parcial: zona não filmada é não observada, nunca zero. Na agenda de jogos realizados e em Jogos, Analisar vídeo abre directamente esse jogo terminado na aba Vídeo/Cortes quando o YouTube está ligado; sem ligação, Ligar vídeo abre a mesma aba para colar o link."],
  ["Playbook e jogada nomeada","Biblioteca única por equipa, época e escalão (fase, sistema, variantes), nasce vazia e sincroniza na Drive. Criar/editar/activar é no Playbook; em Definições fica só o interruptor Jogada nomeada do Ao vivo. Sem jogada registada nos eventos não há atribuição inventada."]]],
 ["Gestão, Coach OS, Atletas e Treino/Foco",[
  ["As minhas equipas e Equipa a trabalhar","A análise é de analista (todas as equipas, países, géneros, escalões e campeonatos). Gestão, Coach OS e Hoje usam só As minhas equipas seleccionadas por época, com função, início/fim, principal e género explícito separado do escalão. Gestão e Coach OS trabalham uma Equipa a trabalhar de cada vez, seguindo as equipas actuais de treinador e as datas — não é onde clicas."],
  ["Gestão e Coach OS: limites","Sem contas nem chat interno; modelos de comunicação usam marcadores {data} {hora} {local} {titulo} {equipa} {escalao} {chegada} {transporte} {texto}. Coach OS é uma página de decisão (Semana, Carga, Prioridades, Recuperação, Cobertura, Entrevista), sénior/Sub18 separados, recuperação manual descritiva, sem score mágico nem diagnóstico e sem fonte de saúde externa. Disponibilidade regista estado sem diagnóstico, tratamento ou medicação; incluir continua decisão tua. Sinais de recuperação: sono <7 h, qualidade ≤2/5, dor ≥5/10, disponibilidade limitada/indisponível ou prontidão cautela/não pronta — não combinam num score. Risco de carga 14 dias: jogo ≥150', total ≥420', RPE×min ≥3000 ou último RPE ≥9."],
  ["Atletas: uma atleta, várias equipas","Atleta global por CIPA (oculto no ecrã: só número, primeiro e último nome). Pode pertencer a dois escalões de formação ou formação+sénior na mesma época; remover uma ligação não apaga as outras. Rendimento é por equipa/escalão; carga física soma entre equipas porque o corpo é um, com detalhe por equipa."],
  ["Treino/Foco e carga","Sessões com data, equipa/escalão, foco, duração, presença e RPE 1–10 por atleta; sincroniza na Drive. O foco da semana nasce do último jogo, separado por escalão. Sem RPE registado não se inventa carga. Objectivos activos recomendados: 2–4 por atleta/escalão."]]],
 ["Definições, sincronização, actualização e privacidade",[
  ["Sincronização Drive: como decide?","Por ascendência da revisão, não pelo relógio: descendente directo avança/descarrega, divergente funde registos e tombstones, e o mesmo registo editado nos dois aparelhos pede a tua escolha, sem perda silenciosa. Segunda sincronização igual escreve 0 fragmentos. Nunca sincroniza ao ligar nem cria pasta paralela; aparelho novo inspecciona em só leitura e pára se houver risco."],
  ["Drive fragmentada e espelho central","Com a fragmentada ligada (predefinido), a sincronização normal grava só fragmentos alterados e depois o manifesto; sem alterações não reescreve nada. A base central é espelho diário/manual/recuperação. Não mistures aparelhos com fragmentada ligada e desligada."],
  ["Actualização da app","Aparelho configurado abre directamente no Hoje, sem PIN. Versão nova aparece como notificação visível; Actualizar agora força instalação/activação num clique, sem limpar caches nem dados. Detectar não recarrega sozinho e jogo activo adia. Confirma a versão no rodapé na segunda abertura: publicada não é o mesmo que vista no aparelho."],
  ["Dados locais, credenciais e privacidade","Os dados ficam neste aparelho até apagares (apagar pede confirmação) e na Drive handballmuse. Client ID/API key Google ficam só neste aparelho, mascarados, nunca mostrados outra vez nem entram na Drive, backups, exports ou fotografias — não os envies na conversa nem em fotografia. CIPA e data de nascimento ficam ocultos; na base guarda-se só o ano de nascimento. Vídeo YouTube não listado não é segredo: não partilhes o link sem autorização."],
  ["Base de dados: quem manda?","Tu crias/editas/apagas épocas, países, clubes, campeonatos/fases, equipas, escalões e atletas, com prévia de impacto, fusão/reatribuição ou cascata explícita, backup/undo e tombstones. Muse e FAP só contribuem: complementam, não recriam o que apagaste nem substituem o que editaste."]]]
];
export function renderFaqTab(){
  const panel=$("panel-faq");if(!panel)return;
  panel.innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Ferramentas · FAQ</span>
    <h2>Como funciona e como se lê?</h2>
    <div class="heroStats"><div class="heroStat"><b>${FAQ_GROUPS.reduce((n,g)=>n+g[1].length,0)}</b><span>respostas</span></div>
    <div class="heroStat"><b>${FAQ_GROUPS.length}</b><span>temas</span></div></div></div>
    <div class="faqSearch"><label for="faqSearchInput">Pesquisar na FAQ</label>
    <input id="faqSearchInput" type="search" autocomplete="off" placeholder="Ex.: PACE, baliza, sincronização, rating">
    <button type="button" class="hm-btn" id="faqClearBtn" hidden>Limpar</button></div>
    <p class="hint" id="faqCount" role="status" aria-live="polite"></p>
    <div id="faqGroups">${FAQ_GROUPS.map(([title,items])=>`<section class="faqGroup" data-faq-group>
      <h3>${escHtml(title)}</h3>${items.map(([q,a])=>`<details class="faqItem" data-faq-item data-faq-text="${escHtml(semAcentos((title+" "+q+" "+a).toLowerCase()))}">
      <summary>${escHtml(q)}</summary><p>${escHtml(a)}</p></details>`).join("")}</section>`).join("")}</div>
    <p class="emptyState" id="faqEmpty" hidden>Sem respostas para esta pesquisa. Limpa a pesquisa ou tenta outra palavra.</p>
    </section>`;
  const input=$("faqSearchInput"),clear=$("faqClearBtn"),count=$("faqCount"),empty=$("faqEmpty");
  const apply=()=>{
    const q=semAcentos((input.value||"").toLowerCase()).trim();
    let shown=0;
    panel.querySelectorAll("[data-faq-group]").forEach(group=>{
      let groupShown=0;
      group.querySelectorAll("[data-faq-item]").forEach(item=>{
        const hit=!q||q.split(/\s+/).every(w=>item.dataset.faqText.includes(w));
        item.hidden=!hit; if(hit){groupShown++;shown++; if(q)item.open=true;}
      });
      group.hidden=!groupShown;
    });
    clear.hidden=!q; empty.hidden=shown>0;
    count.textContent=q?shown+" resposta(s) para “"+input.value.trim()+"”":"";
  };
  input.oninput=apply;
  clear.onclick=()=>{input.value="";panel.querySelectorAll("[data-faq-item]").forEach(i=>i.open=false);apply();input.focus();};
  apply();
}

export function renderMaisTab(){
  const group=(title,items)=>`<h3 class="maisGroupLabel">${title}</h3><div class="maisGrid">${items.map(([tab,label])=>
    `<button class="hm-btn maisBtn" data-mais-tab="${tab}">${label}</button>`).join("")}</div>`;
  $("panel-mais").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Mais</span>
    <h2>Mais</h2></div>
    ${group("Principal",[["calendario","Calendário"],["campeonatos","Campeonatos"],
      ["video","Vídeo"],["playbook","Playbook"],["relatorios","Relatórios"]])}
    ${group("Sistema Treinador",[["gestao","Gestão"],["coach","Coach OS"],
      ["jogadoras","Atletas"],["treino","Treino/Foco"]])}
    ${group("Ferramentas",[["definicoes","Definições"],["faq","FAQ"]])}
    </section>`;
  document.querySelectorAll("[data-mais-tab]").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.maisTab));
}
export function renderTreinoTab(){
  const last=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  $("panel-treino").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Sistema Treinador · Treino/Foco</span>
    <h2>Treino/Foco</h2>
    <div class="heroStats"><div class="heroStat"><b>${last?scoreOf(last).join("–"):"—"}</b><span>${last?escHtml(last.teamName)+" x "+escHtml(last.oppName):"sem jogo terminado"}</span></div>
    <div class="heroStat"><b>${(ctx.store.treinos||[]).length}</b><span>sessões registadas</span></div></div></div>
    ${last?`<p class="hint">Último jogo: ${escHtml(last.date)} · ${escHtml(last.escalao)}</p>
    <p class="row"><button class="hm-btn hm-btn-primary" id="treinoFocoBtn" style="flex:1;padding:16px">Gerar foco de treino do último jogo</button></p>`
    :"<p class=\"emptyState\">Sem jogos terminados registados.</p>"}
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
  const activePostgame=activeUnfinishedGame();
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="principal"&&
      !(activePostgame&&activePostgame.teste)) {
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
  const active=activeUnfinishedGame();
  if(ctx.driveConfig&&ctx.driveConfig.deviceRole==="principal")
    return !!(active&&active.teste);
  return !!active;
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
  ctx.dispatch({type:ctx.centralActionTypes.TAB_CHANGED,payload:{tab}});
  if(ctx.store.uiTab!==tab)
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.uiTab=tab;
    },{snapshotKeys:["uiTab"]});
  renderTabs();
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
        try{ if(tab==="treino")redrawPreserving(tab,renderTreinoTab); }
        catch(renderErr){ showRenderError(tab,renderErr,()=>setTab(requestedTab)); return; }
        showLazyError(tab,e,()=>setTab(requestedTab));
      });
    return;
  }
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
    btn.classList.toggle("sel",tab===mainTab||(tab==="mais"&&!["inicio","live","jogos","equipas"].includes(mainTab)));
    if(tab===mainTab)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");
    btn.disabled=locked?tab!=="live":tab==="live";
    const label=(btn.querySelector(".navLabel")||{}).textContent||tab;
    const isLocked=(locked&&tab!=="live")||(!locked&&tab==="live");
    const lock=btn.querySelector(".navLock");if(lock)lock.hidden=!isLocked;
    btn.setAttribute("title",isLocked?label+" (bloqueado)":label);
    btn.setAttribute("aria-label",isLocked?label+" bloqueado":label);
  });
  $("liveLockBar").style.display=locked?"block":"none";
  TABS.forEach(t=>{const p=$("panel-"+t);if(p)p.hidden=ctx.currentTab!==t;});
  ["clockBtn","partBtn","endBtn","undoBtn","exportBtn","jsonBtn"].forEach(id=>{
    if($(id))$(id).disabled=ctx.currentTab!=="live";
  });
  const liveHeader=[document.querySelector(".score"),$("clock"),$("realClock"),$("partLabel"),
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
ctx.registerViewRenderer("inicio",renderCreateTab);
ctx.registerViewRenderer("calendario",renderCalendarTab);
ctx.registerViewRenderer("video",renderVideoTab);
ctx.registerViewRenderer("relatorios",renderReportsTab);
ctx.registerViewRenderer("definicoes",renderSettingsTab);
ctx.registerViewRenderer("faq",renderFaqTab);
ctx.registerViewRenderer("jogos",renderGamesTab);
ctx.registerViewRenderer("equipas",renderTeamsTab);
ctx.registerViewRenderer("campeonatos",(...args)=>callModule("renderCampeonatosTab",...args));
ctx.registerViewRenderer("jogadoras",renderPlayersTab);
ctx.registerViewRenderer("mais",renderMaisTab);
ctx.registerViewRenderer("treino",renderTreinoTab);
ctx.registerViewRenderer("coach",(...args)=>callModule("renderCoachTab",...args));
ctx.registerViewRenderer("gestao",(...args)=>callModule("renderGestaoTab",...args));
export const api = registerModule("08g-navegacao.mjs", { buildNavigation, renderCalendarTab, renderVideoTab, renderFaqTab, renderMaisTab, renderTreinoTab, abrirRelatorios, isLiveLocked, normalizeLiveState, setTab, renderTabs, setupTabs, redrawPreserving }, "definicoes");
