// handball_muse dominio equipas: 04a-jogos.mjs (etapa 4, extraido de 04-jogos-equipas-perfis.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.182.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, officialCollectionSeason, officialEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf, isAnnulledEvent, isLossEventForTeam, SAMPLE_RULES, compareRatingRows, compareGoalkeeperRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.182.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.182.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.182.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.182.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.182.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.182.0";
const possessionHtml = HandballPossessions.html;
const $ = (...args) => callModule("$", ...args);
const abrirRelatorios = (...args) => callModule("abrirRelatorios", ...args);
const activeExclusions = (...args) => callModule("activeExclusions", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const bindVideoSection = (...args) => callModule("bindVideoSection", ...args);
const fase4MapasHtml = () => ctx.fase4MapasHtml ? ctx.fase4MapasHtml() : "";
const bindFase4 = g => { if(ctx.bindFase4) ctx.bindFase4(g); };
const classifyGame = (...args) => callModule("classifyGame", ...args);
const officialData = (...args) => callModule("officialData", ...args);
const officialHistoricoHtml = (...args) => callModule("officialHistoricoHtml", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const logoEquipaUrl = (...args) => callModule("logoEquipaUrl", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const save = (...args) => callModule("save", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const trainingHistoryHtml = (...args) => callModule("trainingHistoryHtml", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const deleteAthleteWithTombstone = (...args) => callModule("deleteAthleteWithTombstone", ...args);
const videoLinkHtml = (...args) => callModule("videoLinkHtml", ...args);
const videoSectionHtml = (...args) => callModule("videoSectionHtml", ...args);
const sessionSectionHtml = (...args) => callModule("sessionSectionHtml", ...args);
const plusMinusHtml = (...args) => callModule("plusMinusHtml", ...args);
const reconciliationHtml = (...args) => callModule("reconciliationHtml", ...args);
const bindReconciliation = (...args) => callModule("bindReconciliation", ...args);
const defensiveReviewHtml = (...args) => callModule("defensiveReviewHtml", ...args);
const bindDefensiveReview = (...args) => callModule("bindDefensiveReview", ...args);
// handball_muse modulo 04-jogos-equipas-perfis.js - Lista de jogos, perfis de atleta/equipa e pagina do jogo.
// __HM_BODY__
export function renderGames(){
  $("partLabel").textContent = ctx.game.finished ? "Fim do jogo" : (ctx.game.part===1 ? "1.ª parte" : "2.ª parte");
  $("clockBtn").textContent = ctx.game.clockStart ? "Pausar" :
    (ctx.game.clockElapsed>0 ? "Retomar" : (ctx.game.part===2 ? "Iniciar 2.ª parte" : "Iniciar"));
  $("gameSel").innerHTML = ctx.store.games.map(g =>
    `<option value="${escHtml(g.id)}" ${g.id===ctx.game.id?"selected":""}>${escHtml(g.date)} · ${escHtml(g.name)}</option>`).join("");
  classifyGame(ctx.game);
  const issues=validateGame(ctx.game);
  $("gameInfo").textContent = `${ctx.game.season} · ${ctx.game.escalao} · ${ctx.game.teamName} · ${ctx.game.competition}${ctx.game.phaseLabel?" · "+HandballOrganization.stageFieldLabel(ctx.game.competitionKind)+": "+ctx.game.phaseLabel:""}${ctx.game.jornada?" · "+ctx.game.jornada:""} · ${ctx.game.events.length} eventos`+
    (issues.length ? ` · ⚠ validar: ${issues.slice(0,3).join("; ")}${issues.length>3?" (+"+(issues.length-3)+")":""}` : " · ✓ classificação e CIPA validados");
  $("preGame").innerHTML = ctx.game.events.length ? "" :
    `<p class="hint"><b>Antes do apito:</b> 1) confirmar plantéis e números do ${escHtml(oppLabel())} no boletim, ` +
    `2) escolher as GR em campo das duas equipas, 3) confirmar os sistemas defensivos das duas equipas, ` +
    `4) iPad carregado e app aberta, 5) carregar <b>Iniciar</b> no apito inicial.</p>`;
  // Edicao nao guardada nao morre num render; trocar de jogo forca valores novos.
  const gameFields={season:ctx.game.season,escalao:ctx.game.escalao,teamName:ctx.game.teamName,
    competition:ctx.game.competition,competitionPhase:ctx.game.phaseLabel||"",
    jornada:ctx.game.jornada,gameDate:ctx.game.date,fpaGame:ctx.game.fpaGame,
    oppName:ctx.game.oppName,homeName:ctx.game.homeName||"MinhaEquipa",
    rosterLus:ctx.game.rosters.MinhaEquipa.map(p=>p[0]+" "+p[1]).join("\n"),
    rosterAdv:ctx.game.rosters["Adversário"].map(p=>p[0]+" "+p[1]).join("\n")};
  Object.entries(gameFields).forEach(([id,value])=>{
    const el=$(id); if(!el)return;
    if(!el.dataset.dirtyBound){el.dataset.dirtyBound="1";
      el.addEventListener("input",()=>{el.dataset.dirty="1";el.dataset.dirtyGameId=String(ctx.game&&ctx.game.id||"");});}
    if(el.dataset.dirty==="1"&&el.dataset.dirtyGameId===String(ctx.game.id))return;
    el.value=value; delete el.dataset.dirty; delete el.dataset.dirtyGameId;
  });
  const stageKind=HandballOrganization.competitionKindFor(
    $("competition")?.value||ctx.game.competition,ctx.game.competitionCode);
  const stageLabel=HandballOrganization.stageFieldLabel(stageKind);
  const lab=$("competitionPhaseLabel"); if(lab)lab.textContent=stageLabel;
  const stageInput=$("competitionPhase");
  if(stageInput){stageInput.placeholder=stageLabel;
    stageInput.setAttribute("aria-label",stageLabel);}
  const stageList=$("competitionPhaseCatalog");
  if(stageList)stageList.innerHTML=(stageKind==="taca"
    ?HandballOrganization.TACA_ELIMINATORIAS.map(r=>r.label)
    :["Fase 1 · Zona 1","Fase 1 · Zona 2","Fase 2 · Zona 1"])
    .map(x=>`<option value="${escHtml(x)}">`).join("");
}
export function renderTimers(){
  const act = activeExclusions();
  $("timers").innerHTML = act.map(e =>
    `<span class="timer ${e.equipa==="MinhaEquipa"?"lus":"adv"} ${e.resta<10?"done":""}">` +
    `${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} nº${e.numero} — ${fmtClock(Math.max(0,e.resta))}</span>`).join("");
}
export const nomeCurto = n => { const w=semAcentos(n).split(" ");
  return w.length>1 ? w[0]+" "+w[w.length-1] : w[0]; };
export function fotoHtml(cipa,name,grande,escalao,fallbackUrl){
  const a=cipa&&ctx.store.atletas?ctx.store.atletas[cipa]:null;
  if((cipa&&(ctx.store.deletedAtletas||{})[cipa])||(!a&&!fallbackUrl))return "";
  // Etapa 6: foto jovem desligada por defeito; sem escalao conhecido,
  // atleta so jovem tambem fica sem foto ate ligarem em Definicoes.
  const youth=escalao?isYouthEscalao(escalao):
    !!a&&(a.inscricoes||[]).length>0&&(a.inscricoes||[]).every(i=>isYouthEscalao(i.escalao));
  if(youth&&ctx.store.photosYouth!==true){
    // Jovens desligadas: nao mostrar e retirar da cache local do browser.
    schedulePhotoCacheClear((a&&a.fotoUrl)||fallbackUrl); return ""; }
  if(!youth&&ctx.store.photosSenior===false)return "";
  const url=safeImageUrl((a&&a.fotoUrl)||fallbackUrl);
  if(url)prunePhotoCache().catch(()=>{});
  if(url)return `<img class="foto ${grande?" fotoGrande":""}" src="${escHtml(url)}" alt="" loading="lazy" decoding="async" width="${grande?56:52}" height="${grande?56:52}" referrerpolicy="no-referrer" data-img-fallback>`;
  return "";
}
export const api = registerModule("04a-jogos.mjs", { renderGames, renderTimers, nomeCurto, fotoHtml }, "equipas");
