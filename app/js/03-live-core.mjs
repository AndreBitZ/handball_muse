import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import { semAcentos, escHtml, PAIR_RESULTS, resultLabel, pointsOf } from "./01a-nucleo-estatistico.mjs?v=v8.183.0";
import { mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
const $ = (...args) => callModule("$", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
const guidedLiveScroll = (...args) => { try{return callModule("guidedLiveScroll",...args);}catch(e){return false;} };
const PART_MAX_SEC = 1800;
const partSec = () => Math.min(PART_MAX_SEC, Math.max(0,
  (Number(ctx.game.clockElapsed)||0) + (ctx.game.clockStart ? (Date.now()-ctx.game.clockStart)/1000 : 0)));
const clockSec = () => (ctx.game.part-1)*1800 + partSec();
const realElapsedSec=(g,now=Date.now())=>g?.realStartedAt?
 Math.max(0,Math.round(((g.realEndedAt||now)-g.realStartedAt)/1000)):null;
const realStamp=(g,now=Date.now())=>({recordedAt:new Date(now).toISOString(),
 realElapsed:realElapsedSec(g,now)});
function markReal(g,kind,now=Date.now()){
 if(kind==="inicio"&&!g.realStartedAt)g.realStartedAt=now;
 if(kind==="fim-jogo")g.realEndedAt=now;
 const run=g.clockStart&&kind!=="pausa"&&kind!=="time-out"?(now-g.clockStart)/1000:0;
 const gameSecond=Math.round(((Number(g.part)||1)-1)*1800+
  Math.min(1800,Math.max(0,(Number(g.clockElapsed)||0)+run)));
 g.realTimeline=[...(Array.isArray(g.realTimeline)?g.realTimeline:[]),
  {kind,part:Number(g.part)||1,gameSecond,...realStamp(g,now)}].slice(-200);
 return g.realTimeline[g.realTimeline.length-1];}
const fmtClock = s => s==null||!isFinite(Number(s)) ? "--:--" : String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const oppLabel = () => ctx.game.oppName || "Adversário";
const homeLabel = () => ctx.game.homeName || "MinhaEquipa";

function activeExclusions(){
  const now = clockSec();
  return ctx.game.events.filter(e => e.resultado==="Exclusão 2'" && e.t!=null && now - e.t >= 0 && now - e.t < 120)
    .map(e => ({...e, resta:120-(now-e.t)}));
}
function autoSituacao(){
  if(ctx.game.situacaoManual) return;
  const act = activeExclusions();
  const lus = act.filter(e=>e.equipa==="MinhaEquipa").length;
  const adv = act.filter(e=>e.equipa==="Adversário").length;
  const mine = ctx.game.team==="MinhaEquipa" ? lus : adv;
  const theirs = ctx.game.team==="MinhaEquipa" ? adv : lus;
  const situacao=mine<theirs ? "Superioridade" :
    mine>theirs ? "Inferioridade" : "Igualdade";
  if(ctx.game.situacao!==situacao)
    ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
      g.situacao=situacao;
    },{snapshot:false});
}


