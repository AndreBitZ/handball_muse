// handball_muse modulo 09-drive.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.90.0";
import {APP_VERSION, escHtml, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.90.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.90.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.90.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.90.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const DRIVE_DATABASE_NAME = ctx.DRIVE_DATABASE_NAME;
const DRIVE_SCOPE = ctx.DRIVE_SCOPE;
const classifyGame = (...args) => callModule("classifyGame", ...args);
const driveStatus = (...args) => callModule("driveStatus", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
const saveDriveConfig = (...args) => callModule("saveDriveConfig", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const idbOpen = (...args) => callModule("idbOpen", ...args);
const idbTxDone = (...args) => callModule("idbTxDone", ...args);
const flushLocalSave = (...args) => callModule("flushLocalSave", ...args);
function driveCredentialValues(){
  if(typeof ctx.credentialValues==="function"){
    try{return ctx.credentialValues();}catch(e){}
  }
  const values=[ctx.driveConfig&&ctx.driveConfig.clientId,
    ctx.driveConfig&&ctx.driveConfig.apiKey,
    ctx.driveToken];
  return values.filter(v=>typeof v==="string"&&v.length>=4);
}
function assertDriveWriteNoCredentials(value,label){
  return HandballDeviceSafety.assertNoCredentials(value,driveCredentialValues(),label);
}
// handball_muse modulo 09-drive.js - Ligacao, configuracao, leitura/escrita de ficheiros Drive.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function localDatabaseSummary(){
  const games=(ctx.store&&ctx.store.games)||[];
  const st=ctx.store||{};
  return HandballDeviceSafety.databaseSummary({games,atletas:st.atletas||{},
    treinos:st.treinos||[],equipas:st.equipas||[],fap:st.fap||null,posjogo:st.posjogo||null,
    deletedGames:st.deletedGames||{},deletedAtletas:st.deletedAtletas||{},
    deletedTreinos:st.deletedTreinos||{},
    revision:Number(ctx.driveConfig.lastRevision)||0});
}
function renderDeviceSecurity(){
  const el=$("deviceSecurityStatus"); if(!el) return;
  const role=HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole);
  const roleSel=$("deviceRoleSelect"); if(roleSel)roleSel.value=role||"";
  const nameInput=$("deviceNameInput");
  if(nameInput&&document.activeElement!==nameInput)nameInput.value=ctx.driveConfig.deviceName||"";
  const fc=ctx.driveConfig.firstConnection||{};
  const confirmed=!!(ctx.driveConfig.lastSync||fc.status==="confirmed");
  const known=ctx.driveConfig.knownBaseSummary||null;
  const writer=ctx.driveConfig.lastKnownWriter||null;
  const local=localDatabaseSummary();
  const lines=[
    "Papel: <b>"+escHtml(HandballDeviceSafety.roleLabel(role))+"</b>"+
      (ctx.driveConfig.deviceName?" · "+escHtml(ctx.driveConfig.deviceName):"")+
      " · aparelho …"+escHtml(String(ctx.driveConfig.localDeviceId||"").slice(-6)),
    confirmed
      ? "Primeira ligação: <b>confirmada</b>"+(fc.legacy?" (aparelho já sincronizava antes desta versão)":
          fc.confirmedAt?" em "+escHtml(fc.confirmedAt):"")+"."
      : "Primeira ligação: <b>só leitura</b> — sincronização bloqueada até inspeccionar e confirmar a base da Drive.",
    "Neste aparelho: "+escHtml(HandballDeviceSafety.summaryText(local))+
      (ctx.store&&ctx.store.pendingDriveSync?" · alterações por enviar":"")+".",
    known?("Base conhecida: "+escHtml(HandballDeviceSafety.summaryText(known))+".")
      :"Base conhecida: ainda nenhuma neste aparelho.",
    escHtml(HandballDeviceSafety.writerText(writer))+".",
    escHtml(HandballPostgameSync.roleWriteScopeText(role)),
    "Metadados pós-jogo neste aparelho: "+
      escHtml(HandballPostgameSync.postgameSummaryText(ctx.store&&ctx.store.posjogo))+".",
    ctx.driveConfig.lastConflict?("<b>⚠ Conflito registado:</b> "+escHtml(ctx.driveConfig.lastConflict)+"."):""
  ].filter(Boolean);
  el.innerHTML=lines.map(x=>"<div>"+x+"</div>").join("");
  const confirmBtn=$("driveConfirmBaseBtn");
  if(confirmBtn){
    const pending=ctx.driveConfig.pendingInspection;
    confirmBtn.disabled=!(pending&&pending.fingerprint&&!confirmed);
    confirmBtn.textContent=confirmed?"Base já confirmada":"Confirmar base inspeccionada";
  }
  const nvidiaConfigured=!!String(ctx.driveConfig.nvidiaLocalPair||"").trim();
  const nvidiaIsMac=role==="postgame";
  const nvidiaBridge=(()=>{try{
    return window.parent!==window &&
      new URLSearchParams(location.search).get("hmNvidiaBridge")==="1" &&
      ["http://127.0.0.1:8765","http://localhost:8765"]
        .includes(new URL(document.referrer||"").origin);
  }catch(e){return false;}})();
  ctx.nvidiaBridgeMode=nvidiaBridge;
  const nvidiaSafariHttps=location.protocol==="https:" &&
    /Safari\//.test(navigator.userAgent) &&
    !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//.test(navigator.userAgent);
  const nvidiaOpensBridge=nvidiaIsMac&&!nvidiaBridge&&
    (nvidiaSafariHttps||!nvidiaConfigured);
  ctx.nvidiaOpensBridge=nvidiaOpensBridge;
  const nvidiaState=$("nvidiaApiKeyState");
  if(nvidiaState)nvidiaState.textContent=nvidiaBridge
    ? "Ponte local Nvidia activa nesta janela. Sem codigo: carrega Testar via ajudante local. Mantem o Terminal aberto."
    : nvidiaOpensBridge
    ? "Fora da ponte: um clique em Abrir ponte e testar Nvidia abre a ponte ja activa e o teste comeca la dentro. Se nao abrir, corre o ajudante no Terminal e cola a chave escondida."
    : nvidiaConfigured
    ? "Ajudante local Nvidia: codigo guardado neste Mac. Carrega Testar via ajudante local; mantem o Terminal aberto."
    : nvidiaIsMac
      ? "Ajudante local Nvidia: por iniciar neste Mac. Corre o comando, cola a chave no Terminal e abre a ponte local."
      : "API Nvidia: só no Mac em Pós-jogo, com ajudante local; neste aparelho nao ha chave nem codigo.";
  const nvidiaInput=$("nvidiaApiKey");
  if(nvidiaInput){
    nvidiaInput.disabled=!nvidiaIsMac;
    nvidiaInput.placeholder=nvidiaConfigured
      ? "Codigo novo so para substituir" : "Codigo mostrado pelo ajudante";
  }
  const nvidiaCopyCommandBtn=$("nvidiaCopyCommandBtn");
  if(nvidiaCopyCommandBtn)nvidiaCopyCommandBtn.disabled=!nvidiaIsMac;
  const nvidiaBridgeBtn=$("nvidiaBridgeBtn");
  if(nvidiaBridgeBtn){
    nvidiaBridgeBtn.setAttribute("aria-disabled",String(!nvidiaIsMac||nvidiaBridge));
    nvidiaBridgeBtn.textContent=nvidiaBridge
      ? "Ponte local activa nesta janela" : "Abrir ponte local Nvidia";
    nvidiaBridgeBtn.style.pointerEvents=(!nvidiaIsMac||nvidiaBridge)?"none":"";
    nvidiaBridgeBtn.style.opacity=(!nvidiaIsMac||nvidiaBridge)?".55":"";
  }
  const nvidiaSaveBtn=$("nvidiaSaveBtn");
  if(nvidiaSaveBtn)nvidiaSaveBtn.disabled=!nvidiaIsMac;
  const nvidiaTestBtn=$("nvidiaTestBtn");
  if(nvidiaTestBtn){
    // Um clique sempre disponivel no Mac: dentro testa; fora abre a
    // ponte activa e o teste arranca la dentro, sem chamada directa.
    nvidiaTestBtn.disabled=!nvidiaIsMac||!!ctx._nvidiaTestRunning;
    nvidiaTestBtn.textContent=ctx._nvidiaTestRunning
      ? "A testar Nvidia…"
      : nvidiaOpensBridge ? "Abrir ponte e testar Nvidia"
      : "Testar via ajudante local";
  }
  const nvidiaClearBtn=$("nvidiaClearBtn");
  if(nvidiaClearBtn)nvidiaClearBtn.disabled=!nvidiaConfigured;
}
function renderDrive(){
  // Etapa 6: credenciais nunca repostas visiveis. Campos nascem vazios;
  // so o estado configurado/por configurar e mostrado.
  $("driveClientId").value = "";
  $("driveApiKey").value = "";
  const cs=$("driveClientIdState"), ks=$("driveApiKeyState");
  if(cs)cs.textContent="Google OAuth Client ID: "+(ctx.driveConfig.clientId?"configurado neste aparelho (valor oculto)":"por configurar");
  if(ks)ks.textContent="Google API key: "+(ctx.driveConfig.apiKey?"configurada neste aparelho (valor oculto)":"por configurar");
  $("driveDatabase").checked = ctx.driveConfig.database !== false;
  const mirrorBox=$("driveCentralMirrorDaily");
  if(mirrorBox) mirrorBox.checked = !(ctx.driveConfig.centralMirrorDailyExplicit===true && ctx.driveConfig.centralMirrorDaily===false);
  const timingsEl=$("driveSyncTimings");
  if(timingsEl) timingsEl.textContent = ctx.driveConfig.lastSyncTimings ?
    "Ultima sincronizacao: "+ctx.driveConfig.lastSyncTimings+"." : "";
  const fragBox=$("driveFragmented"), fragStatus=$("driveFragmentStatus");
  if(fragBox) fragBox.checked = ctx.driveConfig.fragmented === true;
  if(fragStatus){
    const pending=(ctx.driveConfig.pendingFragments||[]).length;
    fragStatus.textContent = ctx.driveConfig.fragmented === true
      ? "Fragmentada ligada por defeito: so fragmentos alterados + manifesto; espelho central diario/manual/recuperacao. ⚠ Actualiza e sincroniza todos os aparelhos; nao mistures ligada e desligada"+
        (ctx.driveConfig.lastFragmentRevision ? " · última revisão fragmentada "+ctx.driveConfig.lastFragmentRevision : "")+
        (pending ? " · ⚠ "+pending+" fragmento(s) pendente(s) da última tentativa — sincroniza outra vez para retomar" : " · sem fragmentos pendentes")+"."
      : "Fragmentada desligada por preferência explícita deste aparelho: sincroniza só a base central. ⚠ Não mistures aparelhos com a fragmentada ligada e desligada"+
        (pending ? " · ⚠ "+pending+" fragmento(s) pendente(s) registado(s); liga a fragmentada e sincroniza para os retomar" : "")+".";
  }
  const check=(ok,label)=>`<div>${ok?"✓":"○"} ${label}</div>`;
  $("driveChecklist").innerHTML =
    check(/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(ctx.driveConfig.clientId||""),"Client ID configurado (valor oculto)")+
    check((ctx.driveConfig.apiKey||"").length>=20,"API key configurada (valor oculto)")+
    check(!!ctx.driveToken && Date.now()<ctx.driveTokenExpiry-60000,"Conta Google ligada nesta sessão")+
    check(!!ctx.driveConfig.folderChosen && !!ctx.driveConfig.folderId,"Pasta raiz escolhida na Drive")+
    check(!!ctx.driveConfig.lastSync,"Primeira sincronização confirmada"+(ctx.driveConfig.lastSync?": "+escHtml(ctx.driveConfig.lastSync):""));
  renderDeviceSecurity();
  if(!ctx.driveConfig.clientId || !ctx.driveConfig.apiKey)
    driveStatus("Base de dados Drive por ligar: falta a configuração única do Google, Client ID e API key. Os jogos estão guardados neste aparelho.");
  else if(!ctx.driveConfig.folderChosen)
    driveStatus("Configuração guardada. Falta ligar a conta Google e escolher a pasta raiz handballmuse.");
  else if(ctx.store.pendingDriveSync)
    driveStatus("Base de dados: handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+". Há alterações neste aparelho por sincronizar"+(ctx.driveConfig.lastSync ? " (última sincronização: "+ctx.driveConfig.lastSync+")" : "")+".");
  else
    driveStatus("Base de dados sincronizada com handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+(ctx.driveConfig.lastSync ? ". Última sincronização: "+ctx.driveConfig.lastSync+"." : "."));
}

function gameInventory(){
  const seen=new Map(), duplicates=[];
  const rows=ctx.store.games.map(g=>{
    classifyGame(g);
    const key=g.fpaGameId ? "fpa:"+g.fpaGameId :
      [g.date,g.escalao,g.teamId,g.oppTeamId,g.jornada].join("|");
    if(seen.has(key)) duplicates.push(g.name+" ↔ "+seen.get(key));
    else seen.set(key,g.name);
    const roster=[...(g.rosters.MinhaEquipa||[]),...(g.rosters["Adversário"]||[])];
    const withCipa=roster.filter(p=>p[2]).length;
    const goalsL=g.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length;
    const goalsA=g.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length;
    return {g,goalsL,goalsA,roster:roster.length,withCipa,issues:validateGame(g)};
  });
  return {rows,duplicates,totalEvents:rows.reduce((n,r)=>n+r.g.events.length,0),
    empty:rows.filter(r=>!r.g.events.length).length};
}
function renderPreflight(){
  const inv=gameInventory();
  $("preflightInventory").innerHTML =
    `<b>Inventário deste aparelho:</b> ${inv.rows.length} jogo(s), ${inv.totalEvents} eventos, `+
    `${Object.keys(ctx.store.atletas||{}).length} atleta(s) com CIPA na cópia local, ${inv.empty} jogo(s) vazio(s).`+
    inv.rows.map(r=>`<div>• ${escHtml(r.g.date)} · ${escHtml(r.g.season)} · ${escHtml(r.g.escalao)} · ${escHtml(r.g.jornada||"sem jornada")} · `+
      `${escHtml(r.g.teamName)} ${r.goalsL}–${r.goalsA} ${escHtml(r.g.oppName)} · ${r.g.events.length} eventos · `+
      `CIPA ${r.withCipa}/${r.roster}${r.issues.length?" · ⚠ "+r.issues.length+" aviso(s)":" · ✓"}</div>`).join("")+
    (inv.duplicates.length?`<div><b>⚠ Possíveis duplicados:</b> ${escHtml(inv.duplicates.join("; "))}</div>`:"<div>✓ Sem duplicados detectados.</div>");
  return inv;
}
function localBackupContent(){
  // Backup completo so com FAP resolvido (escaloes presentes). Se o bloco
  // FAP estiver apenas referenciado/lazy, o ficheiro diz-lo explicitamente
  // em vez de parecer completo.
  const fap=ctx.store.fap;
  const fapCompleto=!fap||!!fap.escaloes||
    (!fap.ref&&(Object.keys(fap.equipas||{}).length>0||
      Object.keys(fap.atletas||{}).length>0));
  const backupStore=JSON.parse(JSON.stringify(ctx.store));
  delete backupStore.posicoesZerozero;
  Object.values(backupStore.atletas||{}).forEach(a=>{
    if(a&&a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    if(a)delete a.posicaoZerozero;
  });
  HandballDeviceSafety.assertNoCredentials(backupStore,
    [ctx.driveConfig.clientId,ctx.driveConfig.apiKey],"backup local");
  return JSON.stringify({schema:"handball_muse_local_backup",version:1,
    exportedAt:new Date().toISOString(),appVersion:APP_VERSION,
    _meta:{fapCompleto,
      aviso:fapCompleto?"":"FAP nao resolvido neste aparelho (so referencia/lazy): este backup nao contem o bloco FAP completo. Sincroniza/abre os dados FAP e volta a exportar."},
    store:backupStore},null,2);
}
async function snapshotBeforeRestore(){
  const payload=JSON.stringify({savedAt:new Date().toISOString(),store:ctx.store});
  let idbOk=false;
  try{
    const db=await idbOpen();
    if(db){
      const tx=db.transaction("kv","readwrite");
      tx.objectStore("kv").put(payload,"backup_antes_restauro");
      await idbTxDone(tx);
      idbOk=true;
    }
  }catch(e){}
  let localOk=false;
  try{localStorage.setItem("muse_andebol_backup_antes_restauro",payload);localOk=true;}catch(e){}
  if(!idbOk&&!localOk)
    throw new Error("Não foi possível guardar a cópia actual antes do restauro (IndexedDB e emergência falharam). Restauro cancelado; nada foi alterado.");
  return {idb:idbOk,local:localOk};
}
function restoreValidationError(message){
  return new Error("Restauro recusado: "+message+" Nada foi alterado.");
}
function validateRestoreStore(input,label){
  if(!input||typeof input!=="object"||Array.isArray(input))
    throw restoreValidationError(label+" sem formato reconhecido.");
  let store;
  try{store=JSON.parse(JSON.stringify(input));}
  catch(e){throw restoreValidationError(label+" não é JSON válido/serializável.");}
  if(store.schema&&store.schema!=="handball_muse_database")
    throw restoreValidationError("schema desconhecida ("+store.schema+").");
  if(Number(store.version||1)>2)
    throw restoreValidationError("versão de base mais nova ("+store.version+"); actualiza a app primeiro.");
  if(Number(store.storageVersion||0)>2)
    throw restoreValidationError("storageVersion mais nova ("+store.storageVersion+"); actualiza a app primeiro.");
  if(Number(store.schemaVersion||0)>1)
    throw restoreValidationError("schemaVersion mais nova ("+store.schemaVersion+"); actualiza a app primeiro.");
  if(!Array.isArray(store.games))
    throw restoreValidationError("backup sem lista de jogos reconhecida.");
  const gameIds=new Set();
  store.games.forEach((g,index)=>{
    if(!g||typeof g!=="object"||Array.isArray(g)||!String(g.id||""))
      throw restoreValidationError("jogo inválido na posição "+(index+1)+".");
    if(gameIds.has(String(g.id)))
      throw restoreValidationError("jogo duplicado ("+g.id+").");
    gameIds.add(String(g.id));
    if(!Array.isArray(g.events))
      throw restoreValidationError("jogo "+g.id+" sem lista de eventos.");
    const eventIds=new Set();
    g.events.forEach((e,eventIndex)=>{
      if(!e||typeof e!=="object"||Array.isArray(e)||!String(e.resultado||""))
        throw restoreValidationError("evento inválido no jogo "+g.id+" posição "+(eventIndex+1)+".");
      if(e.id){
        if(eventIds.has(String(e.id)))
          throw restoreValidationError("evento duplicado ("+e.id+") no jogo "+g.id+".");
        eventIds.add(String(e.id));
      }
    });
    if(g.rosters!==undefined&&(!g.rosters||typeof g.rosters!=="object"||Array.isArray(g.rosters)))
      throw restoreValidationError("plantéis inválidos no jogo "+g.id+".");
  });
  const objectField=(name)=>{
    if(store[name]!==undefined&&(!store[name]||typeof store[name]!=="object"||Array.isArray(store[name])))
      throw restoreValidationError(name+" inválido.");
  };
  ["atletas","deletedGames","deletedAtletas","deletedTreinos"].forEach(objectField);
  ["treinos","equipas","plays","dashboardTiles"].forEach(name=>{
    if(store[name]!==undefined&&!Array.isArray(store[name]))
      throw restoreValidationError(name+" inválido.");
  });
  (store.treinos||[]).forEach(t=>{
    if(!t||typeof t!=="object"||!t.id||!Array.isArray(t.presencas))
      throw restoreValidationError("sessão de treino inválida.");
  });
  if(store.fap!==undefined&&store.fap!==null&&
     (typeof store.fap!=="object"||Array.isArray(store.fap)))
    throw restoreValidationError("bloco FAP inválido.");
  if(store.posjogo!==undefined&&store.posjogo!==null){
    if(typeof store.posjogo!=="object"||Array.isArray(store.posjogo))
      throw restoreValidationError("metadados pós-jogo inválidos.");
    if(store.posjogo.games!==undefined&&
       (!store.posjogo.games||typeof store.posjogo.games!=="object"||Array.isArray(store.posjogo.games)))
      throw restoreValidationError("metadados pós-jogo por jogo inválidos.");
    Object.entries(store.posjogo.games||{}).forEach(([gameId,meta])=>{
      if(!meta||typeof meta!=="object"||Array.isArray(meta))
        throw restoreValidationError("metadados pós-jogo inválidos no jogo "+gameId+".");
      if(meta.clips!==undefined&&!Array.isArray(meta.clips)&&
         (typeof meta.clips!=="object"||meta.clips===null))
        throw restoreValidationError("cortes pós-jogo inválidos no jogo "+gameId+".");
    });
  }
  // Base canonica importada: retirar metadados de publicacao, preservar
  // TODO o resto (posjogo, preferencias, FAP, treinos, tombstones).
  const revision=Number(store.revision)||0;
  ["schema","version","fonteCanonica","nota","estrutura","revision","checksum",
   "fapChecksum","posjogoChecksum","manifestChecksum","updatedAt","lastWriter"]
    .forEach(k=>delete store[k]);
  delete store.posicoesZerozero;
  Object.values(store.atletas||{}).forEach(a=>{
    if(a&&a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    if(a)delete a.posicaoZerozero;
  });
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
    deletedGames:store.deletedGames||{},deletedAtletas:store.deletedAtletas||{}});
  const summary=HandballDeviceSafety.databaseSummary({...store,revision});
  return {store,summary,revision};
}
function restoreSummaryText(summary){
  return summary.realGames+" jogo(s) real(is) · "+summary.realEvents+" evento(s) · "+
    summary.atletas+" atleta(s) · "+summary.treinos+" treino(s) · "+
    "FAP "+summary.fapEquipas+" equipa(s)/"+summary.fapCalendario+" calendário · "+
    "pós-jogo "+summary.posjogoJogos+" jogo(s)/"+summary.posjogoCortes+
    " corte(s)/"+summary.posjogoSelecoes+" selecção(ões)";
}
async function restoreStore(newStore,label){
  let emergencyActive=null;
  try{
    const em=JSON.parse(localStorage.getItem("muse_andebol_v2")||"null");
    if(em&&em.activeGame&&!em.activeGame.finished)emergencyActive=em.activeGame;
  }catch(e){}
  const activeId=ctx.store&&ctx.store.activeGameId;
  const active=emergencyActive||(activeId&&(ctx.store.games||[]).find(g=>g&&g.id===activeId));
  if(active&&!active.finished)
    throw new Error("Restauro bloqueado: há um jogo activo por terminar neste aparelho. Termina o jogo ou sai pela saída de emergência antes de restaurar. Nada foi alterado.");
  const validated=validateRestoreStore(newStore,label||"o backup");
  const currentSummary=localDatabaseSummary();
  const message="Restaurar "+label+"?\n\n"+
    "Backup: "+restoreSummaryText(validated.summary)+
    (validated.revision?" · revisão "+validated.revision:"")+"\n"+
    "Actual: "+restoreSummaryText(currentSummary)+"\n\n"+
    "A cópia actual fica guardada e confirmada como backup antes do restauro. "+
    "Metadados pós-jogo do backup são preservados.";
  if(!await confirmarNaApp(message,"Restaurar")) return false;
  await snapshotBeforeRestore();
  const previousDeviceId=ctx.store&&ctx.store.deviceId;
  ctx.store=validated.store;
  if(!ctx.store.deletedGames) ctx.store.deletedGames={};
  if(!ctx.store.deletedTreinos) ctx.store.deletedTreinos={};
  if(!ctx.store.deletedAtletas) ctx.store.deletedAtletas={};
  if(!ctx.store.atletas) ctx.store.atletas={};
  if(!Array.isArray(ctx.store.treinos)) ctx.store.treinos=[];
  if(!Array.isArray(ctx.store.equipas)) ctx.store.equipas=[];
  if(!Array.isArray(ctx.store.plays)) ctx.store.plays=[];
  if(!Array.isArray(ctx.store.dashboardTiles))
    ctx.store.dashboardTiles=["base","atletas","ultimo-jogo","sincronizacao"];
  const fotosApagadas=Object.keys(ctx.store.deletedAtletas).map(k=>ctx.store.atletas[k]&&ctx.store.atletas[k].fotoUrl).filter(Boolean);
  Object.keys(ctx.store.deletedAtletas).forEach(k=>delete ctx.store.atletas[k]);
  if(fotosApagadas.length)clearPhotoCacheUrls(fotosApagadas).catch(()=>{});
  if(ctx.store.photosSenior===undefined)ctx.store.photosSenior=true;
  if(ctx.store.photosYouth===undefined)ctx.store.photosYouth=false;
  if(ctx.store.goalZoneEnabled===undefined)ctx.store.goalZoneEnabled=false;
  if(ctx.store.playEnabled===undefined)ctx.store.playEnabled=false;
  if(ctx.store.voiceEnabled===undefined)ctx.store.voiceEnabled=false;
  if(ctx.store.focusModeEnabled===undefined)ctx.store.focusModeEnabled=false;
  if(ctx.store.fastModeDefault===undefined)ctx.store.fastModeDefault=false;
  // Identidade deste aparelho nao vem do backup.
  ctx.store.deviceId=previousDeviceId||ctx.store.deviceId||
    Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  ctx.store.pendingDriveSync=true;
  ctx.store.games.forEach(classifyGame);
  ctx.store.games.forEach(normalizeGameKeys);
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(ctx.store.posjogo,{
    deletedGames:ctx.store.deletedGames,deletedAtletas:ctx.store.deletedAtletas});
  // P0 dados: restauro antigo com FAP migra identidade invertida
  // provada; snapshot antes do restauro ja foi confirmado.
  if(ctx.store.fap&&ctx.store.fap.escaloes)
    HandballPriority.migrateInvertedGames(ctx.store);
  const activeRestored=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished);
  if(!activeRestored)ctx.store.activeGameId=null;
  ctx.game=activeRestored||ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
  ctx.store.current=ctx.store.games.length?ctx.game.id:null;
  ctx.applyingRemote=true; save({full:true}); ctx.applyingRemote=false;
  ctx.store.pendingDriveSync=true;
  const persisted=await flushLocalSave();
  if(typeof ctx.writeEmergency==="function")ctx.writeEmergency();
  render(); renderDrive(); renderPreflight();
  mostrarMensagem(persisted
    ? "Restauro concluído e confirmado no IndexedDB: "+ctx.store.games.length+
      " jogo(s), pós-jogo "+validated.summary.posjogoCortes+" corte(s). Sincroniza com a Drive quando confirmares que está correcto."
    : "⚠ Restauro aplicado em memória, mas o IndexedDB ainda não confirmou a gravação. Não feches a app; a cópia anterior ficou guardada antes do restauro.");
  return true;
}
async function testDriveConnection(){
  readDriveConfigFromInputs();
  await driveAccessToken(false);
  if(!ctx.driveConfig.folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const root=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(ctx.driveConfig.folderId)+"?fields=id,name,mimeType");
  const baseFolder=await findDriveChild("00 - Base de Dados",ctx.driveConfig.folderId,"application/vnd.google-apps.folder");
  const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
  ctx.driveConfig.lastTest=new Date().toLocaleString("pt-PT"); saveDriveConfig(); renderDrive();
  const msg="Ligação OK: conta Google autorizada, pasta handballmuse acessível"+
    (dbFile?", base de dados encontrada.":", base de dados ainda não encontrada.");
  driveStatus(msg); mostrarMensagem(msg);
  return {root,baseFolder,dbFile};
}
async function dryRunDriveSync(){
  const inv=renderPreflight();
  const paths=[...new Set(ctx.store.games.map(g=>"handballmuse/"+driveGamePath(g).join("/")))];
  let remoteInfo="Conta/pasta ainda não ligadas: simulação local apenas, sem ler nem gravar na Drive.";
  if(ctx.driveConfig.clientId && ctx.driveConfig.apiKey && ctx.driveConfig.folderChosen){
    await driveAccessToken(false);
    const baseFolder=ctx.driveConfig.folderId?await findDriveChild("00 - Base de Dados",ctx.driveConfig.folderId,"application/vnd.google-apps.folder"):null;
    const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
    if(dbFile){
      const remote=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(dbFile.id)+"?alt=media");
      const localIds=new Set(ctx.store.games.map(g=>g.id));
      const remoteIds=new Set((remote.games||[]).map(g=>g.id));
      const onlyLocal=[...localIds].filter(id=>!remoteIds.has(id)).length;
      const onlyRemote=[...remoteIds].filter(id=>!localIds.has(id)).length;
      const both=[...localIds].filter(id=>remoteIds.has(id)).length;
      remoteInfo=`Drive lida sem gravar: revisão ${remote.revision||0}, ${(remote.games||[]).length} jogo(s), `+
        `${Object.keys(remote.atletas||{}).length} atleta(s). Fusão prevista: ${onlyLocal} só neste aparelho, `+
        `${onlyRemote} só na Drive, ${both} nos dois lados; nova revisão ${(Number(remote.revision)||0)+1}.`;
    } else remoteInfo="Drive lida sem gravar: base central ainda não existe; a primeira sincronização vai criá-la.";
  }
  const roleNow=HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole);
  const html=`<b>Simulação sem gravar:</b> papel ${escHtml(HandballDeviceSafety.roleLabel(roleNow))}; `+
    `${ctx.driveConfig.lastSync?"primeira ligação já confirmada":"primeira ligação em só leitura até inspeccionar e confirmar"}; `+
    `${inv.rows.length} jogo(s) locais, ${inv.totalEvents} eventos, `+
    `${inv.duplicates.length} possível(is) duplicado(s).<div>${escHtml(remoteInfo)}</div>`+
    `<div>Pastas de jogo previstas:</div>`+paths.map(p=>`<div>• ${escHtml(p)}</div>`).join("");
  $("dryRunResult").innerHTML=html;
  return html;
}
function translateDriveError(e){
  const msg=e.message||String(e);
  if(/origin|redirect_uri|idpiframe|not.*allowed/i.test(msg))
    return "Origem não autorizada no Google Cloud. Confirma a origem JavaScript https://andrebitz.github.io no cliente OAuth. Detalhe: "+msg;
  if(/access_denied|not.*test user|verification/i.test(msg))
    return "Google recusou o acesso. Confirma que a conta Google usada está como utilizador de teste no ecrã de consentimento OAuth. Detalhe: "+msg;
  if(/api.*not.*enabled|SERVICE_DISABLED|has not been used/i.test(msg))
    return "API Google não activada. Activa Google Drive API e Google Picker API no projecto. Detalhe: "+msg;
  if(/picker|selector google|pasta handballmuse|pasta.*autorizada|base válida/i.test(msg))
    return msg;
  if(/api key|developer key|referer|referrer|http referrer/i.test(msg))
    return "API key Google recusada para este site. Confirma restrição de website andrebitz.github.io/* e Google Picker API activa, ou usa Ligar e sincronizar. Detalhe: "+msg;
  if(/popup|interrompido/i.test(msg))
    return "Login Google interrompido ou janela fechada. Tenta outra vez sem fechar a janela de autorização. Detalhe: "+msg;
  return msg;
}
function readDriveConfigFromInputs(){
  const idEl=$("driveClientId"), keyEl=$("driveApiKey");
  const newClientId=idEl?idEl.value.trim():"";
  const newApiKey=keyEl?keyEl.value.trim():"";
  const candidateClientId=newClientId||ctx.driveConfig.clientId||"";
  const candidateApiKey=newApiKey||ctx.driveConfig.apiKey||"";
  if(idEl)idEl.value=""; if(keyEl)keyEl.value="";
  if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(candidateClientId))
    throw new Error("Client ID inválido. Tem de terminar em .apps.googleusercontent.com.");
  if(String(candidateApiKey).length < 20)
    throw new Error("API key inválida ou incompleta.");
  const credentialsChanged=candidateClientId!==ctx.driveConfig.clientId||
    candidateApiKey!==ctx.driveConfig.apiKey;
  if(credentialsChanged&&typeof ctx.invalidateDriveTrust==="function")
    ctx.invalidateDriveTrust("credenciais-mudaram");
  ctx.driveConfig.clientId=candidateClientId;
  ctx.driveConfig.apiKey=candidateApiKey;
  const dbBox=$("driveDatabase");
  if(dbBox)ctx.driveConfig.database = dbBox.checked;
  const fragBox=$("driveFragmented");
  if(fragBox) ctx.driveConfig.fragmented = fragBox.checked === true;
  saveDriveConfig(); renderDrive();
}
const loadScriptOnce = (src,timeoutMs=20000) => new Promise((resolve,reject) => {
  if(src.includes("accounts.google.com/gsi")&&window.google&&google.accounts&&google.accounts.oauth2)return resolve();
  if(src.includes("apis.google.com/js/api.js")&&window.gapi&&typeof gapi.load==="function")return resolve();
  const existing=document.querySelector('script[src="'+src+'"]');
  if(existing&&existing.dataset.hmLoaded==="1") return resolve();
  if(existing) existing.remove(); // tentativa anterior falhada/pendurada
  const sc = document.createElement("script");
  sc.src = src; sc.async = true;
  const timer=setTimeout(()=>{ sc.remove();
    reject(new Error("Sem rede para carregar o Google (tempo esgotado).")); },timeoutMs);
  sc.onload = () => { clearTimeout(timer); sc.dataset.hmLoaded="1"; resolve(); };
  sc.onerror = () => { clearTimeout(timer); sc.remove();
    reject(new Error("Sem rede para carregar o Google.")); };
  document.head.appendChild(sc);
});
// Token: pedido unico partilhado (single-flight). Pedidos paralelos e
// refresh apos 401 nao abrem varias janelas GIS nem correm em corrida.
async function driveAccessToken(forceConsent,opts){
  readDriveConfigFromInputs();
  const refresh=!!(opts&&opts.refresh);
  if(!refresh&&ctx.driveToken && ctx.driveTokenClientId===ctx.driveConfig.clientId &&
      Date.now() < ctx.driveTokenExpiry - 60000 && !forceConsent)
    return ctx.driveToken;
  if(ctx._driveTokenPromise) return ctx._driveTokenPromise;
  ctx._driveTokenPromise=(async()=>{
    await loadScriptOnce("https://accounts.google.com/gsi/client");
    const token=await new Promise((resolve,reject) => {
      let settled=false;
      const timer=setTimeout(()=>{ if(!settled){settled=true;
        reject(new Error("Login Google interrompido (tempo esgotado). Tenta outra vez."));} },180000);
      const done=(fn,v)=>{ if(!settled){settled=true;clearTimeout(timer);fn(v);} };
      const client = google.accounts.oauth2.initTokenClient({
        client_id: ctx.driveConfig.clientId,
        scope: DRIVE_SCOPE,
        callback: resp => {
          if(resp.error) return done(reject,new Error("Google recusou a autorização: "+resp.error));
          ctx.driveToken = resp.access_token;
          ctx.driveTokenClientId = ctx.driveConfig.clientId;
          ctx.driveTokenExpiry = Date.now() + ((resp.expires_in || 3600) * 1000);
          done(resolve,ctx.driveToken);
        },
        error_callback: err => done(reject,new Error("Login Google interrompido"+(err && err.type ? " ("+err.type+")" : "")+"."))
      });
      client.requestAccessToken({prompt: forceConsent ? "consent" : ""});
    });
    // Token novo disponivel: derivados pendentes de uma sessao anterior
    // retomam sem esperar pela proxima sincronizacao manual.
    if(typeof ctx.resumeDerivedGames==="function")
      Promise.resolve().then(()=>ctx.resumeDerivedGames()).catch(()=>{});
    return token;
  })();
  try{ return await ctx._driveTokenPromise; }
  finally{ ctx._driveTokenPromise=null; }
}
function adoptDriveFolder(doc,sourceLabel){
  if(!doc||!doc.id)throw new Error("Pasta handballmuse sem identificador. Nada foi escolhido nem gravado.");
  if(String(doc.name||"").trim().toLowerCase()!=="handballmuse")
    throw new Error("Pasta escolhida não se chama handballmuse ("+(doc.name||"sem nome")+
      "). Não foi adoptada, para não criar base paralela. Escolhe a pasta existente handballmuse.");
  if(doc.mimeType&&doc.mimeType!=="application/vnd.google-apps.folder")
    throw new Error("O item escolhido não é uma pasta. Nada foi adoptado nem gravado.");
  if(ctx.driveConfig.folderId!==doc.id){
    // IDs em cache pertencem a raiz antiga: revalidar do zero. Pasta
    // nova = base nova por provar: volta a so-leitura ate inspeccionar
    // e confirmar, mesmo num aparelho ja sincronizado.
    ctx.driveConfig.folderIds={}; ctx.driveConfig.fileIds={};
    ctx.driveConfig.databaseFileId=null;
    ctx.driveConfig.pendingInspection=null;
    ctx.driveConfig.firstConnection={status:"read-only-pending",folderChangedAt:new Date().toISOString()};
    ctx.driveConfig.knownBaseSummary=null;
    ctx.driveConfig.lastKnownWriter=null;
    ctx.driveConfig.lastRevision=null;
    ctx.driveConfig.lastFragmentRevision=null;
    ctx.driveConfig.lastSync=null;
    ctx.driveConfig.pendingDerivedKeys=[];
    ctx.driveConfig.derivedPaths={};
    ctx.driveConfig.pendingDerivedCleanups=[];
    ctx.driveConfig.pendingFragments=[];
    ctx.driveConfig.fragmentBaseline=null;
    ctx.driveConfig.configGeneration=Number(ctx.driveConfig.configGeneration||0)+1;
  }
  ctx.driveConfig.folderId=doc.id;
  ctx.driveConfig.folderName=doc.name||"handballmuse";
  ctx.driveConfig.folderChosen=true;
  ctx.driveConfig.database=true;
  saveDriveConfig(); renderDrive();
  const msg="Pasta handballmuse existente "+(sourceLabel||"escolhida")+
    ". Nada foi sincronizado nem gravado: carrega Ligar e sincronizar; a app inspecciona jogos/eventos/revisão antes de gravar.";
  driveStatus(msg); mostrarMensagem(msg);
  return {folderId:doc.id,folderName:ctx.driveConfig.folderName,source:sourceLabel||"picker"};
}
function pickerFailure(message,code){
  const err=new Error(message); err.code=code||"picker-falhou"; return err;
}
async function loadGooglePicker(onStatus,opts){
  const status=typeof onStatus==="function"?onStatus:()=>{};
  const timeoutMs=Math.max(10,Number(opts&&opts.watchdogMs)||8000);
  status("A carregar o selector de pastas Google… Se não responder, cancela e volta a Ligar e sincronizar.");
  await loadScriptOnce("https://apis.google.com/js/api.js",timeoutMs);
  if(!window.gapi||typeof gapi.load!=="function")
    throw pickerFailure("Selector Google não carregou (gapi indisponível). A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-nao-carregou");
  if(!(window.google&&google.picker&&google.picker.PickerBuilder)){
    await new Promise((resolve,reject)=>{
      let settled=false;
      const done=(fn,v)=>{if(!settled){settled=true;clearTimeout(timer);fn(v);}};
      const timer=setTimeout(()=>done(reject,pickerFailure(
        "Selector Google não respondeu em "+Math.round(timeoutMs/1000)+" segundos e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.","picker-timeout")),timeoutMs);
      try{
        gapi.load("picker",{
          callback:()=>done(resolve),
          onerror:()=>done(reject,pickerFailure(
            "Google recusou carregar o Picker. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente. Nada foi gravado.","picker-erro")),
          timeout:timeoutMs,
          ontimeout:()=>done(reject,pickerFailure(
            "Selector Google não respondeu em "+Math.round(timeoutMs/1000)+" segundos e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.","picker-timeout"))
        });
      }catch(e){done(reject,pickerFailure(
        "Selector Google não abriu: "+(e.message||e)+". A app foi desbloqueada: carrega Ligar e sincronizar ou Escolher pasta manualmente; nada foi gravado.","picker-erro"));}
    });
  }
  if(!(window.google&&google.picker&&google.picker.PickerBuilder))
    throw pickerFailure("Selector Google carregou sem Picker. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-nao-carregou");
}
async function chooseDriveFolder(onStatus,opts){
  const status=typeof onStatus==="function"?onStatus:(msg=>driveStatus(msg));
  const signal=opts&&opts.signal;
  const watchdogMs=Math.max(10,Number(opts&&opts.watchdogMs)||8000);
  const loadedWatchdogMs=Math.max(10,Number(opts&&opts.loadedWatchdogMs)||15000);
  const cancelled=()=>pickerFailure(
    "Selector Google cancelado. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-cancelado");
  const throwIfCancelled=()=>{if(signal&&signal.aborted)throw cancelled();};
  throwIfCancelled();
  status("A ligar à conta Google para escolher a pasta… Podes cancelar e voltar a Ligar e sincronizar.");
  const token=await driveAccessToken(false);
  throwIfCancelled();
  await loadGooglePicker(status,{watchdogMs});
  throwIfCancelled();
  status("Selector Google a abrir… Se não aparecer em poucos segundos, a app desbloqueia sozinha; também podes cancelar e voltar a Ligar e sincronizar.");
  return await new Promise((resolve,reject)=>{
    let settled=false,loaded=false,picker=null,timer=null;
    const cleanup=()=>{
      if(timer)clearTimeout(timer);
      if(signal&&typeof signal.removeEventListener==="function")
        signal.removeEventListener("abort",onAbort);
    };
    const hidePicker=()=>{try{if(picker&&typeof picker.setVisible==="function")picker.setVisible(false);}catch(e){}};
    const done=(fn,v,hide)=>{
      if(settled)return;
      settled=true;cleanup();if(hide)hidePicker();fn(v);
    };
    const armWatchdog=(ms,message,code)=>{
      if(timer)clearTimeout(timer);
      timer=setTimeout(()=>done(reject,pickerFailure(message,code),true),ms);
    };
    const onAbort=()=>done(reject,cancelled(),true);
    if(signal&&typeof signal.addEventListener==="function")
      signal.addEventListener("abort",onAbort);
    if(signal&&signal.aborted){onAbort();return;}
    // Watchdog curto nas duas fases: Safari pode nunca chamar o callback,
    // mesmo depois de LOADED (fechar o selector sem CANCEL/PICKED).
    armWatchdog(watchdogMs,
      "O selector Google não apareceu em "+Math.round(watchdogMs/1000)+" segundos e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.",
      "picker-nao-apareceu");
    try{
      const view=new google.picker.DocsView(google.picker.ViewId.DOCS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMimeTypes("application/vnd.google-apps.folder")
        .setQuery("handballmuse");
      const appId=String(ctx.driveConfig.clientId||"").split("-")[0];
      const builder=new google.picker.PickerBuilder()
        .setTitle("Escolhe a pasta existente handballmuse")
        .setAppId(appId)
        .setDeveloperKey(ctx.driveConfig.apiKey)
        .setOAuthToken(token)
        .addView(view)
        .setCallback(data=>{
          if(settled)return;
          const action=data&&data.action;
          if(action===google.picker.Action.LOADED){
            loaded=true;
            armWatchdog(loadedWatchdogMs,
              "O selector Google deixou de responder e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.",
              "picker-sem-resposta");
            status("Selector Google aberto. Escolhe a pasta handballmuse existente; se não aparecer ou bloquear, carrega Cancelar selector e volta a Ligar e sincronizar.");
            return;
          }
          if(action===google.picker.Action.CANCEL){
            done(reject,pickerFailure(
              "Selector Google fechado sem escolher pasta. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-cancelado"));
            return;
          }
          if(action!==google.picker.Action.PICKED)return;
          const doc=data.docs&&data.docs[0];
          if(!doc){done(reject,pickerFailure(
            "Selector Google terminou sem pasta. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-sem-pasta"));return;}
          try{done(resolve,adoptDriveFolder(doc,"escolhida no selector Google"));}
          catch(e){done(reject,e);}
        });
      // Origem explicita: sem ela o Picker pode abrir vazio/recusar em
      // Safari quando a pagina nao e a origem que o Google espera.
      if(typeof builder.setOrigin==="function"&&window.location&&location.origin)
        builder.setOrigin(location.origin);
      picker=builder.build();
      picker.setVisible(true);
      if(settled)hidePicker();
    }catch(e){
      done(reject,pickerFailure("Selector Google não abriu: "+(e.message||e)+
        ". A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-erro"),true);
    }
  });
}
async function driveListFilesReadOnly(q,pageSize){
  const found=await driveFetch("https://www.googleapis.com/drive/v3/files?q="+
    encodeURIComponent(q)+"&spaces=drive&fields=files(id,name,mimeType,modifiedTime,parents)&pageSize="+(pageSize||20));
  return found.files||[];
}
// Fallback seguro ao Picker: procura, SO LEITURA, pastas handballmuse ja
// autorizadas para esta app/conta (scope drive.file). Nunca cria pasta.
// So adopta se houver exactamente uma com base valida dentro; ambiguidade
// ou ausencia param com instrucao visivel.
async function findAuthorizedDriveFolder(onStatus){
  const status=typeof onStatus==="function"?onStatus:(msg=>driveStatus(msg));
  status("A procurar pasta handballmuse já autorizada, só leitura…");
  await driveAccessToken(false);
  const folders=await driveListFilesReadOnly(
    "name = 'handballmuse' and mimeType = 'application/vnd.google-apps.folder' and trashed = false",20);
  if(!folders.length)
    throw pickerFailure("Não encontrei nenhuma pasta handballmuse já autorizada para esta app nesta conta Google. "+
      "Com o âmbito drive.file a app só vê pastas criadas/autorizadas por ela. Confirma que ligaste a mesma conta Google do iPad e carrega Escolher pasta manualmente; nada foi criado nem gravado.","pasta-nao-autorizada");
  const checked=[];
  for(const folder of folders){
    status("A verificar só de leitura uma pasta handballmuse encontrada…");
    let valid=false,detail="sem 00 - Base de Dados";
    try{
      const children=await driveListFilesReadOnly(
        "'"+driveQueryEscape(folder.id)+"' in parents and trashed = false",50);
      const bases=children.filter(f=>f.name==="00 - Base de Dados"&&
        f.mimeType==="application/vnd.google-apps.folder");
      if(bases.length>1)detail="duplicado 00 - Base de Dados";
      else if(bases.length===1){
        const baseChildren=await driveListFilesReadOnly(
          "'"+driveQueryEscape(bases[0].id)+"' in parents and trashed = false",50);
        const names=new Set(baseChildren.map(f=>f.name));
        valid=names.has(DRIVE_DATABASE_NAME)||names.has("handball_muse_manifesto.json");
        detail=valid?"base encontrada":"00 - Base de Dados sem base/manifesto";
      }
    }catch(e){detail="não foi possível verificar: "+(e.message||e);}
    checked.push({folder,valid,detail});
  }
  const valid=checked.filter(x=>x.valid);
  if(valid.length===1){
    const result=adoptDriveFolder(valid[0].folder,"encontrada já autorizada");
    return {...result,candidates:checked.length,validCandidates:1};
  }
  if(valid.length>1)
    throw pickerFailure("Encontrei "+valid.length+" pastas handballmuse autorizadas com base válida. "+
      "Não escolhi nenhuma para não ligar à base errada. Carrega Escolher pasta manualmente e escolhe a pasta certa; nada foi gravado.","pasta-ambigua");
  throw pickerFailure("Encontrei "+checked.length+" pasta(s) handballmuse autorizada(s), mas nenhuma com base válida ("+
    checked.map(x=>x.detail).join("; ")+"). Não adoptei nenhuma nem criei pasta nova. "+
    "Confirma a conta Google do iPad e carrega Escolher pasta manualmente.","pasta-sem-base");
}
const driveQueryEscape = v => String(v).replace(/\\/g,"\\\\").replace(/'/g,"\\'");
function purgeCachedDriveId(id){
  if(!id) return false;
  let changed=false;
  for(const field of ["folderIds","fileIds"]){
    const cache=ctx.driveConfig[field]||{};
    Object.keys(cache).forEach(k=>{ if(cache[k]===id){ delete cache[k]; changed=true; } });
  }
  if(ctx.driveConfig.databaseFileId===id){ ctx.driveConfig.databaseFileId=null; changed=true; }
  if(changed) saveDriveConfig();
  return changed;
}
const driveSleep = ms => new Promise(r=>setTimeout(r,ms));
// Drive: timeout por pedido, retry com backoff+jitter em 429/5xx/rede
// (escritas POST nao idempotentes so repetem em 429/401, antes de a Drive
// processar, para nao duplicar ficheiros/pastas), e 401 com refresh de
// token unico partilhado + uma repeticao.
async function driveFetch(url, options){
  options=options||{};
  const method=String(options.method||"GET").toUpperCase();
  // Choke point: nenhuma escrita Drive sai com credencial no URL/corpo.
  // O header Authorization e acrescentado depois e nunca entra nesta prova.
  if(method!=="GET"){
    assertDriveWriteNoCredentials(String(url),"URL de escrita Drive");
    if(options.body!==undefined&&options.body!==null)
      assertDriveWriteNoCredentials(String(options.body),"corpo de escrita Drive");
  }
  const timeoutMs=options.timeoutMs||30000;
  const maxAttempts=options.maxAttempts||3;
  const fetchOptions=Object.assign({},options);
  delete fetchOptions.timeoutMs; delete fetchOptions.maxAttempts; delete fetchOptions.rawText;
  let refreshed=false;
  for(let attempt=1;;attempt++){
    const token=await driveAccessToken(false);
    const stats=ctx._syncStats;
    if(stats){ stats.requests++;
      stats.bytesUp+=new TextEncoder().encode(String(options.body||"")).length; }
    let res,text;
    const controller=typeof AbortController!=="undefined"?new AbortController():null;
    const timer=controller?setTimeout(()=>controller.abort(),timeoutMs):null;
    try{
      res=await fetch(url,Object.assign({},fetchOptions,{
        headers:Object.assign({Authorization:"Bearer "+token},options.headers||{}),
        signal:controller?controller.signal:undefined
      }));
      text=await res.text();
    }catch(e){
      if(timer)clearTimeout(timer);
      const timedOut=e&&(e.name==="AbortError");
      const err=new Error(timedOut
        ? "Drive: tempo esgotado ("+Math.round(timeoutMs/1000)+"s) sem resposta."
        : "Drive: sem rede ou ligação interrompida ("+(e&&e.message||e)+").");
      err.code=timedOut?"timeout":"network";
      const retryable=method!=="POST";
      if(retryable&&attempt<maxAttempts){
        await driveSleep(Math.min(8000,500*Math.pow(2,attempt-1))+Math.random()*400);
        continue;
      }
      throw err;
    }
    if(timer)clearTimeout(timer);
    if(stats) stats.bytesDown+=new TextEncoder().encode(text).length;
    let data={};
    try{ data=text?JSON.parse(text):{}; }catch(e){}
    if(res.ok){
      // Choke point de leitura de conteudo: base/fragmento/derivado
      // envenenado com credencial local nao entra na app.
      if(String(url).includes("alt=media"))
        assertDriveWriteNoCredentials(text,"conteudo lido da Drive");
      return options.rawText?text:data;
    }
    const detail=data.error&&data.error.message?data.error.message:("HTTP "+res.status);
    const err=new Error("Drive: "+detail);
    err.status=res.status;
    if(res.status===401&&!refreshed){
      refreshed=true;
      // So o primeiro 401 limpa/renova; os outros esperam pelo mesmo
      // pedido unico em driveAccessToken.
      if(ctx.driveToken===token){ ctx.driveToken=null; ctx.driveTokenExpiry=0; }
      await driveAccessToken(false,{refresh:true});
      continue;
    }
    if(res.status===404){
      // ID em cache stale: purgar qualquer cache que aponte para IDs
      // presentes no URL para a proxima resolucao pesquisar de novo.
      let decoded=url; try{ decoded=decodeURIComponent(url); }catch(e){}
      const ids=new Set([...Object.values(ctx.driveConfig.folderIds||{}),
        ...Object.values(ctx.driveConfig.fileIds||{}),ctx.driveConfig.databaseFileId]);
      ids.forEach(id=>{ if(id&&decoded.includes(id)) purgeCachedDriveId(id); });
    }
    const retryableStatus=res.status===429||res.status>=500;
    const retryable=retryableStatus&&(method!=="POST"||res.status===429);
    if(retryable&&attempt<maxAttempts){
      const retryAfter=Number(res.headers&&res.headers.get&&res.headers.get("retry-after"));
      const wait=Number.isFinite(retryAfter)&&retryAfter>0
        ? Math.min(30000,retryAfter*1000)
        : Math.min(8000,500*Math.pow(2,attempt-1))+Math.random()*400;
      await driveSleep(wait);
      continue;
    }
    throw err;
  }
}
function duplicateDriveError(name,files,kind){
  const detail=(files||[]).map(f=>
    "…"+String(f.id||"").slice(-6)+" ("+(f.modifiedTime||"sem data")+")").join(", ");
  const err=new Error("⚠ Duplicado na Drive: existem "+(files||[]).length+" "+
    (kind||"item(ns)")+" com o nome \""+name+"\" na mesma pasta ("+detail+"). "+
    "A app não escolhe o mais recente em silêncio e nada foi sobrescrito. "+
    "Resolve o duplicado na Drive (mantém o correcto, move o outro para o lixo) e sincroniza outra vez.");
  err.code="drive-duplicate"; err.duplicateName=name;
  err.duplicateIds=(files||[]).map(f=>f.id);
  return err;
}
async function findDriveChild(name,parentId,mimeType){
  const q = "name = '"+driveQueryEscape(name)+"' and '"+driveQueryEscape(parentId)+"' in parents and trashed = false"+
    (mimeType ? " and mimeType = '"+driveQueryEscape(mimeType)+"'" : "");
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&pageSize=10");
  const files=found.files||[];
  if(files.length>1)throw duplicateDriveError(name,files,
    mimeType==="application/vnd.google-apps.folder"?"pastas":"ficheiros");
  return files[0];
}
async function ensureDrivePath(parts,retried){
  // Dedupe por prefixo: caminhos paralelos que partilham pastas nao criam
  // pastas duplicadas (fragmento gravado numa copia e manifesto noutra).
  ctx._ensureFolderPromises=ctx._ensureFolderPromises||{};
  ctx.driveConfig.folderIds=ctx.driveConfig.folderIds||{};
  let parentId=ctx.driveConfig.folderId;
  if(!parentId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const walked=[];
  try{
    for(const name of parts){
      walked.push(name);
      const key=walked.join("/");
      if(!ctx._ensureFolderPromises[key]){
        const parentAtStart=parentId;
        ctx._ensureFolderPromises[key]=(async()=>{
          // Cache de pasta nao pode esconder duplicado criado por outro
          // aparelho: validar unicidade no pai antes de escrever nela.
          let folder=await findDriveChild(name,parentAtStart,"application/vnd.google-apps.folder");
          if(!folder){
            folder=await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink",{
              method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({name,mimeType:"application/vnd.google-apps.folder",parents:[parentAtStart]})
            });
          }
          ctx.driveConfig.folderIds[key]=folder.id;
          saveDriveConfig();
          return folder.id;
        })();
      }
      try{ parentId=await ctx._ensureFolderPromises[key]; }
      finally{ delete ctx._ensureFolderPromises[key]; }
    }
    return parentId;
  }catch(e){
    // Pasta em cache apagada/movida: purgar prefixos deste caminho e
    // revalidar uma vez desde a raiz em vez de falhar para sempre.
    if(!retried&&(e.status===404||e.status===403)){
      Object.keys(ctx.driveConfig.folderIds).forEach(k=>{
        if(parts.join("/").startsWith(k)) delete ctx.driveConfig.folderIds[k]; });
      saveDriveConfig();
      return ensureDrivePath(parts,true);
    }
    throw e;
  }
}
const driveGamePath = g => { classifyGame(g); return [g.season,g.escalao,g.teamName,g.competition,"Jogos",
  g.date+" - "+(g.jornada||"Jogo")+" - "+String(g.name||"").replace(/\s+—\s+J\d+$/,"")]; };
async function findDriveFiles(names,folderId){
  // Medida 4: metadados em lote, um pedido para central+manifesto+FAP.
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const q = "("+names.map(n=>"name = '"+driveQueryEscape(n)+"'").join(" or ")+") and '"+driveQueryEscape(folderId)+"' in parents and trashed = false";
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,webViewLink,modifiedTime,appProperties)&pageSize=50");
  const byName={};
  // Prioridade 3: duplicado com o mesmo nome e alarme/bloqueio. Escolher
  // o mais recente podia trocar a base canonica sem ninguem ver.
  const grouped={};
  (found.files||[]).forEach(f=>{(grouped[f.name]=grouped[f.name]||[]).push(f);});
  const duplicate=Object.entries(grouped).find(([,files])=>files.length>1);
  if(duplicate)throw duplicateDriveError(duplicate[0],duplicate[1],"ficheiros");
  (found.files||[]).forEach(f=>{byName[f.name]=f;});
  ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
  Object.values(byName).forEach(f=>{ ctx.driveConfig.fileIds[folderId+"/"+f.name]=f.id; });
  return byName;
}
async function findDriveFile(name,folderId){
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const byName=await findDriveFiles([name],folderId);
  return byName[name];
}
async function driveFileMetadata(fileId){
  if(!fileId) return null;
  try{ return await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?fields=id,name,modifiedTime,appProperties,trashed"); }
  catch(e){
    if(e.status===404){ purgeCachedDriveId(fileId); return null; }
    throw e; // rede/5xx nao e "ficheiro ausente": quem decide tem de saber
  }
}
async function uploadDriveFile(name, content, mimeType, existingFile, folderId, metadataExtra,retried){
  assertDriveWriteNoCredentials(String(name||""),"nome de ficheiro Drive");
  assertDriveWriteNoCredentials(String(content||""),"conteudo "+String(name||"Drive"));
  if(metadataExtra)assertDriveWriteNoCredentials(metadataExtra,"metadados "+String(name||"Drive"));
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const existing = existingFile === undefined ? await findDriveFile(name,folderId) : existingFile;
  const boundary = "muse_andebol_"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const metadata = Object.assign(existing ? {name} : {name, parents:[folderId]}, metadataExtra || {});
  const body = "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+
    JSON.stringify(metadata)+"\r\n--"+boundary+"\r\nContent-Type: "+mimeType+"; charset=UTF-8\r\n\r\n"+
    content+"\r\n--"+boundary+"--";
  const url = existing
    ? "https://www.googleapis.com/upload/drive/v3/files/"+encodeURIComponent(existing.id)+"?uploadType=multipart&fields=id,name,webViewLink"
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink";
  try{
    const saved=await driveFetch(url, {
      method: existing ? "PATCH" : "POST",
      headers: {"Content-Type": "multipart/related; boundary="+boundary},
      body, timeoutMs: 90000
    });
    ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
    if(saved&&saved.id) ctx.driveConfig.fileIds[folderId+"/"+name]=saved.id;
    return saved;
  }catch(e){
    // ID existente stale (apagado/movido) ou pasta stale: purgar caches,
    // pesquisar de novo pelo nome e repetir uma vez.
    if(!retried&&(e.status===404||e.status===403)){
      if(existing) purgeCachedDriveId(existing.id);
      purgeCachedDriveId(folderId);
      const found=await findDriveFile(name,folderId).catch(()=>null);
      if(found&&(!existing||found.id!==existing.id))
        return uploadDriveFile(name,content,mimeType,found,folderId,metadataExtra,true);
      if(existing&&!found)
        return uploadDriveFile(name,content,mimeType,null,folderId,metadataExtra,true);
    }
    throw e;
  }
}
export const api = registerModule("09-drive.mjs", { renderDrive, renderDeviceSecurity, localDatabaseSummary, gameInventory, purgeCachedDriveId, renderPreflight, localBackupContent, snapshotBeforeRestore, validateRestoreStore, restoreStore, testDriveConnection, dryRunDriveSync, translateDriveError, readDriveConfigFromInputs, loadScriptOnce, driveAccessToken, chooseDriveFolder, findAuthorizedDriveFolder, driveFetch, duplicateDriveError, findDriveChild, ensureDrivePath, driveGamePath, findDriveFile, findDriveFiles, driveFileMetadata, uploadDriveFile });
export { renderDrive, renderDeviceSecurity, localDatabaseSummary, gameInventory, purgeCachedDriveId, renderPreflight, localBackupContent, snapshotBeforeRestore, validateRestoreStore, restoreStore, testDriveConnection, dryRunDriveSync, translateDriveError, readDriveConfigFromInputs, loadScriptOnce, driveAccessToken, chooseDriveFolder, findAuthorizedDriveFolder, driveFetch, duplicateDriveError, findDriveChild, ensureDrivePath, driveGamePath, findDriveFile, findDriveFiles, driveFileMetadata, uploadDriveFile };
