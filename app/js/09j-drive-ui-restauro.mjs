// handball_muse dominio drive: 09j-drive-ui-restauro.mjs (bloco C, extraido de 09-drive.mjs sem mudar comportamento).
// handball_muse modulo 09-drive.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.127.0";
import {APP_VERSION, escHtml, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.127.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.127.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.127.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.127.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.127.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.127.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.127.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.127.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.127.0";
import { CloudFilesAdapter, AiHelperAdapter } from "./00e-adaptadores.mjs?v=v8.127.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const CLOUD_DATABASE_NAME = ctx.CLOUD_DATABASE_NAME;
const CLOUD_SCOPE = ctx.CLOUD_SCOPE;
const classifyGame = (...args) => callModule("classifyGame", ...args);
const cloudStatus = (...args) => callModule("cloudStatus", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
const saveCloudConfig = (...args) => callModule("saveCloudConfig", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const idbOpen = (...args) => callModule("idbOpen", ...args);
const idbTxDone = (...args) => callModule("idbTxDone", ...args);
const flushLocalSave = (...args) => callModule("flushLocalSave", ...args);
// __HM_BODY__
export function cloudCredentialValues(){
  if(typeof ctx.credentialValues==="function"){
    try{return ctx.credentialValues();}catch(e){}
  }
  const values=[ctx.driveConfig&&ctx.driveConfig.clientId,
    ctx.driveConfig&&ctx.driveConfig.apiKey,
    ctx.driveToken];
  return values.filter(v=>typeof v==="string"&&v.length>=4);
}
export function assertCloudWriteNoCredentials(value,label){
  return HandballDeviceSafety.assertNoCredentials(value,cloudCredentialValues(),label);
}
// handball_muse modulo 09-drive.js - Ligacao, configuracao, leitura/escrita de ficheiros Drive.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
export function localDatabaseSummary(){
  const games=(ctx.store&&ctx.store.games)||[];
  const st=ctx.store||{};
  return HandballDeviceSafety.databaseSummary({games,atletas:st.atletas||{},
    treinos:st.treinos||[],equipas:st.equipas||[],fap:st.fap||null,posjogo:st.posjogo||null,
    deletedGames:st.deletedGames||{},deletedAtletas:st.deletedAtletas||{},
    deletedTreinos:st.deletedTreinos||{},
    revision:Number(ctx.driveConfig.lastRevision)||0});
}
export function renderDeviceSecurity(){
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
  const aiBridge=(()=>{try{
    return window.parent!==window &&
      new URLSearchParams(location.search).get("hmNvidiaBridge")==="1" &&
      AiHelperAdapter.bridgeOrigins
        .includes(new URL(document.referrer||"").origin);
  }catch(e){return false;}})();
  ctx.nvidiaBridgeMode=aiBridge;
  const nvidiaSafariHttps=location.protocol==="https:" &&
    /Safari\//.test(navigator.userAgent) &&
    !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//.test(navigator.userAgent);
  const nvidiaOpensBridge=nvidiaIsMac&&!aiBridge&&
    (nvidiaSafariHttps||!nvidiaConfigured);
  ctx.nvidiaOpensBridge=nvidiaOpensBridge;
  const nvidiaState=$("nvidiaApiKeyState");
  if(nvidiaState)nvidiaState.textContent=aiBridge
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
    nvidiaBridgeBtn.setAttribute("aria-disabled",String(!nvidiaIsMac||aiBridge));
    nvidiaBridgeBtn.textContent=aiBridge
      ? "Ponte local activa nesta janela" : "Abrir ponte local Nvidia";
    nvidiaBridgeBtn.style.pointerEvents=(!nvidiaIsMac||aiBridge)?"none":"";
    nvidiaBridgeBtn.style.opacity=(!nvidiaIsMac||aiBridge)?".55":"";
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
export function renderCloud(){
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
    cloudStatus("Base de dados Drive por ligar: falta a configuração única do Google, Client ID e API key. Os jogos estão guardados neste aparelho.");
  else if(!ctx.driveConfig.folderChosen)
    cloudStatus("Configuração guardada. Falta ligar a conta Google e escolher a pasta raiz handballmuse.");
  else if(ctx.store.pendingDriveSync)
    cloudStatus("Base de dados: handballmuse/00 - Base de Dados/"+CLOUD_DATABASE_NAME+". Há alterações neste aparelho por sincronizar"+(ctx.driveConfig.lastSync ? " (última sincronização: "+ctx.driveConfig.lastSync+")" : "")+".");
  else
    cloudStatus("Base de dados sincronizada com handballmuse/00 - Base de Dados/"+CLOUD_DATABASE_NAME+(ctx.driveConfig.lastSync ? ". Última sincronização: "+ctx.driveConfig.lastSync+"." : "."));
}

export function gameInventory(){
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
export function renderPreflight(){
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
export function localBackupContent(){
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
export async function snapshotBeforeRestore(){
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
export function validateRestoreStore(input,label){
  if(!input||typeof input!=="object"||Array.isArray(input))
    throw restoreValidationError(label+" sem formato reconhecido.");
  let store;
  try{store=JSON.parse(JSON.stringify(input));}
  catch(e){throw restoreValidationError(label+" não é JSON válido/serializável.");}
  // Arquitectura etapa 1: envelope, jogos/eventos/atletas/treinos e
  // pos-jogo/video validam-se no contrato unico. O restauro continua
  // estrito (jogos/eventos/presencas obrigatorios) e nada muda antes
  // de a validacao passar.
  const report=HandballContracts.validateStore(store,{
    envelope:true,requireGames:true,requireEvents:true,
    requireEventResult:true,requireTrainingPresences:true});
  if(!report.ok)throw restoreValidationError(report.errors[0]+".");
  // Base canonica importada: retirar metadados de publicacao, preservar
  // TODO o resto (posjogo, preferencias, FAP, treinos, tombstones).
  const revision=Number(store.revision)||0;
  ["schema","version","fonteCanonica","nota","estrutura","revision","checksum",
   "fapChecksum","posjogoChecksum","playbookChecksum","recuperacaoChecksum","coachOsChecksum","organizacaoChecksum","manifestChecksum","updatedAt","lastWriter"]
    .forEach(k=>delete store[k]);
  delete store.posicoesZerozero;
  Object.values(store.atletas||{}).forEach(a=>{
    if(a&&a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    if(a)delete a.posicaoZerozero;
  });
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
    deletedGames:store.deletedGames||{},deletedAtletas:store.deletedAtletas||{}});
  store.playbook=HandballPlaybook.normalizePlaybook(store.playbook);
  store.recuperacao=HandballRecovery.normalizeRecovery(store.recuperacao);
  store.coachOs=HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
  HandballOrganization.applyOrganization(store);
  const summary=HandballDeviceSafety.databaseSummary({...store,revision});
  return {store,summary,revision};
}
function restoreSummaryText(summary){
  return summary.realGames+" jogo(s) real(is) · "+summary.realEvents+" evento(s) · "+
    summary.atletas+" atleta(s) · "+summary.treinos+" treino(s) · "+
    "FAP "+summary.fapEquipas+" equipa(s)/"+summary.fapCalendario+" calendário · "+
    "pós-jogo "+summary.posjogoJogos+" jogo(s)/"+summary.posjogoCortes+
    " corte(s)/"+summary.posjogoSelecoes+" selecção(ões) · Playbook "+
    (summary.jogadas||0)+" jogada(s) · recuperação "+(summary.recuperacao||0)+" registo(s) · entrevista Coach OS "+(summary.coachOs||0)+"/12 campo(s) · organização "+
    (summary.clubes||0)+" clube(s)/"+(summary.equipasOrganizacao||0)+" equipa(s)/"+(summary.memberships||0)+" ligação(ões)";
}
export async function restoreStore(newStore,label){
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
  const candidate=validated.store;
  const fotosApagadas=ctx.mutateStore(ctx.domainActions.STORE_IMPORTED,store=>{
  if(!store.deletedGames) store.deletedGames={};
  if(!store.deletedTreinos) store.deletedTreinos={};
  if(!store.deletedAtletas) store.deletedAtletas={};
  if(!store.atletas) store.atletas={};
  if(!Array.isArray(store.treinos)) store.treinos=[];
  if(!Array.isArray(store.equipas)) store.equipas=[];
  if(!Array.isArray(store.plays)) store.plays=[];
  store.playbook=HandballPlaybook.normalizePlaybook(store.playbook);
  store.recuperacao=HandballRecovery.normalizeRecovery(store.recuperacao);
  store.coachOs=HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
  if(!Array.isArray(store.dashboardTiles))
    store.dashboardTiles=["base","atletas","ultimo-jogo","sincronizacao"];
  const fotos=Object.keys(store.deletedAtletas).map(k=>store.atletas[k]&&store.atletas[k].fotoUrl).filter(Boolean);
  Object.keys(store.deletedAtletas).forEach(k=>delete store.atletas[k]);
  
  if(store.photosSenior===undefined)store.photosSenior=true;
  if(store.photosYouth===undefined)store.photosYouth=false;
  if(store.goalZoneEnabled===undefined)store.goalZoneEnabled=false;
  if(store.playEnabled===undefined)store.playEnabled=false;
  if(store.voiceEnabled===undefined)store.voiceEnabled=false;
  if(store.focusModeEnabled===undefined)store.focusModeEnabled=false;
  if(store.fastModeDefault===undefined)store.fastModeDefault=false;
  // Identidade deste aparelho nao vem do backup.
  store.deviceId=previousDeviceId||store.deviceId||
    Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  store.pendingDriveSync=true;
  store.games.forEach(classifyGame);
  store.games.forEach(normalizeGameKeys);
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
    deletedGames:store.deletedGames,deletedAtletas:store.deletedAtletas});
  // P0 dados: restauro antigo com FAP migra identidade invertida
  // provada; snapshot antes do restauro ja foi confirmado.
  if(store.fap&&store.fap.escaloes)
    HandballPriority.migrateInvertedGames(store);
  HandballOrganization.applyOrganization(store);
  const activeRestored=store.games.find(g=>g.id===store.activeGameId&&!g.finished);
  if(!activeRestored)store.activeGameId=null;
  const selected=activeRestored||store.games.find(g=>g.id===store.current)||store.games[0]||null;
  store.current=store.games.length&&selected?selected.id:null;
  return fotos;
  },{store:candidate});
  if(fotosApagadas.length)clearPhotoCacheUrls(fotosApagadas).catch(()=>{});
  ctx.replaceStore(ctx.domainActions.STORE_RESTORED,candidate);
  ctx.game=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished)||
    ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
  ctx.applyingRemote=true; save({full:true}); ctx.applyingRemote=false;
  ctx.mutateStore(ctx.domainActions.STORE_RESTORED,store=>{
    store.pendingDriveSync=true;
  },{snapshotKeys:["pendingDriveSync"]});
  const persisted=await flushLocalSave();
  if(typeof ctx.writeEmergency==="function")ctx.writeEmergency();
  render(); renderCloud(); renderPreflight();
  mostrarMensagem(persisted
    ? "Restauro concluído e confirmado no IndexedDB: "+ctx.store.games.length+
      " jogo(s), pós-jogo "+validated.summary.posjogoCortes+" corte(s). Sincroniza com a Drive quando confirmares que está correcto."
    : "⚠ Restauro aplicado em memória, mas o IndexedDB ainda não confirmou a gravação. Não feches a app; a cópia anterior ficou guardada antes do restauro.");
  return true;
}

export function translateCloudError(e){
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
export const api = registerModule("09j-drive-ui-restauro.mjs", { renderCloud, renderDeviceSecurity, localDatabaseSummary, gameInventory, renderPreflight, localBackupContent, snapshotBeforeRestore, validateRestoreStore, restoreStore, translateCloudError }, "drive");
