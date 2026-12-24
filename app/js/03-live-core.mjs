// handball_muse modulo 03-live-core.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.117.0";
import { semAcentos, escHtml, PAIR_RESULTS, resultLabel, pointsOf } from "./01a-nucleo-estatistico.mjs?v=v8.117.0";
import { mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.117.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.117.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
const guidedLiveScroll = (...args) => { try{return callModule("guidedLiveScroll",...args);}catch(e){return false;} };
// handball_muse modulo 03-live-core.js - Relogio, xG por remate, pontos, situacao numerica e registo de eventos.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
// Tecto duro da parte: 30:00. O relogio nunca regista 30:01+ numa parte,
// mesmo com a app suspensa ou o temporizador visual atrasado.
const PART_MAX_SEC = 1800;
const partSec = () => Math.min(PART_MAX_SEC, Math.max(0,
  (Number(ctx.game.clockElapsed)||0) + (ctx.game.clockStart ? (Date.now()-ctx.game.clockStart)/1000 : 0)));
const clockSec = () => (ctx.game.part-1)*1800 + partSec();
const fmtClock = s => s==null||!isFinite(Number(s)) ? "--:--" : String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const oppLabel = () => ctx.game.oppName || "Adversário";
const homeLabel = () => ctx.game.homeName || "MinhaEquipa";

// pointsOf vive no nucleo puro 01a (fonte unica Ao vivo/agregados).
// Exclusões activas ao tempo de jogo actual (2 min de tempo de jogo)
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

// --- Wizard 7m: validade estrita, sem contaminar registos seguintes ---
// Um wizard so vive no mesmo jogo/parte, com prazo curto renovado em cada
// passo. Expirado, de outro jogo/parte ou interrompido por outro evento,
// cai sem aplicar Superioridade nem bloquear a troca de equipa.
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
function flash(){ const f=$("flash"); f.style.opacity=.18; setTimeout(()=>f.style.opacity=0,120);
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
  // Wizard: so o evento esperado de cada passo o mantem. Qualquer outro
  // registo interrompe a sequencia e nasce normal, sem Superioridade herdada.
  const wiz=wizardValido();
  let situacaoOverride=(extra&&extra.situacao)||null;
  let wizardExpected=false, wizardCompletes=false;
  if(wiz){
    const tokenOk=!!extra && extra.wizardToken===wiz.id;
    if(tokenOk && wiz.step<3 && extra.wizardStep===wiz.step) wizardExpected=true;
    else if(wiz.step===3 && tipo==="7m" && ctx.game.team===wiz.team &&
      ["Golo","Defesa","Fora / Poste"].includes(ctx.pendingResult)){
      // O remate final pode vir do mapa/zona da baliza sem token; a equipa
      // e o tipo 7m sao a validacao. Sem token, a situacao e forcada aqui.
      wizardExpected=true; wizardCompletes=true; situacaoOverride="Superioridade";
    }
    if(!wizardExpected){
      limparWizard("7m guiado interrompido por outro registo: sequência cancelada. Este evento fica normal, sem Superioridade herdada.");
      situacaoOverride=null;
    }
  }else if(extra&&extra.wizardToken){
    // Zona da baliza escolhida depois de o wizard expirar: nao herdar.
    situacaoOverride=null;
  }
  // Relogio parado: aviso forte e confirmacao sincrona ANTES de gravar.
  // Cancelar nao grava, nao limpa resultado/jogadora e permite retomar.
  if(!ctx.game.clockStart){
    const tempo=fmtClock(partSec());
    const ok=confirm("⚠ RELÓGIO PARADO\n\nO relógio está parado em "+tempo+" da "+ctx.game.part+".ª parte.\n" +
      "Se o jogo está a decorrer, cancela e toca Retomar/Iniciar antes de registar.\n\n" +
      "Registar mesmo assim com o tempo "+tempo+"?");
    if(!ok){
      mostrarMensagem("Registo cancelado: relógio parado em "+tempo+". Retoma o relógio ou confirma o registo com relógio parado.");
      return false;
    }
  }
  const key = [ctx.game.team, ctx.game.player&&ctx.game.player[0], ctx.pendingResult, tipo, zona].join("|");
  const nowMs = Date.now();
  if(key===ctx.lastAddKey && nowMs-ctx.lastAddAt<600) return false; // anti-duplo-toque
  ctx.lastAddKey = key; ctx.lastAddAt = nowMs;
  const novoEvento={id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t:Math.round(clockSec()), equipa:ctx.game.team,
    numero:ctx.game.player?ctx.game.player[0]:null, jogadora:ctx.game.player?semAcentos(ctx.game.player[1]):null,
    cipa:ctx.game.player&&ctx.game.player[2]?String(ctx.game.player[2]):null,
    resultado:ctx.pendingResult, tipo:tipo||null, zona:zona||null,
    zonaBaliza:(extra&&extra.zonaBaliza)||null,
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
  // Par bloco/roubo: evento ja gravado; identificacao da contraparte e
  // passo seguinte opcional e nunca bloqueia nem perde o registo.
  ctx.pairPrompt = PAIR_RESULTS.includes(ev.resultado) ? {eventId:ev.id,gameId:ctx.game.id} : null;
  // A posse muda quase sempre nestes eventos: pré-seleccionar a outra equipa.
  // Durante o wizard esperado nao troca: wizardAdvance manda na equipa.
  if(ctx.game.focusPlayer){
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
    (ev.tipo ? " · "+ev.tipo+(ev.zona?" "+ev.zona:"") : "");
  le.style.display="flex"; clearTimeout(le._t); le._t=setTimeout(()=>le.style.display="none",3500);
  if(wasTimeout && ctx.game.clockStart) $("clockBtn").click();
  // Passo seguinte: identificar contraparte bloco/roubo, ou voltar aos
  // planteis para o proximo evento. No 7m guiado, os passos intermédios
  // tambem voltam aos planteis para identificar a jogadora seguinte.
  guidedLiveScroll(ctx.pairPrompt ? "#pairPicker" : "#liveRostersCard");
  return true;
}
export const api = registerModule("03-live-core.mjs", { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent, wizardValido, limparWizard, cancelarWizard, WIZARD_TTL_MS, PART_MAX_SEC });
export { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent, wizardValido, limparWizard, cancelarWizard, WIZARD_TTL_MS, PART_MAX_SEC };
