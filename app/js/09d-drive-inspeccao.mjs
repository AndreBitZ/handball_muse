// handball_muse dominio drive: 09d-drive-inspeccao.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.149.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.149.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.149.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.149.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.149.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.149.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.149.0";
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.149.0";
const $ = (...args) => callModule("$", ...args);
const CLOUD_DATABASE_NAME = ctx.CLOUD_DATABASE_NAME;
const CLOUD_OFFICIAL_NAME = ctx.CLOUD_OFFICIAL_NAME;
const chooseCloudFolder = (...args) => callModule("chooseCloudFolder", ...args);
const findAuthorizedCloudFolder = (...args) => callModule("findAuthorizedCloudFolder", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const csvContent = (...args) => callModule("csvContent", ...args);
const download = (...args) => callModule("download", ...args);
const cloudAccessToken = (...args) => callModule("cloudAccessToken", ...args);
const cloudFetch = (...args) => callModule("cloudFetch", ...args);
const cloudGamePath = (...args) => callModule("cloudGamePath", ...args);
const cloudStatus = (...args) => callModule("cloudStatus", ...args);
const dryRunCloudSync = (...args) => callModule("dryRunCloudSync", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const ensureCloudPath = (...args) => callModule("ensureCloudPath", ...args);
const findCloudChild = (...args) => callModule("findCloudChild", ...args);
const findCloudFile = (...args) => callModule("findCloudFile", ...args);
const findCloudFiles = (...args) => callModule("findCloudFiles", ...args);
const cloudFileMetadata = (...args) => callModule("cloudFileMetadata", ...args);
const isLiveLocked = (...args) => callModule("isLiveLocked", ...args);
const jsonContent = (...args) => callModule("jsonContent", ...args);
const localBackupContent = (...args) => callModule("localBackupContent", ...args);
const mergeSessionGame = (...args) => callModule("mergeSessionGame", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const readCloudConfigFromInputs = (...args) => callModule("readCloudConfigFromInputs", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const renderPreflight = (...args) => callModule("renderPreflight", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const saveCloudConfig = (...args) => callModule("saveCloudConfig", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
const testCloudConnection = (...args) => callModule("testCloudConnection", ...args);
const translateCloudError = (...args) => callModule("translateCloudError", ...args);
const uploadCloudFile = (...args) => callModule("uploadCloudFile", ...args);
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
import { isShellGame, syncGames, syncStoreView, verifyDatabaseChecksum } from "./09e-drive-merge.mjs?v=v8.149.0";
import { readFragmentedRemote } from "./09g-drive-fragmentos.mjs?v=v8.149.0";
import { HandballSmartSync } from "./46-sync-inteligente.mjs?v=v8.149.0";
// __HM_BODY__
export function currentWriter(revision){
  return HandballDeviceSafety.makeWriter({
    deviceId:ctx.driveConfig.localDeviceId, deviceName:deviceDisplayName(),
    role:deviceRole(), revision, appVersion:ctx.APP_VERSION||null});
}
export function knownBaseSummary(){
  return ctx.driveConfig.knownBaseSummary||null;
}
export function inspectionContextNow(source){
  return {role:deviceRole(),deviceId:ctx.driveConfig.localDeviceId,
    configGeneration:Number(ctx.driveConfig.configGeneration||0),
    source:source||ctx.driveConfig.pendingInspection?.source||"",
    credentialFingerprint:HandballDeviceSafety.credentialFingerprint(
      [ctx.driveConfig.clientId,ctx.driveConfig.apiKey,ctx.driveToken])};
}
export function shrinkText(shrink){
  const parts=[];
  if(shrink.games)parts.push(shrink.games+" jogo(s) ("+shrink.events+" eventos)");
  else if(shrink.deletedEvents)parts.push(shrink.deletedEvents+" evento(s)");
  if(shrink.atletas)parts.push(shrink.atletas+" atleta(s)");
  if(shrink.treinos)parts.push(shrink.treinos+" treino(s)");
  if(shrink.posjogoCortes)parts.push(shrink.posjogoCortes+" corte(s) pós-jogo");
  if(shrink.posjogoSelecoes)parts.push(shrink.posjogoSelecoes+" selecção(ões) pós-jogo");
  return parts.join(", ");
}
export function recordKnownBase(summary,writer){
  if(summary)ctx.driveConfig.knownBaseSummary=summary;
  const w=HandballDeviceSafety.sanitizeWriter(writer);
  if(w)ctx.driveConfig.lastKnownWriter=w;
  saveCloudConfig();
  if(document.getElementById("deviceSecurityStatus"))renderDeviceSecurity();
}
// Inspeccao SO LEITURA da base da Drive: nao cria pastas, nao funde, nao
// grava nada na Drive. Mostra pasta/base/jogos/eventos/revisao/escritor e
// guarda a impressao (pasta+revisao+checksum+contagens) para confirmacao.
export async function inspectCloudBaseReadOnly(){
  // Trava so-leitura: nem derivados pendentes nem sync automatica podem
  // gravar na Drive enquanto se inspecciona.
  ctx._readOnlyInspection=true;
  try{ return await inspectCloudBaseReadOnlyInner(); }
  finally{ ctx._readOnlyInspection=false; }
}
export async function inspectCloudBaseReadOnlyInner(){
  readCloudConfigFromInputs();
  if(!ctx.driveConfig.folderChosen||!ctx.driveConfig.folderId)
    throw new Error("Escolhe primeiro a pasta raiz handballmuse existente. Nada foi gravado.");
  await cloudAccessToken(false);
  const root=await cloudFetch(CloudFilesAdapter.fileUrl(ctx.driveConfig.folderId,"?fields=id,name,mimeType"));
  const databaseFolder=await findCloudChild("00 - Base de Dados",ctx.driveConfig.folderId,
    CloudFilesAdapter.folderMimeType);
  let remote=null,source="sem base",manifest=null;
  if(databaseFolder){
    const prefetched=await findCloudFiles(
      [CLOUD_DATABASE_NAME,HandballFragments.MANIFEST_NAME,CLOUD_OFFICIAL_NAME],databaseFolder.id);
    const existing=prefetched[CLOUD_DATABASE_NAME]||null;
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
      remote=await cloudFetch(CloudFilesAdapter.mediaUrl(existing.id));
      await verifyDatabaseChecksum(remote,"base inspeccionada da Drive");
      source="base central";
    }
    if(remote&&manifest&&remote.revision===manifest.revision)
      remote.manifestChecksum=manifest.checksum;
  }
  if(remote&&manifest&&!remote.ancestry)remote.ancestry=manifest.ancestry||null;
  const summary=remote?HandballDeviceSafety.databaseSummary(remote)
    :{revision:0,games:0,realGames:0,testGames:0,events:0,realEvents:0,atletas:0,treinos:0,
      checksum:null,updatedAt:null,lastWriter:null};
  const local=localDatabaseSummary();
  const assessment=HandballDeviceSafety.assessSyncSafety({
    role:deviceRole(),local,remote:remote?summary:null,known:knownBaseSummary(),
    knownRevision:Number(ctx.driveConfig.lastRevision)||0,
    everSynced:!!ctx.driveConfig.lastSync,confirmationMatches:true,
    localPending:!!ctx.store.pendingDriveSync,deviceId:ctx.driveConfig.localDeviceId});
  const ancestryState=HandballSmartSync.classifyAncestry({
    localHead:ctx.driveConfig.syncAncestryFolderId===ctx.driveConfig.folderId
      ?ctx.driveConfig.syncAncestry:null,
    remoteHead:remote?HandballSmartSync.ancestryFromRemote(remote,manifest):null,
    localDirty:!!ctx.store.pendingDriveSync,
    localHasData:local.realGames>0||local.atletas>0,
    knownRevision:Number(ctx.driveConfig.lastRevision)||0,
    firstConnection:!ctx.driveConfig.lastSync});
  ctx.driveConfig.syncAncestryState={...ancestryState,at:new Date().toISOString()};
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
    warnings:assessment.warnings,ancestryState:ctx.driveConfig.syncAncestryState};
  saveCloudConfig(); renderCloud();
  const el=$("driveInspectResult");
  const html="<b>Inspecção só leitura — nada foi gravado na Drive.</b>"+
    "<div>Pasta: "+escHtmlSafe(root.name||"")+" · fonte: "+escHtmlSafe(source)+"</div>"+
    "<div>Drive: "+escHtmlSafe(remote?HandballDeviceSafety.summaryText(summary):"base não encontrada nesta pasta")+"</div>"+
    "<div>"+escHtmlSafe(HandballDeviceSafety.writerText(summary.lastWriter))+"</div>"+
    "<div>"+escHtmlSafe(HandballSmartSync.ancestryText(ctx.driveConfig.syncAncestryState))+"</div>"+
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
  cloudStatus("Inspecção só leitura concluída: "+(remote?HandballDeviceSafety.summaryText(summary):"base não encontrada")+
    ". Nada foi gravado na Drive.");
  return {root,remote,summary,assessment,source};
}
export function escHtmlSafe(v){
  return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
export async function confirmInspectedBase(opts){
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
  saveCloudConfig(); renderCloud();
  mostrarMensagem("Base inspeccionada confirmada ("+HandballDeviceSafety.summaryText(summary)+
    (confirmedInFlow?"). A sincronizar a seguir; a app volta a verificar revisão/checksum e faz backup antes de gravar.":
      "). Ainda nada foi gravado. Agora carrega Sincronizar agora; a app volta a verificar revisão/checksum e faz backup antes de gravar."));
  return true;
}
// Avaliacao antes de fundir/gravar. Bloqueios param sempre; confirmacoes
// fortes so manuais e duplas; automatica nunca confirma sozinha.
export function assertSyncSafety(remote,manual,ancestryState){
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
  const provenAncestry=!!(ancestryState&&ancestryState.proven&&
    ["frente","tras","divergente","conflito","igual"].includes(ancestryState.relation));
  if(provenAncestry){
    const kept=[];
    assessment.strongConfirmations.forEach(msg=>{
      if(/Conflito visível|regrediu|ficou mais pequena/.test(msg))
        assessment.warnings.push("Ascendência provada ("+ancestryState.label+
          "): "+msg+" A decisão é por revisão-pai/registos, com backup e readback; o relógio não decide.");
      else kept.push(msg);
    });
    assessment.strongConfirmations=kept;
    if(assessment.conflict&&ancestryState.relation!=="conflito")
      assessment.conflict=null;
  }
  if(remote){
    const shrink=HandballDeviceSafety.shrinkingDeletions(ctx.store,remote);
    if(shrink.total){
      const msg="Apagamentos locais encolheriam a base da Drive: "+
        shrinkText(shrink)+" marcados apagados neste aparelho.";
      if(provenAncestry)assessment.warnings.push(msg+
        " Tombstones entram na decisão por ascendência/registos, com backup antes de gravar.");
      else assessment.strongConfirmations.push(msg+
        " Substituir maior por menor só com confirmação forte e backup antes de gravar.");
    }
    assessment.shrink=shrink;
  }
  assessment.ancestryState=ancestryState||null;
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
    saveCloudConfig();
    throw new Error(assessment.blockers.join("\n\n"));
  }
  if(assessment.strongConfirmations.length){
    saveCloudConfig();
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
export async function assertRoleWriteScope(remote,previousManifest,reusedFapEntry,opts){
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
      {gamePathParts:cloudGamePath,reuseEntries:reusedFapEntry?{fap:reusedFapEntry}:{}});
    localFragments=built.fragments;
  }catch(e){ localFragments=null; }
  const assessment=HandballPostgameSync.assessRoleWrite({
    role:"postgame",baseline:localFragments?baseline:null,localFragments,
    localStore:ctx.store,remoteStore:remote,
    // Descendente externo adoptado: sem baseline, diferencas de jogos sao
    // a migracao da Drive sobre a revisao conhecida, nao edicoes do Mac.
    adoptRemoteExternal:!!(opts&&opts.adoptRemoteExternal),
    pendingLocal:!!ctx.store.pendingDriveSync&&!(opts&&opts.adoptRemoteExternal)});
  if(assessment.blockers.length) throw new Error(assessment.blockers.join("\n\n"));
  return assessment;
}
// Depois da fusao, o Mac fica com a copia da Drive em tudo o que nao e
// pos-jogo/preferencias: mesmo que a fusao tenha trazido lacunas locais,
// nada disso volta a ser gravado pelo Mac.
export function enforcePostgameScope(remote){
  if(deviceRole()!=="postgame"||!remote) return;
  const clone=v=>JSON.parse(JSON.stringify(v??null));
  const shells=(ctx.store.games||[]).filter(g=>isShellGame(g)&&
    !(remote.games||[]).some(r=>r.id===g.id));
  ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
  store.games=[...clone(remote.games||[]),...shells];
  store.atletas=clone(remote.atletas||{});
  store.treinos=clone(remote.treinos||[]);
  store.equipas=clone(remote.equipas||[]);
  store.deletedGames=clone(remote.deletedGames||{});
  store.deletedTreinos=clone(remote.deletedTreinos||{});
  store.deletedAtletas=clone(remote.deletedAtletas||{});
  store.minhaEquipa=remote.minhaEquipa||"";
  delete store.posicoesZerozero;
  // FAP e do iPad/recolha: copia local mais rica nao volta pelo Mac.
  // So se mantem o FAP local completo quando a Drive so tem a referencia
  // lazy desse mesmo bloco (checksum igual), para o espelho nao sair
  // incompleto.
  if(remote.fap&&remote.fap.escaloes)store.fap=clone(remote.fap);
  else if(!(remote.fap&&remote.fap.ref&&store.fap&&store.fap.escaloes))
    store.fap=clone(remote.fap||null);
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(store.posjogo,store.games),{
      deletedGames:store.deletedGames,deletedAtletas:store.deletedAtletas});
  store.games.forEach(g=>{
    const meta=store.posjogo.games[g.id];
    if(meta){ g.videoUrl=meta.videoUrl; g.videoOffsets={...meta.videoOffsets};
      g.videoOffsetSeconds=meta.videoOffsets[1]||0;
      if(meta.localMp4)g.videoLocal={...meta.localMp4}; else delete g.videoLocal; }
    else { g.videoUrl=""; g.videoOffsets={1:0,2:0}; g.videoOffsetSeconds=0; delete g.videoLocal; }
  });
  });
  ctx.game=ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||ctx.game;
}
export const SUMMARY_COUNT_KEYS=["games","realGames","testGames","events","realEvents","atletas",
  "treinos","equipas","deletedGames","deletedAtletas","deletedTreinos",
  "fapEscaloes","fapEquipas","fapAtletas","fapCalendario","fapBoletins",
  "posjogoJogos","posjogoCortes","posjogoSelecoes",
  "posjogoCortesApagados","posjogoSelecoesApagadas","jogadas","recuperacao","coachOs","gestao","clubes","equipasOrganizacao","memberships"];
export function summaryReadBackMatches(back,expected){
  const a=HandballDeviceSafety.databaseSummary(back);
  const b=HandballDeviceSafety.databaseSummary(expected);
  const ancestryOk=(!a.ancestry&&!b.ancestry)||
    (a.ancestry&&b.ancestry&&a.ancestry.revisionId===b.ancestry.revisionId&&
     JSON.stringify(a.ancestry.parents)===JSON.stringify(b.ancestry.parents)&&
     JSON.stringify(a.ancestry.counts)===JSON.stringify(b.ancestry.counts));
  return ancestryOk&&a.revision===b.revision&&a.checksum===b.checksum&&
    a.fapChecksum===b.fapChecksum&&a.posjogoChecksum===b.posjogoChecksum&&a.playbookChecksum===b.playbookChecksum&&a.recuperacaoChecksum===b.recuperacaoChecksum&&a.coachOsChecksum===b.coachOsChecksum&&a.gestaoChecksum===b.gestaoChecksum&&a.organizacaoChecksum===b.organizacaoChecksum&&
    SUMMARY_COUNT_KEYS.every(k=>a[k]===b[k]);
}
export function finalDatabaseSummary(revision,checksum,manifestChecksum,ancestry){
  return HandballDeviceSafety.databaseSummary({
    games:syncGames(),atletas:ctx.store.atletas||{},treinos:ctx.store.treinos||[],
    equipas:ctx.store.equipas||[],fap:ctx.store.fap||null,posjogo:ctx.store.posjogo||null,playbook:ctx.store.playbook||null,recuperacao:ctx.store.recuperacao||null,coachOs:ctx.store.coachOs||null,gestao:ctx.store.gestao||null,organizacao:ctx.store.organizacao||null,
    deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{},
    deletedTreinos:ctx.store.deletedTreinos||{},revision,checksum:checksum||null,
    ancestry:ancestry||null,manifestChecksum:manifestChecksum||null});
}
export function assertPostMergeNoUnexpectedShrink(remote,safety,manual,ancestryState){
  if(!remote)return null;
  const remoteSummary=HandballDeviceSafety.databaseSummary(remote);
  const finalSummary=finalDatabaseSummary(Number(remote.revision)||0,null);
  const includeFap=!!(remote.fap&&remote.fap.escaloes&&ctx.store.fap&&ctx.store.fap.escaloes);
  const result=HandballDeviceSafety.unexpectedSummaryShrink(
    remoteSummary,finalSummary,safety&&safety.shrink,{includeFap});
  if(!result.totalUnexpected)return result;
  if(ancestryState&&ancestryState.proven){
    result.ancestryExplained=true; return result;
  }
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
export async function verifyCentralReadBack(saved,revision,payloadText){
  if(!saved||!saved.id)throw new Error("Leitura de volta: espelho central sem id devolvido pela Drive. Sincronização não declarada concluída.");
  const back=await cloudFetch(CloudFilesAdapter.mediaUrl(saved.id));
  await verifyDatabaseChecksum(back,"espelho central relido da Drive");
  const expected=JSON.parse(payloadText);
  const backSummary=HandballDeviceSafety.databaseSummary(back);
  const expectedSummary=HandballDeviceSafety.databaseSummary(expected);
  if(Number(back.revision)!==Number(revision)||!summaryReadBackMatches(back,expected))
    throw new Error("Leitura de volta do espelho central não bate (revisão/checksum/contagens). Não declarar sincronizado; inspecciona a base em só leitura.");
  return backSummary;
}
export const api = registerModule("09d-drive-inspeccao.mjs", { inspectCloudBaseReadOnly, confirmInspectedBase, assertSyncSafety, currentWriter }, "drive");
