// handball_muse modulo 10-main-boot.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.103.0";
import { prefetchLazy } from "./00g-carregamento-lazy.mjs?v=v8.103.0";
import { ASSET_VERSION } from "./00b-versao.mjs?v=v8.103.0";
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
const flushLocalSave = (...args) => callModule("flushLocalSave", ...args);
const setupTabs = (...args) => callModule("setupTabs", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const loadDeferredData = (...args) => callModule("loadDeferredData", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const renderGames = (...args) => callModule("renderGames", ...args);
const mostrarMensagem = (...args) => callModule("mostrarMensagem", ...args);
// Registo de modulos: ctx.modules (contexto.mjs), exposto como HandballModules na ponte de main.mjs.
// handball_muse modulo 10-main-boot.js - Arranque: relogio visual, service worker e armazenamento persistente.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
ctx.lastMinuteTick=Date.now(); ctx.lastClockSave=0;
function showBootStatus(message, retryLabel, retryFn){
  const status=document.getElementById("bootStatus");
  if(!status)return;
  status.hidden=false; status.innerHTML="";
  const span=document.createElement("span"); span.textContent=message+" ";
  status.appendChild(span);
  if(retryFn){
    const btn=document.createElement("button"); btn.type="button"; btn.className="hm-btn";
    btn.textContent=retryLabel||"Tentar outra vez";
    btn.onclick=()=>{status.hidden=true; retryFn();};
    status.appendChild(btn);
  }
}
function hideBootStatus(){
  const status=document.getElementById("bootStatus");
  if(status)status.hidden=true;
}
// Batimento do relogio: gravado de 5 em 5 s e ao esconder/fechar, para
// reabrir congelar aqui e nao somar tempo com a app fechada.
const clockHeartbeat=()=>{ if(ctx.game&&ctx.game.clockStart){
  const heartbeatAt=Date.now();
  ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{g.clockHeartbeatAt=heartbeatAt;},
    {validate:"lifecycle",snapshot:false});
  save();} };
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")clockHeartbeat();});
window.addEventListener("pagehide",clockHeartbeat);
setInterval(() => {
  if(!ctx._coreAdopted)return; // nao mexer/gravar sobre store preliminar
  $("clock").textContent = fmtClock(partSec()); renderTimers();
  const now=Date.now(),delta=(now-ctx.lastMinuteTick)/1000;ctx.lastMinuteTick=now;
  if(ctx.game&&ctx.game.clockStart&&!ctx.game.finished){
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{g.clockHeartbeatAt=now;},
      {validate:"lifecycle",snapshot:false});
    if(now-ctx.lastClockSave>=5000){ctx.lastClockSave=now;save();}
    const last=ctx.game.events.length?ctx.game.events[ctx.game.events.length-1].t:0;
    const idle=clockSec()-last;
    if(idle>180){ctx._idleAlert={title:"Sem registo há "+Math.floor(idle/60)+" min",
      text:"Relógio a correr e nenhum evento. Confirma se estás a registar."};
      if(!ctx.game._idleWarned){
        ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{g._idleWarned=true;},
          {validate:"lifecycle",snapshot:false});
        mostrarMensagem(ctx._idleAlert.title+". "+ctx._idleAlert.text);}}
    if(idle<=180){
      if(ctx.game._idleWarned)ctx.mutateGame(ctx.domainActions.GAME_PATCHED,
        g=>{g._idleWarned=false;},{validate:"lifecycle",snapshot:false});
      ctx._idleAlert=null;}
  }
  const courtSelections=ctx.game&&ctx.game.onCourtByTeam&&typeof ctx.game.onCourtByTeam==="object"
    ?ctx.game.onCourtByTeam:{MinhaEquipa:(ctx.game&&ctx.game.onCourt)||[],"Adversário":[]};
  const anyOnCourt=["MinhaEquipa","Adversário"].some(team=>(courtSelections[team]||[]).length);
  if(ctx.game&&!ctx.game.fastMode&&ctx.game.clockStart&&!ctx.game.finished&&partSec()<1800&&anyOnCourt){
    const cappedDelta=Math.min(delta,Math.max(0,1800-(partSec()-delta)));
    ctx.mutateGame(ctx.domainActions.MINUTES_TICKED,g=>{
      if(!g.minutesByCipa)g.minutesByCipa={};
      if(!g.minutesByCourt||typeof g.minutesByCourt!=="object")
        g.minutesByCourt={MinhaEquipa:{},"Adversário":{}};
      ["MinhaEquipa","Adversário"].forEach(team=>{
        if(!g.minutesByCourt[team])g.minutesByCourt[team]={};
        [...new Set((courtSelections[team]||[]).map(String))].forEach(k=>{
          const next=Math.min(3600,(Number(g.minutesByCourt[team][k])||0)+cappedDelta);
          g.minutesByCourt[team][k]=next;
          const pl=(g.rosters&&g.rosters[team]||[]).find(x=>String(x[2]||x[1])===k);
          // Espelho legado por CIPA (identidade unica) e equipa da casa.
          if(team==="MinhaEquipa"||(pl&&pl[2]&&String(pl[2])===k))
            g.minutesByCipa[k]=Math.max(Number(g.minutesByCipa[k])||0,next);
        });
      });
      g._minSave=(g._minSave||0)+delta;
    },{validate:"court",snapshot:false});
    if(ctx.game._minSave>=15){
      ctx.mutateGame(ctx.domainActions.MINUTES_TICKED,g=>{g._minSave=0;},
        {validate:"court",snapshot:false});
      save();}
  }
}, 500);
{ const fv=$("appVersion"); if(fv) fv.textContent="muse_andebol app · "+ASSET_VERSION+" (JS)"; }
try{ const u=new URL(location.href);
  if(u.searchParams.has("atualizar")){ u.searchParams.delete("atualizar");
    history.replaceState(null,"",u.pathname+(u.search||"")+u.hash); }
}catch(e){}
function hasActiveUnfinishedGame(){
  try{
    const em=JSON.parse(localStorage.getItem("muse_andebol_v2")||"null");
    if(em&&em.activeGame&&!em.activeGame.finished)return true;
  }catch(e){}
  const activeId=ctx.store&&ctx.store.activeGameId;
  if(activeId){
    const active=(ctx.store.games||[]).find(g=>g&&g.id===activeId);
    if(active&&!active.finished)return true;
  }
  return !!(ctx.game&&!ctx.game.finished&&ctx.store&&ctx.store.current===ctx.game.id&&activeId===ctx.game.id);
}
async function confirmLocalSaveForUpdate(){
  try{return await flushLocalSave();}catch(e){return false;}
}
if("serviceWorker" in navigator){
  let swReloaded=false, swRegistration=null, lastSwCheck=0, swUpdatePending=false, swControllerChanged=false;
  const swError=()=>showBootStatus(
    "⚠ Sem ligação ou cache incompleta para verificar actualizações. A app continua com a cópia guardada e os dados locais intactos.",
    "Tentar outra vez",()=>{lastSwCheck=0;checkSwUpdate();});
  const activateWaitingSw=async()=>{
    const waiting=swRegistration&&swRegistration.waiting;
    if(!waiting)return false;
    if(hasActiveUnfinishedGame()){
      swUpdatePending=true;
      const btn=$("updateBtn");
      if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
      return false;
    }
    if(!await confirmLocalSaveForUpdate()){
      swUpdatePending=true;
      showBootStatus("⚠ Actualização adiada: a gravação local ainda não foi confirmada pelo IndexedDB. Os jogos ficam intactos.");
      return false;
    }
    if(hasActiveUnfinishedGame()){swUpdatePending=true;return false;}
    swUpdatePending=false;
    waiting.postMessage({type:"HM_SKIP_WAITING"});
    return true;
  };
  ctx._activateWaitingSw=activateWaitingSw;
  const watchRegistration=reg=>{
    swRegistration=reg;
    if(reg.waiting)activateWaitingSw();
    reg.addEventListener("updatefound",()=>{
      const installing=reg.installing;
      if(!installing)return;
      installing.addEventListener("statechange",()=>{
        if(installing.state==="installed"&&navigator.serviceWorker.controller)
          activateWaitingSw();
      });
    });
    return reg;
  };
  const checkSwUpdate=()=>{ const now=Date.now();
    if(now-lastSwCheck<60000)return;
    lastSwCheck=now;
    if(!swRegistration){
      navigator.serviceWorker.register("sw.js",{updateViaCache:"none"})
        .then(watchRegistration).then(reg=>reg.update())
        .then(()=>activateWaitingSw()).then(hideBootStatus).catch(swError);
      return;
    }
    swRegistration.update().then(()=>activateWaitingSw())
      .then(hideBootStatus).catch(swError); };
  navigator.serviceWorker.addEventListener("controllerchange",async()=>{
    // Nunca recarregar a meio de jogo activo; sem jogo, uma vez por pagina.
    // Sem guarda em sessionStorage: ela podia bloquear a segunda entrega
    // quando a primeira recarga ainda apanhava a versao antiga no Pages.
    if(swReloaded)return;
    if(hasActiveUnfinishedGame()){swUpdatePending=true;swControllerChanged=true;return;}
    if(!await confirmLocalSaveForUpdate()){swUpdatePending=true;swControllerChanged=true;return;}
    if(hasActiveUnfinishedGame()){swUpdatePending=true;swControllerChanged=true;return;}
    swReloaded=true; location.reload();
  });
  setInterval(()=>{
    if(swUpdatePending&&!hasActiveUnfinishedGame()){
      if(swRegistration&&swRegistration.waiting)activateWaitingSw();
      else if(swControllerChanged&&navigator.serviceWorker.controller&&!swReloaded){
        confirmLocalSaveForUpdate().then(ok=>{
          if(ok&&!hasActiveUnfinishedGame()&&!swReloaded){
            swReloaded=true;location.reload();
          }
        });
      }
    }
  },5000);
  // URL canonico sem query + updateViaCache none: a verificacao ignora a
  // cache HTTP. Retomar a app suspensa no iOS nao recarrega a pagina, por
  // isso voltar a verificar ao ficar visivel/pageshow/focus/online.
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"})
    .then(reg=>{ watchRegistration(reg); lastSwCheck=Date.now(); return reg.update(); })
    .then(()=>activateWaitingSw())
    .catch(swError);
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")checkSwUpdate(); });
  window.addEventListener("pageshow",checkSwUpdate);
  window.addEventListener("focus",checkSwUpdate);
  window.addEventListener("online",checkSwUpdate);
}
$("updateBtn").onclick = async () => {
  const btn=$("updateBtn");
  const restore=()=>{if(btn){btn.disabled=false;
    btn.textContent="Actualizar app (limpa a cache, mantém os jogos)";}};
  if(hasActiveUnfinishedGame()){
    if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
    showBootStatus("⚠ Actualização adiada: há um jogo activo por terminar. Nada foi limpo nem recarregado.");
    return;
  }
  if(btn){btn.disabled=true;btn.textContent="A confirmar gravação local…";}
  if(!await confirmLocalSaveForUpdate()){
    restore();
    showBootStatus("⚠ Actualização adiada: o IndexedDB ainda não confirmou a gravação local. Nada foi limpo nem recarregado.");
    return;
  }
  if(hasActiveUnfinishedGame()){
    restore();
    if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
    return;
  }
  if(btn)btn.textContent="A verificar ligação…";
  try{
    // Nunca apagar SW/cache offline: sem rede, a copia guardada e a unica
    // forma de abrir a app. Primeiro provar que o HTML novo responde.
    if(!navigator.onLine)throw new Error("offline");
    const probe=await fetch("index.html?sonda="+Date.now(),{cache:"no-store"});
    if(!probe.ok)throw new Error("HTTP "+probe.status);
  }catch(e){
    restore();
    showBootStatus("⚠ Sem ligação para actualizar. A cópia offline e os jogos ficaram intactos; nada foi limpo.",
      "Tentar outra vez",()=>$("updateBtn").onclick());
    return;
  }
  if(hasActiveUnfinishedGame()){
    restore();
    if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
    return;
  }
  if(btn)btn.textContent="A actualizar…";
  try{
    if("serviceWorker" in navigator){
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if(window.caches){
      // So caches da app: fotos FPA ficam, dados locais nunca sao tocados.
      const keys = await caches.keys();
      await Promise.all(keys.filter(k=>k.startsWith("muse-andebol-")&&
        k!=="muse-andebol-"+ASSET_VERSION)
        .map(k => caches.delete(k)));
    }
  }catch(e){}
  if(hasActiveUnfinishedGame()){
    restore();
    if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
    showBootStatus("⚠ Um jogo ficou activo durante a actualização: a navegação foi cancelada e os dados locais ficaram intactos.");
    return;
  }
  // Navegacao nova com query unica: reload simples podia ser servido pela
  // cache HTTP/CDN com o HTML antigo. Mesmo caminho/origem, por isso
  // localStorage e IndexedDB (jogos) ficam intactos.
  location.replace(location.pathname+"?atualizar="+Date.now()+location.hash);
};
// Pedir armazenamento persistente: os dados ficam até o André carregar em apagar.
if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
// Etapa 7 + v8.33.0 performance: primeiro ecra rapido e honesto.
// Skeleton imediato (sem dados inventados), nucleo IndexedDB a seguir,
// FAP/treinos pesados em idle depois da primeira pintura. Render inicial
// so do separador visivel; render() completo do Ao vivo apenas com jogo
// activo, nao escondido atras do Hoje.
const _bootT0=(typeof performance!=="undefined"?performance.now():Date.now());
ctx.bootTimings={};
const localDateKey=(d=new Date())=>{
  const x=new Date(d); x.setMinutes(x.getMinutes()-x.getTimezoneOffset());
  return x.toISOString().slice(0,10);
};
ctx._hojeDateKey=localDateKey();
function bootLockUi(locked){
  document.querySelectorAll(".hm-tab-nav").forEach(b=>{b.disabled=!!locked;});
  const drive=document.getElementById("driveBtn");
  if(drive)drive.disabled=!!locked;
  if(locked){
    const live=document.getElementById("panel-live");
    if(live)live.hidden=true;
    [document.querySelector(".score"),$("clock"),$("partLabel"),$("clockBtn"),
     $("partBtn"),$("endBtn"),$("undoBtn"),$("exportBtn"),$("jsonBtn"),$("xgChip"),$("liveViewNav")]
      .forEach(el=>{if(el)el.style.display="none";});
  }
}
function bootSkeleton(message){
  try{
    renderTabs();
    bootLockUi(true);
    const panel=document.getElementById("panel-inicio");
    if(panel){
      panel.hidden=false;
      panel.innerHTML='<section class="hm-card hm-card-pad coachCard" role="status" aria-live="polite" aria-busy="true">'
        +'<p class="sectionLead">Hoje</p><p class="sectionQuestion">'
        +(message||"A carregar dados do aparelho…")+'</p>'
        +'<p class="hint">Jogos e fim de semana aparecem assim que o núcleo local for adoptado. '
        +'Enquanto isso, nada é gravado sobre a base nem tratado como vazio. '
        +'FAP completo, plantéis e fotos carregam a seguir, sem bloquear este ecrã.</p>'
        +'<div class="heroStats"><div class="heroStat"><b>…</b><span>jogos</span></div>'
        +'<div class="heroStat"><b>…</b><span>fim de semana</span></div>'
        +'<div class="heroStat"><b>…</b><span>Drive</span></div></div></section>';
    }
    ctx.bootTimings.skeletonMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
  }catch(e){}
}
function bootErrorPanel(){
  const detail=ctx._bootError&&ctx._bootError.message?ctx._bootError.message:"erro desconhecido";
  const panel=document.getElementById("panel-inicio");
  renderTabs();
  bootLockUi(true);
  if(panel){
    panel.hidden=false;
    panel.innerHTML='<section class="hm-card hm-card-pad coachCard" role="alert">'
      +'<p class="sectionLead">Hoje</p><p class="sectionQuestion">Dados do aparelho não carregaram</p>'
      +'<p class="hint">⚠ IndexedDB demorou, está bloqueado ou indisponível. '
      +'A base parcial <b>não foi adoptada, não foi tratada como vazia e nada foi apagado ou gravado por cima</b>. '
      +'Fecha outras abas da app e tenta outra vez.</p>'
      +'<p class="hint"></p>'
      +'<p class="row"><button class="hm-btn hm-btn-primary" id="bootRetryBtn" style="flex:1;padding:16px">Tentar carregar outra vez</button></p></section>';
    const hints=panel.querySelectorAll(".hint");
    if(hints[1])hints[1].textContent="Detalhe: "+detail;
    const btn=document.getElementById("bootRetryBtn");
    if(btn)btn.onclick=()=>startBoot();
  }
  const el=document.getElementById("savedAt");
  if(el)el.textContent="⚠ dados locais não carregaram; nada foi apagado";
  showBootStatus("⚠ Dados do aparelho não carregaram (IndexedDB demorou/bloqueado). Nada foi apagado nem substituído.",
    "Tentar outra vez",()=>startBoot());
}
function bootFirstPaint(){
  // Repintar o nucleo adoptado (Hoje/Jogos/Ao vivo conforme estado real).
  bootLockUi(false);
  setupTabs();
  if(ctx.currentTab==="live")render();
  else{ try{renderGames();
    const evs=(ctx.game&&ctx.game.events)||[];
    const sl=document.getElementById("scoreLus"),sa=document.getElementById("scoreAdv");
    if(sl)sl.textContent=evs.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length;
    if(sa)sa.textContent=evs.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length;
  }catch(e){} }
  ctx._hojeDateKey=localDateKey();
  ctx.bootTimings.firstPaintMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
}
let deferredScheduled=false;
function scheduleDeferred(force){
  if(!ctx._coreAdopted||ctx._deferredLoaded)return;
  if(deferredScheduled&&!force)return;
  deferredScheduled=true;
  const run=()=>{
    loadDeferredData().then(ok=>{
      deferredScheduled=false;
      const el=document.getElementById("savedAt");
      if(!ok){
        if(el)el.textContent="⚠ FAP/treinos não carregaram; núcleo visível, nada tratado como vazio";
        showBootStatus("⚠ FAP/treinos ainda não carregaram do IndexedDB (demorou/bloqueado). O núcleo está visível e nada foi apagado.",
          "Tentar outra vez",()=>scheduleDeferred(true));
        if(ctx.currentTab==="inicio")setTab("inicio");
        return;
      }
      hideBootStatus();
      if(el&&ctx.bootTimings)el.textContent="✓ dados carregados · primeiro ecrã "
        +(ctx.bootTimings.firstPaintMs??"?")+" ms · FAP "
        +(ctx.bootTimings.deferredMs??"?")+" ms";
      // Redesenho da aba visivel preservando formulario/pesquisa/filtros
      // (setTab mesma aba captura e repoe o estado do ecra).
      if(ctx.currentTab&&ctx.currentTab!=="live")setTab(ctx.currentTab);
    }).catch(()=>{
      deferredScheduled=false;
      showBootStatus("⚠ FAP/treinos ainda não carregaram. Nada foi apagado.",
        "Tentar outra vez",()=>scheduleDeferred(true));
    });
  };
  if(force)run();
  else if(typeof requestIdleCallback==="function")requestIdleCallback(run,{timeout:2500});
  else setTimeout(run,350);
}
// Hoje vira com o calendario: meia-noite local (segunda incluida) e ao
// retomar uma pagina suspensa depois da meia-noite. Redesenho preserva
// formulario; jogo activo nunca e interrompido.
let midnightTimer=null;
function scheduleMidnight(){
  clearTimeout(midnightTimer);
  const now=new Date();
  const next=new Date(now); next.setHours(24,0,0,300);
  midnightTimer=setTimeout(()=>{
    const key=localDateKey();
    if(key!==ctx._hojeDateKey){
      ctx._hojeDateKey=key;
      if(ctx._coreAdopted&&ctx.currentTab==="inicio")setTab("inicio");
    }
    scheduleMidnight();
  },Math.max(1000,next.getTime()-now.getTime()));
}
function checkHojeDate(){
  const key=localDateKey();
  if(key===ctx._hojeDateKey)return;
  ctx._hojeDateKey=key;
  if(ctx._coreAdopted&&ctx.currentTab==="inicio")setTab("inicio");
}
scheduleMidnight();
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible")checkHojeDate();});
window.addEventListener("pageshow",checkHojeDate);
window.addEventListener("focus",checkHojeDate);

let bootStarted=false;
function startBoot(){
  if(bootStarted&&ctx._coreAdopted)return;
  bootStarted=true;
  const el=document.getElementById("savedAt");
  if(el)el.textContent="a carregar dados do aparelho...";
  bootSkeleton();
  let slowTimer=setTimeout(()=>{
    if(!ctx._coreAdopted)
      bootSkeleton("Dados locais estão a demorar — a continuar a tentar sem apagar nem substituir nada…");
  },8000);
  // Sem timeout que pinte base parcial: so o nucleo adoptado pinta e so
  // depois se agendam FAP/treinos diferidos.
  idbBoot().then(ok=>{
    clearTimeout(slowTimer);
    if(!ok||!ctx._coreAdopted){bootStarted=false;bootErrorPanel();return;}
    hideBootStatus();
    ctx.bootTimings.coreMs=Math.round((typeof performance!=="undefined"?performance.now():Date.now())-_bootT0);
    bootFirstPaint();
    if(el)el.textContent="✓ dados do aparelho carregados";
    scheduleDeferred();
    prefetchLazy();
  }).catch(()=>{
    clearTimeout(slowTimer); bootStarted=false; bootErrorPanel();
  });
}
startBoot();
export const api = registerModule("10-main-boot.mjs", {});
