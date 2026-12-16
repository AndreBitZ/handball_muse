// Interface explicita dos modulos (scripts classicos, ordem deterministica).
window.HandballModules=Object.freeze({
  "00-contratos-dados.mjs":["HandballContracts"],
  "01-utils-xg.mjs":["APP_VERSION","semAcentos","slugId","escHtml","xgOf"],
  "12-etapa4-posses.mjs":["HandballPossessions","possessionStats","possessionText","possessionHtml"],
  "main.mjs":["HandballCore","CLASSIC_SCRIPTS"],
  "02-store-migracao":["save","restoreStore","normalizeGameKeys"],
  "03-live-core":["clockSec","pointsOf","addEvent"],
  "04-jogos-equipas-perfis":["abrirJogo","abrirPerfilJogadora","abrirPerfilEquipa"],
  "05-relatorios-fap":["fapData","scoutingVisual","treinoVisual"],
  "06-live-render":["renderPlayers","renderResults"],
  "06b-live-leitura":["renderSummary","renderTimeline"],
  "07-export-drive-config":["csvContent","jsonContent","readDriveConfigFromInputs"],
  "08-tabs-consulta":["aggregateEvents","filteredGames","renderSettingsTab"],
  "08b-consulta-abas":["renderGamesTab","renderTeamsTab","setTab"],
  "09-drive":["driveFetch","findDriveFile","uploadDriveFile","ensureDrivePath"],
  "09b-drive-merge-sync":["mergeDriveDatabase","driveDatabasePayload","syncDriveDatabase"],
  "11-etapa3-treino-voz":["saveTrainingSession","trainingStatsForAthlete","parseVoiceCommand","confirmVoicePreview"],
  "10-main-boot":["render"]
});
// handball_muse modulo 10-main-boot.js - Arranque: relogio visual, service worker e armazenamento persistente.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
let lastMinuteTick=Date.now();
setInterval(() => { $("clock").textContent = fmtClock(partSec()); renderTimers();
  const now=Date.now(),delta=(now-lastMinuteTick)/1000;lastMinuteTick=now;
  if(game&&game.clockStart&&!game.finished){
    const last=game.events.length?game.events[game.events.length-1].t:0;
    const idle=clockSec()-last;
    const el=$("alerts");
    if(el&&idle>180&&!game._idleWarned){game._idleWarned=true;
      el.innerHTML='<div class="dashCard" style="border-color:#b45309"><b>Sem registo há '+Math.floor(idle/60)+' min</b><p class="hint">Relógio a correr e nenhum evento. Confirma se estás a registar.</p></div>'+el.innerHTML;}
    if(idle<=180)game._idleWarned=false;
  }
  if(game&&game.clockStart&&game.onCourt&&game.onCourt.length){
    if(!game.minutesByCipa)game.minutesByCipa={};
    game.onCourt.forEach(k=>game.minutesByCipa[k]=(game.minutesByCipa[k]||0)+delta);
    game._minSave=(game._minSave||0)+delta;
    if(game._minSave>=15){game._minSave=0;save();}
  }
}, 500);
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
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
setupTabs();
render();
idbMirror();
idbRestoreIfNeeded();
