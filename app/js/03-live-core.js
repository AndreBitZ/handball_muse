// handball_muse modulo 03-live-core.js - Relogio, xG por remate, pontos, situacao numerica e registo de eventos.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
const partSec = () => game.clockElapsed + (game.clockStart ? (Date.now()-game.clockStart)/1000 : 0);
const clockSec = () => (game.part-1)*1800 + partSec();
const fmtClock = s => String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
const oppLabel = () => game.oppName || "Adversário";
const homeLabel = () => game.homeName || "MinhaEquipa";

function xgOf(ev){
  if(!SHOT_RESULTS.includes(ev.resultado)) return null;
  if(ev.tipo && ev.tipo.startsWith("CA")) return XG["CA"];
  return XG[ev.tipo+" "+ev.zona] ?? XG[ev.tipo] ?? null;
}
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
  return game.events.filter(e => e.resultado==="Exclusão 2'" && now - e.t < 120)
    .map(e => ({...e, resta:120-(now-e.t)}));
}
function autoSituacao(){
  if(game.situacaoManual) return;
  const act = activeExclusions();
  const lus = act.filter(e=>e.equipa==="MinhaEquipa").length;
  const adv = act.filter(e=>e.equipa==="Adversário").length;
  const mine = game.team==="MinhaEquipa" ? lus : adv;
  const theirs = game.team==="MinhaEquipa" ? adv : lus;
  game.situacao = mine<theirs ? "Superioridade" : mine>theirs ? "Inferioridade" : "Igualdade";
}
function flash(){ const f=$("flash"); f.style.opacity=.18; setTimeout(()=>f.style.opacity=0,120);
  if(navigator.vibrate) navigator.vibrate(30); }
let lastAddAt = 0, lastAddKey = "";
function addEvent(tipo, zona, extra){
  const key = [game.team, game.player&&game.player[0], pendingResult, tipo, zona].join("|");
  const nowMs = Date.now();
  if(key===lastAddKey && nowMs-lastAddAt<600) return; // anti-duplo-toque
  lastAddKey = key; lastAddAt = nowMs;
  if(!game.player && pendingResult!=="Time-out"){ alert("Escolhe primeiro a jogadora."); return; }
  game.events.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,9),
    t:Math.round(clockSec()), equipa:game.team,
    numero:game.player?game.player[0]:null, jogadora:game.player?semAcentos(game.player[1]):null,
    cipa:game.player&&game.player[2]?String(game.player[2]):null,
    resultado:pendingResult, tipo:tipo||null, zona:zona||null,
    zonaBaliza:(extra&&extra.zonaBaliza)||null,
    jogada:(store.playEnabled&&game.currentPlay)?game.currentPlay:null,
    situacao:(tipo==="7m" ? "Superioridade" : game.situacao), gr:game.gr, grAdv:game.grAdv, parte:game.part,
    sistemaDefensivo: game.team==="MinhaEquipa" ? game.defAdv : game.defLus,
    campoVirado: !!game.courtFlip, schemaVersion:1, origem:"app", confianca:"alta", confiancaScore:0.95});
  const wasTimeout = pendingResult==="Time-out";
  const ev = game.events[game.events.length-1];
  // A posse muda quase sempre nestes eventos: pré-seleccionar a outra equipa.
  if(["Golo","Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado) && !wizard){
    game.team = game.team==="MinhaEquipa" ? "Adversário" : "MinhaEquipa"; game.player=null; }
  pendingResult=null; game.situacaoManual=false; autoSituacao(); save(); flash(); render();
  const le=$("lastEvent");
  $("lastEventTxt").textContent = `${ev.equipa==="MinhaEquipa"?homeLabel():oppLabel()} nº${ev.numero??""} ${ev.jogadora??""} · ${ev.resultado}` +
    (ev.tipo ? " · "+ev.tipo+(ev.zona?" "+ev.zona:"") : "");
  le.style.display="flex"; clearTimeout(le._t); le._t=setTimeout(()=>le.style.display="none",3500);
  if(wasTimeout && game.clockStart) $("clockBtn").click();
}
