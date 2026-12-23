// handball_muse modulo 09b-drive-merge-sync.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ensureLazy } from "./contexto.mjs?v=v8.89.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.89.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.89.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.89.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.89.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.89.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.89.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const DRIVE_DATABASE_NAME = ctx.DRIVE_DATABASE_NAME;
const DRIVE_FAP_NAME = ctx.DRIVE_FAP_NAME;
const chooseDriveFolder = (...args) => callModule("chooseDriveFolder", ...args);
const findAuthorizedDriveFolder = (...args) => callModule("findAuthorizedDriveFolder", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const csvContent = (...args) => callModule("csvContent", ...args);
const download = (...args) => callModule("download", ...args);
const driveAccessToken = (...args) => callModule("driveAccessToken", ...args);
const driveFetch = (...args) => callModule("driveFetch", ...args);
const driveGamePath = (...args) => callModule("driveGamePath", ...args);
const driveStatus = (...args) => callModule("driveStatus", ...args);
const dryRunDriveSync = (...args) => callModule("dryRunDriveSync", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const ensureDrivePath = (...args) => callModule("ensureDrivePath", ...args);
const findDriveChild = (...args) => callModule("findDriveChild", ...args);
const findDriveFile = (...args) => callModule("findDriveFile", ...args);
const findDriveFiles = (...args) => callModule("findDriveFiles", ...args);
const driveFileMetadata = (...args) => callModule("driveFileMetadata", ...args);
const isLiveLocked = (...args) => callModule("isLiveLocked", ...args);
const jsonContent = (...args) => callModule("jsonContent", ...args);
const localBackupContent = (...args) => callModule("localBackupContent", ...args);
const mergeSessionGame = (...args) => callModule("mergeSessionGame", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const readDriveConfigFromInputs = (...args) => callModule("readDriveConfigFromInputs", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const renderPreflight = (...args) => callModule("renderPreflight", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const saveDriveConfig = (...args) => callModule("saveDriveConfig", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
const testDriveConnection = (...args) => callModule("testDriveConnection", ...args);
const translateDriveError = (...args) => callModule("translateDriveError", ...args);
const uploadDriveFile = (...args) => callModule("uploadDriveFile", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const deviceRole = (...args) => callModule("deviceRole", ...args);
const deviceDisplayName = (...args) => callModule("deviceDisplayName", ...args);
const firstConnectionConfirmed = (...args) => callModule("firstConnectionConfirmed", ...args);
const assertNoLocalCredentials = (...args) => callModule("assertNoLocalCredentials", ...args);
const assertNoLocalCredentialsInText = (...args) => callModule("assertNoLocalCredentialsInText", ...args);
const renderDeviceSecurity = (...args) => callModule("renderDeviceSecurity", ...args);
const localDatabaseSummary = (...args) => callModule("localDatabaseSummary", ...args);
// handball_muse modulo 09b-drive-merge-sync.js - Merge, integridade, payload e sincronizacao Drive.

// ---- Etapa 1 pos-jogo: seguranca iPad/Mac ----
function currentWriter(revision){
  return HandballDeviceSafety.makeWriter({
    deviceId:ctx.driveConfig.localDeviceId, deviceName:deviceDisplayName(),
    role:deviceRole(), revision, appVersion:ctx.APP_VERSION||null});
}
function knownBaseSummary(){
  return ctx.driveConfig.knownBaseSummary||null;
}
function inspectionContextNow(source){
  return {role:deviceRole(),deviceId:ctx.driveConfig.localDeviceId,
    configGeneration:Number(ctx.driveConfig.configGeneration||0),
    source:source||ctx.driveConfig.pendingInspection?.source||"",
    credentialFingerprint:HandballDeviceSafety.credentialFingerprint(
      [ctx.driveConfig.clientId,ctx.driveConfig.apiKey,ctx.driveToken])};
}
function shrinkText(shrink){
  const parts=[];
  if(shrink.games)parts.push(shrink.games+" jogo(s) ("+shrink.events+" eventos)");
  else if(shrink.deletedEvents)parts.push(shrink.deletedEvents+" evento(s)");
  if(shrink.atletas)parts.push(shrink.atletas+" atleta(s)");
  if(shrink.treinos)parts.push(shrink.treinos+" treino(s)");
  if(shrink.posjogoCortes)parts.push(shrink.posjogoCortes+" corte(s) pós-jogo");
  if(shrink.posjogoSelecoes)parts.push(shrink.posjogoSelecoes+" selecção(ões) pós-jogo");
  return parts.join(", ");
}
function recordKnownBase(summary,writer){
  if(summary)ctx.driveConfig.knownBaseSummary=summary;
  const w=HandballDeviceSafety.sanitizeWriter(writer);
  if(w)ctx.driveConfig.lastKnownWriter=w;
  saveDriveConfig();
  if(document.getElementById("deviceSecurityStatus"))renderDeviceSecurity();
}
// Inspeccao SO LEITURA da base da Drive: nao cria pastas, nao funde, nao
// grava nada na Drive. Mostra pasta/base/jogos/eventos/revisao/escritor e
// guarda a impressao (pasta+revisao+checksum+contagens) para confirmacao.
async function inspectDriveBaseReadOnly(){
  // Trava so-leitura: nem derivados pendentes nem sync automatica podem
  // gravar na Drive enquanto se inspecciona.
  ctx._readOnlyInspection=true;
  try{ return await inspectDriveBaseReadOnlyInner(); }
  finally{ ctx._readOnlyInspection=false; }
}
async function inspectDriveBaseReadOnlyInner(){
  readDriveConfigFromInputs();
  if(!ctx.driveConfig.folderChosen||!ctx.driveConfig.folderId)
    throw new Error("Escolhe primeiro a pasta raiz handballmuse existente. Nada foi gravado.");
  await driveAccessToken(false);
  const root=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
    encodeURIComponent(ctx.driveConfig.folderId)+"?fields=id,name,mimeType");
  const databaseFolder=await findDriveChild("00 - Base de Dados",ctx.driveConfig.folderId,
    "application/vnd.google-apps.folder");
  let remote=null,source="sem base",manifest=null;
  if(databaseFolder){
    const prefetched=await findDriveFiles(
      [DRIVE_DATABASE_NAME,HandballFragments.MANIFEST_NAME,DRIVE_FAP_NAME],databaseFolder.id);
    const existing=prefetched[DRIVE_DATABASE_NAME]||null;
    try{
      const fragRead=await readFragmentedRemote(databaseFolder.id,existing,prefetched);
      manifest=fragRead.manifest; remote=fragRead.remote;
      if(remote)source=fragRead.source==="fragmentos"?"fragmentos/manifesto":"base central";
    }catch(e){
      manifest=e.manifest||null;
      if(!existing)throw new Error("Inspecção só leitura: manifesto/fragmentos inválidos ("+(e.message||e)+
        ") e sem base central. Nada foi gravado; não confirmes esta base.");
      source="base central (manifesto inválido: "+(e.message||e)+")";
    }
    if(!remote&&existing){
      remote=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
        encodeURIComponent(existing.id)+"?alt=media");
      await verifyDatabaseChecksum(remote,"base inspeccionada da Drive");
      source="base central";
    }
    if(remote&&manifest&&remote.revision===manifest.revision)
      remote.manifestChecksum=manifest.checksum;
  }
  const summary=remote?HandballDeviceSafety.databaseSummary(remote)
    :{revision:0,games:0,realGames:0,testGames:0,events:0,realEvents:0,atletas:0,treinos:0,
      checksum:null,updatedAt:null,lastWriter:null};
  const local=localDatabaseSummary();
  const assessment=HandballDeviceSafety.assessSyncSafety({
    role:deviceRole(),local,remote:remote?summary:null,known:knownBaseSummary(),
    knownRevision:Number(ctx.driveConfig.lastRevision)||0,
    everSynced:!!ctx.driveConfig.lastSync,confirmationMatches:true,
    localPending:!!ctx.store.pendingDriveSync,deviceId:ctx.driveConfig.localDeviceId});
  const shrink=remote?HandballDeviceSafety.shrinkingDeletions(ctx.store,remote):{total:0};
  if(shrink.total)
    assessment.strongConfirmations.push("Apagamentos locais encolheriam a base da Drive: "+
      shrinkText(shrink)+" marcados apagados neste aparelho. Só com confirmação forte e backup antes de gravar.");
  const inspectionContext=inspectionContextNow(source);
  const inspectionFingerprint=HandballDeviceSafety.inspectionFingerprint(
    ctx.driveConfig.folderId,summary,inspectionContext);
  if(!ctx.driveConfig.lastSync&&ctx.driveConfig.firstConnection?.status==="confirmed"&&
      (assessment.blockers.length||
       ctx.driveConfig.firstConnection.fingerprint!==inspectionFingerprint))
    ctx.driveConfig.firstConnection={status:"read-only-pending",
      invalidatedAt:new Date().toISOString(),reason:"nova-inspeccao-divergente",
      configGeneration:Number(ctx.driveConfig.configGeneration||0)};
  ctx.driveConfig.pendingInspection={
    at:new Date().toLocaleString("pt-PT"),folderId:ctx.driveConfig.folderId,
    folderName:root.name||ctx.driveConfig.folderName||"",source,summary,
    fingerprint:inspectionFingerprint,
    context:inspectionContext,
    blockers:assessment.blockers,strongConfirmations:assessment.strongConfirmations,
    warnings:assessment.warnings};
  saveDriveConfig(); renderDrive();
  const el=$("driveInspectResult");
  const html="<b>Inspecção só leitura — nada foi gravado na Drive.</b>"+
    "<div>Pasta: "+escHtmlSafe(root.name||"")+" · fonte: "+escHtmlSafe(source)+"</div>"+
    "<div>Drive: "+escHtmlSafe(remote?HandballDeviceSafety.summaryText(summary):"base não encontrada nesta pasta")+"</div>"+
    "<div>"+escHtmlSafe(HandballDeviceSafety.writerText(summary.lastWriter))+"</div>"+
    "<div>Este aparelho ("+escHtmlSafe(HandballDeviceSafety.roleLabel(deviceRole()))+"): "+
      escHtmlSafe(HandballDeviceSafety.summaryText(local))+"</div>"+
    assessment.blockers.map(x=>"<div><b>⛔ "+escHtmlSafe(x)+"</b></div>").join("")+
    assessment.strongConfirmations.map(x=>"<div><b>⚠ Confirmação forte necessária:</b> "+escHtmlSafe(x)+"</div>").join("")+
    assessment.warnings.map(x=>"<div>⚠ "+escHtmlSafe(x)+"</div>").join("")+
    (assessment.blockers.length
      ?"<div><b>Não confirmes esta base.</b> Corrige pasta/conta/papel e inspecciona outra vez.</div>"
      :(assessment.strongConfirmations.length
        ?"<div><b>Há confirmação forte a decidir.</b> No primeiro acesso, lê o resumo e confirma explicitamente; nada foi gravado.</div>"
        :"<div><b>Sem bloqueios nem confirmações fortes.</b> No primeiro acesso a app confirma e sincroniza automaticamente; a sincronização volta a verificar revisão/checksum antes de gravar.</div>"));
  if(el)el.innerHTML=html;
  driveStatus("Inspecção só leitura concluída: "+(remote?HandballDeviceSafety.summaryText(summary):"base não encontrada")+
    ". Nada foi gravado na Drive.");
  return {root,remote,summary,assessment,source};
}
function escHtmlSafe(v){
  return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function confirmInspectedBase(opts){
  const pending=ctx.driveConfig.pendingInspection;
  if(!pending||!pending.fingerprint)
    throw new Error("Inspecciona primeiro a base da Drive (só leitura). Nada foi gravado.");
  if(pending.folderId!==ctx.driveConfig.folderId)
    throw new Error("A pasta mudou depois da inspecção. Inspecciona outra vez em só leitura. Nada foi gravado.");
  if((pending.blockers||[]).length)
    throw new Error("Base inspeccionada com bloqueios de segurança; não pode ser confirmada:\n\n"+
      pending.blockers.join("\n\n"));
  if(!deviceRole())
    throw new Error("Escolhe primeiro o papel deste aparelho: Ao vivo (iPad) ou Pós-jogo (Mac).");
  if(pending.context&&JSON.stringify(pending.context)!==JSON.stringify(inspectionContextNow()))
    throw new Error("Papel, aparelho ou credenciais mudaram depois da inspecção. Inspecciona outra vez em só leitura. Nada foi gravado.");
  const summary=pending.summary;
  const msg="Confirmar esta base da Drive para a primeira sincronização deste aparelho?\n\n"+
    "Papel: "+HandballDeviceSafety.roleLabel(deviceRole())+"\n"+
    "Pasta: "+(pending.folderName||"handballmuse")+"\n"+
    "Drive: "+HandballDeviceSafety.summaryText(summary)+"\n"+
    HandballDeviceSafety.writerText(summary.lastWriter)+"\n\n"+
    "Confirmar não grava nada. A sincronização seguinte volta a ler a Drive e só grava se revisão/checksum/contagens forem exactamente estas, com backup antes de gravar.";
  const confirmedInFlow=!!(opts&&opts.confirmedInFlow);
  if(!confirmedInFlow&&!confirm(msg))return false;
  if(!confirmedInFlow&&(pending.strongConfirmations||[]).length&&
     !confirm("Confirmação forte outra vez:\n\n"+pending.strongConfirmations.join("\n\n")+
       "\n\nTens a certeza que esta é a base certa?"))return false;
  ctx.driveConfig.firstConnection={status:"confirmed",confirmedAt:new Date().toLocaleString("pt-PT"),
    folderId:pending.folderId,fingerprint:pending.fingerprint,revision:summary.revision,
    configGeneration:Number(ctx.driveConfig.configGeneration||0),
    confirmationMode:confirmedInFlow?(opts.automatic?"automatica-segura":"confirmada-no-fluxo"):"manual",
    context:inspectionContextNow(pending.source),summary};
  recordKnownBase(summary,summary.lastWriter);
  saveDriveConfig(); renderDrive();
  mostrarMensagem("Base inspeccionada confirmada ("+HandballDeviceSafety.summaryText(summary)+
    (confirmedInFlow?"). A sincronizar a seguir; a app volta a verificar revisão/checksum e faz backup antes de gravar.":
      "). Ainda nada foi gravado. Agora carrega Sincronizar agora; a app volta a verificar revisão/checksum e faz backup antes de gravar."));
  return true;
}
// Avaliacao antes de fundir/gravar. Bloqueios param sempre; confirmacoes
// fortes so manuais e duplas; automatica nunca confirma sozinha.
function assertSyncSafety(remote,manual){
  const summary=remote?HandballDeviceSafety.databaseSummary(remote):null;
  const fc=ctx.driveConfig.firstConnection||{};
  const confirmationMatches=!!ctx.driveConfig.lastSync||
    HandballDeviceSafety.confirmationMatches(fc,ctx.driveConfig.folderId,summary||
      {revision:0,realGames:0,realEvents:0,atletas:0,checksum:null},inspectionContextNow());
  const assessment=HandballDeviceSafety.assessSyncSafety({
    role:deviceRole(),local:localDatabaseSummary(),remote:summary,
    known:knownBaseSummary(),knownRevision:Number(ctx.driveConfig.lastRevision)||0,
    everSynced:!!ctx.driveConfig.lastSync,confirmationMatches,
    localPending:!!ctx.store.pendingDriveSync,deviceId:ctx.driveConfig.localDeviceId});
  if(remote){
    const shrink=HandballDeviceSafety.shrinkingDeletions(ctx.store,remote);
    if(shrink.total)
      assessment.strongConfirmations.push("Apagamentos locais encolheriam a base da Drive: "+
        shrinkText(shrink)+" marcados apagados neste aparelho. Substituir maior por menor só com confirmação forte e backup antes de gravar.");
    assessment.shrink=shrink;
  }
  if(assessment.conflict)
    ctx.driveConfig.lastConflict=HandballDeviceSafety.writerText(assessment.conflict.writer)+
      (assessment.conflict.sameRevision
        ? "; mesma revisão "+assessment.conflict.remoteRevision+
          " com conteúdo diferente ("+(assessment.conflict.differences||[]).join(", ")+")"
        : "; revisão Drive "+assessment.conflict.remoteRevision+" > conhecida "+
          assessment.conflict.knownRevision)+
      (assessment.conflict.localPending?
        "; alterações locais por enviar":"; sem alterações locais");
  if(assessment.blockers.length){
    saveDriveConfig();
    throw new Error(assessment.blockers.join("\n\n"));
  }
  if(assessment.strongConfirmations.length){
    saveDriveConfig();
    if(!manual)
      throw new Error("Sincronização automática parada por segurança: "+
        assessment.strongConfirmations.join(" ")+
        " Abre Definições e sincroniza manualmente para confirmar. Nada foi gravado.");
    const msg="Segurança da base — confirmação forte necessária:\n\n"+
      assessment.strongConfirmations.join("\n\n")+
      "\n\nDrive: "+(summary?HandballDeviceSafety.summaryText(summary):"base não encontrada")+
      "\nEste aparelho: "+HandballDeviceSafety.summaryText(localDatabaseSummary())+
      "\n\nContinuar com backup antes de gravar?";
    const conflictOnly=!!assessment.conflict&&assessment.conflict.localPending&&
      assessment.strongConfirmations.length===1&&!(assessment.shrink&&assessment.shrink.total);
    if(!confirm(msg)||(!conflictOnly&&!confirm("Tens mesmo a certeza? Confirma outra vez para continuar. Nada foi gravado ainda.")))
      throw new Error("Sincronização cancelada na confirmação forte de segurança. Nada foi gravado nem apagado.");
    assessment.strongConfirmed=true;
  }
  assessment.summary=summary;
  return assessment;
}
// Etapa 2: ambito de escrita por papel, avaliado ANTES de fundir/gravar.
// Baseline = checksums dos fragmentos na ultima sincronizacao deste
// aparelho (so local, em driveConfig). Sem baseline valido usa-se a
// heuristica de edicoes locais mais recentes que a copia da Drive.
async function assertRoleWriteScope(remote,previousManifest,reusedFapEntry){
  if(deviceRole()!=="postgame"||!remote) return null;
  const known=ctx.driveConfig.knownFragmentChecksums||null;
  // Baseline sobrevive a upgrade da app: o que a invalida e mudar o
  // formato dos fragmentos ou a revisao conhecida, nao a versao do
  // rodapé. Baselines antigas (so appVersion) continuam validas.
  const baseline=(known&&ctx.driveConfig.lastSync&&
    (known.fragmentVersion===undefined||
      Number(known.fragmentVersion)===HandballFragments.FRAGMENT_VERSION)&&
    Number(known.revision)===Number(ctx.driveConfig.lastRevision)&&known.checksums)
    ? known.checksums : null;
  let localFragments=null;
  try{
    ctx.store.games.forEach(classifyGame);
    const built=await HandballFragments.buildFragments(syncStoreView(),
      Math.max(1,(Number(remote.revision)||0)+1),
      {gamePathParts:driveGamePath,reuseEntries:reusedFapEntry?{fap:reusedFapEntry}:{}});
    localFragments=built.fragments;
  }catch(e){ localFragments=null; }
  const assessment=HandballPostgameSync.assessRoleWrite({
    role:"postgame",baseline:localFragments?baseline:null,localFragments,
    localStore:ctx.store,remoteStore:remote,
    pendingLocal:!!ctx.store.pendingDriveSync});
  if(assessment.blockers.length) throw new Error(assessment.blockers.join("\n\n"));
  return assessment;
}
// Depois da fusao, o Mac fica com a copia da Drive em tudo o que nao e
// pos-jogo/preferencias: mesmo que a fusao tenha trazido lacunas locais,
// nada disso volta a ser gravado pelo Mac.
function enforcePostgameScope(remote){
  if(deviceRole()!=="postgame"||!remote) return;
  const clone=v=>JSON.parse(JSON.stringify(v??null));
  const shells=(ctx.store.games||[]).filter(g=>isShellGame(g)&&
    !(remote.games||[]).some(r=>r.id===g.id));
  ctx.store.games=[...clone(remote.games||[]),...shells];
  ctx.store.atletas=clone(remote.atletas||{});
  ctx.store.treinos=clone(remote.treinos||[]);
  ctx.store.equipas=clone(remote.equipas||[]);
  ctx.store.deletedGames=clone(remote.deletedGames||{});
  ctx.store.deletedTreinos=clone(remote.deletedTreinos||{});
  ctx.store.deletedAtletas=clone(remote.deletedAtletas||{});
  ctx.store.minhaEquipa=remote.minhaEquipa||"";
  delete ctx.store.posicoesZerozero;
  // FAP e do iPad/recolha: copia local mais rica nao volta pelo Mac.
  // So se mantem o FAP local completo quando a Drive so tem a referencia
  // lazy desse mesmo bloco (checksum igual), para o espelho nao sair
  // incompleto.
  if(remote.fap&&remote.fap.escaloes)ctx.store.fap=clone(remote.fap);
  else if(!(remote.fap&&remote.fap.ref&&ctx.store.fap&&ctx.store.fap.escaloes))
    ctx.store.fap=clone(remote.fap||null);
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,ctx.store.games),{
      deletedGames:ctx.store.deletedGames,deletedAtletas:ctx.store.deletedAtletas});
  ctx.store.games.forEach(g=>{
    const meta=ctx.store.posjogo.games[g.id];
    if(meta){ g.videoUrl=meta.videoUrl; g.videoOffsets={...meta.videoOffsets};
      g.videoOffsetSeconds=meta.videoOffsets[1]||0;
      if(meta.localMp4)g.videoLocal={...meta.localMp4}; else delete g.videoLocal; }
    else { g.videoUrl=""; g.videoOffsets={1:0,2:0}; g.videoOffsetSeconds=0; delete g.videoLocal; }
  });
  ctx.game=ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||ctx.game;
}
const SUMMARY_COUNT_KEYS=["games","realGames","testGames","events","realEvents","atletas",
  "treinos","equipas","deletedGames","deletedAtletas","deletedTreinos",
  "fapEscaloes","fapEquipas","fapAtletas","fapCalendario","fapBoletins",
  "posjogoJogos","posjogoCortes","posjogoSelecoes",
  "posjogoCortesApagados","posjogoSelecoesApagadas"];
function summaryReadBackMatches(back,expected){
  const a=HandballDeviceSafety.databaseSummary(back);
  const b=HandballDeviceSafety.databaseSummary(expected);
  return a.revision===b.revision&&a.checksum===b.checksum&&
    a.fapChecksum===b.fapChecksum&&a.posjogoChecksum===b.posjogoChecksum&&
    SUMMARY_COUNT_KEYS.every(k=>a[k]===b[k]);
}
function finalDatabaseSummary(revision,checksum,manifestChecksum){
  return HandballDeviceSafety.databaseSummary({
    games:syncGames(),atletas:ctx.store.atletas||{},treinos:ctx.store.treinos||[],
    equipas:ctx.store.equipas||[],fap:ctx.store.fap||null,posjogo:ctx.store.posjogo||null,
    deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{},
    deletedTreinos:ctx.store.deletedTreinos||{},revision,checksum:checksum||null,
    manifestChecksum:manifestChecksum||null});
}
function assertPostMergeNoUnexpectedShrink(remote,safety,manual){
  if(!remote)return null;
  const remoteSummary=HandballDeviceSafety.databaseSummary(remote);
  const finalSummary=finalDatabaseSummary(Number(remote.revision)||0,null);
  const includeFap=!!(remote.fap&&remote.fap.escaloes&&ctx.store.fap&&ctx.store.fap.escaloes);
  const result=HandballDeviceSafety.unexpectedSummaryShrink(
    remoteSummary,finalSummary,safety&&safety.shrink,{includeFap});
  if(!result.totalUnexpected)return result;
  const detail=result.items.map(x=>x.key+" "+x.remote+"→"+x.final+
    " (apagamentos confirmados "+x.expected+", inesperado "+x.unexpected+")").join("; ");
  if(!manual)throw new Error("Sincronização automática parada: a fusão encolheria a base além dos apagamentos confirmados ("+
    detail+"). Nada foi gravado nesta tentativa; sincroniza manualmente para rever.");
  const msg="A fusão encolhe a base além dos apagamentos confirmados:\n\n"+detail+
    "\n\nIsto pode ser deduplicação legítima ou perda por fusão. O backup completo já foi tratado antes da fusão. Continuar a gravar?";
  if(!confirm(msg)||!confirm("Tens mesmo a certeza? Confirma outra vez o encolhimento pós-fusão."))
    throw new Error("Sincronização cancelada no encolhimento pós-fusão. Nada foi gravado nesta tentativa.");
  result.strongConfirmed=true;
  return result;
}
async function verifyCentralReadBack(saved,revision,payloadText){
  if(!saved||!saved.id)throw new Error("Leitura de volta: espelho central sem id devolvido pela Drive. Sincronização não declarada concluída.");
  const back=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
    encodeURIComponent(saved.id)+"?alt=media");
  await verifyDatabaseChecksum(back,"espelho central relido da Drive");
  const expected=JSON.parse(payloadText);
  const backSummary=HandballDeviceSafety.databaseSummary(back);
  const expectedSummary=HandballDeviceSafety.databaseSummary(expected);
  if(Number(back.revision)!==Number(revision)||!summaryReadBackMatches(back,expected))
    throw new Error("Leitura de volta do espelho central não bate (revisão/checksum/contagens). Não declarar sincronizado; inspecciona a base em só leitura.");
  return backSummary;
}
function linkAthletesToRosters(){
  const atletas=Object.values(ctx.store.atletas||{});
  if(!atletas.length) return;
  ctx.store.games.forEach(g=>{
    classifyGame(g);
    [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([key,team])=>{
      if(!g.rosters || !Array.isArray(g.rosters[key])) return;
      g.rosters[key]=g.rosters[key].map(p=>{
        if(p[2])return p;
        const numero=p[0],nome=p[1];
        const hits=atletas.filter(a=>(a.inscricoes||[]).some(i=>
          i.epoca===g.season && i.escalao===g.escalao &&
          HandballIdentity.sameTeamIdentity(i.equipa,team) && Number(i.numero)===Number(numero)) &&
          HandballIdentity.athleteNameKey(a.nomeCurto)===HandballIdentity.athleteNameKey(nome));
        if(hits.length!==1)return p; // ambiguo: revisao, nao inventar
        const found=hits[0];
        (g.events||[]).forEach(e=>{
          if(e.equipa===key&&!e.cipa&&Number(e.numero)===Number(numero)&&
            HandballIdentity.athleteNameKey(e.jogadora)===HandballIdentity.athleteNameKey(nome))
            e.cipa=found.cipa;
        });
        return [numero,found.nomeCurto,found.cipa];
      });
    });
  });
}
function mergeDriveDatabase(remote){
  if(!remote || remote.schema !== "handball_muse_database" || !Array.isArray(remote.games))
    throw new Error("O ficheiro de base de dados na Drive não tem formato reconhecido. Nada foi apagado.");
  if((Number(remote.version)||1) > 2)
    throw new Error("A base de dados na Drive é de uma versão mais nova ("+remote.version+"). Actualiza a app antes de sincronizar; nada foi sobrescrito.");
  const deleted = Object.assign({}, ctx.store.deletedGames || {});
  Object.entries(remote.deletedGames || {}).forEach(([id,when]) => {
    if(!deleted[id] || when > deleted[id]) deleted[id] = when;
  });
  const versionsById = new Map();
  [...ctx.store.games, ...remote.games].forEach(g => { normalizeGameKeys(g);
    if(!g || !g.id || !Array.isArray(g.events)) return;
    if(!versionsById.has(g.id)) versionsById.set(g.id,[]);
    versionsById.get(g.id).push(g);
  });
  const eventKey = e => e.id || [e.t,e.parte,e.equipa,e.numero,e.resultado,e.tipo,e.zona,e.situacao].join("|");
  const byId = new Map();
  versionsById.forEach((rawVersions,id)=>{
    // P0 dados: copia antiga invertida vira antes da fusao se outra
    // versao ja migrou; eventos/setes nao ressuscitam lados trocados.
    const versions=HandballPriority.normalizeInvertedVersions(rawVersions);
    const latest=[...versions].sort((a,b)=>String(a.updatedAt||"").localeCompare(String(b.updatedAt||""))).pop();
    const deletedIds=new Set(versions.flatMap(g=>g.deletedEventIds||[]));
    const groups=new Map();
    versions.forEach(g=>{
      const counts=new Map();
      g.events.forEach(e=>{
        if(deletedIds.has(e.id))return;
        const k=eventKey(e);
        if(!counts.has(k))counts.set(k,{cipa:0,semCipa:0});
        counts.get(k)[e.cipa?"cipa":"semCipa"]++;
        if(!groups.has(k))groups.set(k,{max:0,items:[]});
        const grp=groups.get(k);
        // Edicao geral: mesmo id, copia editada mais recente vence a antiga.
        const sameIdx=e.id?grp.items.findIndex(x=>x.id===e.id):-1;
        if(sameIdx>=0){
          const cur=grp.items[sameIdx];
          const enriched=x=>!!(x.contraparteJogadora||x.contraparteNumero||x.contraparteCipa);
          if(String(e.editadoEm||"")>String(cur.editadoEm||"")||
             (String(e.editadoEm||"")===String(cur.editadoEm||"")&&enriched(e)&&!enriched(cur)))
            grp.items[sameIdx]=e;
          return;
        }
        // Cópia com CIPA e cópia antiga sem CIPA do mesmo evento contam uma vez.
        if(e.cipa&&!grp.items.some(x=>x.cipa))grp.items.unshift(e);
        else if(!e.cipa&&grp.items.some(x=>x.cipa))return;
        else if(grp.items.length<Math.max(counts.get(k).cipa,counts.get(k).semCipa))grp.items.push(e);
      });
      counts.forEach((n,k)=>{
        const effective=(n.cipa&&n.semCipa)?Math.max(n.cipa,n.semCipa):n.cipa+n.semCipa;
        groups.get(k).max=Math.max(groups.get(k).max,effective);
      });
    });
    const mergedEvents=[...groups.values()].flatMap(grp=>grp.items.slice(0,grp.max));
    const stintByKey=new Map();
    versions.forEach(g=>(g.lineupStints||[]).forEach(s=>{
      if(!s||!s.equipa||!Array.isArray(s.jogadoras))return;
      const k=s.id||[s.equipa,s.inicio,[...s.jogadoras].sort().join(",")].join("|");
      const prev=stintByKey.get(k);
      if(!prev||(prev.fim==null&&s.fim!=null)||Number(s.fim||0)>Number(prev.fim||0))
        stintByKey.set(k,structuredClone(s));
    }));
    const merged=Object.assign({},latest,{
      events:mergedEvents.sort((a,b)=>(a.parte||1)-(b.parte||1)||a.t-b.t),
      deletedEventIds:[...deletedIds],
      lineupStints:[...stintByKey.values()].sort((a,b)=>a.inicio-b.inicio||String(a.equipa).localeCompare(String(b.equipa)))
    });
    byId.set(id,merged);
  });
  let games = [...byId.values()].filter(g => {
    const deletedAt = deleted[g.id];
    return !deletedAt || (g.updatedAt || "") > deletedAt;
  });
  const currentId = games.some(g => g.id === ctx.store.current) ? ctx.store.current :
    (games.some(g => g.id === remote.current) ? remote.current : (games[0]?games[0].id:null));
  const deletedTreinos=Object.assign({},ctx.store.deletedTreinos||{});
  Object.entries(remote.deletedTreinos||{}).forEach(([id,when])=>{
    if(!deletedTreinos[id]||when>deletedTreinos[id])deletedTreinos[id]=when;
  });
  const treinoById=new Map();
  [...(ctx.store.treinos||[]),...(remote.treinos||[])].forEach(t=>{
    if(!t||!t.id||!t.date||!t.escalao||!t.teamName)return;
    const prev=treinoById.get(t.id);
    if(!prev||String(t.updatedAt||"")>=String(prev.updatedAt||""))treinoById.set(t.id,t);
  });
  const treinos=[...treinoById.values()].filter(t=>{
    const deletedAt=deletedTreinos[t.id];
    return !deletedAt||String(t.updatedAt||"")>deletedAt;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const deletedAtletas=Object.assign({},ctx.store.deletedAtletas||{});
  Object.entries(remote.deletedAtletas||{}).forEach(([cipa,when])=>{
    if(!deletedAtletas[cipa]||when>deletedAtletas[cipa])deletedAtletas[cipa]=when;});
  const atletas=Object.assign({},ctx.store.atletas||{});
  Object.entries(remote.atletas||{}).forEach(([cipa,a])=>{
    if(deletedAtletas[cipa])return;
    atletas[cipa]=HandballFragments.mergeAthlete(atletas[cipa],a);
  });
  // Atleta apagada (tombstone local ou remoto): foto sai da cache local.
  const fotosApagadas=Object.keys(deletedAtletas)
    .map(k=>(ctx.store.atletas||{})[k]&&(ctx.store.atletas||{})[k].fotoUrl).filter(Boolean);
  if(fotosApagadas.length)clearPhotoCacheUrls(fotosApagadas).catch(()=>{});
  Object.keys(deletedAtletas).forEach(k=>delete atletas[k]);
  Object.values(atletas).forEach(a=>{
    if(a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    delete a.posicaoZerozero;
    if(a.dataNascimento){ a.anoNascimento=a.anoNascimento||String(a.dataNascimento).slice(0,4); delete a.dataNascimento; }
  });
  games.forEach(classifyGame);
  const equipas=new Map();
  [...(remote.equipas||[]),...(ctx.store.equipas||[])].forEach(t=>{
    if(!t||!t.name)return; const k=[t.season||"",t.escalao||"",slugId(t.name)].join("|");
    const prev=equipas.get(k);
    if(!prev||String(t.updatedAt||"")>String(prev.updatedAt||"")||Object.keys(t).length>Object.keys(prev).length)equipas.set(k,t);
  });
  ctx.applyingRemote = true;
  if(!ctx.store.minhaEquipa && remote.minhaEquipa) ctx.store.minhaEquipa=remote.minhaEquipa;
  ctx.store.equipas=[...equipas.values()];
  ctx.store.atletas = atletas;
  ctx.store.fap = HandballFragments.chooseFap(ctx.store.fap,remote.fap);
  delete ctx.store.posicoesZerozero;
  // Preferencias com carimbo: vence o mais recente; sem carimbo remoto,
  // nunca regredir a escolha local (desligar explicito fica desligado).
  const localPrefsAt=String(ctx.store.prefsUpdatedAt||""), remotePrefsAt=String(remote.prefsUpdatedAt||"");
  if(remotePrefsAt && remotePrefsAt>localPrefsAt){
    if(remote.fastModeDefault!==undefined)ctx.store.fastModeDefault=!!remote.fastModeDefault;
    if(remote.focusModeEnabled!==undefined)ctx.store.focusModeEnabled=!!remote.focusModeEnabled;
    if(remote.goalZoneEnabled!==undefined)ctx.store.goalZoneEnabled=!!remote.goalZoneEnabled;
    if(remote.playEnabled!==undefined)ctx.store.playEnabled=!!remote.playEnabled;
    if(Array.isArray(remote.plays))ctx.store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined)ctx.store.voiceEnabled=!!remote.voiceEnabled;
    if(remote.photosSenior!==undefined)ctx.store.photosSenior=!!remote.photosSenior;
    if(remote.photosYouth!==undefined)ctx.store.photosYouth=!!remote.photosYouth;
    if(Array.isArray(remote.dashboardTiles))ctx.store.dashboardTiles=remote.dashboardTiles;
    ctx.store.prefsUpdatedAt=remotePrefsAt;
  }else if(!localPrefsAt && !remotePrefsAt){
    if(ctx.store.fastModeDefault===undefined && remote.fastModeDefault!==undefined)ctx.store.fastModeDefault=!!remote.fastModeDefault;
    if(Array.isArray(remote.plays) && remote.plays.length && !(ctx.store.plays||[]).length)ctx.store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined && ctx.store.voiceEnabled===undefined)ctx.store.voiceEnabled=!!remote.voiceEnabled;
  }
  ctx.store.treinos=treinos;
  ctx.store.deletedTreinos=deletedTreinos;
  ctx.store.deletedAtletas=deletedAtletas;
  const deletedAthleteNames={};
  Object.keys(deletedAtletas).forEach(cipa=>{
    const names=new Set();
    [ctx.store.atletas,remote.atletas,atletas].forEach(src=>{
      const a=src&&src[cipa]; if(a){[a.nome,a.nomeCompleto,a.nomeCurto].filter(Boolean).forEach(n=>names.add(n));}});
    [...games,...(remote.games||[])].forEach(g=>{
      (g.events||[]).forEach(e=>{if(String(e.cipa||"")===cipa&&e.jogadora)names.add(e.jogadora);});
      Object.values(g.rosters||{}).forEach(r=>(r||[]).forEach(pl=>{
        if(String(pl[2]||"")===cipa&&pl[1])names.add(pl[1]);}));
    });
    deletedAthleteNames[cipa]=[...names];
  });
  // Tombstone limpa identidade tambem em jogos/treinos vindos de outro aparelho.
  Object.keys(deletedAtletas).forEach(k=>{try{ctx.scrubAthleteIdentity&&ctx.scrubAthleteIdentity(ctx.store,k);}catch(e){}});
  games.forEach(g=>Object.keys(deletedAtletas).forEach(k=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===k){delete e.cipa;e.jogadora="";}});
    Object.values(g.rosters||{}).forEach(r=>(r||[]).forEach(pl=>{if(String(pl[2]||"")===k){pl[1]="";pl[2]="";}}));
  }));
  // Etapa 2: metadados pos-jogo fundem por ID de corte com tombstones,
  // separados dos eventos. Legado videoUrl/offsets dentro do jogo semeia
  // os metadados uma vez; depois os metadados mandam na leitura do video.
  // Prioridade 6: limpeza DEPOIS da fusao; copia remota antiga nao
  // ressuscita nome/CIPA/link/cortes de atleta ou jogo apagado.
  ctx.store.posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(
      HandballPostgameSync.mergePostgameMetadata(ctx.store.posjogo,remote.posjogo),games),
    {deletedGames:deleted,deletedAtletas,athleteNames:deletedAthleteNames});
  games.forEach(g=>{
    const meta=ctx.store.posjogo.games[g.id];
    if(meta){ g.videoUrl=meta.videoUrl; g.videoOffsets={...meta.videoOffsets};
      g.videoOffsetSeconds=meta.videoOffsets[1]||0;
      if(meta.localMp4)g.videoLocal={...meta.localMp4}; else delete g.videoLocal; }
    else { g.videoUrl=""; g.videoOffsets={1:0,2:0}; g.videoOffsetSeconds=0; delete g.videoLocal; }
  });
  ctx.store.games = games;
  // P0 dados: FAP ja escolhido; migrar identidade invertida provada
  // antes de gravar, para a Drive receber o jogo corrigido uma vez.
  HandballPriority.migrateInvertedGames(ctx.store);
  ctx.store.deletedGames = deleted;
  ctx.store.current = currentId;
  linkAthletesToRosters();
  ctx.game = games.find(g => g.id === currentId) || games[0] || newGame("Sem jogo");
  // Modos so mudam nas Definicoes: preferencia guardada manda no jogo
  // activo apos fusao, sem controlo escondido no Ao vivo.
  games.forEach(g=>{ if(!g.finished){
    g.fastMode=!!ctx.store.fastModeDefault;
    if(!ctx.store.focusModeEnabled)g.focusPlayer=null;
  }});
  save();
  ctx.applyingRemote = false;
  render();
}
function validateDatabaseObject(db,label){
  if(!db || db.schema!=="handball_muse_database" || !Array.isArray(db.games))
    throw new Error("Integridade: "+label+" sem formato reconhecido. Nada foi gravado nem apagado.");
  const ids=new Set();
  db.games.forEach(g=>{
    if(!g || !g.id || !Array.isArray(g.events))
      throw new Error("Integridade: jogo inválido em "+label+". Nada foi gravado nem apagado.");
    if(ids.has(g.id)) throw new Error("Integridade: jogo duplicado ("+g.id+") em "+label+". Nada foi gravado.");
    ids.add(g.id);
    g.events.forEach(e=>{ if(!e || typeof e!=="object" || !e.resultado)
      throw new Error("Integridade: evento inválido no jogo "+g.id+" em "+label+". Nada foi gravado."); });
  });
  if(db.atletas && (typeof db.atletas!=="object" || Array.isArray(db.atletas)))
    throw new Error("Integridade: atletas inválidos em "+label+". Nada foi gravado.");
  if(db.treinos!==undefined && !Array.isArray(db.treinos))
    throw new Error("Integridade: treinos inválidos em "+label+". Nada foi gravado.");
  (db.treinos||[]).forEach(t=>{ if(!t||!t.id||!t.date||!t.escalao||!t.teamName||!Array.isArray(t.presencas))
    throw new Error("Integridade: sessão de treino inválida em "+label+". Nada foi gravado."); });
  return true;
}
async function verifyDatabaseChecksum(db,label){
  validateDatabaseObject(db,label);
  if(!db.checksum) return true; // bases antigas sem checksum continuam legíveis
  const core={revision:db.revision,current:db.current,atletas:db.atletas||{},
    games:db.games,deletedGames:db.deletedGames||{}};
  if(db.treinos!==undefined||db.deletedTreinos!==undefined){
    core.treinos=db.treinos||[];core.deletedTreinos=db.deletedTreinos||{};
  }
  if(db.deletedAtletas!==undefined)core.deletedAtletas=db.deletedAtletas||{};
  // checksumVersion 2 cobre tambem FAP completo + equipas: espelho/backup
  // novos sao verificaveis por inteiro, nao so jogos/atletas.
  if(Number(db.checksumVersion)>=2){
    core.fap=db.fap||null; core.fapChecksum=db.fapChecksum||null;
    core.equipas=db.equipas||[];
  }
  const calc=await sha256Hex(JSON.stringify(core));
  if(calc && calc!==db.checksum)
    throw new Error("Integridade: checksum não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  if(db.posjogo!==undefined&&db.posjogoChecksum){
    const posCalc=await HandballFragments.contentChecksum(
      HandballPostgameSync.normalizePostgameMetadata(db.posjogo)).catch(()=>null);
    if(posCalc&&posCalc!==db.posjogoChecksum)
      throw new Error("Integridade: checksum pos-jogo não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  }
  if(db.fap&&db.fap.escaloes&&db.fapChecksum){
    const fapCalc=await HandballFragments.contentChecksum(db.fap).catch(()=>null);
    if(fapCalc&&fapCalc!==db.fapChecksum)
      throw new Error("Integridade: checksum FAP não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  }
  return true;
}
// Espelho/backup so completos: FAP resolvido (escaloes presentes ou FAP
// legitimamente ausente) e checksum FAP verificavel quando ha bloco.
async function assertCompleteDatabase(db,label){
  validateDatabaseObject(db,label);
  if(HandballFragments.fapIsRefPlaceholder(db.fap)||db._fapIncomplete)
    throw new Error("Integridade: "+label+" com FAP por resolver (so referencia/lazy). Nao gravado como espelho/backup completo.");
  if(db.fap&&db.fap.escaloes){
    const calc=await HandballFragments.contentChecksum(db.fap).catch(()=>null);
    if(!calc)
      throw new Error("Integridade: sem SHA-256 para verificar o FAP de "+label+". Nao gravado como completo.");
    if(db.fapChecksum&&db.fapChecksum!==calc)
      throw new Error("Integridade: checksum FAP não bate em "+label+". Nao gravado.");
    db.fapChecksum=calc;
  }
  return true;
}
async function sha256Hex(text){
  if(!window.crypto || !crypto.subtle) return null;
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
function isShellGame(g){ return !!g&&!g.teste&&!g.finished&&(!Array.isArray(g.events)||g.events.length===0); }
// Vista de sincronizacao: cascas vazias nao activas ficam so no aparelho,
// fora de central/fragmentos/derivados. Jogo activo vazio (preparado/ao
// vivo) sincroniza; jogo terminado vazio tambem (resultado pode ser 0-0).
function syncGames(){ return ctx.store.games.filter(g=>!isShellGame(g)||g.id===ctx.store.activeGameId); }
function syncStoreView(){
  const games=syncGames();
  return Object.assign({},ctx.store,{games,
    current:games.some(g=>g.id===ctx.store.current)?ctx.store.current:(games[0]?games[0].id:null)});
}
async function driveDatabasePayload(revision){
  const view=syncStoreView(); view.games.forEach(classifyGame);
  const uniq = key => [...new Set(view.games.map(g=>g[key]).filter(Boolean))].sort();
  const atletas={};
  Object.entries(ctx.store.atletas||{}).forEach(([cipa,a])=>{
    if((ctx.store.deletedAtletas||{})[cipa])return;
    const copy=Object.assign({},a);
    if(copy.posicaoOrigem==="zerozero"){delete copy.posicao;delete copy.posicaoOrigem;delete copy.posicaoEditadaEm;}
    delete copy.posicaoZerozero;
    if(copy.dataNascimento){ copy.anoNascimento=copy.anoNascimento||String(copy.dataNascimento).slice(0,4); delete copy.dataNascimento; }
    atletas[cipa]=copy;
  });
  // Espelho central completo: FAP resolvido e embutido (nunca so
  // referencia), com checksum proprio coberto pelo checksum da base.
  if(HandballFragments.fapIsRefPlaceholder(ctx.store.fap))
    throw new Error("Integridade: FAP por resolver (so referencia/lazy); espelho central nao gravado incompleto.");
  const fapCompleto=ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap:(ctx.store.fap||null);
  const fapChecksum=fapCompleto&&fapCompleto.escaloes
    ? await HandballFragments.contentChecksum(fapCompleto).catch(()=>null) : null;
  if(fapCompleto&&fapCompleto.escaloes&&!fapChecksum)
    throw new Error("Integridade: sem SHA-256 para verificar o FAP; espelho central nao gravado.");
  const equipas=teamCatalog();
  const posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,view.games),{
      deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  const posjogoChecksum=await HandballFragments.contentChecksum(posjogo).catch(()=>null);
  const payloadGames=view.games.map(g=>{const c=Object.assign({},g);delete c.videoLocal;delete c.videoUrl;delete c.videoOffsets;delete c.videoOffsetSeconds;return c;});
  // Checksum da base no formato legacy (aparelhos com versao anterior
  // continuam a ler o espelho); o FAP completo e verificado pelo
  // fapChecksum proprio em verifyDatabaseChecksum/assertCompleteDatabase.
  const core={revision,current:view.current,atletas,games:payloadGames,deletedGames:ctx.store.deletedGames||{},
    treinos:ctx.store.treinos||[],deletedTreinos:ctx.store.deletedTreinos||{},
    deletedAtletas:ctx.store.deletedAtletas||{}};
  const checksum=await sha256Hex(JSON.stringify(core));
  if(!checksum)
    throw new Error("Integridade: sem SHA-256 para verificar a base; espelho central nao gravado.");
  const payloadObject={
    schema: "handball_muse_database",
    version: 2,
    fonteCanonica: true,
    nota: "Esta base manda. jogo.json e eventos.csv nas pastas dos jogos são derivados.",
    estrutura: "handballmuse/epoca/escalao/equipa/campeonato/Jogos/jogo",
    equipas,
    revision, checksum, fapChecksum, posjogo, posjogoChecksum,
    updatedAt: new Date().toISOString(),
    deviceId: ctx.driveConfig.localDeviceId,
    lastWriter: currentWriter(revision),
    current: view.current,
    atletas,
    fap: fapCompleto,
    fastModeDefault: !!ctx.store.fastModeDefault, focusModeEnabled: !!ctx.store.focusModeEnabled,
    goalZoneEnabled: !!ctx.store.goalZoneEnabled,
    playEnabled: !!ctx.store.playEnabled, plays: ctx.store.plays||[], voiceEnabled: ctx.store.voiceEnabled===true,
    prefsUpdatedAt: ctx.store.prefsUpdatedAt||null,
    treinos: ctx.store.treinos||[], deletedTreinos: ctx.store.deletedTreinos||{},
    deletedAtletas: ctx.store.deletedAtletas||{},
    photosSenior: ctx.store.photosSenior!==false, photosYouth: !!ctx.store.photosYouth,
    dashboardTiles: Array.isArray(ctx.store.dashboardTiles)?ctx.store.dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"],
    games: payloadGames,
    deletedGames: ctx.store.deletedGames || {}
  };
  assertNoLocalCredentials(payloadObject,"espelho central");
  return JSON.stringify(payloadObject);
}
// Assinatura incremental por conteudo (nao so updatedAt/contagens):
// editar zona/jogadora/resultado/plantel/nome/video muda a assinatura e
// os derivados sao regravados. cyrb53 com duas sementes + comprimento.
function derivedKeyOf(g){
  const copy=Object.assign({},g); delete copy.derivedKey; delete copy.derivedRevision;
  const text=HandballFragments.canonicalJson(copy);
  const hash=(seed)=>{ let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;
    for(let i=0;i<text.length;i++){ const ch=text.charCodeAt(i);
      h1=Math.imul(h1^ch,2654435761); h2=Math.imul(h2^ch,1597334677); }
    h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
    h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
    return (h2>>>0).toString(16).padStart(8,"0")+(h1>>>0).toString(16).padStart(8,"0"); };
  return "v3-sem-cipa:"+text.length+":"+hash(0)+":"+hash(0x9e3779b9);
}
async function verifyUploadedText(saved,expectedText,label){
  if(!saved||!saved.id)throw new Error("Leitura de volta: "+label+" sem id devolvido pela Drive.");
  const back=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
    encodeURIComponent(saved.id)+"?alt=media",{rawText:true});
  if(String(back)!==String(expectedText))
    throw new Error("Leitura de volta de "+label+" não bate com o conteúdo gravado. Fica pendente; a base canónica não foi alterada por este derivado.");
  return true;
}

function derivedRegistry(){
  if(!ctx.driveConfig.derivedPaths||typeof ctx.driveConfig.derivedPaths!=="object")
    ctx.driveConfig.derivedPaths={};
  return ctx.driveConfig.derivedPaths;
}
function derivedEntryForGame(g){
  classifyGame(g);
  return {gameId:g.id,path:driveGamePath(g),
    oppPath:[g.season,g.escalao,g.oppName,g.competition,"Jogos"],
    season:g.season,escalao:g.escalao,oppName:g.oppName,competition:g.competition,
    updatedAt:new Date().toISOString()};
}
function samePath(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.join("/")===b.join("/");}
function queueDerivedCleanup(entry,reason){
  if(!entry||!entry.gameId||!Array.isArray(entry.path))return false;
  const cleanups=Array.isArray(ctx.driveConfig.pendingDerivedCleanups)
    ?ctx.driveConfig.pendingDerivedCleanups:[];
  const key=entry.gameId+"|"+entry.path.join("/")+"|"+(entry.oppPath||[]).join("/");
  if(cleanups.some(x=>x.key===key))return false;
  cleanups.push({...entry,key,reason:reason||"caminho-antigo",
    queuedAt:new Date().toISOString()});
  ctx.driveConfig.pendingDerivedCleanups=cleanups.slice(-200);
  return true;
}
function recordDerivedPath(g){
  const entry=derivedEntryForGame(g);
  const old=derivedRegistry()[g.id];
  if(old&&(!samePath(old.path,entry.path)||!samePath(old.oppPath,entry.oppPath)))
    queueDerivedCleanup(old,"jogo-mudou-de-caminho");
  derivedRegistry()[g.id]=entry;
  saveDriveConfig();
  return entry;
}
async function findDriveFolderPath(parts){
  let parentId=ctx.driveConfig.folderId;
  if(!parentId)return null;
  for(const name of parts||[]){
    const folder=await findDriveChild(name,parentId,"application/vnd.google-apps.folder");
    if(!folder)return null;
    parentId=folder.id;
  }
  return parentId;
}
async function trashDerivedFile(folderId,name){
  const file=await findDriveFile(name,folderId);
  if(!file)return false;
  await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.id),
    {method:"PATCH",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({trashed:true})});
  return true;
}
async function processDerivedCleanups(generation){
  const cleanups=[...(ctx.driveConfig.pendingDerivedCleanups||[])];
  if(!cleanups.length)return {done:0,failed:[]};
  const aliveGames=syncGames().filter(g=>!g.teste);
  const alivePaths=new Set(aliveGames.map(g=>driveGamePath(g).join("/")));
  const doneKeys=new Set(),failed=[];
  for(const cleanup of cleanups){
    try{
      if(!derivedCanRun()||Number(ctx.driveConfig.configGeneration||0)!==generation)
        throw new Error("Configuração/papel/credenciais mudaram durante limpeza de derivados.");
      if(!alivePaths.has((cleanup.path||[]).join("/"))){
        const folderId=await findDriveFolderPath(cleanup.path);
        if(folderId){
          await trashDerivedFile(folderId,"eventos.csv");
          await trashDerivedFile(folderId,"jogo.json");
          const tombstone={schema:"handball_muse_derivado_apagado",version:1,
            gameId:cleanup.gameId,reason:cleanup.reason||"caminho-antigo",
            caminhoAntigo:"handballmuse/"+(cleanup.path||[]).join("/"),
            nota:"Derivado antigo retirado para o lixo recuperável. O registo canónico vive nos fragmentos/manifesto e no espelho central.",
            updatedAt:new Date().toISOString()};
          assertNoLocalCredentials(tombstone,"derivado_apagado.json");
          const text=JSON.stringify(tombstone);
          const saved=await uploadDriveFile("derivado_apagado.json",text,
            "application/json",undefined,folderId);
          await verifyUploadedText(saved,text,"derivado_apagado.json");
        }
      }
      const oppFolderId=await findDriveFolderPath(cleanup.oppPath);
      if(oppFolderId){
        const pointer={equipa:cleanup.oppName,
          nota:"Índice de apontadores. O registo canónico vive nos fragmentos/manifesto e no espelho central.",
          jogos:aliveGames.filter(x=>x.oppName===cleanup.oppName&&
            x.escalao===cleanup.escalao&&x.season===cleanup.season&&
            x.competition===cleanup.competition)
            .map(x=>({id:x.id,data:x.date,jornada:x.jornada,
              caminhoCanonico:"handballmuse/"+driveGamePath(x).join("/")}))};
        assertNoLocalCredentials(pointer,"indice_jogos.json limpeza derivado");
        const text=JSON.stringify(pointer);
        const saved=await uploadDriveFile("indice_jogos.json",text,
          "application/json",undefined,oppFolderId);
        await verifyUploadedText(saved,text,"indice_jogos.json limpeza derivado");
      }
      doneKeys.add(cleanup.key);
      if(!aliveGames.some(g=>g.id===cleanup.gameId))
        delete derivedRegistry()[cleanup.gameId];
    }catch(e){failed.push(e);}
  }
  ctx.driveConfig.pendingDerivedCleanups=
    (ctx.driveConfig.pendingDerivedCleanups||[]).filter(x=>!doneKeys.has(x.key));
  saveDriveConfig();
  return {done:doneKeys.size,failed};
}
function queueDerivedGames(revision){
  // Derivados sao escrita de jogos: so no Ao vivo. No Mac a fila antiga
  // fica registada mas nunca corre nem e apagada em silencio.
  if(deviceRole()!=="live")return 0;
  // Medida 5: derivados fora do caminho critico. Fila persistida por jogo;
  // fechar a app nao perde o trabalho, a proxima abertura/sync retoma.
  const derivedGames=syncGames().filter(g=>!g.teste);
  const alive=new Set(derivedGames.map(g=>g.id));
  const registry=derivedRegistry();
  let cleanupsQueued=0;
  Object.values(registry).forEach(entry=>{
    const game=derivedGames.find(g=>g.id===entry.gameId);
    if(!game){ if(queueDerivedCleanup(entry,"jogo-apagado-ou-teste"))cleanupsQueued++; return; }
    const current=derivedEntryForGame(game);
    if(!samePath(entry.path,current.path)||!samePath(entry.oppPath,current.oppPath))
      if(queueDerivedCleanup(entry,"jogo-mudou-de-caminho"))cleanupsQueued++;
  });
  const changed=derivedGames.filter(g=>{ classifyGame(g);
    const old=registry[g.id],current=derivedEntryForGame(g);
    return g.derivedKey!==derivedKeyOf(g)||
      !!(old&&(!samePath(old.path,current.path)||!samePath(old.oppPath,current.oppPath))); });
  const keys=new Set((ctx.driveConfig.pendingDerivedKeys||[]).filter(k=>alive.has(k)));
  changed.forEach(g=>keys.add(g.id));
  ctx.driveConfig.pendingDerivedKeys=[...keys];
  ctx.driveConfig.pendingDerivedRevision=revision||ctx.driveConfig.lastRevision||null;
  saveDriveConfig();
  scheduleDerivedGames();
  return changed.length+cleanupsQueued;
}
function derivedCanRun(){
  return !!(!ctx._readOnlyInspection&&ctx.driveConfig&&ctx.driveConfig.folderChosen&&ctx.driveConfig.folderId&&
    ctx.driveConfig.clientId&&ctx.driveConfig.apiKey&&
    deviceRole()==="live"&&firstConnectionConfirmed()&&
    ctx.driveToken&&ctx.driveTokenClientId===ctx.driveConfig.clientId&&
    Date.now()<ctx.driveTokenExpiry-60000);
}
function scheduleDerivedGames(){
  if(ctx._derivedTimer||ctx._derivedPromise) return;
  if(!(ctx.driveConfig.pendingDerivedKeys||[]).length&&
     !(ctx.driveConfig.pendingDerivedCleanups||[]).length) return;
  const run=()=>{ ctx._derivedTimer=null; flushDerivedGames().catch(()=>{}); };
  if(typeof requestIdleCallback==="function") ctx._derivedTimer=requestIdleCallback(run,{timeout:4000});
  else ctx._derivedTimer=setTimeout(run,0);
}
// Retomar derivados ao reabrir: so com token valido (nunca abrir popup
// OAuth sozinho); sem token, a fila fica e retoma apos ligar/sincronizar.
function resumeDerivedGames(){
  if(!((ctx.driveConfig&&ctx.driveConfig.pendingDerivedKeys||[]).length||
       (ctx.driveConfig&&ctx.driveConfig.pendingDerivedCleanups||[]).length)) return false;
  if(!derivedCanRun()) return false;
  scheduleDerivedGames(); return true;
}
async function flushDerivedGames(){
  if(ctx._derivedPromise) return ctx._derivedPromise;
  const keys=[...(ctx.driveConfig.pendingDerivedKeys||[])];
  const cleanupCount=(ctx.driveConfig.pendingDerivedCleanups||[]).length;
  if(!keys.length&&!cleanupCount) return 0;
  if(!derivedCanRun()){
    if(document.getElementById("driveStatus"))
      driveStatus(deviceRole()==="postgame"
        ? "Derivados pendentes ("+(keys.length+cleanupCount)+"): no Mac (Pós-jogo) não se gravam derivados de jogos; retomam no iPad (Ao vivo)."
        : "Derivados pendentes ("+(keys.length+cleanupCount)+"): retomam quando a conta Google estiver ligada nesta sessão.");
    return 0;
  }
  ctx._derivedPromise=(async()=>{
    const revision=ctx.driveConfig.pendingDerivedRevision;
    const generation=Number(ctx.driveConfig.configGeneration||0);
    const games=syncGames().filter(g=>!g.teste&&keys.includes(g.id));
    const done=new Set(), errors=[];
    // Falha num jogo nao perde o progresso dos outros: pendentes ficam
    // so os que falharam (ou mudaram durante a gravacao).
    await HandballFragments.mapLimit(games,2,async g=>{
      try{
        if(!derivedCanRun()||Number(ctx.driveConfig.configGeneration||0)!==generation)
          throw new Error("Configuração/papel/credenciais mudaram durante derivados; fila parada.");
        classifyGame(g);
        const keyAtStart=derivedKeyOf(g);
        const folderId=await ensureDrivePath(driveGamePath(g));
        const csv=csvContent(g),json=jsonContent(g);
        assertNoLocalCredentialsInText(csv,"eventos.csv derivado");
        assertNoLocalCredentialsInText(json,"jogo.json derivado");
        const savedCsv=await uploadDriveFile("eventos.csv",csv,"text/csv",undefined,folderId);
        await verifyUploadedText(savedCsv,csv,"eventos.csv derivado");
        const savedJson=await uploadDriveFile("jogo.json",json,"application/json",undefined,folderId);
        await verifyUploadedText(savedJson,json,"jogo.json derivado");
        if(derivedKeyOf(g)===keyAtStart){
          g.derivedKey=keyAtStart; g.derivedRevision=revision; done.add(g.id);
        } // mudou durante a gravacao: fica pendente para regravar
      }catch(e){ errors.push(e); }
    });
    const doneGames=games.filter(g=>done.has(g.id));
    const oppKeys=[...new Map(doneGames.map(g=>[g.season+"|"+g.escalao+"|"+g.oppName+"|"+g.competition,g])).values()];
    await HandballFragments.mapLimit(oppKeys,2,async g=>{
      try{
        const oppFolderId=await ensureDrivePath([g.season,g.escalao,g.oppName,g.competition,"Jogos"]);
        const pointer={equipa:g.oppName,nota:"Índice de apontadores. O registo canónico vive nos fragmentos/manifesto e no espelho central.",
          jogos:syncGames().filter(x=>!x.teste&&x.oppName===g.oppName&&x.escalao===g.escalao&&x.season===g.season&&x.competition===g.competition)
            .map(x=>({id:x.id,data:x.date,jornada:x.jornada,
              caminhoCanonico:"handballmuse/"+driveGamePath(x).join("/")}))};
        assertNoLocalCredentials(pointer,"indice_jogos.json derivado");
      const pointerText=JSON.stringify(pointer);
      const savedPointer=await uploadDriveFile("indice_jogos.json",pointerText,"application/json",undefined,oppFolderId);
      await verifyUploadedText(savedPointer,pointerText,"indice_jogos.json derivado");
      }catch(e){
        errors.push(e);
        doneGames.filter(x=>x.season===g.season&&x.escalao===g.escalao&&x.oppName===g.oppName&&x.competition===g.competition)
          .forEach(x=>done.delete(x.id));
      }
    });
    games.filter(g=>done.has(g.id)).forEach(g=>recordDerivedPath(g));
    const cleanupResult=await processDerivedCleanups(generation);
    cleanupResult.failed.forEach(e=>errors.push(e));
    const alive=new Set(syncGames().filter(g=>!g.teste).map(g=>g.id));
    ctx.driveConfig.pendingDerivedKeys=(ctx.driveConfig.pendingDerivedKeys||[])
      .filter(k=>alive.has(k)&&!done.has(k));
    saveDriveConfig();
    ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
    if(errors.length) throw errors[0];
    return done.size+cleanupResult.done;
  })();
  let flushOk=false;
  try{ const n=await ctx._derivedPromise; flushOk=true; return n; }
  catch(e){
    if(document.getElementById("driveStatus"))
      driveStatus("Sincronização concluída; derivados em segundo plano pendentes ("+(e.message||e)+"). Retomam na próxima abertura/sincronização.");
    throw e;
  } finally{ ctx._derivedPromise=null;
    // So reagendar apos sucesso (jogo editado durante a gravacao); em
    // erro persistente nao entrar em loop de retries.
    if(flushOk&&((ctx.driveConfig.pendingDerivedKeys||[]).length||
       (ctx.driveConfig.pendingDerivedCleanups||[]).length)&&derivedCanRun())
      scheduleDerivedGames(); }
}
async function writeDerivedGames(revision){ queueDerivedGames(revision); return flushDerivedGames(); }
function shellSyncBlock(){
  // Bloqueio só no caso perigoso: primeira sincronização deste aparelho,
  // sem nenhum jogo real e só com cascas vazias por terminar. Um jogo
  // preparado vazio num aparelho já sincronizado/com jogos reais não bloqueia.
  if(ctx.driveConfig.lastSync || realGames().length) return [];
  return emptyUnfinishedGames().filter(g=>g.id!==ctx.store.activeGameId);
}

// ---- Fase 3: Drive fragmentada/delta (opt-in, central continua espelho) ----
// Leitura por caminho sem criar pastas: ler nunca escreve na Drive.
async function findDrivePathFile(parts,opts){
  // Medida 4: IDs reutilizados; fragmento imutavel por checksum nao precisa
  // de nova pesquisa de pastas em cada sincronizacao. Na escrita
  // (opts.validate) o ID em cache e revalidado: ficheiro apagado nao pode
  // fazer o manifesto apontar para o vazio.
  const cacheKey="path/"+parts.join("/");
  ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
  if(ctx.driveConfig.fileIds[cacheKey]){
    const cachedId=ctx.driveConfig.fileIds[cacheKey];
    if(!(opts&&opts.validate)) return {id:cachedId,name:parts[parts.length-1]};
    const meta=await driveFileMetadata(cachedId);
    if(meta&&!meta.trashed) return {id:cachedId,name:parts[parts.length-1]};
    delete ctx.driveConfig.fileIds[cacheKey]; saveDriveConfig();
  }
  let parentId = ctx.driveConfig.folderId; if(!parentId) return null;
  const walked=[];
  for(let i=0;i<parts.length-1;i++){
    walked.push(parts[i]);
    const cached = ctx.driveConfig.folderIds[walked.join("/")];
    const folder = cached ? {id:cached}
      : await findDriveChild(parts[i],parentId,"application/vnd.google-apps.folder");
    if(!folder) return null;
    parentId = folder.id;
  }
  const found=(await findDriveFile(parts[parts.length-1],parentId)) || null;
  if(found){ ctx.driveConfig.fileIds[cacheKey]=found.id; saveDriveConfig(); }
  return found;
}
function fapCalendarCount(fap){
  return fap&&fap.escaloes?Object.values(fap.escaloes)
    .reduce((n,e)=>n+((e&&e.calendario)||[]).length,0):0;
}
async function databaseCoreChecksum(db){
  const core={revision:db.revision,current:db.current,atletas:db.atletas||{},
    games:db.games,deletedGames:db.deletedGames||{}};
  if(db.treinos!==undefined||db.deletedTreinos!==undefined){
    core.treinos=db.treinos||[];core.deletedTreinos=db.deletedTreinos||{};}
  if(db.deletedAtletas!==undefined)core.deletedAtletas=db.deletedAtletas||{};
  if(Number(db.checksumVersion)>=2){core.fap=db.fap||null;core.fapChecksum=db.fapChecksum||null;core.equipas=db.equipas||[];}
  return sha256Hex(JSON.stringify(core));
}
function recordSyncDiagnostic(remote,error){
  ctx.driveConfig.lastSyncAttempt=new Date().toLocaleString("pt-PT");
  if(remote){
    ctx.driveConfig.lastRemoteRevision=Number(remote.revision)||null;
    ctx.driveConfig.lastRemoteCalendarCount=fapCalendarCount(remote.fap);
  }
  ctx.driveConfig.lastSyncError=error?String(error.message||error):null;
  saveDriveConfig();
}
function localFapNeedsRemote(remoteRevision){
  if(fapCalendarCount(ctx.store.fap)===0)return true;
  const known=Math.max(Number(ctx.driveConfig.lastRevision)||0,
    Number(ctx.driveConfig.lastFragmentRevision)||0);
  return Number(remoteRevision)>known;
}
function rerenderAfterFapAdoption(){
  if(typeof ctx.weekendCacheWrite==="function"&&fapCalendarCount(ctx.store.fap)>0){
    try{ctx.weekendCacheWrite(ctx.store.fap);}catch(e){}
  }
  const tab=ctx.currentTab;
  try{
    if(tab==="inicio"&&typeof ctx.renderCreateTab==="function"){
      if(typeof ctx.redrawPreserving==="function")ctx.redrawPreserving("inicio",ctx.renderCreateTab);
      else ctx.renderCreateTab();
    }else if(tab==="equipas"&&typeof ctx.renderTeamsTab==="function"){
      if(typeof ctx.redrawPreserving==="function")ctx.redrawPreserving("equipas",ctx.renderTeamsTab);
      else ctx.renderTeamsTab();
    }
  }catch(e){}
}
async function resolveRemoteFap(remote,databaseFolderId,opts){
  if(remote.fap && remote.fap.ref && !remote.fap.escaloes){
    const fapFile=await findDriveFile(DRIVE_FAP_NAME,databaseFolderId);
    if(!fapFile){
      if(!(ctx.store.fap && ctx.store.fap.escaloes))
        throw new Error("Integridade: base referencia FAP separado mas o ficheiro falta na Drive. Nada foi sobrescrito.");
    }else if(opts&&opts.lazy&&!localFapNeedsRemote(remote.revision)){
      // Medida 3: calendario/plantel local compacto primeiro; bloco FAP
      // completo entra em segundo plano depois da sincronizacao.
      remote._fapSeparateFile=fapFile; remote.fap=ctx.store.fap||remote.fap;
    }else{
      const fapDoc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fapFile.id)+"?alt=media");
      if(!fapDoc || !fapDoc.fap || !fapDoc.fap.escaloes)
        throw new Error("Integridade: ficheiro FAP separado inválido. Nada foi sobrescrito.");
      const calc=await HandballFragments.contentChecksum(fapDoc.fap).catch(()=>null);
      const declared=fapDoc.checksum||remote.fap.checksum||(fapFile.appProperties||{}).hmFapChecksum;
      if(declared && calc && declared!==calc){
        // Escritor externo pode deixar wrapper/metadados da revisao anterior
        // com conteudo novo valido. Calendario presente + revisao do doc
        // nao inferior a base: adoptar e reparar checksum na proxima escrita,
        // em vez de prender o aparelho sem calendario.
        if(fapCalendarCount(fapDoc.fap)>0&&(Number(fapDoc.revision)||0)>=(Number(remote.revision)||0)){
          remote._fapChecksumRepaired=true;
        }else throw new Error("Integridade: checksum FAP não bate. Sincronização parada, nada foi sobrescrito.");
      }
      if(declared&&!calc)
        throw new Error("Integridade: sem SHA-256 para verificar o FAP separado. Sincronização parada, nada foi sobrescrito.");
      remote.fap=fapDoc.fap; remote.fapChecksum=calc;
    }
  }
  return remote;
}
// Cache local de fragmentos por checksum (conteudo imutavel): segunda
// leitura nao volta a descarregar o que nao mudou. Limite ~1,5 MB,
// despejo dos mais antigos; checksum continua verificado na montagem.
const FRAG_CACHE_KEY="muse_andebol_fragment_cache_v1";
const FRAG_CACHE_MAX_CHARS=1500000;
const FRAG_CACHE_MAX_ENTRIES=60;
let fragCacheQuotaWarned=false;
function fragCacheWarn(){
  if(fragCacheQuotaWarned) return; fragCacheQuotaWarned=true;
  const msg="Cache local de fragmentos cheia (quota do browser): a sincronização continua sem cache local, só mais lenta. Nada foi apagado dos dados.";
  if(document.getElementById("driveStatus"))driveStatus(msg);
  mostrarMensagem(msg);
}
function fragCacheRead(){
  try{ const raw=localStorage.getItem(FRAG_CACHE_KEY);
    const parsed=raw?JSON.parse(raw):{};
    return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};
  }catch(e){ try{localStorage.removeItem(FRAG_CACHE_KEY);}catch(e2){} return {}; }
}
function fragCacheGet(checksum){ const c=fragCacheRead(); return c[checksum]||null; }
function fragCachePut(checksum,frag){
  try{
    const c=fragCacheRead();
    delete c[checksum]; // refrescar posicao (eviccao dos mais antigos)
    c[checksum]=frag;
    let txt=JSON.stringify(c);
    // Fragmento unico maior que o limite nao entra: enchia a quota e
    // expulsava tudo o resto (incl. copias de emergencia do browser).
    if(txt.length>FRAG_CACHE_MAX_CHARS&&Object.keys(c).length===1){
      fragCacheWarn(); return;
    }
    while((txt.length>FRAG_CACHE_MAX_CHARS||Object.keys(c).length>FRAG_CACHE_MAX_ENTRIES)
        &&Object.keys(c).length>1){
      delete c[Object.keys(c)[0]]; txt=JSON.stringify(c);
    }
    try{ localStorage.setItem(FRAG_CACHE_KEY,txt); }
    catch(e){
      // Quota: despejar metade e tentar uma vez; depois desistir da
      // cache com aviso, nunca falhar a sincronizacao por causa dela.
      const keys=Object.keys(c);
      keys.slice(0,Math.ceil(keys.length/2)).forEach(k=>delete c[k]);
      try{ localStorage.setItem(FRAG_CACHE_KEY,JSON.stringify(c)); }
      catch(e2){ try{localStorage.removeItem(FRAG_CACHE_KEY);}catch(e3){}
        fragCacheWarn(); }
    }
  }catch(e){ fragCacheWarn(); }
}
function fragCacheEvict(checksum){ try{const c=fragCacheRead();delete c[checksum];localStorage.setItem(FRAG_CACHE_KEY,JSON.stringify(c));}catch(e){} }
// Le manifesto+fragmentos se existirem e forem validos. Devolve remote null
// (com manifesto, para diff) se a central for mais nova. Lanca erro com
// .manifestFile/.manifest se o manifesto existir mas nao validar: quem
// chama cai para a central antiga, ou recusa se nao houver central.
async function readFragmentedRemote(databaseFolderId,existingCentral,prefetched){
  const manifestFile=(prefetched&&prefetched[HandballFragments.MANIFEST_NAME]) ||
    await findDriveFile(HandballFragments.MANIFEST_NAME,databaseFolderId);
  if(!manifestFile) return {remote:null,manifest:null,manifestFile:null,source:null};
  let manifest=null;
  try{
    manifest=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(manifestFile.id)+"?alt=media");
    await HandballFragments.validateManifest(manifest);
    const hint=existingCentral && existingCentral.appProperties
      ? Number(existingCentral.appProperties.hmRevision) : NaN;
    if(existingCentral && Number.isFinite(hint) && manifest.revision < hint)
      return {remote:null,manifest,manifestFile,source:"central-mais-nova"};
    const byKey={}; let cacheHits=0; const reuseKinds=[];
    await HandballFragments.mapLimit(manifest.fragments,4,async entry=>{
      const cached=fragCacheGet(entry.checksum);
      if(entry.kind==="fap" && !cached && !localFapNeedsRemote(manifest.revision)){ reuseKinds.push("fap"); return; }
      if(cached && cached.checksum===entry.checksum && cached.key===entry.key){ byKey[entry.key]=cached; cacheHits++; return; }
      const file=await findDrivePathFile(entry.path);
      if(!file){ const err=new Error("Fragmento em falta na Drive: "+entry.key+" ("+entry.path.join("/")+")");
        err.fragmentKey=entry.key; throw err; }
      try{ byKey[entry.key]=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.id)+"?alt=media"); }
      catch(e){ // ID em cache stale: pesquisar uma vez e repetir
        delete ctx.driveConfig.fileIds["path/"+entry.path.join("/")]; saveDriveConfig();
        const retry=await findDrivePathFile(entry.path);
        if(!retry) throw e;
        byKey[entry.key]=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(retry.id)+"?alt=media");
      }
      fragCachePut(entry.checksum,byKey[entry.key]);
    });
    let assembled;
    try{ assembled=await HandballFragments.assembleFragments(manifest,byKey,{reuseKinds}); }
    catch(e){
      const bad=manifest.fragments.find(en=>String(e.message||"").includes(en.key));
      if(bad){ e.fragmentKey=bad.key; fragCacheEvict(bad.checksum); }
      throw e;
    }
    await verifyDatabaseChecksum(assembled,"base montada dos fragmentos");
    if(existingCentral && !Number.isFinite(hint)){
      // Central antiga sem appProperties: comparar revisoes descarregando-a
      // uma vez. Depois desta sincronizacao a central passa a trazer a
      // revisao nos metadados e deixa de ser descarregada neste caminho.
      const central=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existingCentral.id)+"?alt=media");
      await verifyDatabaseChecksum(central,"base lida da Drive");
      if((Number(central.revision)||0) > manifest.revision){
        await resolveRemoteFap(central,databaseFolderId,{lazy:true});
        return {remote:central,manifest,manifestFile,source:"central"};
      }
    }
    assembled._fragmentCacheHits=cacheHits;
    return {remote:assembled,manifest,manifestFile,source:"fragmentos",cacheHits};
  }catch(e){ e.manifestFile=manifestFile; e.manifest=manifest; throw e; }
}
// Escreve so fragmentos alterados (ficheiros imutaveis por checksum; um ja
// presente de tentativa interrompida e reutilizado), manifesto por ultimo.
// Nunca apaga nem sobrescreve fragmento antigo. Em falha, o erro leva
// .pendingFragments para a fila persistida; o manifesto antigo fica valido.
async function planFragmentedDrive(revision,previousManifest,repairKeys,reuseEntries){
  ctx.store.games.forEach(classifyGame);
  const built=await HandballFragments.buildFragments(syncStoreView(),revision,
    {gamePathParts:driveGamePath,reuseEntries:reuseEntries||{}});
  const diff=HandballFragments.diffFragments(built.fragments,previousManifest);
  const repair=new Set(repairKeys||[]);
  const toWrite=[...diff.changed];
  // Inalterados: manifesto imutavel manda, sem pesquisar existencia um a um.
  // So reparacao explicita volta a entrar na escrita.
  diff.unchanged.forEach(f=>{ if(repair.has(f.key)&&!f.reused) toWrite.push(f); });
  return {built,diff,toWrite,repair};
}
async function writeFragmentedDrive(revision,previousManifest,manifestFile,databaseFolderId,repairKeys,plan,assertBeforeManifest){
  let built,diff,toWrite,repair;
  // Defesa em profundidade: mesmo com plano errado, o Mac nunca grava
  // fragmento fora de posjogo/meta.
  if(deviceRole()==="postgame"&&plan&&plan.toWrite&&
     plan.toWrite.some(f=>!HandballPostgameSync.POSTGAME_WRITABLE_KINDS.includes(f.kind)))
    throw new Error("Âmbito de escrita do Mac: plano fragmentado com fragmentos proibidos ("+
      plan.toWrite.filter(f=>!HandballPostgameSync.POSTGAME_WRITABLE_KINDS.includes(f.kind))
        .map(f=>f.key).join(", ")+"). Nada foi gravado.");
  try{
    const planned=plan||await planFragmentedDrive(revision,previousManifest,repairKeys);
    built=planned.built; diff=planned.diff; toWrite=planned.toWrite; repair=planned.repair;
  }catch(e){ e.pendingFragments=HandballFragments.pendingEntries(null,revision,e); throw e; }
  const remaining=new Set(toWrite);
  try{
    const folders={};
    await HandballFragments.mapLimit([...new Set(toWrite.map(f=>f.path.slice(0,-1).join("/")))],3,async k=>{
      folders[k]=await ensureDrivePath(k.split("/"));
    });
    toWrite.forEach(f=>{assertNoLocalCredentials(f.data,"fragmento "+f.key);assertNoLocalCredentialsInText(f.content,"fragmento "+f.key);});
    await HandballFragments.mapLimit(toWrite,3,async f=>{
      const already=await findDrivePathFile(f.path,{validate:true});
      if(!already){
        const up=await uploadDriveFile(f.fileName,f.content,"application/json",null,folders[f.path.slice(0,-1).join("/")]);
        ctx.driveConfig.fileIds["path/"+f.path.join("/")]=up.id;
      }else if(repair.has(f.key)){
        await uploadDriveFile(f.fileName,f.content,"application/json",already,folders[f.path.slice(0,-1).join("/")]);
      }
      fragCachePut(f.checksum,JSON.parse(f.content));
      remaining.delete(f);
    });
    saveDriveConfig();
    // Relê fragmentos alterados ANTES de publicar manifesto novo.
    await HandballFragments.mapLimit(toWrite,3,async f=>{
      const file=await findDrivePathFile(f.path,{validate:true});
      if(!file)throw new Error("Leitura de volta: fragmento "+f.key+" não encontrado na Drive.");
      const back=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
        encodeURIComponent(file.id)+"?alt=media");
      const calc=await HandballFragments.fragmentChecksum(back.kind,back.key,back.data);
      if(calc!==f.checksum||back.checksum!==f.checksum)
        throw new Error("Leitura de volta: checksum não bate no fragmento "+f.key+". Manifesto antigo continua válido.");
    });
    // Reutilizados têm de existir: manifesto nunca aponta para o vazio.
    const reused=built.fragments.filter(f=>f.reused||!toWrite.includes(f));
    await HandballFragments.mapLimit(reused,3,async f=>{
      const file=await findDrivePathFile(f.path,{validate:true});
      if(!file)throw new Error("Fragmento reutilizado em falta na Drive: "+f.key+". Manifesto novo não publicado; sincroniza para reparar.");
    });
    const manifest=await HandballFragments.buildManifest(built.fragments,revision,previousManifest,
      new Date().toISOString(),currentWriter(revision));
    assertNoLocalCredentials(manifest,"manifesto");
    // Prioridade 3: reler identidade canonica imediatamente antes de
    // publicar o manifesto. Fragmentos imutaveis ja gravados nao sao
    // referenciados se outro aparelho ganhou a corrida entretanto.
    if(typeof assertBeforeManifest==="function")await assertBeforeManifest();
    const savedManifest=await uploadDriveFile(HandballFragments.MANIFEST_NAME,JSON.stringify(manifest),
      "application/json",manifestFile||null,databaseFolderId,
      {appProperties:{hmRevision:String(revision)}});
    // Leitura de volta: manifesto relido e validado (checksum inclui
    // escritor), fragmentos alterados relidos e checksum conferido.
    const manifestBack=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
      encodeURIComponent(savedManifest.id)+"?alt=media");
    await HandballFragments.validateManifest(manifestBack);
    if(Number(manifestBack.revision)!==Number(revision)||
       manifestBack.checksum!==manifest.checksum||
       !manifestBack.lastWriter||manifestBack.lastWriter.deviceId!==ctx.driveConfig.localDeviceId)
      throw new Error("Leitura de volta do manifesto não bate (revisão/checksum/escritor). Não declarar sincronizado; inspecciona a base em só leitura.");
    return {changed:toWrite.length,unchanged:built.fragments.length-toWrite.length,
      removed:diff.removed.length,manifest:manifestBack,manifestFile:savedManifest,readBack:true};
  }catch(e){
    const pending=remaining.size ? [...remaining]
      : [{key:"manifesto",path:["00 - Base de Dados",HandballFragments.MANIFEST_NAME],checksum:null}];
    e.pendingFragments=HandballFragments.pendingEntries(pending,revision,e);
    throw e;
  }
}
// Etapa 2 (correccao prioridade 1): restringir o plano do Mac em TODOS
// os casos. So escreve posjogo/meta; os outros fragmentos reutilizam as
// entradas do manifesto. Sem manifesto alinhado com a base lida (sem
// manifesto, central mais nova ou fragmento proibido sem entrada
// anterior) nao ha migracao fragmentada pelo Mac: devolve null e a
// sincronizacao grava so o espelho central com ambito forcado, ate o
// iPad migrar/reparar os fragmentos.
async function restrictPostgamePlan(plan,previousManifest,remote,repairKeys){
  if(!plan||!previousManifest||!remote||
     Number(previousManifest.revision)!==Number(remote.revision))return null;
  const writable=HandballPostgameSync.POSTGAME_WRITABLE_KINDS;
  const prevByKey=new Map(previousManifest.fragments.map(e=>[e.key,e]));
  const clone=v=>JSON.parse(JSON.stringify(v??null));
  const fragments=[];
  for(const f of plan.built.fragments){
    if(writable.includes(f.kind)){fragments.push(f);continue;}
    const prev=prevByKey.get(f.key);
    if(!prev)return null; // migracao de fragmento proibido: nao e do Mac
    fragments.push({key:f.key,kind:f.kind,path:[...prev.path],
      fileName:prev.path[prev.path.length-1],revision:prev.revision,
      checksum:prev.checksum,bytes:prev.bytes||0,data:f.data,content:null,reused:true});
  }
  prevByKey.forEach((prev,key)=>{
    if(!fragments.some(f=>f.key===key)&&!writable.includes(prev.kind))
      fragments.push({key,kind:prev.kind,path:[...prev.path],
        fileName:prev.path[prev.path.length-1],revision:prev.revision,
        checksum:prev.checksum,bytes:prev.bytes||0,data:{},content:null,reused:true});
  });
  // Meta reconstruido: campos proibidos da Drive + preferencias locais.
  // Editar equipas/tombstones/minhaEquipa no Mac nunca entra no fragmento.
  const metaIndex=fragments.findIndex(f=>f.kind==="meta");
  if(metaIndex>=0){
    const localMeta=fragments[metaIndex].data||{};
    const data={current:null,
      minhaEquipa:remote.minhaEquipa||"",
      equipas:clone(remote.equipas||[]),
      deletedGames:clone(remote.deletedGames||{}),
      deletedTreinos:clone(remote.deletedTreinos||{}),
      deletedAtletas:clone(remote.deletedAtletas||{}),
      prefs:clone(localMeta.prefs||{})};
    const checksum=await HandballFragments.fragmentChecksum("meta","meta",data);
    const prev=prevByKey.get("meta");
    if(prev&&prev.checksum===checksum){
      fragments[metaIndex]={key:"meta",kind:"meta",path:[...prev.path],
        fileName:prev.path[prev.path.length-1],revision:prev.revision,
        checksum,bytes:prev.bytes||0,data,content:null,reused:true};
    }else{
      const fileName="fragmento_meta_"+checksum+".json";
      const content=JSON.stringify({schema:HandballFragments.FRAGMENT_SCHEMA,
        version:HandballFragments.FRAGMENT_VERSION,kind:"meta",key:"meta",
        revision:plan.built.revision,checksum,data});
      fragments[metaIndex]={key:"meta",kind:"meta",
        path:["00 - Base de Dados","fragmentos",fileName],fileName,
        revision:plan.built.revision,checksum,
        bytes:new TextEncoder().encode(content).length,data,content};
    }
  }
  plan.built.fragments=fragments;
  plan.diff=HandballFragments.diffFragments(fragments,previousManifest);
  plan.toWrite=plan.diff.changed.filter(f=>writable.includes(f.kind));
  plan.diff.unchanged.forEach(f=>{
    if((repairKeys||[]).includes(f.key)&&writable.includes(f.kind)&&!f.reused)
      plan.toWrite.push(f);
  });
  return plan;
}
// Pos-jogo/preferencias locais iguais aos da Drive? Entao sincronizar no
// Mac e so adoptar o remoto: zero fragmentos, zero manifesto, zero
// central, revisao fica. Comparado ANTES da fusao.
function postgameUnchangedVsRemote(remote){
  if(!remote)return false;
  const canon=v=>HandballFragments.canonicalJson(v??null);
  const localPos=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,ctx.store.games),{
      deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  const remotePos=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(remote.posjogo,remote.games),{
      deletedGames:remote.deletedGames||{},deletedAtletas:remote.deletedAtletas||{}});
  if(canon(localPos)!==canon(remotePos))return false;
  const prefsOf=src=>({fastModeDefault:!!src.fastModeDefault,
    focusModeEnabled:!!src.focusModeEnabled,goalZoneEnabled:!!src.goalZoneEnabled,
    playEnabled:!!src.playEnabled,plays:src.plays||[],
    voiceEnabled:src.voiceEnabled===true,
    photosSenior:src.photosSenior!==false,photosYouth:!!src.photosYouth,
    dashboardTiles:Array.isArray(src.dashboardTiles)?src.dashboardTiles:
      ["base","atletas","ultimo-jogo","sincronizacao"],
    prefsUpdatedAt:src.prefsUpdatedAt||null});
  return canon(prefsOf(ctx.store))===canon(prefsOf(remote));
}
// Guarda de concorrencia: reler identidade canonica antes de gravar e
// imediatamente antes de publicar manifesto/central. Drive nao tem
// compare-and-swap, por isso a janela final e pequena mas nao zero; o
// que ela impede e o ultimo-ganha silencioso detectavel, incluindo
// mesma revisao com ficheiro/conteudo/escritor diferente.
function canonicalSnapshot(prefetched,remote,previousManifest){
  const central=prefetched&&prefetched[DRIVE_DATABASE_NAME]||null;
  const manifest=prefetched&&prefetched[HandballFragments.MANIFEST_NAME]||null;
  const fap=prefetched&&prefetched[DRIVE_FAP_NAME]||null;
  return {
    centralId:central&&central.id||null,centralModified:central&&central.modifiedTime||null,
    manifestId:manifest&&manifest.id||null,manifestModified:manifest&&manifest.modifiedTime||null,
    fapId:fap&&fap.id||null,fapModified:fap&&fap.modifiedTime||null,
    manifestChecksum:previousManifest&&previousManifest.checksum||null,
    manifestRevision:previousManifest&&Number(previousManifest.revision)||null,
    manifestWriter:previousManifest&&previousManifest.lastWriter&&
      previousManifest.lastWriter.deviceId||null,
    remoteChecksum:remote&&remote.checksum||null,
    remoteWriter:remote&&remote.lastWriter&&remote.lastWriter.deviceId||null,
    centralRevisionMeta:central&&central.appProperties?Number(central.appProperties.hmRevision)||null:null,
    manifestRevisionMeta:manifest&&manifest.appProperties?Number(manifest.appProperties.hmRevision)||null:null,
    fapRevisionMeta:fap&&fap.appProperties?Number(fap.appProperties.hmRevision)||null:null
  };
}
async function assertRemoteUnchanged(databaseFolderId,expectedRevision,ownRevision,snapshot){
  const found=await findDriveFiles(
    [DRIVE_DATABASE_NAME,HandballFragments.MANIFEST_NAME,DRIVE_FAP_NAME],databaseFolderId);
  const central=found[DRIVE_DATABASE_NAME]||null;
  const manifest=found[HandballFragments.MANIFEST_NAME]||null;
  const fap=found[DRIVE_FAP_NAME]||null;
  const revOf=f=>f&&f.appProperties?Number(f.appProperties.hmRevision):NaN;
  const seen=[revOf(central),revOf(manifest)].filter(Number.isFinite);
  const newest=seen.length?Math.max(...seen):null;
  const conflict=detail=>{
    const err=new Error("Conflito Drive detectado antes de gravar: "+detail+
      " Esta tentativa partiu da revisão "+expectedRevision+
      "; nada foi publicado nesta tentativa. Sincroniza outra vez para fundir/rever.");
    err.code="drive-concurrent-write";
    return err;
  };
  const initiallySeenRevision=snapshot?Math.max(
    Number(snapshot.manifestRevision)||0,Number(snapshot.centralRevisionMeta)||0,
    Number(snapshot.manifestRevisionMeta)||0):0;
  if(newest!==null && newest>expectedRevision && newest!==ownRevision &&
     newest!==initiallySeenRevision)
    throw conflict("outro aparelho sincronizou entretanto (revisão "+newest+" na Drive).");
  if(expectedRevision===0 && (central||manifest) && newest===null)
    throw conflict("outro aparelho criou a base entretanto.");
  if(snapshot){
    const ownManifest=ownRevision>expectedRevision&&revOf(manifest)===ownRevision;
    const checks=[
      ["central",snapshot.centralId,central&&central.id,snapshot.centralModified,central&&central.modifiedTime,false],
      ["manifesto",snapshot.manifestId,manifest&&manifest.id,snapshot.manifestModified,manifest&&manifest.modifiedTime,ownManifest],
      ["FAP separado",snapshot.fapId,fap&&fap.id,snapshot.fapModified,fap&&fap.modifiedTime,false]
    ];
    for(const [label,beforeId,nowId,beforeModified,nowModified,ownWrite] of checks){
      if(ownWrite)continue;
      if(beforeId&&nowId!==beforeId)
        throw conflict(label+" mudou de ficheiro entretanto.");
      if(!beforeId&&nowId&&expectedRevision>0&&label!=="FAP separado")
        throw conflict(label+" apareceu entretanto.");
      if(beforeModified&&nowModified&&beforeModified!==nowModified)
        throw conflict(label+" foi modificado entretanto, mesmo sem subir a revisão.");
    }
    if(snapshot.manifestChecksum&&manifest&&!ownManifest){
      const current=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
        encodeURIComponent(manifest.id)+"?alt=media");
      await HandballFragments.validateManifest(current);
      const writer=current.lastWriter&&current.lastWriter.deviceId||null;
      if(current.checksum!==snapshot.manifestChecksum||
         Number(current.revision)!==Number(snapshot.manifestRevision)||
         (snapshot.manifestWriter&&writer!==snapshot.manifestWriter))
        throw conflict("manifesto tem checksum/escritor diferente na mesma revisão "+
          snapshot.manifestRevision+".");
    }else if(snapshot.manifestChecksum&&!manifest){
      throw conflict("manifesto desapareceu entretanto.");
    }
  }
  return {staleMetadata:newest!==null&&newest<expectedRevision,metadataRevision:newest,found};
}
async function rotateBackups(backupFolderId){
  const q="'"+backupFolderId+"' in parents and trashed = false";
  const found=await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,modifiedTime)&pageSize=100");
  const plan=HandballFragments.backupRetention(found.files||[]);
  // Lixo recuperavel, nunca delete permanente; politica em 13-fragmentos.
  await HandballFragments.mapLimit(plan.trash,3,f=>driveFetch(
    "https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(f.id),
    {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})}));
  return plan;
}
async function fetchDeferredFap(reusedEntry,separateFile){
  // Medida 3: bloco FAP completo depois da sincronizacao, sem bloquear.
  // Adota o remoto localmente; nao marca pendente nem reescreve a Drive.
  try{
    let fap=null;
    if(reusedEntry){
      const file=await findDrivePathFile(reusedEntry.path);
      if(!file) return false;
      const frag=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.id)+"?alt=media");
      const calc=await HandballFragments.fragmentChecksum(frag.kind,frag.key,frag.data);
      if(calc!==reusedEntry.checksum) return false;
      fragCachePut(reusedEntry.checksum,frag);
      fap=frag.data&&frag.data.fap;
    }else if(separateFile){
      const doc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(separateFile.id)+"?alt=media");
      fap=doc&&doc.fap;
      if(fap&&fap.escaloes){
        const calc=await HandballFragments.contentChecksum(fap).catch(()=>null);
        const declared=(doc&&doc.checksum)||
          (separateFile.appProperties&&separateFile.appProperties.hmFapChecksum);
        if(declared&&calc!==declared&&fapCalendarCount(fap)===0) return false; // sem calendario, nao adoptar FAP nao verificado
      }
    }
    if(fap&&fap.escaloes){
      ctx.store.fap=HandballFragments.chooseFap(ctx.store.fap,fap);
      ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
      rerenderAfterFapAdoption();
      return true;
    }
  }catch(e){/* lazy: proxima abertura/sync tenta outra vez */}
  return false;
}
function scheduleDeferredFap(reusedEntry,separateFile){
  if(!reusedEntry&&!separateFile)return;
  const run=()=>{ ctx._deferredFapPromise=fetchDeferredFap(reusedEntry,separateFile); };
  if(typeof requestIdleCallback==="function")requestIdleCallback(run,{timeout:5000});
  else setTimeout(run,0);
}
// Resolver o FAP completo local antes de gravar espelho/backup: lazy
// (fragmento reutilizado ou ficheiro separado) e descarregado e
// verificado agora; sem resolucao, o espelho e adiado, nunca incompleto.
async function ensureLocalFapComplete(reusedFapEntry,reusedFapSeparate,existingFapFile){
  if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
  if(reusedFapEntry||reusedFapSeparate){
    await fetchDeferredFap(reusedFapEntry,reusedFapSeparate);
    if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
  }
  if(existingFapFile){
    try{
      const doc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
        encodeURIComponent(existingFapFile.id)+"?alt=media");
      if(doc&&doc.fap&&doc.fap.escaloes){
        const calc=await HandballFragments.contentChecksum(doc.fap).catch(()=>null);
        const declared=doc.checksum||
          (existingFapFile.appProperties&&existingFapFile.appProperties.hmFapChecksum);
        if(!declared||calc===declared){
          ctx.store.fap=HandballFragments.chooseFap(ctx.store.fap,doc.fap);
          if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
        }
      }
    }catch(e){/* sem resolucao: espelho adiado, nao incompleto */}
  }
  // Ausente/legacy embute como esta; so referencia lazy bloqueia.
  return !HandballFragments.fapIsRefPlaceholder(ctx.store.fap);
}
async function completeRemoteForBackup(remote,databaseFolderId){
  const copy=JSON.parse(JSON.stringify(remote));
  delete copy._reusedFragmentEntries; delete copy._fapSeparateFile;
  delete copy._fragmentCacheHits; delete copy._fapIncomplete;
  if(HandballFragments.fapIsRefPlaceholder(copy.fap)||remote._fapIncomplete){
    const reused=remote._reusedFragmentEntries&&remote._reusedFragmentEntries.fap;
    if(reused){
      const file=await findDrivePathFile(reused.path,{validate:true});
      if(!file) throw new Error("fragmento FAP em falta na Drive");
      const frag=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
        encodeURIComponent(file.id)+"?alt=media");
      const calc=await HandballFragments.fragmentChecksum(frag.kind,frag.key,frag.data);
      if(calc!==reused.checksum||!frag.data||!frag.data.fap||!frag.data.fap.escaloes)
        throw new Error("fragmento FAP nao verificavel");
      copy.fap=frag.data.fap;
    }else if(HandballFragments.fapIsRefPlaceholder(copy.fap)){
      await resolveRemoteFap(copy,databaseFolderId,{});
      if(HandballFragments.fapIsRefPlaceholder(copy.fap)&&
          ctx.store.fap&&ctx.store.fap.escaloes&&copy.fap.checksum){
        const localCalc=await HandballFragments.contentChecksum(ctx.store.fap).catch(()=>null);
        if(localCalc&&localCalc===copy.fap.checksum) copy.fap=ctx.store.fap;
      }
    }
  }
  if(remote._checksumRecovery){
    if(copy.fap&&copy.fap.escaloes)copy.fapChecksum=await HandballFragments.contentChecksum(copy.fap).catch(()=>null);
    copy.checksum=await databaseCoreChecksum(copy);
  }
  await assertCompleteDatabase(copy,"backup");
  await verifyDatabaseChecksum(copy,"backup");
  return copy;
}
async function syncDriveDatabase(manual,opts){
  opts=opts||{};
  const btn0=$("driveBtn"); if(btn0)btn0.textContent="Sincronizar Drive · a carregar dados do aparelho…";
  if(document.getElementById("driveStatus"))driveStatus("A carregar dados do aparelho antes de sincronizar…");
  try{
    if(typeof ctx.loadDeferredData==="function"){
      const loaded=await Promise.race([ctx.loadDeferredData(),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error("Dados do aparelho demoraram demasiado a carregar (IndexedDB bloqueado/lento). Nada foi apagado nem sincronizado. Fecha outras abas da app e toca Sincronizar Drive outra vez.")),9000))]);
      if(loaded===false&&ctx.idbEntityStatus&&/bloqueado|demorou|indisponivel/i.test(ctx.idbEntityStatus))
        throw new Error("Dados do aparelho nao carregaram ("+ctx.idbEntityStatus+"). Nada foi apagado nem sincronizado. Fecha outras abas da app e toca Sincronizar Drive outra vez.");
    }
  }catch(e){
    if(btn0)btn0.textContent="Sincronizar Drive";
    if(document.getElementById("driveStatus"))driveStatus(e.message||String(e));
    const saved=document.getElementById("savedAt"); if(saved)saved.textContent="⚠ sincronização parada: dados locais não carregaram";
    throw e;
  }
  const cascas=shellSyncBlock();
  if(cascas.length){
    const msg="Sincronização parada: tens "+cascas.length+" jogo(s) vazio(s) por terminar neste aparelho (0 eventos).\n\n"+
      "Nesta primeira sincronização sem jogos reais, estas cascas podiam entrar na base central.\n"+
      "Vai a Jogos e carrega Apagar jogo vazio em cada uma. Depois sincroniza.";
    if(manual)mostrarMensagem(msg);
    if(typeof ctx.driveStatus==="function"&&document.getElementById("driveStatus"))driveStatus(msg.replace(/\n+/g," "));
    return null;
  }
  readDriveConfigFromInputs();
  // Etapa 1: papel + primeira ligacao so-leitura antes de qualquer escrita
  // (nem criar pastas). Aparelho ja sincronizado antes desta versao esta
  // confirmado; aparelho novo inspecciona e confirma primeiro.
  if(!deviceRole()||!firstConnectionConfirmed()){
    const msg=!deviceRole()
      ? "Papel deste aparelho por escolher. No primeiro acesso escolhe Ao vivo (iPad) ou Pós-jogo (Mac) e carrega Ligar e sincronizar. Nada foi gravado."
      : "Primeira ligação deste aparelho em só leitura. Carrega Ligar e sincronizar: a app inspecciona, mostra jogos/eventos/revisão e só confirma automaticamente sem risco. Nada foi gravado.";
    if(manual){ setTab("definicoes"); $("driveDetails").open=true; renderDrive(); mostrarMensagem(msg); }
    driveStatus(msg);
    return null;
  }
  if(ctx.driveConfig.database === false) throw new Error("A sincronização automática está desligada. Activa Drive como base de dados.");
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    return null;
  }
  if(ctx.driveSyncPromise) return ctx.driveSyncPromise;
  let syncRemoteSeen=null;
  ctx.driveSyncPromise = (async () => {
    const syncStart=Date.now();
    const phases={}; let phaseStart=syncStart;
    const mark=name=>{ const now=Date.now(); phases[name]=now-phaseStart; phaseStart=now; };
    ctx._syncStats={requests:0,bytesUp:0,bytesDown:0};
    const progress=(pct,label)=>{
      const elapsed=(Date.now()-syncStart)/1000;
      const eta=pct>0&&pct<100?Math.max(1,Math.round(elapsed/pct*(100-pct))):0;
      const txt=`Sincronizar Drive · ${pct}%`+(eta?` · ~${eta}s`:"");
      const btn=$("driveBtn"); if(btn)btn.textContent=txt;
      driveStatus(`A sincronizar ${pct}%`+(eta?` · tempo estimado ~${eta}s`:"")+` · ${label}`);
    };
    const today=new Date().toISOString().slice(0,10);
    progress(5,"a preparar");
    // Leitura primeiro, sem criar pastas: base vazia/paralela tem de ser
    // detectada antes de qualquer escrita na Drive.
    const databaseFolderFound=await findDriveChild("00 - Base de Dados",
      ctx.driveConfig.folderId,"application/vnd.google-apps.folder");
    let databaseFolderId=databaseFolderFound?databaseFolderFound.id:null;
    // Medida 4: metadados central+manifesto+FAP num so pedido em lote.
    const prefetched=databaseFolderId?await findDriveFiles(
      [DRIVE_DATABASE_NAME,HandballFragments.MANIFEST_NAME,DRIVE_FAP_NAME],databaseFolderId):{};
    let existing=prefetched[DRIVE_DATABASE_NAME]||null;
    const existingFapFile=prefetched[DRIVE_FAP_NAME]||null;
    let revision=1, previousManifest=null, manifestFile=null, fragmentNote="", remote=null, manifestValid=false;
    let reusedFapEntry=null, reusedFapSeparate=null;
    try{
      progress(25,"a ler manifesto/fragmentos");
      const fragRead=databaseFolderId
        ? await readFragmentedRemote(databaseFolderId,existing,prefetched)
        : {remote:null,manifest:null,manifestFile:null,source:null};
      previousManifest=fragRead.manifest; manifestFile=fragRead.manifestFile;
      manifestValid=!!previousManifest;
      remote=fragRead.remote;
      if(remote&&remote._reusedFragmentEntries&&remote._reusedFragmentEntries.fap){
        reusedFapEntry=remote._reusedFragmentEntries.fap;
        fragmentNote+=" FAP completo lazy: entrada reutilizada, bloco entra em segundo plano.";
      }
      if(remote&&remote._fapSeparateFile)reusedFapSeparate=remote._fapSeparateFile;
      if(fragRead.source==="fragmentos")
        fragmentNote+=" Base lida dos fragmentos (manifesto revisão "+previousManifest.revision+").";
    }catch(e){
      previousManifest=e.manifest||null; manifestFile=e.manifestFile||null; manifestValid=false;
      if(!existing)
        throw new Error("Manifesto/fragmentos inválidos ("+(e.message||e)+") e sem base central para cair. Sincronização parada, nada foi sobrescrito.");
      fragmentNote=" ⚠ Manifesto/fragmentos inválidos ("+(e.message||e)+"); usada a base central antiga.";
      if(e.fragmentKey){
        const repair=new Set(ctx.driveConfig.fragmentRepairKeys||[]);
        repair.add(e.fragmentKey);
        ctx.driveConfig.fragmentRepairKeys=[...repair];
        ctx.driveConfig.pendingFragments=HandballFragments.pendingEntries(
          [{key:e.fragmentKey,path:[],checksum:null}],(previousManifest||{}).revision||0,e);
        saveDriveConfig();
      }
    }
    if(!remote && existing){
      progress(30,"a ler a base da Drive");
      remote = await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existing.id)+"?alt=media");
      try{ await verifyDatabaseChecksum(remote,"base lida da Drive"); }
      catch(e){
        // Recuperacao: manifesto valido da mesma revisao ou mais antiga +
        // central estruturalmente valida com calendario FAP. Escritor
        // externo que bumpou revisao sem recalcular checksum nao pode
        // prender a sync nem esconder o fim de semana; fundir com o local
        // (pendentes preservados) e reescrever reparado na revisao seguinte.
        const recoverable=previousManifest&&Number(remote.revision)>=Number(previousManifest.revision)&&
          Array.isArray(remote.games)&&remote.games.length>0;
        if(!recoverable)throw e;
        validateDatabaseObject(remote,"base lida da Drive (recuperacao)");
        remote._checksumRecovery=String(e.message||e);
        fragmentNote+=" ⚠ Checksum da base central nao batia ("+(e.message||e)+
          "); manifesto valido rev"+previousManifest.revision+" e estrutura/calendario verificados, fusao de recuperacao e reescrita reparada nesta sincronizacao.";
      }
      await resolveRemoteFap(remote,databaseFolderId,{lazy:true});
      if(remote._fapSeparateFile)reusedFapSeparate=remote._fapSeparateFile;
    }
    syncRemoteSeen=remote;
    if(remote&&previousManifest&&Number(remote.revision)===Number(previousManifest.revision))
      remote.manifestChecksum=previousManifest.checksum;
    const canonicalSeen=canonicalSnapshot(prefetched,remote,previousManifest);
    if(!manifestValid){canonicalSeen.manifestChecksum=null;canonicalSeen.manifestWriter=null;}
    // Seguranca antes de fundir/gravar/criar pastas: papel, primeira
    // ligacao ligada a inspeccao, base vazia/paralela, revisao a regredir,
    // base mais pequena, apagamentos que encolhem e conflito visivel.
    const safety=assertSyncSafety(remote,manual);
    const roleAssessment=await assertRoleWriteScope(remote,previousManifest,reusedFapEntry);
    if(roleAssessment)(roleAssessment.warnings||[]).forEach(w=>{fragmentNote+=" ⚠ "+w;});
    const postgameUnchanged=deviceRole()==="postgame"&&remote
      ? postgameUnchangedVsRemote(remote) : false;
    safety.warnings.forEach(w=>{ fragmentNote+=" ⚠ "+w; });
    if(safety.conflict&&!safety.conflict.localPending)
      fragmentNote+=" Conflito visível resolvido por adopção: "+HandballDeviceSafety.writerText(safety.conflict.writer)+".";
    if(!databaseFolderId){
      // So depois da avaliacao (confirmacao forte incluida) se cria a
      // estrutura de uma base nova legitima.
      databaseFolderId=await ensureDrivePath(["00 - Base de Dados"]);
      fragmentNote+=" Estrutura da base criada após confirmação forte.";
    }
    if((reusedFapEntry||reusedFapSeparate)&&localFapNeedsRemote(remote&&remote.revision)){
      progress(35,"a descarregar calendário FAP");
      const adopted=await fetchDeferredFap(reusedFapEntry,reusedFapSeparate);
      if(!adopted||fapCalendarCount(ctx.store.fap)===0)
        throw new Error("Calendário FAP não foi adoptado da Drive; sincronização parada antes de gravar, nada foi sobrescrito. Tenta outra vez com ligação.");
      fragmentNote+=" Calendário FAP descarregado e adoptado nesta sincronização ("+
        fapCalendarCount(ctx.store.fap)+" jogo(s)).";
    }
    mark("leitura");
    const expectedRevision=remote?(Number(remote.revision)||0):0;
    if(remote){
      try{ const db=await ctx.idbOpen(); if(db)db.transaction("kv","readwrite").objectStore("kv")
        .put(JSON.stringify({savedAt:new Date().toISOString(),store:ctx.store}),"backup_local"); }catch(e){}
      // Backup completo antes de gravar: diario/manual/recuperacao e
      // SEMPRE forcado na primeira escrita deste aparelho, em conflito,
      // revisao a regredir/base mais pequena ou apagamentos que encolhem.
      // Backup forcado que falhe para a sincronizacao antes da fusao.
      const forceBackup=!!(opts.forceBackup||safety.firstConnection||safety.conflict||
        safety.strongConfirmed||(safety.shrink&&(safety.shrink.games||safety.shrink.events)));
      if(HandballFragments.backupDue(ctx.driveConfig,today,forceBackup)){
        try{
          // Backup so completo: FAP resolvido e checksums verificados.
          const complete=await completeRemoteForBackup(remote,databaseFolderId);
          assertNoLocalCredentials(complete,"backup completo");
          const backupFolderId=await ensureDrivePath(["00 - Base de Dados","Backups"]);
          const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
          const savedBackup=await uploadDriveFile("handball_muse_base_dados_"+stamp+"_rev"+(Number(remote.revision)||0)+".json",
            JSON.stringify(complete),"application/json",null,backupFolderId);
          // Leitura de volta do backup: revisao/checksum/contagens.
          const backupBack=await driveFetch("https://www.googleapis.com/drive/v3/files/"+
            encodeURIComponent(savedBackup.id)+"?alt=media");
          await verifyDatabaseChecksum(backupBack,"backup relido da Drive");
          const bb=HandballDeviceSafety.databaseSummary(backupBack);
          if(!summaryReadBackMatches(backupBack,complete))
            throw new Error("leitura de volta do backup não bate em revisão/checksums/contagens completas");
          ctx.driveConfig.lastBackupDate=today;
          ctx.driveConfig.lastBackupRevision=Number(remote.revision)||0;
          saveDriveConfig();
          fragmentNote+=" Backup completo da revisão "+(Number(remote.revision)||0)+
            " gravado e relido ("+bb.realGames+" jogo(s), "+bb.realEvents+" eventos).";
          try{ const rot=await rotateBackups(backupFolderId);
            if(rot.trash.length) fragmentNote+=" Backups: "+rot.trash.length+" antigo(s) para o lixo recuperável (retenção 14 recentes + 1/mês).";
          }catch(e){ fragmentNote+=" ⚠ Rotação de backups falhou ("+(e.message||e)+"); nenhum backup foi apagado."; }
        }catch(e){
          if(forceBackup)
            throw new Error("Backup completo obrigatório antes de gravar falhou ("+(e.message||e)+
              "). Sincronização parada antes da fusão; nada foi sobrescrito.");
          fragmentNote+=" ⚠ Backup completo adiado ("+(e.message||e)+"); nenhum backup incompleto foi gravado e a data nao foi marcada.";
        }
      }
      progress(60,"a fundir dados"); mergeDriveDatabase(remote);
      enforcePostgameScope(remote);
      const postMergeShrink=assertPostMergeNoUnexpectedShrink(remote,safety,manual);
      if(postMergeShrink&&postMergeShrink.strongConfirmed)
        fragmentNote+=" ⚠ Encolhimento pós-fusão confirmado manualmente ("+
          postMergeShrink.items.map(x=>x.key+" -"+x.unexpected).join(", ")+").";
      recordSyncDiagnostic(remote,null);
      // Calendario adoptado fica persistido/cache Hoje mesmo se a escrita
      // seguinte falhar: nunca voltar a 0 por falha posterior a fusao.
      rerenderAfterFapAdoption();
      // Manifesto pode estar a frente do espelho diario: proxima revisao
      // tem de passar os dois, nunca reutilizar numero ja usado.
      revision=Math.max(Number(remote.revision)||0,
        (previousManifest&&Number(previousManifest.revision))||0)+1;
    }
    mark("fusao");
    const snapshotCounter=ctx.localChangeCounter;
    const fragmented=ctx.driveConfig.fragmented===true;
    const repairKeys=ctx.driveConfig.fragmentRepairKeys||[];
    let plan=null;
    if(fragmented){
      progress(70,"a calcular delta");
      try{
        plan=await planFragmentedDrive(revision,previousManifest,repairKeys,
          reusedFapEntry?{fap:reusedFapEntry}:{});
      }catch(e){
        // Sem SHA/plano, espelho central de recuperacao continua a mandar.
        fragmentNote+=" ⚠ Delta indisponível ("+(e.message||e)+"); base central gravada como recuperação.";
        ctx.driveConfig.pendingFragments=HandballFragments.pendingEntries(null,revision,e);
        saveDriveConfig();
      }
    }
    // Etapa 2: no Mac, o plano fragmentado so escreve posjogo/meta em
    // todos os casos. Sem manifesto alinhado nao ha migracao pelo Mac:
    // plan=null e so o espelho central com ambito forcado grava pos-jogo.
    let postgameMigrationBlocked=false;
    if(plan&&deviceRole()==="postgame"){
      const restricted=await restrictPostgamePlan(plan,previousManifest,remote,repairKeys);
      if(restricted)plan=restricted;
      else{ plan=null; postgameMigrationBlocked=true;
        fragmentNote+=" ⚠ Migração fragmentada não é feita no Mac: sem manifesto alinhado com a base lida, só o espelho central com âmbito pós-jogo é gravado; fragmentos migram/reparam no iPad (Ao vivo)."; }
    }
    const mirrorDue=HandballFragments.centralMirrorDue(ctx.driveConfig,today,opts.forceCentralMirror);
    // Medida 1: sem delta, sem reparacao e sem espelho devido, nao reescrever
    // manifesto nem central. Revisao fica; segunda sync e leitura+fusao so.
    const checksumRecovery=!!(remote&&remote._checksumRecovery);
    const metaRev=f=>f&&f.appProperties?Number(f.appProperties.hmRevision):NaN;
    // Espelho central diario pode ficar atras do manifesto: isso nao e
    // metadado stale. Stale e o manifesto com appProperties atras do
    // conteudo lido (escritor externo sem actualizar hmRevision).
    const staleRemoteMetadata=
      previousManifest&&Number(previousManifest.revision)===expectedRevision&&
      Number.isFinite(metaRev(prefetched[HandballFragments.MANIFEST_NAME]))&&
      metaRev(prefetched[HandballFragments.MANIFEST_NAME])<expectedRevision;
    const repairWritableKeys=deviceRole()==="postgame"
      ? repairKeys.filter(k=>k==="posjogo"||k==="meta") : repairKeys;
    const noDelta=!!(!checksumRecovery&&!staleRemoteMetadata&&
      !repairWritableKeys.length&&
      ((fragmented&&previousManifest&&plan&&!plan.toWrite.length&&
        !plan.diff.removed.length)||
       // Mac sem nada pos-jogo/preferencias para devolver: adoptar o
       // remoto sem reescrever fragmentos, manifesto nem central,
       // mesmo sem manifesto alinhado ou com fragmentada desligada.
       (deviceRole()==="postgame"&&remote&&postgameUnchanged&&
        (!plan||!plan.toWrite.length))));
    let saved=manifestFile||existing||null, publishedManifestChecksum=null;
    if(noDelta&&!opts.forceCentralMirror){
      await assertRemoteUnchanged(databaseFolderId,expectedRevision,
        (previousManifest&&previousManifest.revision)||expectedRevision,canonicalSeen);
      revision=expectedRevision;
      fragmentNote+=" Fragmentada: 0 fragmento(s) gravado(s), "+
        (plan?plan.built.fragments.length:0)+
        " reutilizado(s), sem alterações — manifesto não reescrito (revisão "+revision+").";
      if(mirrorDue&&!(deviceRole()==="postgame"&&postgameUnchanged)){
        if(await ensureLocalFapComplete(reusedFapEntry,reusedFapSeparate,existingFapFile)){
          const payload=await driveDatabasePayload(revision);
          const parsed=JSON.parse(payload);
          await assertCompleteDatabase(parsed,"espelho central");
          await verifyDatabaseChecksum(parsed,"base preparada para gravar");
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,revision,canonicalSeen);
          saved=await uploadDriveFile(DRIVE_DATABASE_NAME,payload,"application/json",existing||null,databaseFolderId,
            {appProperties:{hmRevision:String(revision)}});
          ctx.driveConfig.databaseFileId=saved.id;
          await verifyCentralReadBack(saved,revision,payload);
          ctx.driveConfig.lastCentralMirrorDate=today;
          fragmentNote+=" Espelho central diário completo gravado e relido na mesma revisão.";
        }else{
          fragmentNote+=" ⚠ Espelho central adiado: FAP por resolver; nenhum espelho incompleto foi gravado.";
        }
      }else fragmentNote+=" Espelho central não reescrito.";
      mark("escrita");
    }else{
      progress(75,"a preparar gravação");
      await assertRemoteUnchanged(databaseFolderId,expectedRevision,
        (previousManifest&&previousManifest.revision)||expectedRevision,canonicalSeen);
      mark("concorrencia");
      // FAP separado: so se o fragmento FAP mudou e nao foi reutilizado lazy.
      ctx.store._fapSeparateSaved=!!reusedFapEntry;
      ctx.store._fapChecksum=null;
      const fapChanged=deviceRole()!=="postgame"&&(!plan||plan.toWrite.some(f=>f.kind==="fap"));
      if(!reusedFapEntry&&fapChanged&&ctx.store.fap&&ctx.store.fap.escaloes){
        const fapChecksum=await HandballFragments.contentChecksum(ctx.store.fap).catch(()=>null);
        ctx.store._fapChecksum=fapChecksum;
        const existingChecksum=existingFapFile&&existingFapFile.appProperties?existingFapFile.appProperties.hmFapChecksum:null;
        if(!fapChecksum){
          fragmentNote+=" ⚠ FAP separado não gravado: sem SHA-256 para o verificar.";
        }else if(existingFapFile&&existingChecksum===fapChecksum){
          fragmentNote+=" FAP separado inalterado (checksum igual), não reescrito.";
        }else{
          const fapDoc={schema:"handball_muse_fap",version:1,revision,checksum:fapChecksum,
            updatedAt:new Date().toISOString(),fap:ctx.store.fap};
          assertNoLocalCredentials(fapDoc,"ficheiro FAP separado");
          const fapText=JSON.stringify(fapDoc);
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,expectedRevision,canonicalSeen);
          const savedFap=await uploadDriveFile(DRIVE_FAP_NAME,fapText,
            "application/json",existingFapFile||null,databaseFolderId,
            {appProperties:{hmFapChecksum:fapChecksum,hmRevision:String(revision)}});
          await verifyUploadedText(savedFap,fapText,"ficheiro FAP separado");
          canonicalSeen.fapId=savedFap.id;
          const fapMeta=await driveFileMetadata(savedFap.id).catch(()=>null);
          if(fapMeta)canonicalSeen.fapModified=fapMeta.modifiedTime||canonicalSeen.fapModified;
          fragmentNote+=" FAP separado gravado e relido com checksum.";
        }
        ctx.store._fapSeparateSaved=true;
      }else if(reusedFapEntry){
        fragmentNote+=" FAP separado não reescrito (lazy).";
      }
      mark("fap");
      let fragmentedOk=false;
      if(fragmented&&plan){
        progress(80,"a gravar fragmentos alterados");
        try{
          const fw=await writeFragmentedDrive(revision,previousManifest,manifestFile,databaseFolderId,repairKeys,plan,
            ()=>assertRemoteUnchanged(databaseFolderId,expectedRevision,expectedRevision,canonicalSeen));
          fragmentedOk=true;
          publishedManifestChecksum=fw.manifest&&fw.manifest.checksum||null;
          if(fw.manifestFile&&fw.manifestFile.id){
            canonicalSeen.manifestId=fw.manifestFile.id;
            canonicalSeen.manifestChecksum=publishedManifestChecksum;
            canonicalSeen.manifestRevision=revision;
            canonicalSeen.manifestWriter=ctx.driveConfig.localDeviceId;
            const manifestMeta=await driveFileMetadata(fw.manifestFile.id).catch(()=>null);
            if(manifestMeta)canonicalSeen.manifestModified=
              manifestMeta.modifiedTime||canonicalSeen.manifestModified;
          }
          ctx.driveConfig.pendingFragments=[];
          // Reparacao de fragmento proibido nao e apagada pelo Mac:
          // fica pendente para o iPad reparar.
          ctx.driveConfig.fragmentRepairKeys=deviceRole()==="postgame"
            ? repairKeys.filter(k=>k!=="posjogo"&&k!=="meta") : [];
          ctx.driveConfig.lastFragmentRevision=revision;
          saveDriveConfig();
          fragmentNote+=" Fragmentada: "+fw.changed+" fragmento(s) gravado(s) e relido(s) com checksum, "+
            fw.unchanged+" reutilizado(s), manifesto na revisão "+revision+".";
          saved=manifestFile||saved;
        }catch(e){
          if(e&&(e.code==="drive-concurrent-write"||e.code==="drive-duplicate"))throw e;
          ctx.driveConfig.pendingFragments=e.pendingFragments||
            HandballFragments.pendingEntries(null,revision,e);
          saveDriveConfig();
          fragmentNote+=" ⚠ Fragmentada falhou ("+(e.message||e)+"); "+
            ctx.driveConfig.pendingFragments.length+" pendente(s) registado(s). "+
            "O manifesto antigo continua válido e a base central é gravada a seguir como recuperação.";
        }
      }
      mark("fragmentos");
      // Medida 2: espelho central diario/manual, sem fragmentada, ou
      // recuperacao se a fragmentada falhar. Flag reversivel nas Definicoes.
      const writeMirror=!fragmented||mirrorDue||!fragmentedOk||checksumRecovery||staleRemoteMetadata;
      if(writeMirror){
        const fapComplete=await ensureLocalFapComplete(reusedFapEntry,reusedFapSeparate,existingFapFile);
        if(!fapComplete&&fragmentedOk){
          fragmentNote+=" ⚠ Espelho central adiado: FAP por resolver; nenhum espelho incompleto foi gravado (fragmentos/manifesto são a cópia válida).";
        }else if(!fapComplete){
          throw new Error("Integridade: FAP por resolver e sem fragmentos válidos; base central não gravada incompleta. Nada foi sobrescrito na central; sincroniza outra vez para resolver o FAP.");
        }else{
          const payload=await driveDatabasePayload(revision);
          const parsed=JSON.parse(payload);
          await assertCompleteDatabase(parsed,"espelho central");
          await verifyDatabaseChecksum(parsed,"base preparada para gravar");
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,
            fragmentedOk?revision:expectedRevision,canonicalSeen);
          saved=await uploadDriveFile(DRIVE_DATABASE_NAME,payload,"application/json",existing||null,databaseFolderId,
            {appProperties:{hmRevision:String(revision)}});
          ctx.driveConfig.databaseFileId=saved.id;
          await verifyCentralReadBack(saved,revision,payload);
          ctx.driveConfig.lastCentralMirrorDate=today;
          fragmentNote+=" Espelho central completo gravado e relido (revisão "+revision+").";
        }
      }else{
        fragmentNote+=" Espelho central adiado (diário/manual; última cópia "+
          (ctx.driveConfig.lastCentralMirrorDate||"por registar")+").";
      }
      mark("espelho");
    }
    ctx.driveConfig.lastRevision=revision;
    {
      const finalSummary=finalDatabaseSummary(revision,null,
        publishedManifestChecksum||
        ((previousManifest&&revision===expectedRevision)?previousManifest.checksum:null));
      const finalWriter=noDelta&&safety.summary&&safety.summary.lastWriter
        ? safety.summary.lastWriter : currentWriter(revision);
      recordKnownBase(finalSummary,finalWriter);
      if(plan&&plan.built){
        ctx.driveConfig.knownFragmentChecksums={revision,appVersion:ctx.APP_VERSION,
          fragmentVersion:HandballFragments.FRAGMENT_VERSION,
          checksums:Object.fromEntries(plan.built.fragments.map(f=>[f.key,f.checksum]))};
      }else{
        // Sem plano fragmentado valido (desligada, migracao bloqueada no
        // Mac ou delta indisponivel) nao fica baseline velha a fingir.
        ctx.driveConfig.knownFragmentChecksums=null;
      }
      ctx.driveConfig.lastConflict=null;
      if(ctx.driveConfig.firstConnection&&ctx.driveConfig.firstConnection.status==="confirmed")
        ctx.driveConfig.firstConnection.syncedRevision=revision;
      fragmentNote+=" "+HandballDeviceSafety.writerText(finalWriter)+".";
    }
    // Medida 5: derivados em segundo plano, fora do tempo critico.
    const derivedQueued=deviceRole()==="postgame"?0:queueDerivedGames(revision);
    if(derivedQueued)fragmentNote+=" "+derivedQueued+" derivado(s) em segundo plano.";
    progress(100,"concluído");
    ctx.driveConfig.lastSync=new Date().toLocaleString("pt-PT");
    recordSyncDiagnostic(remote,null);
    if(ctx.localChangeCounter===snapshotCounter)ctx.store.pendingDriveSync=false;
    phases.total=Date.now()-syncStart;
    const timings=HandballFragments.formatSyncTimings(phases,ctx._syncStats);
    ctx.driveConfig.lastSyncTimings=timings;
    fragmentNote+=" Tempos: "+timings+".";
    ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
    saveDriveConfig(); renderDrive();
    rerenderAfterFapAdoption();
    driveStatus("Base de dados sincronizada. "+timings+".");
    if(fapCalendarCount(ctx.store.fap)===0&&(reusedFapEntry||reusedFapSeparate))
      scheduleDeferredFap(reusedFapEntry,reusedFapSeparate);
    if(manual)mostrarMensagem("Base de dados sincronizada com a Drive:\n"+
      syncGames().length+" jogo(s) na base de dados."+fragmentNote);
    return saved;
  })();
  try { return await ctx.driveSyncPromise; }
  catch(e){
    recordSyncDiagnostic(syncRemoteSeen,e);
    rerenderAfterFapAdoption();
    throw e;
  }
  finally { ctx.driveSyncPromise=null; ctx._syncStats=null;
    const btn=$("driveBtn"); if(btn)btn.textContent="Sincronizar Drive"; }
}
function scheduleDriveSync(){
  if(!ctx.driveConfig || ctx.driveConfig.database === false || !ctx.driveConfig.folderChosen) return;
  if(ctx._readOnlyInspection||!deviceRole()||!firstConnectionConfirmed()) return; // so-leitura: nunca automatica
  if(isLiveLocked() && ctx.game && ctx.game.clockStart) return;
  if(!ctx.driveConfig.lastSync){
    if(document.getElementById("driveStatus"))
      driveStatus("Primeira sincronização aguarda Ligar e sincronizar no primeiro acesso.");
    return;
  }
  if(!ctx.driveToken || Date.now() >= ctx.driveTokenExpiry - 60000 || !navigator.onLine){
    if(typeof ctx.renderDrive === "function" && document.getElementById("driveStatus")) renderDrive();
    return;
  }
  clearTimeout(ctx.driveSyncTimer);
  ctx.driveSyncTimer = setTimeout(() => {
    syncDriveDatabase(false).catch(e => driveStatus("Sincronização pendente: "+(e.message || e)));
  }, 3000);
}
window.addEventListener("online", ()=>{ scheduleDriveSync(); resumeDerivedGames(); });
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "hidden" && ctx.store.pendingDriveSync) scheduleDriveSync();
  if(document.visibilityState === "visible") resumeDerivedGames();
});
// Derivados pendentes de sessao anterior: retomar ao reabrir se ja houver
// token valido; sem token ficam na fila ate ligar/sincronizar.
resumeDerivedGames();
async function uploadGameToDrive(){
  readDriveConfigFromInputs();
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    driveStatus("Pasta escolhida. Carrega outra vez para guardar este jogo na estrutura.");
    return;
  }
  const synced=await syncDriveDatabase(false);
  if(deviceRole()==="postgame"){
    // Botao manual nao contorna o ambito: no Mac sincroniza metadados
    // pos-jogo e nao grava jogo.json/eventos.csv/indice.
    mostrarMensagem("Base sincronizada. No Mac (Pós-jogo) só se devolvem metadados de vídeo/cortes; jogo.json, eventos.csv e índice gravam-se no iPad (Ao vivo).");
    return;
  }
  if(!synced){
    mostrarMensagem(shellSyncBlock().length
      ? "Não guardado na Drive: apaga primeiro os jogos vazios por terminar em Jogos (Apagar jogo vazio)."
      : "Não guardado na Drive: sincronização não confirmada (papel, primeira ligação ou segurança). Nada foi gravado; inspecciona/confirma a base e sincroniza primeiro.");
    return;
  }
  if(ctx.game.teste){
    mostrarMensagem("Jogo TESTE não gera derivados na Drive.");
    return;
  }
  const path = driveGamePath(ctx.game);
  driveStatus("A guardar o jogo em handballmuse/"+path.join("/")+"…");
  const folderId = await ensureDrivePath(path);
  const csvText=csvContent(),jsonText=jsonContent();
  assertNoLocalCredentialsInText(csvText,"eventos.csv manual");
  assertNoLocalCredentialsInText(jsonText,"jogo.json manual");
  const csv = await uploadDriveFile("eventos.csv", csvText, "text/csv", undefined, folderId);
  await verifyUploadedText(csv,csvText,"eventos.csv manual");
  const json = await uploadDriveFile("jogo.json", jsonText, "application/json", undefined, folderId);
  await verifyUploadedText(json,jsonText,"jogo.json manual");
  const oppPath=[ctx.game.season,ctx.game.escalao,ctx.game.oppName,ctx.game.competition,"Jogos"];
  const oppFolderId=await ensureDrivePath(oppPath);
  const pointer={equipa:ctx.game.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
    jogos:ctx.store.games.filter(g=>!g.teste&&g.oppName===ctx.game.oppName&&g.escalao===ctx.game.escalao&&g.season===ctx.game.season&&g.competition===ctx.game.competition).map(g=>({id:g.id,data:g.date,jornada:g.jornada,
      caminhoCanonico:"handballmuse/"+driveGamePath(g).join("/")}))};
  assertNoLocalCredentials(pointer,"indice_jogos.json manual");
  const pointerText=JSON.stringify(pointer);
  const savedPointer=await uploadDriveFile("indice_jogos.json",pointerText,"application/json",undefined,oppFolderId);
  await verifyUploadedText(savedPointer,pointerText,"indice_jogos.json manual");
  recordDerivedPath(ctx.game);
  if((ctx.driveConfig.pendingDerivedCleanups||[]).length)scheduleDerivedGames();
  ctx.driveConfig.lastUpload = new Date().toLocaleString("pt-PT");
  saveDriveConfig(); renderDrive();
  ctx.game.driveSavedAt = new Date().toISOString(); save();
  mostrarMensagem("Base de dados sincronizada.\n\nJogo guardado em:\nhandballmuse/"+path.join("/")+"\n\n"+csv.name+"\n"+json.name);
}
const driveAction = fn => async () => {
  try { await fn(); }
  catch(e){
    $("driveDetails").open = true;
    const msg=translateDriveError(e);
    driveStatus(msg); mostrarMensagem(msg);
  }
};
const clearCred=(field,label)=>{ if(!ctx.driveConfig[field]){mostrarMensagem(label+" ja nao esta configurado neste aparelho.");return;}
  if(!confirm("Apagar "+label+" guardado neste aparelho?\n\nA sincronizacao Drive deixa de funcionar ate colares um valor novo. Jogos e dados nao sao apagados."))return;
  if(!confirm("Confirmar outra vez: apagar "+label+" deste aparelho?"))return;
  ctx.driveConfig[field]="";
  if(typeof ctx.invalidateDriveTrust==="function")ctx.invalidateDriveTrust("credencial-apagada");
  saveDriveConfig(); renderDrive(); mostrarMensagem(label+" apagado deste aparelho. Confiança Drive invalidada: nova inspecção obrigatória."); };
