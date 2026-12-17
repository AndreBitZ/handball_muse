// handball_muse modulo 10-main-boot.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ASSET_VERSION } from "./contexto.mjs?v=v8.25.2";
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
// Etapa 7: IndexedDB entidades manda no arranque. Sem IndexedDB (testes/
// browser antigo) arranca ja da emergencia local; com IndexedDB espera a
// leitura principal (meta/jogos/eventos/atletas) antes do primeiro ecra,
// para nao mostrar base vazia nem perder jogo activo. FAP/treinos sao lazy.
if("indexedDB" in window){
  const el=document.getElementById("savedAt");
  if(el)el.textContent="a carregar dados do aparelho...";
  let booted=false;
  const bootPromise=idbBoot();
  Promise.race([bootPromise,new Promise(r=>setTimeout(()=>r("timeout"),8000))])
    .then(v=>{setupTabs();render();booted=true;
      if(el)el.textContent=v==="timeout"?"⚠ dados locais demoraram; a continuar sem apagar nada — toca Sincronizar Drive para tentar de novo":"✓ dados do aparelho carregados";})
    .catch(()=>{setupTabs();render();booted=true;
      if(el)el.textContent="⚠ erro a carregar dados locais; nada foi apagado — toca Sincronizar Drive para tentar de novo";});
  bootPromise.then(()=>{if(booted){try{setupTabs();render();
    if(el)el.textContent="✓ dados do aparelho carregados";}catch(e){}}}).catch(()=>{});
}else{setupTabs();render();}
export const api = registerModule("10-main-boot.mjs", {});
