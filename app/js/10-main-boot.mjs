// handball_muse modulo 10-main-boot.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ASSET_VERSION } from "./contexto.mjs?v=v8.25.4";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const clockSec = (...args) => callModule("clockSec", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const idbMirror = (...args) => callModule("idbMirror", ...args);
const idbBoot = (...args) => callModule("idbBoot", ...args);
const partSec = (...args) => callModule("partSec", ...args);
const render = (...args) => callModule("render", ...args);
const renderTimers = (...args) => callModule("renderTimers", ...args);
const save = (...args) => callModule("save", ...args);
const setupTabs = (...args) => callModule("setupTabs", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const loadDeferredData = (...args) => callModule("loadDeferredData", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const renderGames = (...args) => callModule("renderGames", ...args);
// Registo de modulos: ctx.modules (contexto.mjs), exposto como HandballModules na ponte de main.mjs.
// handball_muse modulo 10-main-boot.js - Arranque: relogio visual, service worker e armazenamento persistente.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
ctx.lastMinuteTick=Date.now(); ctx.lastClockSave=0;
// Batimento do relogio: gravado de 5 em 5 s e ao esconder/fechar, para
// reabrir congelar aqui e nao somar tempo com a app fechada.
const clockHeartbeat=()=>{ if(ctx.game&&ctx.game.clockStart){ctx.game.clockHeartbeatAt=Date.now();save();} };
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")clockHeartbeat();});
window.addEventListener("pagehide",clockHeartbeat);
setInterval(() => { $("clock").textContent = fmtClock(partSec()); renderTimers();
  const now=Date.now(),delta=(now-ctx.lastMinuteTick)/1000;ctx.lastMinuteTick=now;
  if(ctx.game&&ctx.game.clockStart&&!ctx.game.finished){
    ctx.game.clockHeartbeatAt=now;
    if(now-ctx.lastClockSave>=5000){ctx.lastClockSave=now;save();}
    const last=ctx.game.events.length?ctx.game.events[ctx.game.events.length-1].t:0;
    const idle=clockSec()-last;
    const el=$("alerts");
    if(el&&idle>180&&!ctx.game._idleWarned){ctx.game._idleWarned=true;
      el.innerHTML='<div class="dashCard" style="border-color:#b45309"><b>Sem registo há '+Math.floor(idle/60)+' min</b><p class="hint">Relógio a correr e nenhum evento. Confirma se estás a registar.</p></div>'+el.innerHTML;}
    if(idle<=180)ctx.game._idleWarned=false;
  }
  if(ctx.game&&ctx.game.clockStart&&ctx.game.onCourt&&ctx.game.onCourt.length){
    if(!ctx.game.minutesByCipa)ctx.game.minutesByCipa={};
    ctx.game.onCourt.forEach(k=>ctx.game.minutesByCipa[k]=(ctx.game.minutesByCipa[k]||0)+delta);
    ctx.game._minSave=(ctx.game._minSave||0)+delta;
    if(ctx.game._minSave>=15){ctx.game._minSave=0;save();}
  }
}, 500);
{ const fv=$("appVersion"); if(fv) fv.textContent="muse_andebol app · "+ASSET_VERSION+" (JS)"; }
try{ const u=new URL(location.href);
  if(u.searchParams.has("atualizar")){ u.searchParams.delete("atualizar");
    history.replaceState(null,"",u.pathname+(u.search||"")+u.hash); }
}catch(e){}
if("serviceWorker" in navigator){
  let swReloaded=false, swRegistration=null, lastSwCheck=0;
  const checkSwUpdate=()=>{ const now=Date.now();
    if(!swRegistration||now-lastSwCheck<60000)return;
    lastSwCheck=now; swRegistration.update().catch(()=>{}); };
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    // Nunca recarregar a meio de jogo activo; sem jogo, uma vez por pagina.
    // Sem guarda em sessionStorage: ela podia bloquear a segunda entrega
    // quando a primeira recarga ainda apanhava a versao antiga no Pages.
    if(swReloaded||(ctx.game&&!ctx.game.finished))return;
    swReloaded=true; location.reload();
  });
  // URL canonico sem query + updateViaCache none: a verificacao ignora a
  // cache HTTP. Retomar a app suspensa no iOS nao recarrega a pagina, por
  // isso voltar a verificar ao ficar visivel/pageshow/focus/online.
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"})
    .then(reg=>{ swRegistration=reg; lastSwCheck=Date.now(); return reg.update(); })
    .catch(()=>{});
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")checkSwUpdate(); });
  window.addEventListener("pageshow",checkSwUpdate);
  window.addEventListener("focus",checkSwUpdate);
  window.addEventListener("online",checkSwUpdate);
}
$("updateBtn").onclick = async () => {
  const btn=$("updateBtn"); if(btn){btn.disabled=true;btn.textContent="A actualizar…";}
  try{
    if("serviceWorker" in navigator){
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if(window.caches){
      // So caches da app: fotos FPA ficam, dados locais nunca sao tocados.
      const keys = await caches.keys();
      await Promise.all(keys.filter(k=>k.startsWith("muse-andebol-"))
        .map(k => caches.delete(k)));
    }
  }catch(e){}
  // Navegacao nova com query unica: reload simples podia ser servido pela
  // cache HTTP/CDN com o HTML antigo. Mesmo caminho/origem, por isso
  // localStorage e IndexedDB (jogos) ficam intactos.
  location.replace(location.pathname+"?atualizar="+Date.now()+location.hash);
};
// Pedir armazenamento persistente: os dados ficam até o André carregar em apagar.
if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
// Etapa 7 + v8.25.4 performance: primeiro ecra rapido e honesto.
// Skeleton imediato (sem dados inventados), nucleo IndexedDB a seguir,
// FAP/treinos pesados em idle depois da primeira pintura. Render inicial
// so do separador visivel; render() completo do Ao vivo apenas com jogo
// activo, nao escondido atras do Hoje.
const _bootT0=(typeof performance!=="undefined"?performance.now():Date.now());
ctx.bootTimings={};
function bootSkeleton(){
  try{
    renderTabs();
    if(ctx.currentTab==="live")return;
    const panel=document.getElementById("panel-inicio");
    if(panel&&!panel.innerHTML.trim()){
      panel.hidden=false;
      panel.innerHTML='<section class="card coachCard" role="status" aria-live="polite" aria-busy="true">'
        +'<p class="sectionLead">Hoje</p><p class="sectionQuestion">A carregar dados do aparelho…</p>'
        +'<p class="hint">Jogos e fim de semana aparecem assim que o nucleo local responder. '
        +'FAP completo, planteis e fotos carregam a seguir, sem bloquear este ecra. Nada e apagado.</p>'
        +'<div class="heroStats"><div class="heroStat"><b>…</b><span>jogos</span></div>'
        +'<div class="heroStat"><b>…</b><span>fim de semana</span></div>'
        +'<div class="heroStat"><b>…</b><span>Drive</span></div></div></section>';
    }
    ctx.bootTimings.skeletonMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
  }catch(e){}
}
function bootFirstPaint(){
  setupTabs();
  if(ctx.currentTab==="live")render();
  else{ try{renderGames();
    const evs=(ctx.game&&ctx.game.events)||[];
    const sl=document.getElementById("scoreLus"),sa=document.getElementById("scoreAdv");
    if(sl)sl.textContent=evs.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length;
    if(sa)sa.textContent=evs.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length;
  }catch(e){} }
  ctx.bootTimings.firstPaintMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
}
function scheduleDeferred(){
  const run=()=>{ loadDeferredData().then(()=>{
      const el=document.getElementById("savedAt");
      if(el&&ctx.bootTimings)el.textContent="✓ dados carregados · primeiro ecrã "
        +(ctx.bootTimings.firstPaintMs??"?")+" ms · FAP "
        +(ctx.bootTimings.deferredMs??"?")+" ms";
      // Uma so redesenho do separador visivel com FAP completo.
      if(ctx.currentTab&&ctx.currentTab!=="live")setTab(ctx.currentTab);
    }).catch(()=>{}); };
  if(typeof requestIdleCallback==="function")requestIdleCallback(run,{timeout:2500});
  else setTimeout(run,350);
}
if("indexedDB" in window){
  const el=document.getElementById("savedAt");
  if(el)el.textContent="a carregar dados do aparelho...";
  bootSkeleton();
  let booted=false;
  const bootPromise=idbBoot();
  Promise.race([bootPromise,new Promise(r=>setTimeout(()=>r("timeout"),8000))])
    .then(v=>{bootFirstPaint();booted=true;scheduleDeferred();
      if(el)el.textContent=v==="timeout"?"⚠ dados locais demoraram; a continuar sem apagar nada — toca Sincronizar Drive para tentar de novo":"✓ dados do aparelho carregados";})
    .catch(()=>{bootFirstPaint();booted=true;scheduleDeferred();
      if(el)el.textContent="⚠ erro a carregar dados locais; nada foi apagado — toca Sincronizar Drive para tentar de novo";});
  bootPromise.then(()=>{if(booted&&ctx.bootTimings&&!ctx.bootTimings.coreMs){
      ctx.bootTimings.coreMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
    }}).catch(()=>{});
}else{bootFirstPaint();scheduleDeferred();}
export const api = registerModule("10-main-boot.mjs", {});
