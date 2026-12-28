// handball_muse modulo 10-main-boot.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.130.0";
import { prefetchLazy } from "./00g-carregamento-lazy.mjs?v=v8.130.0";
import { ASSET_VERSION } from "./00b-versao.mjs?v=v8.130.0";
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
const writeEmergency = (...args) => callModule("writeEmergency", ...args);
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
function activeGameState(){
  const games=(ctx.store&&ctx.store.games)||[];
  const deleted=(ctx.store&&ctx.store.deletedGames)||{};
  const activeId=ctx.store&&ctx.store.activeGameId;
  const active=activeId?games.find(g=>g&&g.id===activeId&&!g.finished&&!deleted[g.id]):null;
  if(ctx._coreAdopted&&active)return {active:true,reason:"jogo-activo",game:active};
  let em=null;
  try{em=JSON.parse(localStorage.getItem("muse_andebol_v2")||"null");}catch(e){}
  const emGame=em&&em.activeGame&&!em.activeGame.finished&&!deleted[em.activeGame.id]
    ?em.activeGame:null;
  if(emGame){
    if(!ctx._coreAdopted)
      return {active:true,reason:"jogo-activo-por-confirmar",game:emGame};
    if((Number(em.localRevision)||0)>(Number(ctx.store.localRevision)||0))
      return {active:true,reason:"jogo-activo-emergencia-mais-recente",game:emGame};
    // Base adoptada manda; emergencia stale repara-se.
    try{writeEmergency();}catch(e){}
    return {active:false,reason:"emergencia-stale-reparada"};
  }
  if(ctx._coreAdopted)return {active:false,reason:"sem-jogo-activo"};
  if(active)return {active:true,reason:"jogo-activo-por-confirmar",game:active};
  return {active:false,reason:"sem-jogo-activo"};
}
function hasActiveUnfinishedGame(){return activeGameState().active;}
ctx._activeGameState=activeGameState;
async function confirmLocalSaveForUpdate(){
  try{return await flushLocalSave();}catch(e){return false;}
}
if("serviceWorker" in navigator){
  let swReloaded=false,swRegistration=null,swUpdatePending=false,swControllerChanged=false,manualReloadArmed=false;
  const SW_STATE="hm-sw-check-v1",SW_BACKOFF=[1800000,7200000,21600000,86400000];
  const swState=()=>{try{return JSON.parse(localStorage.getItem(SW_STATE)||"{}")||{};}catch(e){return{};}};
  const saveSwState=x=>{try{localStorage.setItem(SW_STATE,JSON.stringify(x));}catch(e){}};
  const swError=()=>{const st=swState();st.failures=(st.failures||0)+1;
    st.nextCheckAt=Date.now()+SW_BACKOFF[Math.min(st.failures-1,SW_BACKOFF.length-1)];
    saveSwState(st);showBootStatus(
    "⚠ Sem ligação ou limite de pedidos ao verificar actualizações. A app continua com a cópia guardada e os dados locais intactos; nova tentativa automática adiada.");};
  const manualIntent=()=>Date.now()<(swState().manualUntil||0);
  const autoReloadAllowed=()=>{const st=swState();
    return !swReloaded&&(manualReloadArmed||manualIntent()||
      Date.now()>=(st.nextAutoReloadAt||0));};
  const controlledReload=async()=>{
    if(hasActiveUnfinishedGame()||(!manualReloadArmed&&!manualIntent())){
      swUpdatePending=true;swControllerChanged=true;
      const target=swState().manualTarget;
      if(target&&window.__hmNotifyUpdate)window.__hmNotifyUpdate(target);
      else showBootStatus("Nova actualização instalada e à espera. Carrega em Actualizar agora para abrir a nova versão.");
      return false;}
    if(!autoReloadAllowed()){swUpdatePending=true;swControllerChanged=true;return false;}
    if(!await confirmLocalSaveForUpdate()||hasActiveUnfinishedGame()||!autoReloadAllowed()){
      swUpdatePending=true;swControllerChanged=true;return false;}
    const st=swState(),now=Date.now();
    st.lastAutoReloadAt=now;st.nextAutoReloadAt=now+900000;st.manualUntil=0;saveSwState(st);
    swReloaded=true;location.reload();return true;};
  const workerVersion=worker=>new Promise(resolve=>{
    if(!worker||typeof MessageChannel==="undefined")return resolve("");
    let done=false;const finish=v=>{if(!done){done=true;resolve(v||"");}};
    try{const ch=new MessageChannel();ch.port1.onmessage=e=>finish(e.data&&e.data.version);
      worker.postMessage({type:"HM_VERSION"},[ch.port2]);}catch(e){finish("");}
    setTimeout(()=>finish(""),1500);});
  const activateWaitingSw=async(manual=false)=>{
    const waiting=swRegistration&&swRegistration.waiting;
    if(!waiting)return false;
    if(hasActiveUnfinishedGame()){swUpdatePending=true;
      const btn=$("updateBtn");
      if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";return false;}
    if(!manual&&!manualIntent()){swUpdatePending=true;
      workerVersion(waiting).then(target=>{
        if(target&&window.__hmNotifyUpdate)window.__hmNotifyUpdate(target);
        else showBootStatus("Nova actualização instalada e à espera. Carrega em Actualizar agora para abrir a nova versão.");});
      return false;}
    if(!await confirmLocalSaveForUpdate()||hasActiveUnfinishedGame()){
      swUpdatePending=true;return false;}
    swUpdatePending=false;if(manual||manualIntent())manualReloadArmed=true;
    waiting.postMessage({type:"HM_SKIP_WAITING"});return true;};
  ctx._activateWaitingSw=activateWaitingSw;
  const watchRegistration=reg=>{swRegistration=reg;
    if(reg.waiting)activateWaitingSw();
    reg.addEventListener("updatefound",()=>{const installing=reg.installing;
      if(!installing)return;
      installing.addEventListener("statechange",()=>{
        if(installing.state==="installed"&&navigator.serviceWorker.controller)
          activateWaitingSw();});});
    return reg;};
  // reg.update() pode resolver antes de installing/waiting aparecerem
  // (corrida Safari): ouvir updatefound e esperar installed/redundant.
  // Sem waiting e com SW activo antigo nao e sucesso: quem chama decide
  // repetir/recuperar, nunca recarregar a versao antiga a fingir.
  const waitInstalling=async reg=>{
    if(!reg)return false;
    if(reg.waiting)return true;
    let worker=reg.installing;
    if(!worker){
      worker=await new Promise(resolve=>{let done=false;
        const finish=()=>{if(!done){done=true;resolve(reg.installing||null);}};
        reg.addEventListener("updatefound",finish,{once:true});
        setTimeout(finish,750);});
    }
    if(!worker)return !!reg.waiting;
    if(worker.state==="installed")return !!reg.waiting;
    if(worker.state==="redundant"&&!reg.waiting)
      throw new Error("precache incompleto; versão anterior mantida");
    await new Promise((resolve,reject)=>{let done=false;
      const finish=()=>{if(done)return;done=true;
        if(worker.state==="redundant"&&!reg.waiting)
          reject(new Error("precache incompleto; versão anterior mantida"));
        else resolve();};
      worker.addEventListener("statechange",()=>{
        if(worker.state==="installed"||worker.state==="redundant"||
           worker.state==="activated")finish();});
      setTimeout(finish,120000);});
    return !!reg.waiting;};
  const ensureRegistration=async()=>{
    if(swRegistration)return swRegistration;
    const reg=await navigator.serviceWorker.register("sw.js",{updateViaCache:"none"});
    return watchRegistration(reg);};
  const installAttempt=async(forceNetwork=false)=>{
    const reg=await ensureRegistration();
    if(forceNetwork)await fetch("sw.js",{cache:"reload"});
    await reg.update();
    await waitInstalling(reg);
    return reg;};
  const checkSwUpdate=(manual=false,force=false)=>{const now=Date.now(),st=swState();
    if(!manual&&!force&&(now<(st.nextCheckAt||0)||navigator.onLine===false))return Promise.resolve(false);
    if(navigator.onLine===false)return Promise.resolve(false);
    st.lastCheckAt=now;st.nextCheckAt=now+900000;
    if(manual)st.manualUntil=now+600000;
    saveSwState(st);
    return installAttempt().then(()=>activateWaitingSw(manual))
      .then(()=>{const x=swState();x.failures=0;saveSwState(x);return true;})
      .catch(()=>{swError();return false;});};
  ctx._checkSwUpdate=checkSwUpdate;ctx._installAttempt=()=>installAttempt(true);ctx._workerVersion=workerVersion;
  // A sonda versao.txt (atualizar.js) forca uma verificacao quando o
  // marcador publicado e mais novo; o travão de 15 min vive na sonda.
  window.__hmCheckSwUpdate=checkSwUpdate;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{controlledReload();});
  setInterval(()=>{if(swUpdatePending&&!hasActiveUnfinishedGame()){
    if(swRegistration&&swRegistration.waiting)activateWaitingSw();
    else if(swControllerChanged&&navigator.serviceWorker.controller)controlledReload();}},30000);
  // Registo uma vez; update() automatico no maximo de 15 em 15 minutos
  // entre reloads (um pedido sw.js; o precache so corre com versao nova
  // e uma vez por alvo). Focus/visibility/pageshow nao furam o travão;
  // a sonda versao.txt e o botao manual forcam uma verificacao.
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"})
    .then(reg=>{watchRegistration(reg);
      if(Date.now()>=(swState().nextCheckAt||0))return checkSwUpdate();})
    .catch(swError);
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")checkSwUpdate();});
  window.addEventListener("pageshow",()=>checkSwUpdate());
}
const versionParts=v=>{const m=/v?(\d+)\.(\d+)\.(\d+)/.exec(v||"");
  return m?[+m[1],+m[2],+m[3]]:null;};