// Foco posse v8.168.0: situacao numerica vista da equipa indicada
// (a situacao guardada e relativa a equipa seleccionada).
function situacaoParaEquipa(team){
  const g=ctx.game;
  if(g.situacaoManual){
    if(team===g.team)return g.situacao;
    if(g.situacao==="Superioridade")return "Inferioridade";
    if(g.situacao==="Inferioridade")return "Superioridade";
    return g.situacao;
  }
  const act=activeExclusions();
  const mine=act.filter(e=>e.equipa===team).length;
  const theirs=act.filter(e=>e.equipa!==team).length;
  return mine<theirs?"Superioridade":mine>theirs?"Inferioridade":"Igualdade";
}
const focoPosseAtivo=()=>!!ctx.store&&(ctx.store.liveRosterModeExplicit!==true||ctx.store.liveRosterMode==="foco-posse");
function equipaQueGanhaPosse(ev){
  const other=ev.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  if(["Golo","Defesa","Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado))return other;
  return ev.equipa;
}
function trocarPosseManual(){
  if(!ctx.game||ctx.game.finished)return false;
  const t=Math.round(clockSec()),parte=ctx.game.part;
  const repo=HandballPossessions.recordedReposicao(ctx.game);
  const cur=HandballPossessions.recordedCurrent(ctx.game);
  const next=repo?repo.equipa:cur?(cur.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa"):ctx.game.team;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    HandballPossessions.recordedManualSwap(g,t,parte,situacaoParaEquipa(next),g.team);
    if(!g.focusPlayer){g.team=next;g.player=null;}
  },{validate:"lifecycle",snapshot:false});
  save();render();
  return true;
}
function abrirReposicaoPosse(){
  if(!ctx.game||ctx.game.finished||!focoPosseAtivo())return false;
  const repo=HandballPossessions.recordedReposicao(ctx.game);
  if(!repo)return false;
  const t=Math.round(clockSec()),parte=ctx.game.part;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    HandballPossessions.recordedManualSwap(g,t,parte,situacaoParaEquipa(repo.equipa),g.team);
    if(!g.focusPlayer){g.team=repo.equipa;g.player=null;}
  },{validate:"lifecycle",snapshot:false});
  save();
  return true;
}
function fecharPosseIntervalo(resultado,t){
  if(!ctx.game)return false;
  let changed=false;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    changed=HandballPossessions.recordedCloseBreak(g,
      t==null?Math.round(clockSec()):t,resultado);
  },{validate:"lifecycle",snapshot:false});
  return changed;
}
function reverterPosseEvento(ev){
  if(!ctx.game||!ev)return false;
  let changed=false;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    changed=HandballPossessions.recordedRevertEvent(g,ev);
    const cur=HandballPossessions.recordedCurrent(g);
    if(changed&&cur&&!g.focusPlayer){g.team=cur.equipa;g.player=null;}
  },{validate:"lifecycle",snapshot:false});
  return changed;
}

const WIZARD_TTL_MS = 120000;
function resetWizardUi(mensagem){
  try{
    const btn=$("seteGuiado"), hint=$("wizardHint");
    if(btn) btn.textContent="7m + exclusão (guiado, 3 linhas)";
    if(hint) hint.innerHTML=mensagem?'<span class="warn">'+escHtml(mensagem)+'</span>':"";
  }catch(e){}
}
function limparWizard(mensagem){
  const havia=!!ctx.wizard;
  ctx.wizard=null;
  if(havia) resetWizardUi(mensagem||"");
  return havia;
}
function wizardValido(){
  const w=ctx.wizard;
  if(!w) return null;
  const ok=[1,2,3].includes(w.step) && ["MinhaEquipa","Adversário"].includes(w.team) &&
    w.id && w.gameId && ctx.game && w.gameId===ctx.game.id && w.part===ctx.game.part &&
    !ctx.game.finished && Number(w.expiresAt)>Date.now();
  if(ok) return w;
  limparWizard("7m guiado expirado ou interrompido: sequência cancelada sem gravar nada novo. " +
    "Linhas já registadas ficam; usa Desfazer se alguma estiver errada.");
  return null;
}
function cancelarWizard(){
  if(!ctx.wizard){ resetWizardUi(""); return false; }
  const passo=ctx.wizard.step;
  ctx.wizard=null; ctx.pendingResult=null; ctx.pendingShot=null;
  try{ const picker=$("goalZonePicker"); if(picker) picker.innerHTML=""; }catch(e){}
  resetWizardUi("7m guiado cancelado no passo "+passo+" de 3. Nada novo foi gravado" +
    (passo>1?"; as linhas já registadas ficam (Desfazer se estiverem erradas).":"."));
  return true;
}
function flash(){ const f=$("flash"); clearTimeout(f._hmTimer); f.style.opacity=.18;
  const token=(f._hmToken=(f._hmToken||0)+1);
  f._hmTimer=setTimeout(()=>{if(f._hmToken===token)f.style.opacity=0;},120);
  if(navigator.vibrate) navigator.vibrate(30); }
