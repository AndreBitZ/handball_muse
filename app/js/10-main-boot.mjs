// handball_muse modulo 10-main-boot.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ASSET_VERSION } from "./contexto.mjs";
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
if("serviceWorker" in navigator){
  let swReloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    // Nunca recarregar a meio de jogo activo; sem jogo, uma vez so.
    if(swReloaded||(ctx.game&&!ctx.game.finished))return;
    try{ if(sessionStorage.getItem("hm-sw-reload")==ASSET_VERSION)return;
      sessionStorage.setItem("hm-sw-reload",ASSET_VERSION); }catch(e){}
    swReloaded=true; location.reload();
  });
  navigator.serviceWorker.register("sw.js?v="+ASSET_VERSION,{updateViaCache:"none"})
    .then(reg=>reg.update()).catch(()=>{});
}
$("updateBtn").onclick = async () => {
  try{
    if("serviceWorker" in navigator){
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if(window.caches){
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  }catch(e){}
  location.reload(true);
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
  Promise.race([idbBoot(),new Promise(r=>setTimeout(()=>r(false),8000))])
    .then(()=>{setupTabs();render();})
    .catch(()=>{setupTabs();render();});
}else{setupTabs();render();}
export const api = registerModule("10-main-boot.mjs", {});