const clearClientBtn=$("driveClearClientIdBtn"); if(clearClientBtn)clearClientBtn.onclick=()=>clearCred("clientId","o Client ID");
const clearKeyBtn=$("driveClearApiKeyBtn"); if(clearKeyBtn)clearKeyBtn.onclick=()=>clearCred("apiKey","a API key");

// Etapa 1: papel, inspeccao, confirmacao e Nvidia.
const roleSaveBtn=$("deviceRoleSaveBtn");
if(roleSaveBtn)roleSaveBtn.onclick=()=>{
  const role=HandballDeviceSafety.normalizeDeviceRole($("deviceRoleSelect").value);
  if(!role){mostrarMensagem("Escolhe o papel deste aparelho: Ao vivo (iPad) ou Pós-jogo (Mac).");return;}
  if(role==="postgame"&&ctx.store.activeGameId&&ctx.game&&!ctx.game.finished){
    mostrarMensagem("Há um jogo ao vivo por terminar neste aparelho. Termina-o primeiro; o modo Pós-jogo (Mac) não regista ao vivo.");return;}
  const roleChanged=role!==ctx.driveConfig.deviceRole;
  if(roleChanged&&typeof ctx.invalidateDriveTrust==="function")
    ctx.invalidateDriveTrust("papel-mudou");
  ctx.driveConfig.deviceRole=role;
  ctx.driveConfig.deviceName=String($("deviceNameInput").value||"").trim().slice(0,60);
  saveDriveConfig(); renderDrive();
  mostrarMensagem("Papel guardado só neste aparelho: "+HandballDeviceSafety.roleLabel(role)+
    (ctx.driveConfig.deviceName?" · "+ctx.driveConfig.deviceName:"")+
    (firstConnectionConfirmed()?".":". Primeira ligação continua em só leitura: inspecciona e confirma a base da Drive antes de sincronizar."));
};
const inspectBtn=$("driveInspectBtn");
if(inspectBtn)inspectBtn.onclick=driveAction(async()=>{
  const r=await inspectDriveBaseReadOnly();
  mostrarMensagem("Inspecção só leitura concluída. Nada foi gravado na Drive.\n\n"+
    (r.remote?HandballDeviceSafety.summaryText(r.summary):"Base não encontrada nesta pasta.")+"\n"+
    HandballDeviceSafety.writerText(r.summary.lastWriter)+
    (r.assessment.blockers.length?"\n\n⛔ "+r.assessment.blockers.join("\n\n"):"")+
    (r.assessment.strongConfirmations.length?"\n\n⚠ "+r.assessment.strongConfirmations.join("\n\n"):""));
});
const confirmBaseBtn=$("driveConfirmBaseBtn");
if(confirmBaseBtn)confirmBaseBtn.onclick=driveAction(confirmInspectedBase);
const nvidiaKeyStatus=text=>{const el=$("nvidiaApiKeyStatus");if(el)el.textContent=text;};
const nvidiaCopyCommandBtn=$("nvidiaCopyCommandBtn");
if(nvidiaCopyCommandBtn)nvidiaCopyCommandBtn.onclick=async()=>{
  const commandEl=$("nvidiaHelperCommand");
  const command=commandEl?commandEl.textContent.trim():"";
  try{
    if(!navigator.clipboard||!command)throw new Error("sem clipboard");
    await navigator.clipboard.writeText(command);
    nvidiaKeyStatus("Comando copiado. Abre o Terminal, cola e prime Enter.");
    mostrarMensagem("Comando copiado. Abre o Terminal, cola e prime Enter.");
  }catch(error){
    if(commandEl){
      const range=document.createRange();range.selectNodeContents(commandEl);
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    }
    nvidiaKeyStatus("Nao foi possivel copiar automaticamente; o comando ficou seleccionado para copiares.");
    mostrarMensagem("O comando ficou seleccionado. Copia, cola no Terminal e prime Enter.");
  }
};
const nvidiaSaveBtn=$("nvidiaSaveBtn");
if(nvidiaSaveBtn)nvidiaSaveBtn.onclick=()=>{
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O ajudante local Nvidia só se emparelha no Mac em Pós-jogo, nas Definições.");
    return;
  }
  const input=$("nvidiaApiKey");
  const value=input?input.value.trim().toUpperCase():"";
  if(value.length<6||value.length>24){
    nvidiaKeyStatus("Codigo incompleto. Copia o codigo do ajudante; a chave mete-se escondida no Terminal dele.");
    mostrarMensagem("Codigo incompleto. A chave Nvidia nao entra nesta pagina.");
    if(input)input.focus();
    return;
  }
  ctx.driveConfig.nvidiaLocalPair=value;
  delete ctx.driveConfig.nvidiaApiKey;
  if(input)input.value="";
  saveDriveConfig(); renderDrive();
  nvidiaKeyStatus("Codigo guardado so neste Mac. Carrega Testar via ajudante local.");
  mostrarMensagem("Ajudante local emparelhado neste Mac. A chave continua so na memoria do ajudante.");
};
const nvidiaTestBtn=$("nvidiaTestBtn");
if(nvidiaTestBtn)nvidiaTestBtn.onclick=async()=>{
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O ajudante local Nvidia só se testa no Mac em Pós-jogo, nas Definições.");
    return;
  }
  const input=$("nvidiaApiKey"),bridge=!!ctx.nvidiaBridgeMode;
  if(!bridge&&input&&input.value.trim()){
    nvidiaKeyStatus("Codigo novo por guardar. Guarda primeiro; o teste usa o codigo guardado.");
    mostrarMensagem("Guarda primeiro o codigo novo.");input.focus();return;
  }
  const pair=String(ctx.driveConfig.nvidiaLocalPair||"").trim();
  if(!pair&&!bridge){
    renderDrive();
    nvidiaKeyStatus("Sem ponte nem codigo. Corre o ajudante e abre a ponte local.");
    return;
  }
  nvidiaTestBtn.disabled=true;
  nvidiaKeyStatus("A testar chave e modelo, sem enviar frames…");
  try{
    await ensureLazy(["posjogo"]);
    const api=ctx.HandballNvidiaPoc;
    if(!api||typeof api.testNvidiaApiKey!=="function")
      throw new Error("modulo Nvidia indisponivel");
    const result=await api.testNvidiaApiKey(pair);
    renderDrive();
    nvidiaKeyStatus(result.message);
    mostrarMensagem(result.message);
  }catch(error){
    const text=bridge?"Ponte sem resposta. Mantem o Terminal em 3/3 e recarrega a ponte.":"Safari bloqueia 127.0.0.1 directo. Abre a ponte local e testa la, sem codigo.";
    renderDrive();
    nvidiaKeyStatus(text);
    mostrarMensagem(text);
  }
};
const nvidiaClearBtn=$("nvidiaClearBtn");
if(nvidiaClearBtn)nvidiaClearBtn.onclick=async()=>{
  if(!String(ctx.driveConfig.nvidiaLocalPair||"").trim()){
    renderDrive();
    nvidiaKeyStatus("Sem codigo guardado neste Mac.");
    mostrarMensagem("Sem codigo guardado neste Mac.");
    return;
  }
  if(!await confirmarNaApp("Esquecer o codigo neste Mac? O POC desliga ate emparelhar outra vez. Fecha o ajudante para apagar a chave."))return;
  delete ctx.driveConfig.nvidiaLocalPair;
  delete ctx.driveConfig.nvidiaApiKey;
  const input=$("nvidiaApiKey"); if(input)input.value="";
  const consent=$("nvidiaConsent"); if(consent)consent.checked=false;
  saveDriveConfig(); renderDrive();
  nvidiaKeyStatus("Codigo esquecido. Fecha o ajudante para apagar a chave.");
  mostrarMensagem("Codigo esquecido neste Mac.");
};
$("driveSaveConfigBtn").onclick = driveAction(async () => {
  readDriveConfigFromInputs();
  mostrarMensagem("Configuração Google guardada neste aparelho.");
});
$("driveConnectBtn").onclick = driveAction(async () => {
  await driveAccessToken(true);
  if(ctx.driveConfig.folderChosen){
    driveStatus("Conta Google ligada nesta sessão. Nada foi sincronizado ainda.");
    mostrarMensagem("Conta Google ligada. Nada foi sincronizado ainda.\n\nCarrega Sincronizar agora quando quiseres.");
  } else {
    driveStatus("Conta Google ligada nesta sessão. Agora escolhe a pasta raiz handballmuse.");
    mostrarMensagem("Conta Google ligada. Volta ao primeiro acesso e carrega Ligar e sincronizar, ou procura a pasta existente aqui.");
  }
});
$("driveDatabase").onchange = driveAction(async () => {
  readDriveConfigFromInputs();
  if(ctx.driveConfig.database && ctx.driveConfig.folderChosen)
    driveStatus("Sincronização automática activa só depois da primeira sincronização manual confirmada.");
});
const driveFragmentedBox=$("driveFragmented");
if(driveFragmentedBox) driveFragmentedBox.onchange = () => {
  ctx.driveConfig.fragmented = driveFragmentedBox.checked === true;
  ctx.driveConfig.fragmentedExplicit = true;
  saveDriveConfig(); renderDrive();
  driveStatus(ctx.driveConfig.fragmented
    ? "Fragmentada ligada. Nada foi sincronizado agora: na próxima sincronização grava fragmentos alterados + manifesto e continua a gravar a base central como espelho. Actualiza e sincroniza todos os aparelhos; nao mistures ligada e desligada."
    : "Fragmentada desligada por preferência explícita deste aparelho. A sincronização volta a ser só a base central; manifesto e fragmentos ficam na Drive, nada é apagado. Nao mistures aparelhos com a fragmentada ligada e desligada.");
};
$("driveFolderBtn").onclick = driveAction(()=>chooseDriveFolder(msg=>driveStatus(msg)));
const driveFindFolderBtn=$("driveFindFolderBtn");
if(driveFindFolderBtn)driveFindFolderBtn.onclick=driveAction(()=>findAuthorizedDriveFolder(msg=>driveStatus(msg)));
$("driveSyncBtn").onclick = driveAction(() => syncDriveDatabase(true));
const mirrorBox=$("driveCentralMirrorDaily");
if(mirrorBox) mirrorBox.onchange=()=>{
  ctx.driveConfig.centralMirrorDaily=mirrorBox.checked;
  ctx.driveConfig.centralMirrorDailyExplicit=true;
  saveDriveConfig(); renderDrive();
  mostrarMensagem(mirrorBox.checked
    ? "Espelho central só diário/manual/recuperação. Sincronização normal grava só delta + manifesto."
    : "Espelho central em cada sincronização (modo antigo, mais lento).");
};
const mirrorBtn=$("driveMirrorBtn");
if(mirrorBtn) mirrorBtn.onclick=driveAction(() => syncDriveDatabase(true,{forceCentralMirror:true,forceBackup:true}));
$("driveUploadBtn").onclick = driveAction(uploadGameToDrive);
$("driveBtn").onclick = () => {
  if(isLiveLocked()){
    mostrarMensagem("Modo Ao vivo bloqueado. A sincronização fica pendente e pode ser feita no intervalo com relógio parado ou no Fim do jogo.");
    return;
  }
  if(!ctx.driveConfig.clientId || !ctx.driveConfig.apiKey || !ctx.driveConfig.folderChosen){
    setTab("definicoes"); $("driveDetails").open = true;
    $("driveCard").scrollIntoView({behavior:"smooth", block:"start"});
    renderDrive();
    return;
  }
  driveAction(() => syncDriveDatabase(true))();
};
$("preflightBtn").onclick=()=>{ renderPreflight(); mostrarMensagem("Inventário actualizado."); };
$("localBackupBtn").onclick=()=>{
  const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
  download("handball_muse_backup_local_"+stamp+".json",localBackupContent(),"application/json");
  const fapLocal=ctx.store.fap;
  const fapCompleto=!fapLocal||!!fapLocal.escaloes||
    (!fapLocal.ref&&(Object.keys(fapLocal.equipas||{}).length>0||
      Object.keys(fapLocal.atletas||{}).length>0));
  mostrarMensagem(fapCompleto
    ? "Backup completo descarregado. Guarda-o fora do browser antes da primeira sincronização."
    : "Backup descarregado SEM o bloco FAP completo (FAP por resolver neste aparelho; o ficheiro assinala-o). Sincroniza/abre os dados FAP e volta a exportar para backup completo.");
};
$("driveTestBtn").onclick=driveAction(testDriveConnection);
$("driveDryRunBtn").onclick=driveAction(dryRunDriveSync);
$("restoreLocalBtn").onclick=driveAction(async()=>{
  let raw=null;
  try{const db=await ctx.idbOpen(); if(db)raw=await ctx.idbGet("kv","backup_local");}catch(e){}
  if(!raw)raw=localStorage.getItem("muse_andebol_backup_local");
  if(!raw) throw new Error("Ainda não há cópia local anterior a uma fusão neste aparelho.");
  const parsed=JSON.parse(raw);
  await restoreStore(parsed.store||parsed,"a cópia local anterior à fusão");
});
$("importDatabaseBtn").onclick=()=>$("importDatabaseFile").click();
$("importDatabaseFile").onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(async txt=>{
    const data=JSON.parse(txt);
    if(data.schema==="handball_muse_local_backup"){
      if(Number(data.version||1)>1)throw new Error("backup local de versão mais nova ("+data.version+"); actualiza a app primeiro");
      await restoreStore(data.store,"o backup local importado");
    }else if(data.schema==="handball_muse_database"){
      // Objecto completo: restoreStore valida e preserva posjogo,
      // preferencias, FAP, treinos e tombstones sem reconstruir parcial.
      await restoreStore(data,"a base de dados importada");
    }else throw new Error("formato desconhecido");
  }).catch(err=>mostrarMensagem("Ficheiro de base/backup recusado: "+
    (err&&err.message?err.message:"formato não reconhecido")+
    " Nada foi alterado."))
  .finally(()=>{e.target.value="";});
};
renderDrive(); renderPreflight();
$("importBtn").onclick = () => $("importFile").click();
$("importFile").onchange = e => {
  const f = e.target.files[0]; if(!f) return;
  f.text().then(txt => {
    const data = JSON.parse(txt);
    const r = mergeSessionGame(data);
    save(); render();
    mostrarMensagem(r.created
      ? "Sessão/jogo importado ("+r.code+"): "+r.total+" evento(s). Regista neste mesmo jogo; no fim exporta a sessão para devolver."
      : "Segundo registador: sessão "+r.code+" fundida sem duplicar. "+r.added+" evento(s) novo(s), "+r.total+" no total.");
  }).catch(()=>mostrarMensagem("Ficheiro JSON/sessão não reconhecido. Nada foi alterado."));
  e.target.value="";
};
export const api = registerModule("09b-drive-merge-sync.mjs", { linkAthletesToRosters, mergeDriveDatabase, validateDatabaseObject, verifyDatabaseChecksum, assertCompleteDatabase, sha256Hex, driveDatabasePayload, derivedKeyOf, writeDerivedGames, queueDerivedGames, flushDerivedGames, scheduleDerivedGames, resumeDerivedGames, fetchDeferredFap, shellSyncBlock, findDrivePathFile, resolveRemoteFap, readFragmentedRemote, planFragmentedDrive, writeFragmentedDrive, assertRemoteUnchanged, rotateBackups, syncGames, syncStoreView, syncDriveDatabase, scheduleDriveSync, uploadGameToDrive, driveAction, inspectDriveBaseReadOnly, confirmInspectedBase, assertSyncSafety, currentWriter });
export { linkAthletesToRosters, mergeDriveDatabase, validateDatabaseObject, verifyDatabaseChecksum, assertCompleteDatabase, sha256Hex, driveDatabasePayload, derivedKeyOf, writeDerivedGames, queueDerivedGames, flushDerivedGames, scheduleDerivedGames, resumeDerivedGames, fetchDeferredFap, shellSyncBlock, findDrivePathFile, resolveRemoteFap, readFragmentedRemote, planFragmentedDrive, writeFragmentedDrive, assertRemoteUnchanged, rotateBackups, syncGames, syncStoreView, syncDriveDatabase, scheduleDriveSync, uploadGameToDrive, driveAction };