const versionNewer=(a,b)=>{const x=versionParts(a),y=versionParts(b);
  if(!x||!y)return false;for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;};
// Botao/notificacao Actualizar agora (Andre, 28 Dez): um clique forca.
// Confirma marcador so-rede, grava intencao+alvo, forca reg.update(),
// espera precache, activa waiting, confirma SW activo e so entao
// recarrega uma vez. Se o SW activo continuar antigo apos duas
// tentativas, vai uma vez a pagina de recuperacao fora do scope; se
// ja voltou dela sem concluir, erro visivel em vez de loop/fingimento.
const forceUpdate=async targetHint=>{
  const btn=$("updateBtn");
  const restore=label=>{if(btn){btn.disabled=false;
    btn.textContent=label||"Actualizar app (mantém os jogos)";}};
  const activeBefore=activeGameState();
  if(activeBefore.active){
    if(btn)btn.textContent="Actualização disponível após o jogo (mantém os jogos)";
    if(targetHint&&window.__hmNotifyUpdate)window.__hmNotifyUpdate(targetHint);
    showBootStatus(activeBefore.reason==="jogo-activo"
      ?"⚠ Actualização adiada: há um jogo activo por terminar. Nada foi limpo nem recarregado."
      :"⚠ Actualização adiada: há um jogo activo por confirmar na gravação local. Nada foi limpo nem recarregado.");return false;}
  if(!("serviceWorker" in navigator)){
    showBootStatus("⚠ Este browser não suporta service worker; actualização não forçada. Nada foi apagado.");return false;}
  if(btn){btn.disabled=true;btn.textContent="A confirmar versão publicada…";}
  let published="";
  try{const r=await fetch("versao.txt?hm="+Date.now(),{cache:"no-store"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    published=((await r.text()).match(/v\d+\.\d+\.\d+/)||[])[0]||"";}
  catch(e){restore(targetHint?"Actualizar agora para "+targetHint+" (mantém os jogos)":undefined);
    showBootStatus("⚠ Sem ligação ao confirmar a versão publicada. A cópia offline e os dados locais estão intactos.");return false;}
  if(!published){restore();showBootStatus("⚠ Marcador de versão ilegível; nada foi recarregado nem apagado.");return false;}
  if(!versionNewer(published,ASSET_VERSION)){
    restore();showBootStatus("✓ Já estás na versão publicada "+ASSET_VERSION+" (JS). Dados locais intactos; nada foi limpo.");return true;}
  if(btn)btn.textContent="A confirmar gravação local…";
  const saved=await confirmLocalSaveForUpdate();
  const activeAfter=activeGameState();
  if(!saved||activeAfter.active){
    restore("Actualizar agora para "+published+" (mantém os jogos)");
    if(window.__hmNotifyUpdate)window.__hmNotifyUpdate(published);
    showBootStatus(activeAfter.active
      ?"⚠ Actualização adiada: há um jogo activo por terminar. Nada foi limpo nem recarregado."
      :"⚠ Actualização adiada: a gravação local falhou após repetir e confirmar o IndexedDB ("+
        (ctx._localSaveCheck||"sem detalhe")+"). Nada foi limpo nem recarregado.");return false;}
  const st=ctx._swState?ctx._swState():null;
  try{const x=JSON.parse(localStorage.getItem("hm-sw-check-v1")||"{}")||{};
    x.manualUntil=Date.now()+600000;x.manualTarget=published;x.nextCheckAt=0;
    localStorage.setItem("hm-sw-check-v1",JSON.stringify(x));}catch(e){}
  if(btn)btn.textContent="A instalar "+published+"…";
  showBootStatus("A instalar "+published+" sem apagar jogos nem dados do Safari…");
  try{
    for(let attempt=0;attempt<2;attempt++){
      const reg=await ctx._installAttempt();
      if(hasActiveUnfinishedGame())throw new Error("jogo activo");
      if(reg.waiting){
        const waiting=reg.waiting;
        if(!await ctx._activateWaitingSw(true))throw new Error("activação adiada");
        await new Promise(resolve=>{let done=false;const finish=()=>{if(!done){done=true;resolve();}};
          navigator.serviceWorker.addEventListener("controllerchange",finish,{once:true});
          waiting.addEventListener("statechange",()=>{if(waiting.state==="activated")finish();});
          setTimeout(finish,30000);});
        if(hasActiveUnfinishedGame())throw new Error("jogo activo");
        location.reload();return true;
      }
      if(await ctx._workerVersion(reg.active)===published){
        location.reload();return true;
      }
      if(attempt===0)await new Promise(r=>setTimeout(r,1500));
    }
  }catch(e){
    restore("Actualizar agora para "+published+" (mantém os jogos)");
    if(window.__hmNotifyUpdate)window.__hmNotifyUpdate(published);
    showBootStatus("⚠ A instalação de "+published+" não concluiu ("+(e&&e.message||e)+
      "). Continuas em "+ASSET_VERSION+"; nada foi apagado. Carrega outra vez em Actualizar agora.");
    return false;
  }
  let recoveryRecent=false;
  try{const x=JSON.parse(localStorage.getItem("hm-sw-check-v1")||"{}")||{};
    recoveryRecent=x.recoveryTarget===published&&Date.now()-(x.recoveryAt||0)<600000;
    if(!recoveryRecent){x.recoveryTarget=published;x.recoveryAt=Date.now();
      localStorage.setItem("hm-sw-check-v1",JSON.stringify(x));}}catch(e){}
  if(!recoveryRecent){location.assign("../atualizar.html?hm="+Date.now()+"&alvo="+encodeURIComponent(published));return true;}
  restore("Actualizar agora para "+published+" (mantém os jogos)");
  if(window.__hmNotifyUpdate)window.__hmNotifyUpdate(published);
  showBootStatus("⚠ "+published+" está publicada, mas o service worker activo continua antigo após forçar e recuperar. Continuas em "+
    ASSET_VERSION+"; nada foi apagado. Mantém a ligação e carrega outra vez em Actualizar agora.");
  return false;
};
window.__hmForceUpdate=forceUpdate;
$("updateBtn").onclick=()=>forceUpdate($("updateBtn").dataset.updateTarget||"");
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