ctx.lastAddAt= 0; ctx.lastAddKey= "";
function addEvent(tipo, zona, extra){
  if(!ctx.pendingResult){ mostrarMensagem("Escolhe primeiro o resultado."); return false; }
  if(!ctx.game.player && ctx.pendingResult!=="Time-out"){ mostrarMensagem("Escolhe primeiro a jogadora."); return false; }
  if(ctx.game.player && ctx.pendingResult!=="Time-out"){
    const plantel=(ctx.game.rosters&&ctx.game.rosters[ctx.game.team])||[];
    const pertence=plantel.some(pl=>String(pl[0])===String(ctx.game.player[0]) &&
      (!ctx.game.player[2] || !pl[2] || String(pl[2])===String(ctx.game.player[2])));
    if(!pertence){ mostrarMensagem("A jogadora escolhida não está no plantel da equipa seleccionada. Escolhe outra vez equipa e jogadora; nada foi gravado."); return false; }
  }
  const wiz=wizardValido();
  let situacaoOverride=(extra&&extra.situacao)||null;
  let wizardExpected=false, wizardCompletes=false;
  if(wiz){
    const tokenOk=!!extra && extra.wizardToken===wiz.id;
    if(tokenOk && wiz.step<3 && extra.wizardStep===wiz.step) wizardExpected=true;
    else if(wiz.step===3 && tipo==="7m" && ctx.game.team===wiz.team &&
      ["Golo","Defesa","Fora / Poste"].includes(ctx.pendingResult)){
      wizardExpected=true; wizardCompletes=true; situacaoOverride="Superioridade";
    }
    if(!wizardExpected){
      limparWizard("7m guiado interrompido por outro registo: sequência cancelada. Este evento fica normal, sem Superioridade herdada.");
      situacaoOverride=null;
    }
  }else if(extra&&extra.wizardToken){
    situacaoOverride=null;
  }
  if(!ctx.game.clockStart&&!ctx.game.analiseVideo){
    const tempo=fmtClock(partSec());
    const ok=confirm("⚠ RELÓGIO PARADO\n\nO relógio está parado em "+tempo+" da "+ctx.game.part+".ª parte.\n" +
      "Se o jogo está a decorrer, cancela e toca Retomar/Iniciar antes de registar.\n\n" +
      "Registar mesmo assim com o tempo "+tempo+"?");
    if(!ok){
      mostrarMensagem("Registo cancelado: relógio parado em "+tempo+". Retoma o relógio ou confirma o registo com relógio parado.");
      return false;
    }
  }
  const key = [ctx.game.team, ctx.game.player&&ctx.game.player[0], ctx.pendingResult, tipo, zona,
    extra&&extra.zonaBaliza, extra&&extra.destinoBaliza].join("|");
  const nowMs = Date.now();
  if(key===ctx.lastAddKey && nowMs-ctx.lastAddAt<600) return false; // anti-duplo-toque
  ctx.lastAddKey = key; ctx.lastAddAt = nowMs;
  const novoEvento={id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t:Math.round(clockSec()), ...realStamp(ctx.game,nowMs),
    videoSegundo:ctx.game.analiseVideo&&typeof ctx._avVideoSegundo==="function"
      ?ctx._avVideoSegundo():null,
    equipa:ctx.game.team,
    numero:ctx.game.player?ctx.game.player[0]:null, jogadora:ctx.game.player?semAcentos(ctx.game.player[1]):null,
    cipa:ctx.game.player&&ctx.game.player[2]?String(ctx.game.player[2]):null,
    resultado:ctx.pendingResult, tipo:tipo||null, zona:zona||null,
    zonaBaliza:(extra&&extra.zonaBaliza)||null,
    destinoBaliza:(extra&&extra.destinoBaliza)||null,
    jogada:(ctx.store.playEnabled&&ctx.game.currentPlay)?ctx.game.currentPlay:null,
    jogadaId:(ctx.store.playEnabled&&ctx.game.currentPlayRef)?ctx.game.currentPlayRef.playId||null:null,
    jogadaVarianteId:(ctx.store.playEnabled&&ctx.game.currentPlayRef)?ctx.game.currentPlayRef.variantId||null:null,
    jogadaFase:(ctx.store.playEnabled&&ctx.game.currentPlayRef)?ctx.game.currentPlayRef.phase||null:null,
    jogadaSistema:(ctx.store.playEnabled&&ctx.game.currentPlayRef)?ctx.game.currentPlayRef.system||null:null,
    jogadaEquipa:(ctx.store.playEnabled&&ctx.game.currentPlayRef)?ctx.game.currentPlayRef.team||null:null,
    situacao:situacaoOverride||ctx.game.situacao, gr:ctx.game.gr, grAdv:ctx.game.grAdv, parte:ctx.game.part,
    lineups:HandballPlusMinus.lineupSnapshot(ctx.game),
    sistemaDefensivo: ctx.game.team==="MinhaEquipa" ? ctx.game.defAdv : ctx.game.defLus,
    campoVirado: false, schemaVersion:1, origem:"app", confianca:"alta", confiancaScore:0.95};
  try{
    ctx.mutateGame(ctx.domainActions.EVENT_ADDED,g=>{g.events.push(novoEvento);},
      {focus:{eventId:novoEvento.id}});
  }catch(e){
    mostrarMensagem("Evento recusado pelo contrato e nada foi gravado: "+e.message);
    return false;
  }
  const wasTimeout = ctx.pendingResult==="Time-out";
  const ev = novoEvento;
  ctx.pairPrompt = PAIR_RESULTS.includes(ev.resultado) ? {eventId:ev.id,gameId:ctx.game.id} : null;
  if(focoPosseAtivo()&&!wasTimeout){
    // Foco posse: troca automatica so roubo/perda/defesa GR/golo
    // (reposicao); bloco, falta, poste/fora, 7m e cartoes nao trocam.
    const gaining=equipaQueGanhaPosse(ev);
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      HandballPossessions.recordedTransition(g,ev,situacaoParaEquipa(gaining));
      if(!wizardExpected&&!g.focusPlayer){
        const cur=HandballPossessions.recordedCurrent(g);
        const repo=HandballPossessions.recordedReposicao(g);
        g.team=cur?cur.equipa:(repo?repo.equipa:g.team);
        g.player=null;
      }
    },{validate:"lifecycle",snapshot:false});
    if(ctx.game.focusPlayer){try{callModule("applyFocusSelection");}catch(e){}}
  }else if(ctx.game.focusPlayer){
    try{callModule("applyFocusSelection");}catch(e){}
  }else if(["Golo","Perda Bola","Falha Técnica","Roubo Sofrido","Bloco Sofrido","Bloco","Roubo Feito"].includes(ev.resultado) && !wizardExpected){
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.team=g.team==="MinhaEquipa" ? "Adversário" : "MinhaEquipa";
      g.player=null;
    },{validate:"lifecycle",snapshot:false}); }
  ctx.pendingResult=null;
  if(wizardCompletes) limparWizard("7m guiado completo: 3 linhas registadas.");
  autoSituacao(); save(); flash(); render();
  const le=$("lastEvent");
  $("lastEventTxt").textContent = `${ev.equipa==="MinhaEquipa"?homeLabel():oppLabel()} nº${ev.numero??""} ${ev.jogadora??""} · ${resultLabel(ev.resultado)}` +
    (ev.tipo ? " · "+ev.tipo+(ev.zona?" "+ev.zona:"") : "") +
    (HandballCourt.destinoLabel(ev) ? " → "+HandballCourt.destinoLabel(ev) : "");
  const traj=$("lastTraj");
  if(traj)traj.innerHTML=["Golo","Defesa","Fora / Poste"].includes(ev.resultado)
    ? HandballCourt.trajectoriaSvg(ev) : "";
  le.style.display="flex"; clearTimeout(le._t); le._t=setTimeout(()=>le.style.display="none",3500);
  if(wasTimeout && ctx.game.clockStart) $("clockBtn").click();
  if(ctx.game.analiseVideo&&typeof ctx._avAfterEvent==="function")ctx._avAfterEvent(ev);
  guidedLiveScroll(ctx.pairPrompt ? "#pairPicker" : "#liveRostersCard");
  return true;
}
export const api = registerModule("03-live-core.mjs", { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent, wizardValido, limparWizard, cancelarWizard, WIZARD_TTL_MS, PART_MAX_SEC, realElapsedSec, realStamp, markReal, situacaoParaEquipa, focoPosseAtivo, trocarPosseManual, abrirReposicaoPosse, fecharPosseIntervalo, reverterPosseEvento });
export { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent, wizardValido, limparWizard, cancelarWizard, WIZARD_TTL_MS, PART_MAX_SEC, realElapsedSec, realStamp, markReal, situacaoParaEquipa, focoPosseAtivo, trocarPosseManual, abrirReposicaoPosse, fecharPosseIntervalo, reverterPosseEvento };
