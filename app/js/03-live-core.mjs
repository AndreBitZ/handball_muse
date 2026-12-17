// handball_muse modulo 03-live-core.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.24.0";
import { semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.24.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
// handball_muse modulo 03-live-core.js - Relogio, xG por remate, pontos, situacao numerica e registo de eventos.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
const partSec = () => ctx.game.clockElapsed + (ctx.game.clockStart ? (Date.now()-ctx.game.clockStart)/1000 : 0);
const clockSec = () => (ctx.game.part-1)*1800 + partSec();
const fmtClock = s => s==null||!isFinite(Number(s)) ? "--:--" : String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const oppLabel = () => ctx.game.oppName || "Adversário";
const homeLabel = () => ctx.game.homeName || "MinhaEquipa";

// xgOf vive no nucleo ES 01-utils-xg.mjs (importado por main.mjs).
function pointsOf(ev, priorExclusions){
  const xg = xgOf(ev);
  switch(ev.resultado){
    case "Golo": return xg==null?0:10*(1-xg)+1;
    case "Defesa": case "Fora / Poste": return xg==null?0:1-10*xg;
    case "Falha Técnica": case "Perda Bola": return -6;
    case "Roubo Sofrido": return -8;
    case "Bloco": return 4;
    case "Roubo Feito": return 6;
    case "Falta Sofrida": return 1;
    case "7m": return 4;
    case "Exclusão 2'": return -[3,4,6][Math.min(priorExclusions,2)];
    case "Desqualificação": return -12;
    default: return 0;
  }
}
// Exclusões activas ao tempo de jogo actual (2 min de tempo de jogo)
function activeExclusions(){
  const now = clockSec();
  return ctx.game.events.filter(e => e.resultado==="Exclusão 2'" && now - e.t < 120)
    .map(e => ({...e, resta:120-(now-e.t)}));
}
function autoSituacao(){
  if(ctx.game.situacaoManual) return;
  const act = activeExclusions();
  const lus = act.filter(e=>e.equipa==="MinhaEquipa").length;
  const adv = act.filter(e=>e.equipa==="Adversário").length;
  const mine = ctx.game.team==="MinhaEquipa" ? lus : adv;
  const theirs = ctx.game.team==="MinhaEquipa" ? adv : lus;
  ctx.game.situacao = mine<theirs ? "Superioridade" : mine>theirs ? "Inferioridade" : "Igualdade";
}
function flash(){ const f=$("flash"); f.style.opacity=.18; setTimeout(()=>f.style.opacity=0,120);
  if(navigator.vibrate) navigator.vibrate(30); }
ctx.lastAddAt= 0; ctx.lastAddKey= "";
function addEvent(tipo, zona, extra){
  const key = [ctx.game.team, ctx.game.player&&ctx.game.player[0], ctx.pendingResult, tipo, zona].join("|");
  const nowMs = Date.now();
  if(key===ctx.lastAddKey && nowMs-ctx.lastAddAt<600) return; // anti-duplo-toque
  ctx.lastAddKey = key; ctx.lastAddAt = nowMs;
  if(!ctx.game.player && ctx.pendingResult!=="Time-out"){ mostrarMensagem("Escolhe primeiro a jogadora."); return; }
  ctx.game.events.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t:Math.round(clockSec()), equipa:ctx.game.team,
    numero:ctx.game.player?ctx.game.player[0]:null, jogadora:ctx.game.player?semAcentos(ctx.game.player[1]):null,
    cipa:ctx.game.player&&ctx.game.player[2]?String(ctx.game.player[2]):null,
    resultado:ctx.pendingResult, tipo:tipo||null, zona:zona||null,
    zonaBaliza:(extra&&extra.zonaBaliza)||null,
    jogada:(ctx.store.playEnabled&&ctx.game.currentPlay)?ctx.game.currentPlay:null,
    situacao:(extra&&extra.situacao)||ctx.game.situacao, gr:ctx.game.gr, grAdv:ctx.game.grAdv, parte:ctx.game.part,
    sistemaDefensivo: ctx.game.team==="MinhaEquipa" ? ctx.game.defAdv : ctx.game.defLus,
    campoVirado: !!ctx.game.courtFlip, schemaVersion:1, origem:"app", confianca:"alta", confiancaScore:0.95});
  const wasTimeout = ctx.pendingResult==="Time-out";
  const ev = ctx.game.events[ctx.game.events.length-1];
  // A posse muda quase sempre nestes eventos: pré-seleccionar a outra equipa.
  if(ctx.game.focusPlayer){
    // Foco numa jogadora: nao trocar equipa nem perder a atleta fixada.
    try{callModule("applyFocusSelection");}catch(e){}
  }else if(["Golo","Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado) && !ctx.wizard){
    ctx.game.team = ctx.game.team==="MinhaEquipa" ? "Adversário" : "MinhaEquipa"; ctx.game.player=null; }
  ctx.pendingResult=null;
  // Etapa 1: situacao manual explicita (incl. 7x6) persiste ate o Andre
  // mudar ou tocar Automática. Exclusoes so mandam no modo automatico.
  if(ctx.wizard&&ctx.wizard.step===3&&tipo==="7m")ctx.wizard=null;
  autoSituacao(); save(); flash(); render();
  const le=$("lastEvent");
  $("lastEventTxt").textContent = `${ev.equipa==="MinhaEquipa"?homeLabel():oppLabel()} nº${ev.numero??""} ${ev.jogadora??""} · ${ev.resultado}` +
    (ev.tipo ? " · "+ev.tipo+(ev.zona?" "+ev.zona:"") : "");
  le.style.display="flex"; clearTimeout(le._t); le._t=setTimeout(()=>le.style.display="none",3500);
  if(wasTimeout && ctx.game.clockStart) $("clockBtn").click();
}
export const api = registerModule("03-live-core.mjs", { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent });
export { partSec, clockSec, fmtClock, oppLabel, homeLabel, pointsOf, activeExclusions, autoSituacao, flash, addEvent };
