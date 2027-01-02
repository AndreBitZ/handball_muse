// handball_muse dominio ao-vivo: 06e-live-eventos.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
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
import { fmt2, grForShot, grZoneLabel, liveExact, liveKpi } from "./06c-live-resumo.mjs?v=v8.183.0";
import { render } from "./06g-live-render.mjs?v=v8.183.0";
// __HM_BODY__
// Etapa 1: edicao geral de evento registado. Mesmo id (merge/tombstones
// intactos), confirmacao com resumo e auditoria antes/depois no evento.
export const EDIT_SHOTS=["Ponta Esq","Ponta Centro","Ponta Dir","Penetração Esq","Penetração Centro","Penetração Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir",
  "CA 1ª","CA 2ª","CA 3ª","7m","BA"];
export const escEdit=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function nomeEquipaJogo(game,equipa){
  if(equipa==="MinhaEquipa")
    return (game.homeName&&game.homeName!=="MinhaEquipa")?game.homeName:(game.teamName||"A minha equipa");
  return game.oppName||"Adversário";
}
export function eventSummary(e,game){const gr=grForShot(e);const pair=pairLabel(e);return `${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(nomeEquipaJogo(game||ctx.game,e.equipa))} · ${e.numero??""} ${escHtml(e.jogadora??"")} · ${escHtml(resultLabel(e.resultado))}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:""}${HandballCourt.destinoLabel(e)?" → "+escHtml(HandballCourt.destinoLabel(e)):""}${pair?" · "+escHtml(pair):""}${e.situacao?" · "+escHtml(e.situacao):" · situação desconhecida"}`;}
export function openEventEditor(index,opts={}){
  const game=opts.game||ctx.game, ev=game.events[index]; if(!ev)return;
  ctx.editingEventIndex=index;
  const semTempo=ev.t==null||!isFinite(Number(ev.t));
  const rosterOpts=team=>{
    const plantel=game.rosters[team]||[];
    const optsHtml=plantel.map(pl=>
      `<option value="${escEdit(pl[0])}" ${team===ev.equipa&&String(pl[0])===String(ev.numero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
    // Jogadora do evento fora do plantel actual (ex.: reconciliacao):
    // manter opcao propria para nao trocar de atleta em silencio.
    const fora=team===ev.equipa&&ev.numero!=null&&!plantel.some(pl=>String(pl[0])===String(ev.numero));
    return (fora?`<option value="${escEdit(ev.numero)}" selected>${escEdit(ev.numero)} ${escEdit(ev.jogadora||"")} (fora do plantel actual)</option>`:"")+optsHtml;
  };
  const pairOpts=(equipa,resultado,selectedNumero)=>{
    const pair=pairInfo({equipa,resultado});
    if(!pair)return '<option value="">Não se aplica</option>';
    const team=pair.counterpart.equipa;
    const plantel=game.rosters[team]||[];
    const fora=selectedNumero!=null&&selectedNumero!==""&&!plantel.some(pl=>String(pl[0])===String(selectedNumero));
    return '<option value="">Sem identificar</option>'+
      (fora?`<option value="${escEdit(selectedNumero)}" selected>${escEdit(selectedNumero)} ${escEdit(ev.contraparteJogadora||"")} (fora do plantel actual)</option>`:"")+
      plantel.map(pl=>`<option value="${escEdit(pl[0])}" ${String(pl[0])===String(selectedNumero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
  };
  const pairFieldLabel=(equipa,resultado)=>{
    const pair=pairInfo({equipa,resultado});
    if(!pair)return "Contraparte adversária";
    return "Contraparte adversária — quem "+pair.counterpartRole+" o "+pair.kind+
      " ("+nomeEquipaJogo(game,pair.counterpart.equipa)+")";
  };
  const shotVal=ev.tipo?(ev.zona?ev.tipo+" "+ev.zona:ev.tipo):"";
  const resultadoOpts=(RESULTS.includes(ev.resultado)?RESULTS:[ev.resultado,...RESULTS])
    .map(r=>`<option value="${escEdit(r)}" ${r===ev.resultado?"selected":""}>${escEdit(resultLabel(r))}</option>`).join("");
  (opts.container||$("events")).innerHTML=`<div class="hm-card hm-card-pad" id="eventEditor" style="border:2px solid var(--lus)">
    <h3>Editar evento</h3><p class="hint">Antes: ${escEdit(eventSummary(ev,game))}${ev.editadoEm?" · já editado "+escEdit(ev.editadoEm.slice(0,16).replace("T"," ")):""}</p>
    <label>Equipa <select id="editEquipa">
      <option value="MinhaEquipa" ${ev.equipa==="MinhaEquipa"?"selected":""}>${escEdit(nomeEquipaJogo(game,"MinhaEquipa"))}</option>
      <option value="Adversário" ${ev.equipa==="Adversário"?"selected":""}>${escEdit(nomeEquipaJogo(game,"Adversário"))}</option></select></label>
    <label>Jogadora <select id="editJogadora">${rosterOpts(ev.equipa)}</select></label>
    <label>Resultado <select id="editResultado">${resultadoOpts}</select></label>
    <label><span id="editContraparteLabel">${escEdit(pairFieldLabel(ev.equipa,ev.resultado))}</span>
      <select id="editContraparte" ${pairInfo(ev)?"":"disabled"}>${pairOpts(ev.equipa,ev.resultado,ev.contraparteNumero)}</select></label>
    <label>Tipo / zona <select id="editTipo"><option value="">Sem remate</option>
      ${EDIT_SHOTS.map(z=>`<option ${z===shotVal?"selected":""}>${z}</option>`).join("")}</select></label>
    <label>Destino na baliza <select id="editDestino">
      <option value="" ${!HandballCourt.destinoLabel(ev)?"selected":""}>Sem destino registado</option>
      ${HandballCourt.GOAL_CELLS.map(n=>`<option value="baliza:${n}" ${HandballCourt.goalCellOf(ev)===String(n)?"selected":""}>Baliza ${n}</option>`).join("")}
      ${HandballCourt.DESTINOS_BALIZA.map(d=>`<option value="${d}" ${HandballCourt.destinoOf(ev)===d?"selected":""}>${escEdit(HandballCourt.DESTINO_LABEL[d])}</option>`).join("")}
    </select></label>
    <label>Situação <select id="editSituacao"><option value="" ${!ev.situacao?"selected":""}>Situação desconhecida</option>${SITUACOES.map(x=>`<option ${x===ev.situacao?"selected":""}>${x}</option>`).join("")}</select></label>
    <label>Tempo total mm:ss <input id="editTempo" value="${semTempo?"":fmtClock(ev.t)}" placeholder="${semTempo?"tempo desconhecido":""}" inputmode="numeric" style="width:150px"></label>
    ${game.analiseVideo||ev.videoSegundo!=null?`<label>Timestamp vídeo mm:ss <input id="editVideoSegundo" value="${ev.videoSegundo==null?"":fmtClock(ev.videoSegundo)}" placeholder="sem timestamp" inputmode="numeric" style="width:150px"></label>`:""}
    <p class="hint">${ev.realElapsed!=null?"Real "+fmtClock(ev.realElapsed)+" (edição não reescreve). ":"Sem tempo real. "}${semTempo
      ? "Este evento veio sem tempo (reconciliação): deixar vazio mantém tempo/parte desconhecidos, sem inventar. Só preencher se souberes o tempo real."
      : "A parte deriva do tempo total: antes de 30:00 é 1.ª parte, depois é 2.ª. Apagar o tempo marca-o como desconhecido."} Marcador e agregados recalculam ao gravar.</p>
    <p class="row"><button class="hm-btn hm-btn-primary" id="editSave" style="flex:1;padding:14px">Gravar edição</button>
    <button class="hm-btn" id="editCancel" style="flex:1;padding:14px">Cancelar</button></p></div>`;
  const refreshPairField=()=>{
    const pair=pairInfo({equipa:$("editEquipa").value,resultado:$("editResultado").value});
    $("editContraparteLabel").textContent=pairFieldLabel($("editEquipa").value,$("editResultado").value);
    $("editContraparte").disabled=!pair;
    $("editContraparte").innerHTML=pairOpts($("editEquipa").value,$("editResultado").value,
      pair&&pair.counterpart.equipa===(ev.contraparteEquipa||pair.counterpart.equipa)?ev.contraparteNumero:"");
  };
  $("editEquipa").onchange=()=>{$("editJogadora").innerHTML=rosterOpts($("editEquipa").value);refreshPairField();};
  $("editResultado").onchange=refreshPairField;
  $("editCancel").onclick=()=>{ctx.editingEventIndex=null;if(opts.onDone)opts.onDone();else renderEvents();};
  $("editSave").onclick=()=>{
    const equipa=$("editEquipa").value;
    const pl=(game.rosters[equipa]||[]).find(x=>String(x[0])===$("editJogadora").value);
    const resultado=$("editResultado").value;
    const shot=$("editTipo").value;
    const situacao=$("editSituacao").value||null;
    const tempoTxt=String($("editTempo").value).trim();
    let t=null,parte=null;
    if(tempoTxt){
      const tm=tempoTxt.match(/^(\d{1,2}):([0-5]\d)$/);
      if(!tm){mostrarMensagem("Tempo inválido. Usa mm:ss, por exemplo 42:15, ou deixa vazio para tempo desconhecido.");return;}
      t=(+tm[1])*60+(+tm[2]);
      if(t>3599){mostrarMensagem("Tempo fora do jogo (máximo 59:59).");return;}
      parte=t<1800?1:2;
    }
    const anulado=String(resultado||"").includes("anulado");
    if(SHOT_RESULTS.includes(resultado)&&!shot){mostrarMensagem("Resultado de remate precisa de tipo/zona.");return;}
    if(resultado!=="Time-out"&&!pl&&!(equipa===ev.equipa&&String(ev.numero)===$("editJogadora").value)){
      mostrarMensagem("Escolhe a jogadora no plantel dessa equipa.");return;}
    let tipo=null,zona=null;
    if((SHOT_RESULTS.includes(resultado)||anulado)&&shot){
      const m=shot.match(/^(Ponta|Penetração|Pivot|6m|9m) (Esq|Centro|Dir)$/);
      if(m){tipo=m[1];zona=m[2];}else tipo=shot;
    }
    const destinoSel=$("editDestino").value;
    const zonaBaliza=destinoSel.startsWith("baliza:")?destinoSel.slice(7):null;
    const destinoBaliza=destinoSel&&!destinoSel.startsWith("baliza:")?destinoSel:null;
    if(zonaBaliza&&!["Golo","Defesa"].includes(resultado)){
      mostrarMensagem("Baliza 1–9 só em Golo/Defesa. Para poste/fora escolhe o destino poste/fora e resultado Fora / Poste.");return;}
    if(destinoBaliza&&resultado!=="Fora / Poste"){
      mostrarMensagem("Destino poste/fora só com resultado Fora / Poste.");return;}
    const pairDepois=pairInfo({equipa,resultado});
    const contraSel=pairDepois?$("editContraparte").value:"";
    const contraPl=pairDepois&&contraSel
      ? (game.rosters[pairDepois.counterpart.equipa]||[]).find(x=>String(x[0])===String(contraSel)) : null;
    const contraFora=pairDepois&&contraSel&&!contraPl&&String(ev.contraparteNumero)===String(contraSel);
    let videoSegundo=ev.videoSegundo??null;
    const videoEl=$("editVideoSegundo");
    if(videoEl){
      const vTxt=String(videoEl.value).trim();
      if(!vTxt)videoSegundo=null;
      else{
        const vm=vTxt.match(/^(?:(\d+):)?(\d{1,3}):([0-5]\d)$/)||vTxt.match(/^(\d+)$/);
        if(!vm){mostrarMensagem("Timestamp de vídeo inválido. Usa mm:ss, h:mm:ss ou segundos, ou deixa vazio.");return;}
        videoSegundo=vm.length===2?+vm[1]:(+(vm[1]||0))*3600+(+vm[2])*60+(+vm[3]);
      }
    }
    const depois={equipa,videoSegundo,
      numero:pl?pl[0]:ev.numero,jogadora:pl?semAcentos(pl[1]):ev.jogadora,
      cipa:pl?(pl[2]?String(pl[2]):null):(ev.cipa||null),
      contraparteEquipa:pairDepois?pairDepois.counterpart.equipa:null,
      contraparteNumero:contraPl?contraPl[0]:(contraFora?ev.contraparteNumero:null),
      contraparteJogadora:contraPl?semAcentos(contraPl[1]):(contraFora?ev.contraparteJogadora:null),
      contraparteCipa:contraPl?(contraPl[2]?String(contraPl[2]):null):(contraFora?(ev.contraparteCipa||null):null),
      contrapartePapel:pairDepois?pairDepois.counterpartRole:null,
      resultado,tipo,zona,zonaBaliza,destinoBaliza,situacao,t,parte,tempoDesconhecido:t==null};
    const antes={equipa:ev.equipa,numero:ev.numero,jogadora:ev.jogadora,cipa:ev.cipa||null,
      contraparteEquipa:ev.contraparteEquipa||null,contraparteNumero:ev.contraparteNumero??null,
      contraparteJogadora:ev.contraparteJogadora||null,contraparteCipa:ev.contraparteCipa||null,
      contrapartePapel:ev.contrapartePapel||null,
      resultado:ev.resultado,tipo:ev.tipo||null,zona:ev.zona||null,zonaBaliza:ev.zonaBaliza||null,destinoBaliza:ev.destinoBaliza||null,situacao:ev.situacao||null,
      t:ev.t??null,parte:ev.parte??null,tempoDesconhecido:!!ev.tempoDesconhecido||ev.t==null,recordedAt:ev.recordedAt||null,realElapsed:ev.realElapsed??null,videoSegundo:ev.videoSegundo??null};
    if(!confirm("Gravar edição?\n\nAntes: "+eventSummary(ev,game)+"\nDepois: "+eventSummary(Object.assign({},ev,depois),game)))return;
    try{
      ctx.mutateGame(ctx.domainActions.EVENT_UPDATED,g=>{
        const alvo=g.events.find(e=>e===ev||(ev.id&&String(e.id)===String(ev.id)));
        if(!alvo)throw new Error("evento desapareceu antes de gravar");
        Object.assign(alvo,depois);
        if(!SHOT_RESULTS.includes(resultado)&&!anulado){alvo.zonaBaliza=null;alvo.destinoBaliza=null;}
        alvo.editadoEm=new Date().toISOString();
        alvo.edicoes=[...(alvo.edicoes||[]),{em:alvo.editadoEm,antes,depois}].slice(-10);
        // Sem tempo fica no fim, na ordem relativa: nunca ordenado como 00:00.
        const ordenados=g.events.map((e,i)=>({e,i})).sort((a,b)=>{
          const at=a.e.t!=null,bt=b.e.t!=null;
          if(at!==bt)return at?-1:1;
          if(!at)return a.i-b.i;
          return ((a.e.parte||1)-(b.e.parte||1))||(a.e.t-b.e.t)||(a.i-b.i);
        }).map(x=>x.e);
        g.events.splice(0,g.events.length,...ordenados);
      },{game,focus:ev.id?{eventId:ev.id}:{}});
    }catch(e){
      mostrarMensagem("Edição recusada pelo contrato e nada foi alterado: "+e.message);
      return;
    }
    ctx.editingEventIndex=null; save(); if(opts.onDone)opts.onDone();else render();
  };
  $("eventEditor").scrollIntoView({behavior:"smooth",block:"center"});
}
export function renderEvents(){
  const broken = ctx.game.events.map((e,i)=>({e,i})).filter(({e})=>!RESULTS.includes(e.resultado));
  const fixHtml = broken.length ?
    `<p class="warn">${broken.length} evento(s) sem resultado por causa do erro dos CA/7m. Corrige cada um, ou todos de uma vez:</p>` +
    `<p><button class="hm-btn hm-btn-primary" id="fixAllGoals" style="width:100%;padding:14px">Corrigir todos os eventos sem resultado como Golo CA 1ª</button></p>` +
    broken.map(({e,i}) =>
      `<div class="ev"><span>${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}</span></div>` +
      `<div class="row" style="flex-wrap:wrap;margin:4px 0 10px">` +
      ["Golo CA 1ª","Golo CA 2ª","Golo CA 3ª","Golo 7m","Golo BA","Defesa CA","Fora CA"].map(opt =>
        `<button class="hm-btn hm-chip" data-fix="${i}" data-opt="${opt}">${opt}</button>`).join("") + `</div>`).join("")
    : "";
  const eventLimit=Math.max(80,Number(ctx.liveEventsLimit)||80);
  const eventRows=[...ctx.game.events].map((e,i) => ({e,i})).reverse();
  $("events").innerHTML = fixHtml +
    (eventRows.length>eventLimit?`<p class="hint">A mostrar os ${eventLimit} eventos mais recentes de ${eventRows.length}. <button class="hm-btn" type="button" id="liveEventsMore">Mostrar mais 80</button></p>`:"") +
    `<div class="liveEventList">` + eventRows.slice(0,eventLimit).map(({e,i}) =>
    `<div class="hm-card ev liveEventCard ${e.equipa==="MinhaEquipa"?"home":"away"}"><span class="liveEventTime">${e.t==null?"tempo desconhecido":fmtClock(e.t)}</span><span class="liveEventMain"><b>${escHtml(resultLabel(e.resultado))}</b><small>${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${(()=>{const gr=grForShot(e);return gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:"";})()}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""} · ${escHtml(e.situacao||"situação desconhecida")}</small></span>` +
    (e.resultado==="Golo" ?
      ["CA 1ª","CA 2ª","CA 3ª","7m","BA"].filter(t=>t!==e.tipo).map(t =>
        `<button class="hm-btn hm-chip" data-edittipo="${i}" data-t="${t}">é ${t}</button>`).join("") : "") +
    `<button class="hm-btn hm-chip" data-edit-event="${i}">Editar</button>` +
    `<button class="hm-btn del" data-i="${i}" aria-label="Apagar evento">✕</button></div>`).join("") + `</div>`;
  const eventsMore=$("liveEventsMore");
  if(eventsMore)eventsMore.onclick=()=>{ctx.liveEventsLimit=eventLimit+80;renderEvents();};
  const fixAll = $("fixAllGoals");
  if(fixAll) fixAll.onclick = () => {
    ctx.mutateGame(ctx.domainActions.EVENT_UPDATED,g=>{
      g.events.forEach(ev => { if(!RESULTS.includes(ev.resultado)){
        ev.resultado="Golo"; ev.tipo="CA 1ª"; ev.zona=null; } });
    });
    save(); render(); };
  document.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => {
    const opt = b.dataset.opt;
    ctx.mutateGame(ctx.domainActions.EVENT_UPDATED,g=>{
      const ev=g.events[+b.dataset.fix]; if(!ev)return false;
      if(opt.startsWith("Golo ")){ ev.resultado="Golo"; ev.tipo=opt.slice(5); }
      else if(opt==="Defesa CA"){ ev.resultado="Defesa"; ev.tipo="CA 1ª"; }
      else { ev.resultado="Fora / Poste"; ev.tipo="CA 1ª"; }
    });
    save(); render(); });
  document.querySelectorAll("[data-edittipo]").forEach(b => b.onclick = () => {
    ctx.mutateGame(ctx.domainActions.EVENT_UPDATED,g=>{
      const ev=g.events[+b.dataset.edittipo]; if(!ev)return false;
      ev.tipo=b.dataset.t; ev.zona=null;
    });
    save(); render(); });
  document.querySelectorAll("[data-edit-event]").forEach(b => b.onclick = () => openEventEditor(+b.dataset.editEvent));
  document.querySelectorAll(".del").forEach(b => b.onclick = () => {
    if(confirm("Apagar este evento?")){
      ctx.mutateGame(ctx.domainActions.EVENT_REMOVED,g=>{
        const ev=g.events.splice(+b.dataset.i,1)[0];
        if(ev&&ev.id)g.deletedEventIds=[...new Set([...(g.deletedEventIds||[]),ev.id])];
      });
      save(); render(); } });
}
ctx.tlFilter= "Todos";
export function renderTimeline(){
  const filters = ["Todos","Golos","Disciplina","Time-outs"];
  $("tlFilters").innerHTML = filters.map(f =>
    `<button class="hm-btn hm-chip ${ctx.tlFilter===f?"sel":""}" data-tl="${f}">${f}</button>`).join("");
  document.querySelectorAll("[data-tl]").forEach(b => b.onclick = () => { ctx.tlFilter=b.dataset.tl; renderTimeline(); });
  let gl=0, ga=0, lastBlock=-1, html="";
  const evs=ctx.game.events.map((e,i)=>({e,i})).sort((a,b)=>{
    const at=a.e.t!=null,bt=b.e.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.e.t-b.e.t)||(a.i-b.i):a.i-b.i;
  }).map(x=>x.e);
  const goals=evs.filter(e=>e.resultado==="Golo");
  let runTeam=null,run=0,bestRun={team:null,n:0},leadChanges=0,lastLeader=0,hl=0,ha=0;
  goals.forEach(e=>{
    if(e.equipa==="MinhaEquipa")hl++;else ha++;
    const leader=Math.sign(hl-ha);
    if(leader&&lastLeader&&leader!==lastLeader)leadChanges++;
    if(leader)lastLeader=leader;
    if(runTeam===e.equipa)run++;else{runTeam=e.equipa;run=1;}
    if(run>bestRun.n)bestRun={team:runTeam,n:run};
  });
  const xgL=evs.filter(e=>e.equipa==="MinhaEquipa").reduce((a,e)=>a+(xgOf(e)||0),0);
  const xgA=evs.filter(e=>e.equipa!=="MinhaEquipa").reduce((a,e)=>a+(xgOf(e)||0),0);
  const hero=evs.length?`<div class="liveTimelineHero">
      <div><small>${escHtml(homeLabel())}</small><b>${hl}</b><span>xG total ${fmt2(xgL)}</span></div>
      <div class="liveTimelineMid"><strong>${evs.length}</strong><span>eventos</span><small>${leadChanges} mudança(s) de liderança</small></div>
      <div><small>${escHtml(oppLabel())}</small><b>${ha}</b><span>xG total ${fmt2(xgA)}</span></div>
    </div>
    <div class="liveKpiGrid">
      ${liveKpi(goals.length,"Golos",hl+"–"+ha+" no marcador","green")}
      ${liveKpi(bestRun.n||0,"Maior sequência",bestRun.team?(bestRun.team==="MinhaEquipa"?homeLabel():oppLabel()):"sem golos","amber")}
      ${liveKpi(fmt2(xgL-xgA),"Diferença xG total",fmt2(xgL)+" contra "+fmt2(xgA),"violet")}
      ${liveKpi(evs.filter(e=>["Advertência","Exclusão 2'","Desqualificação"].includes(e.resultado)).length,"Disciplina",evs.filter(e=>e.resultado==="Advertência").length+" advertência(s) · "+evs.filter(e=>e.resultado==="Exclusão 2'").length+" exclusão(ões) · "+evs.filter(e=>e.resultado==="Desqualificação").length+" desqualificação(ões)","red")}
    </div>`:'<div class="liveEmptyVisual"><b>Sem eventos ainda</b><span>A timeline constrói-se à medida que registas.</span></div>';
  const timelineLimit=Math.max(80,Number(ctx.liveTimelineLimit)||80);
  const shownIndexes=evs.map((e,i)=>({e,i})).filter(({e})=>
    ctx.tlFilter==="Todos" ||
    (ctx.tlFilter==="Golos" && e.resultado==="Golo") ||
    ((ctx.tlFilter==="Disciplina"||ctx.tlFilter==="Exclusões") && ["Advertência","Exclusão 2'","Desqualificação"].includes(e.resultado)) ||
    (ctx.tlFilter==="Time-outs" && e.resultado==="Time-out")).map(x=>x.i);
  const shownSet=new Set(shownIndexes);
  const firstShown=shownIndexes.length>timelineLimit?shownIndexes[shownIndexes.length-timelineLimit]:0;
  evs.forEach((e,eventIndex)=>{
    if(e.resultado==="Golo"){ if(e.equipa==="MinhaEquipa") gl++; else ga++; }
    const show = shownSet.has(eventIndex);
    if(!show||eventIndex<firstShown) return;
    const block=e.t==null?-1:Math.floor(e.t/300);
    if(block!==lastBlock){ lastBlock=block;
      html+=block<0?`<div class="liveTimelineBlock"><span>Sem tempo registado</span></div>`
        :`<div class="liveTimelineBlock"><span>${block*5}–${block*5+5} min</span></div>`; }
    const score = e.resultado==="Golo" ? `<strong class="liveTimelineScore">${gl}–${ga}</strong>` : "";
    const xg = xgOf(e);
    const gr=grForShot(e);
    html+=`<article class="liveTimelineEvent ${e.equipa==="MinhaEquipa"?"home":"away"} ${e.resultado==="Golo"?" goal":""}">
      <span class="liveTimelineDot" aria-hidden="true"></span>
      <span class="liveEventTime">${e.t==null?"tempo desconhecido":fmtClock(e.t)}</span>
      <span class="liveTimelineMain"><b>${escHtml(resultLabel(e.resultado))}</b><small>${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!==null?" · xG "+xg.toFixed(2).replace(".",","):""}${gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome+" · zona "+escHtml(grZoneLabel(e)):""}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""}</small></span>
      ${score}</article>`;
  });
  $("timeline").innerHTML = hero +
    (shownIndexes.length>timelineLimit?`<p class="hint">A mostrar os ${timelineLimit} eventos mais recentes de ${shownIndexes.length} neste filtro. <button class="hm-btn" type="button" id="liveTimelineMore">Mostrar mais 80</button></p>`:"") +
    (html?`<div class="liveTimelineRail">${html}</div>`:'<p class="hint">Sem eventos neste filtro.</p>');
  const timelineMore=$("liveTimelineMore");
  if(timelineMore)timelineMore.onclick=()=>{ctx.liveTimelineLimit=timelineLimit+80;renderTimeline();};
}
export function renderTargets(){
  const progress=HandballDecision.targets(ctx.game);
  $("targets").innerHTML=progress.length?`<div class="liveTargetGrid">${progress.map(t=>{
      const pct=t.target?Math.max(0,Math.min(100,Math.round(100*(Number(t.value)||0)/Math.abs(Number(t.target)||1)))):0;
      return `<article class="hm-card liveTargetCard ${t.ok?"ok":"risk"}"><div><b>${escHtml(t.label)}</b><span>alvo ${t.target}${escHtml(t.unit)}</span></div><strong>${t.value}${escHtml(t.unit)}</strong><div class="liveMiniTrack ${t.ok?"gr":"away"}"><i style="width:${pct}%"></i></div><small>${escHtml(t.status)}</small></article>`;
    }).join("")}</div>`
    :'<p class="hint">Sem alvos definidos. Edita abaixo antes do jogo; ficam guardados neste jogo e sincronizam com ele.</p>';
  const dirtyTargets={};
  document.querySelectorAll("#targetEditor [data-target]").forEach(el=>{
    if(el.dataset.dirty==="1"&&el.dataset.dirtyGameId===String(ctx.game.id))dirtyTargets[el.dataset.target]=el.value;});
  $("targetEditor").innerHTML=HandballDecision.targetDefs.map(d=>
    `<label style="display:block;margin:8px 0">${escHtml(d.label)} (${escHtml(d.unit)})
     <input data-target="${d.key}" type="number" step="any" min="0" inputmode="decimal"
      value="${dirtyTargets[d.key]!=null?escHtml(dirtyTargets[d.key]):(ctx.game.targets&&ctx.game.targets[d.key]!=null?escHtml(ctx.game.targets[d.key]):"")}"${dirtyTargets[d.key]!=null?' data-dirty="1" data-dirty-game-id="'+escHtml(ctx.game.id)+'"':""} style="width:110px;font-size:16px;padding:10px"></label>`).join("");
  document.querySelectorAll("#targetEditor [data-target]").forEach(el=>{
    el.addEventListener("input",()=>{el.dataset.dirty="1";el.dataset.dirtyGameId=String(ctx.game.id);});});
}
export function renderAlerts(){
  renderTargets();
  const out=HandballDecision.alerts(ctx.game);
  const idle=ctx._idleAlert?`<div class="hm-card dashCard" style="border-color:#b45309"><b>${escHtml(ctx._idleAlert.title)}</b><p class="hint">${escHtml(ctx._idleAlert.text)}</p></div>`:"";
  $("alerts").innerHTML=idle+(out.length?out.map(a=>
    `<p class="alert ${a.sev>=3?"red":a.sev===2?"amber":"green"}">${escHtml(a.text)}</p>`).join("")
    :'<p class="hint">Nenhum limiar cruzado com amostra suficiente.</p>');
}
export function renderDefSystems(){
  const dataFor=equipaQueRemata=>{
    const systems=[...new Set(ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.sistemaDefensivo).map(e=>e.sistemaDefensivo))];
    return systems.map(sy=>{
      const shots=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===equipaQueRemata && e.sistemaDefensivo===sy &&
        SHOT_RESULTS.includes(e.resultado));
      const g=shots.filter(e=>e.resultado==="Golo").length;
      const xg=shots.reduce((a,e)=>a+(xgOf(e)||0),0);
      return {sy,shots:shots.length,g,xg,xgShots:shots.filter(e=>xgOf(e)!=null).length,eff:shots.length?Math.round(100*g/shots.length):0};
    }).filter(x=>x.shots);
  };
  const table = (titulo, equipaQueRemata) => {
    const rows=dataFor(equipaQueRemata).map(x=>
      `<tr><td>${escHtml(x.sy)}</td><td>${x.shots}</td><td>${x.g}</td><td>${x.xg.toFixed(2).replace(".",",")}</td>` +
      `<td>${x.eff}%</td></tr>`).join("");
    return rows ? `<p class="hint">${escHtml(titulo)}</p><table><tr><th>Sistema</th><th>Remates</th><th>Golos</th><th>xG</th><th>Eficácia</th></tr>${rows}</table>` : "";
  };
  const visual=(titulo,equipaQueRemata,tone)=>{
    const rows=dataFor(equipaQueRemata);
    if(!rows.length)return "";
    return `<div class="liveSubSection"><div class="liveSubHead"><h3>${escHtml(titulo)}</h3><span>${rows.reduce((a,x)=>a+x.shots,0)} remates</span></div>
      <div class="liveDimGrid">${rows.map(x=>`<div class="hm-card liveDimCard"><div class="liveDimTop"><b>${escHtml(x.sy)}</b><span>${x.g}/${x.shots}</span></div>
        <div class="liveDimTeam"><span>Eficácia concedida</span><b>${x.eff}%</b></div><div class="liveMiniTrack ${tone}"><i style="width:${Math.round(100*(zoneRateStyle(x.g,x.shots).adjustedRate||0))}%"></i></div>
        <div class="liveDimMeta"><span>xG ${fmt2(x.xg)} (n=${x.xgShots})</span><span>${x.g} golos</span></div></div>`).join("")}</div></div>`;
  };
  const exact = table("Remates do "+oppLabel()+" contra cada sistema do "+homeLabel(),"Adversário") +
               table("Remates do "+homeLabel()+" contra cada sistema do "+oppLabel(),"MinhaEquipa");
  const html = visual("Defesa "+homeLabel(),"Adversário","home") + visual("Defesa "+oppLabel(),"MinhaEquipa","away");
  $("defSystems").innerHTML = html ? html+liveExact("Ver sistemas exactos",exact) :
    '<div class="liveEmptyVisual"><b>Sem sistemas ainda</b><span>Sem remates registados com sistema defensivo.</span></div>';
}
export function renderIntervalo(){
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  const xgDiff=+(L.xg-A.xg).toFixed(2), scoreDiff=L.goals-A.goals;
  const exclL=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="MinhaEquipa"&&["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  const scorers={}; ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="Adversário"&&e.resultado==="Golo"&&e.jogadora)
    .forEach(e=>scorers[e.jogadora]=(scorers[e.jogadora]||0)+1);
  const trio=Object.values(scorers).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
  const trioPct=A.goals?Math.round(100*trio/A.goals):0;
  const faced=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="Adversário"&&["Golo","Defesa"].includes(e.resultado));
  const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
  const pontosGR=faced.length?+(100+10*(xgFaced-A.goals)).toFixed(1):null;
  const linha=(ok,txt)=>`<article class="liveIntervalRow ${ok?"ok":"risk"}"><span aria-hidden="true">${ok?"●":"●"}</span><p>${txt}</p></article>`;
  $("intervalo").innerHTML = `<div class="liveIntervalList">` +
    linha(xgDiff>=0, `xG total <b>${L.xg} contra ${A.xg}</b> — ${xgDiff>=0?"estrutura a criar mais que o adversário":"problema estrutural: muda o sistema"}`) +
    linha(scoreDiff>=xgDiff-2, `Resultado ${L.goals}–${A.goals} contra xG total ${L.xg}–${A.xg} (n=${L.xgShots}–${A.xgShots} com xG) — ${scoreDiff<xgDiff-2?"finalização/GR adversária a custar: não desmontar o plano":"resultado alinhado com o criado"}`) +
    linha(L.perdas+L.roubos<10, `Perdas sem remate <b>${L.perdas+L.roubos}</b> — ${L.perdas+L.roubos>=10?"acima do limiar: proteger a bola":"dentro do normal"}`) +
    linha(exclL<3, `Exclusões <b>${exclL}</b> — ${exclL>=3?"disciplina a custar o jogo":"disciplina controlada"}`) +
    linha(trioPct<60, `Trio adversário <b>${trioPct}%</b> dos golos — ${trioPct>=60?"defesa a falhar nas referências: ajustar marcações":"golos adversários repartidos"}`) +
    (pontosGR===null?"":linha(pontosGR>=92, `Pontos GR <b>${pontosGR}</b> — ${pontosGR<92?"quase 1 golo sofrido acima do xG":"guarda-redes ao nível ou acima do esperado"}`)) + `</div>`;
}

export const api = registerModule("06e-live-eventos.mjs", { renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo }, "ao-vivo");
