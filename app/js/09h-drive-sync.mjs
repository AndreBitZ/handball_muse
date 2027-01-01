import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.180.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.180.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.180.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.180.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.180.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.180.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.180.0";
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.180.0";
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

import { assertPostMergeNoUnexpectedShrink, assertRoleWriteScope, assertSyncSafety, currentWriter, enforcePostgameScope, finalDatabaseSummary, recordKnownBase, summaryReadBackMatches, verifyCentralReadBack } from "./09d-drive-inspeccao.mjs?v=v8.180.0";
import { assertCompleteDatabase, cloudDatabasePayload, mergeCloudDatabase, syncGames, validateDatabaseObject, verifyDatabaseChecksum } from "./09e-drive-merge.mjs?v=v8.180.0";
import { flushDerivedGames, queueDerivedGames, recordDerivedPath, resumeDerivedGames, scheduleDerivedGames, shellSyncBlock, verifyUploadedText } from "./09f-drive-derivados.mjs?v=v8.180.0";
import { assertRemoteUnchanged, canonicalSnapshot, completeRemoteForBackup, ensureLocalOfficialComplete, officialCalendarCount, fetchDeferredOfficial, localOfficialNeedsRemote, planFragmentedCloud, postgameUnchangedVsRemote, readFragmentedRemote, recordSyncDiagnostic, rerenderAfterOfficialAdoption, resolveRemoteOfficial, restrictPostgamePlan, rotateBackups, scheduleDeferredOfficial, writeFragmentedCloud } from "./09g-drive-fragmentos.mjs?v=v8.180.0";
import { HandballSmartSync } from "./46-sync-inteligente.mjs?v=v8.180.0";
import { HandballSmartSyncConflicts } from "./46b-sync-conflitos.mjs?v=v8.180.0";
const SYNC_BASE_KEY="sync_base_v1";
const SYNC_BASE_LS="muse_andebol_sync_base_v1";
const SYNC_ARCHIVE_LS="muse_andebol_sync_conflicts_v1";
const cloneSync=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
async function idbKvGet(key){
  try{
    const db=await ctx.idbOpen(); if(!db)return null;
    return await new Promise(resolve=>{
      const req=db.transaction("kv","readonly").objectStore("kv").get(key);
      req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>resolve(null);
    });
  }catch(e){return null;}
}
async function idbKvPut(key,value){
  try{
    const db=await ctx.idbOpen(); if(!db)return false;
    return await new Promise(resolve=>{
      const tx=db.transaction("kv","readwrite");
      tx.objectStore("kv").put(value,key);
      tx.oncomplete=()=>resolve(true); tx.onerror=()=>resolve(false); tx.onabort=()=>resolve(false);
    });
  }catch(e){return false;}
}
async function loadSyncBase(){
  let raw=await idbKvGet(SYNC_BASE_KEY);
  if(!raw){try{raw=localStorage.getItem(SYNC_BASE_LS);}catch(e){}}
  try{
    const base=typeof raw==="string"?JSON.parse(raw):raw;
    if(!base||base.version!==1||base.folderId!==ctx.driveConfig.folderId)return null;
    if(Number(base.configGeneration||0)!==Number(ctx.driveConfig.configGeneration||0))return null;
    const head=HandballSmartSync.sanitizeAncestry(base.head);
    const known=ctx.driveConfig.syncAncestryFolderId===ctx.driveConfig.folderId
      ?HandballSmartSync.sanitizeAncestry(ctx.driveConfig.syncAncestry):null;
    if(known&&(!head||head.revisionId!==known.revisionId))return null;
    if(!base.store||typeof base.store!=="object")return null;
    return {...base,head};
  }catch(e){return null;}
}
async function saveSyncBase(head,revision,manifestChecksum,fragmentChecksums,fapChecksum){
  if(!head)return false;
  const snapshot={version:1,folderId:ctx.driveConfig.folderId,
    configGeneration:Number(ctx.driveConfig.configGeneration||0),head,revision,
    manifestChecksum:manifestChecksum||null,
    fragmentChecksums:fragmentChecksums||null,fapChecksum:fapChecksum||null,
    summary:finalDatabaseSummary(revision,null,manifestChecksum,head),
    store:HandballSmartSync.syncableStore(ctx.store),
    savedAt:new Date().toISOString()};
  const text=JSON.stringify(snapshot);
  if(await idbKvPut(SYNC_BASE_KEY,text))return true;
  try{localStorage.setItem(SYNC_BASE_LS,text);return true;}catch(e){return false;}
}
async function saveConflictArchive(entries){
  if(!entries||!entries.length)return;
  let old=[];
  try{old=JSON.parse(localStorage.getItem(SYNC_ARCHIVE_LS)||"[]");}catch(e){}
  const next=[...entries,...(Array.isArray(old)?old:[])].slice(0,50);
  if(await idbKvPut("sync_conflicts_v1",JSON.stringify(next)))return;
  try{localStorage.setItem(SYNC_ARCHIVE_LS,JSON.stringify(next));}catch(e){}
}
function applySyncableToLocal(syncable,fap){
  const before=ctx.store;
  const preserve=(before.games||[]).filter(g=>g&&(g.teste||
    g.id===before.current||g.id===before.activeGameId)&&
    !(syncable.games||[]).some(x=>x.id===g.id));
  const localMp4={};
  Object.entries(before.posjogo?.games||{}).forEach(([id,meta])=>{
    if(meta&&meta.localMp4)localMp4[id]=cloneSync(meta.localMp4);
  });
  ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
    const deviceId=store.deviceId, pending=store.pendingDriveSync;
    Object.assign(store,cloneSync(syncable));
    store.games=[...(store.games||[]),...cloneSync(preserve)];
    store.current=before.current&&store.games.some(g=>g.id===before.current)
      ?before.current:(store.games[0]?.id||null);
    store.activeGameId=before.activeGameId&&store.games.some(g=>g.id===before.activeGameId)
      ?before.activeGameId:null;
    store.deviceId=deviceId; store.pendingDriveSync=pending;
    store.fap=fap===undefined?before.fap:cloneSync(fap);
    Object.entries(localMp4).forEach(([id,mp4])=>{
      if(store.posjogo?.games?.[id]&&!store.posjogo.games[id].localMp4)
        store.posjogo.games[id].localMp4=mp4;
    });
    delete store.posicoesZerozero;
  });
  ctx.game=ctx.store.games.find(g=>g.id===ctx.store.activeGameId&&!g.finished)||
    ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||ctx.game;
}
async function officialChecksumOf(fap,known){
  if(known)return known;
  if(fap&&fap.escaloes)return HandballFragments.contentChecksum(fap).catch(()=>null);
  return null;
}
export async function syncCloudDatabase(manual,opts){
  opts=opts||{};
  const btn0=$("driveBtn"); if(btn0)btn0.textContent="Sincronizar Drive · a carregar dados do aparelho…";
  if(document.getElementById("cloudStatus"))cloudStatus("A carregar dados do aparelho antes de sincronizar…");
  try{
    if(typeof ctx.loadDeferredData==="function"){
      const loaded=await Promise.race([ctx.loadDeferredData(),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error("Dados do aparelho demoraram demasiado a carregar (IndexedDB bloqueado/lento). Nada foi apagado nem sincronizado. Fecha outras abas da app e toca Sincronizar Drive outra vez.")),9000))]);
      if(loaded===false&&ctx.idbEntityStatus&&/bloqueado|demorou|indisponivel/i.test(ctx.idbEntityStatus))
        throw new Error("Dados do aparelho nao carregaram ("+ctx.idbEntityStatus+"). Nada foi apagado nem sincronizado. Fecha outras abas da app e toca Sincronizar Drive outra vez.");
    }
  }catch(e){
    if(btn0)btn0.textContent="Sincronizar Drive";
    if(document.getElementById("cloudStatus"))cloudStatus(e.message||String(e));
    const saved=document.getElementById("savedAt"); if(saved)saved.textContent="⚠ sincronização parada: dados locais não carregaram";
    throw e;
  }
  const cascas=shellSyncBlock();
  if(cascas.length){
    const msg="Sincronização parada: tens "+cascas.length+" jogo(s) vazio(s) por terminar neste aparelho (0 eventos).\n\n"+
      "Nesta primeira sincronização sem jogos reais, estas cascas podiam entrar na base central.\n"+
      "Vai a Jogos e carrega Apagar jogo vazio em cada uma. Depois sincroniza.";
    if(manual)mostrarMensagem(msg);
    if(typeof ctx.cloudStatus==="function"&&document.getElementById("cloudStatus"))cloudStatus(msg.replace(/\n+/g," "));
    return null;
  }
  readCloudConfigFromInputs();
  if(!deviceRole()||!firstConnectionConfirmed()){
    const msg=!deviceRole()
      ? "Papel deste aparelho por escolher. No primeiro acesso escolhe Principal (Mac) ou Ao vivo/consulta (iPad) e carrega Ligar e sincronizar. Nada foi gravado."
      : "Primeira ligação deste aparelho em só leitura. Carrega Ligar e sincronizar: a app inspecciona, mostra jogos/eventos/revisão e só confirma automaticamente sem risco. Nada foi gravado.";
    if(manual){ setTab("definicoes"); $("driveDetails").open=true; renderCloud(); mostrarMensagem(msg); }
    cloudStatus(msg);
    return null;
  }
  if(ctx.driveConfig.database === false) throw new Error("A sincronização automática está desligada. Activa Drive como base de dados.");
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseCloudFolder();
    return null;
  }
  if(ctx.driveSyncPromise) return ctx.driveSyncPromise;
  // Derivados antigos terminam antes da sincronização: conflito parado
  // não pode coincidir com eventos.csv/jogo.json a subir em segundo plano.
  if(ctx._derivedTimer){ try{cancelIdleCallback(ctx._derivedTimer);}catch(e){}
    clearTimeout(ctx._derivedTimer); ctx._derivedTimer=null; }
  if(ctx._derivedPromise)await ctx._derivedPromise.catch(()=>{});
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
      cloudStatus(`A sincronizar ${pct}%`+(eta?` · tempo estimado ~${eta}s`:"")+` · ${label}`);
    };
    const today=new Date().toISOString().slice(0,10);
    progress(5,"a preparar");
    const databaseFolderFound=await findCloudChild("00 - Base de Dados",
      ctx.driveConfig.folderId,CloudFilesAdapter.folderMimeType);
    let databaseFolderId=databaseFolderFound?databaseFolderFound.id:null;
    const prefetched=databaseFolderId?await findCloudFiles(
      [CLOUD_DATABASE_NAME,HandballFragments.MANIFEST_NAME,CLOUD_OFFICIAL_NAME],databaseFolderId):{};
    let existing=prefetched[CLOUD_DATABASE_NAME]||null;
    const existingFapFile=prefetched[CLOUD_OFFICIAL_NAME]||null;
    let revision=1, previousManifest=null, manifestFile=null, fragmentNote="", remote=null, manifestValid=false;
    let reusedFapEntry=null, reusedFapSeparate=null;
    let ancestryState=null, remoteHead=null, localHead=null, syncBase=null,
      recordAnalysis=null, finalAncestry=null, conflictArchive=[];
    let fragmentsWritten=0, fragmentsReused=0;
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
      fragmentNote=" Fragmentos por alinhar ("+(e.message||e)+"); central válida usada.";
      if(e.fragmentKey){
        const repair=new Set(ctx.driveConfig.fragmentRepairKeys||[]);
        repair.add(e.fragmentKey);
        ctx.driveConfig.fragmentRepairKeys=[...repair];
        ctx.driveConfig.pendingFragments=HandballFragments.pendingEntries(
          [{key:e.fragmentKey,path:[],checksum:null}],(previousManifest||{}).revision||0,e);
        saveCloudConfig();
      }
    }
    if(!remote && existing){
      progress(30,"a ler a base da Drive");
      remote = await cloudFetch(CloudFilesAdapter.mediaUrl(existing.id));
      try{ await verifyDatabaseChecksum(remote,"base lida da Drive"); }
      catch(e){
        const recoverable=previousManifest&&Number(remote.revision)>=Number(previousManifest.revision)&&
          Array.isArray(remote.games)&&remote.games.length>0;
        if(!recoverable)throw e;
        validateDatabaseObject(remote,"base lida da Drive (recuperacao)");
        remote._checksumRecovery=String(e.message||e);
        fragmentNote+=" ⚠ Checksum da base central nao batia ("+(e.message||e)+
          "); manifesto valido rev"+previousManifest.revision+" e estrutura/calendario verificados, fusao de recuperacao e reescrita reparada nesta sincronizacao.";
      }
      await resolveRemoteOfficial(remote,databaseFolderId,{lazy:true});
      if(remote._fapSeparateFile)reusedFapSeparate=remote._fapSeparateFile;
    }
    syncRemoteSeen=remote;
    if(remote&&previousManifest&&Number(remote.revision)===Number(previousManifest.revision))
      remote.manifestChecksum=previousManifest.checksum;
    const canonicalSeen=canonicalSnapshot(prefetched,remote,previousManifest);
    if(!manifestValid){canonicalSeen.manifestChecksum=null;canonicalSeen.manifestWriter=null;}
    if(remote&&previousManifest&&!remote.ancestry)remote.ancestry=previousManifest.ancestry||null;
    remoteHead=remote?HandballSmartSync.ancestryFromRemote(remote,previousManifest):null;
    localHead=ctx.driveConfig.syncAncestryFolderId===ctx.driveConfig.folderId
      ?HandballSmartSync.sanitizeAncestry(ctx.driveConfig.syncAncestry):null;
    syncBase=await loadSyncBase();
    if(syncBase&&!localHead)localHead=syncBase.head;
    const localSummary0=localDatabaseSummary();
    const activeBefore=ctx.store.activeGameId?JSON.parse(JSON.stringify(ctx.store.games.find(g=>g.id===ctx.store.activeGameId)||null)):null;
    let localDirty=!!ctx.store.pendingDriveSync&&
      !(!ctx.driveConfig.lastSync&&localSummary0.realGames===0&&localSummary0.atletas===0);
    if(remote){
      const localRecords=HandballSmartSync.extractRecords(ctx.store);
      const remoteRecords=HandballSmartSync.extractRecords(remote);
      const baseRecords=syncBase?HandballSmartSync.extractRecords(syncBase.store):null;
      const knownChecks=ctx.driveConfig.knownFragmentChecksums?.checksums||null;
      const manifestByKey=new Map((previousManifest?.fragments||[]).map(f=>[f.key,f]));
      const kindChanged=(side)=>{
        if(!knownChecks||!previousManifest)return null;
        const kinds=new Set();
        const keys=new Set([...Object.keys(knownChecks),...manifestByKey.keys()]);
        keys.forEach(key=>{
          const entry=manifestByKey.get(key);
          const kind=entry?.kind||(key==="meta"?"meta":key);
          if(side==="remote"&&entry&&knownChecks[key]!==entry.checksum)kinds.add(kind);
          if(side==="local"&&knownChecks[key]&&(!entry||knownChecks[key]!==entry.checksum))kinds.add(kind);
        });
        return kinds;
      };
      const localKinds=kindChanged("local"), remoteKinds=kindChanged("remote");
      const fragFn=kinds=>kinds?rec=>{
        const kind=rec.writableKind==="meta-forbidden"?"meta":rec.writableKind;
        return kinds.has(kind)||(kind==="jogo"&&kinds.has("jogo"));
      }:undefined;
      const externalParent=HandballSmartSync.externalLegacyParent(remoteHead);
      const adoptRemoteExternal=!!externalParent&&
        (!localHead||localHead.revision<remoteHead.revision);
      // Mac pos-jogo: Drive descendente provada da revisao local manda em
      // jogos/atletas/organizacao mesmo sem base comum guardada; so os
      // dominios gravaveis do Mac fundem. Sem isto, base comum em falta
      const adoptRemoteDescendant=(deviceRole()==="live"||!localDirty)&&!!localHead&&
        !!remoteHead&&localHead.revisionId!==remoteHead.revisionId&&
        HandballSmartSync.isAncestorId(localHead.revisionId,remoteHead);
      const adoptRemote=adoptRemoteExternal||adoptRemoteDescendant;
      const proofBase=adoptRemote&&!(syncBase?.head&&
        HandballSmartSync.isAncestorId(syncBase.head.revisionId,remoteHead))
        ?null:baseRecords;
      recordAnalysis=HandballSmartSync.analyseRecordChanges({
        base:proofBase,local:localRecords,remote:remoteRecords,
        adoptRemoteExternal:adoptRemote,
        localWritableKinds:adoptRemoteExternal?["meta","posjogo","playbook","recuperacao","coachos","gestao","gestao-eventos","gestao-sessoes","gestao-disponibilidade","gestao-desenvolvimento","gestao-biblioteca","gestao-operacao","gestao-meta"]:HandballPostgameSync.writableKindsForRole(deviceRole()),
        localFragmentChanged:fragFn(localKinds),
        remoteFragmentChanged:fragFn(remoteKinds)});
      recordAnalysis.adoptRemoteExternal=adoptRemote;
      recordAnalysis.adoptRemoteDescendant=adoptRemoteDescendant;
      if(recordAnalysis.adoptRemoteExternal||baseRecords)
        localDirty=recordAnalysis.localDirty;
      else if(localHead&&remoteHead&&localHead.revisionId===remoteHead.revisionId)
        localDirty=recordAnalysis.localDirty||!!ctx.store.pendingDriveSync;
      recordAnalysis.localRecords=localRecords;
      recordAnalysis.remoteRecords=remoteRecords;
      recordAnalysis.baseRecords=proofBase;
    }
    ancestryState=HandballSmartSync.classifyAncestry({
      localHead,remoteHead,localDirty,
      localHasData:localSummary0.realGames>0||localSummary0.atletas>0,
      knownRevision:Number(ctx.driveConfig.lastRevision)||0,
      firstConnection:!ctx.driveConfig.lastSync,hasBase:!!syncBase});
    ancestryState.legacyBootstrap=!!(remote&&!syncBase&&!localHead&&
      remoteHead&&remoteHead.revisionId.startsWith("legado-"));
    if(recordAnalysis?.adoptRemoteExternal)
      ancestryState={...ancestryState,externalDescendant:true,proven:true,
        relation:localDirty?"divergente":"tras",
        label:localDirty?"Divergente":"Atrás",
        reason:(recordAnalysis.adoptRemoteDescendant
          ?"Drive descendente provada da revisao deste Mac"
          :"Drive descendente externo provado de legado-r"+
            HandballSmartSync.externalLegacyParent(remoteHead))+
          "; adoptar jogos/eventos/organizacao da Drive e fundir so metadados gravaveis locais, sem conflitos inventados por base comum em falta."};
    if(recordAnalysis?.conflicts?.length&&ancestryState.relation==="divergente"&&
       !ancestryState.legacyBootstrap){
      ancestryState={...ancestryState,relation:"conflito",label:"Conflito",
        reason:recordAnalysis.conflicts.length+" registo(s) editado(s) nos dois aparelhos desde a base comum; escolha do Andre necessaria, sem perda silenciosa."};
    }
    ctx.driveConfig.syncAncestryState={...ancestryState,at:new Date().toISOString()};
    saveCloudConfig();
    fragmentNote+=" "+HandballSmartSync.ancestryText(ancestryState);
    if(ancestryState.relation==="conflito"&&!manual){
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store.pendingDriveSync=true;
      },{snapshotKeys:["pendingDriveSync"]});
      throw new Error("Sincronizacao automatica parada: Conflito em "+
        HandballSmartSync.conflictSummaryText(recordAnalysis.conflicts)+
        ". Nada foi gravado nem substituido. Abre Definições e sincroniza manualmente para escolher este aparelho ou a Drive em cada registo.");
    }
    if(deviceRole()==="live"&&recordAnalysis&&["divergente","conflito"].includes(ancestryState.relation)){
      const writable=HandballPostgameSync.POSTGAME_WRITABLE_KINDS;
      const blocked=recordAnalysis.conflicts.filter(c=>!writable.includes(c.writableKind));
      if(blocked.length)throw new Error("Limite do iPad Ao vivo/consulta: conflito fora do âmbito de escrita ("+
        HandballSmartSync.conflictSummaryText(blocked)+"). Nada foi gravado. Resolve no Mac Principal.");
    }
    const safety=assertSyncSafety(remote,manual,ancestryState);
    const roleAssessment=(ancestryState.relation==="tras"&&!localDirty)
      ?null:await assertRoleWriteScope(remote,previousManifest,reusedFapEntry,
        {adoptRemoteExternal:!!recordAnalysis?.adoptRemoteExternal});
    if(recordAnalysis?.adoptRemoteExternal)
      fragmentNote+=" Descendente adoptado: jogos/eventos/atletas/FAP/organizacao da Drive rev"+(Number(remote.revision)||0)+
        ", metadados locais (pos-jogo/Playbook/recuperacao/Coach OS/Gestao/preferencias) fundidos sem conflitos evento a evento.";
    if(roleAssessment)(roleAssessment.warnings||[]).forEach(w=>{fragmentNote+=" ⚠ "+w;});
let postgameUnchanged=false;
    safety.warnings.forEach(w=>{ fragmentNote+=" ⚠ "+w; });
    if(safety.conflict&&!safety.conflict.localPending)
      fragmentNote+=" Conflito visível resolvido por adopção: "+HandballDeviceSafety.writerText(safety.conflict.writer)+".";
    if(!databaseFolderId){
      databaseFolderId=await ensureCloudPath(["00 - Base de Dados"]);
      fragmentNote+=" Estrutura da base criada após confirmação forte.";
    }
    if((reusedFapEntry||reusedFapSeparate)&&localOfficialNeedsRemote(remote&&remote.revision)){
      progress(35,"a descarregar calendário FAP");
      const adopted=await fetchDeferredOfficial(reusedFapEntry,reusedFapSeparate);
      if(!adopted||officialCalendarCount(ctx.store.fap)===0)
        throw new Error("Calendário FAP não foi adoptado da Drive; sincronização parada antes de gravar, nada foi sobrescrito. Tenta outra vez com ligação.");
      fragmentNote+=" Calendário FAP descarregado e adoptado nesta sincronização ("+
        officialCalendarCount(ctx.store.fap)+" jogo(s)).";
    }
    mark("leitura");
    const expectedRevision=remote?(Number(remote.revision)||0):0;
    if(remote){
      await idbKvPut("backup_local",JSON.stringify({
        savedAt:new Date().toISOString(),store:ctx.store,
        ancestry:localHead,remoteAncestry:remoteHead,relation:ancestryState.relation}));
      const forceBackup=!!(opts.forceBackup||safety.firstConnection||safety.conflict||
        safety.strongConfirmed||(safety.shrink&&(safety.shrink.games||safety.shrink.events))||
        ["frente","tras","divergente","conflito"].includes(ancestryState.relation));
      if(HandballFragments.backupDue(ctx.driveConfig,today,forceBackup)){
        try{
          const complete=await completeRemoteForBackup(remote,databaseFolderId);
          assertNoLocalCredentials(complete,"backup completo");
          const backupFolderId=await ensureCloudPath(["00 - Base de Dados","Backups"]);
          const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
          const savedBackup=await uploadCloudFile("handball_muse_base_dados_"+stamp+"_rev"+(Number(remote.revision)||0)+".json",
            JSON.stringify(complete),"application/json",null,backupFolderId);
          const backupBack=await cloudFetch(CloudFilesAdapter.mediaUrl(savedBackup.id));
          await verifyDatabaseChecksum(backupBack,"backup relido da Drive");
          const bb=HandballDeviceSafety.databaseSummary(backupBack);
          if(!summaryReadBackMatches(backupBack,complete))
            throw new Error("leitura de volta do backup não bate em revisão/checksums/contagens completas");
          ctx.driveConfig.lastBackupDate=today;
          ctx.driveConfig.lastBackupRevision=Number(remote.revision)||0;
          saveCloudConfig();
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
      progress(60,"a fundir dados");
      const localFapBefore=cloneSync(ctx.store.fap||null);
      if(ancestryState.relation==="tras"){
        const remoteSyncable=HandballSmartSync.syncableStore(remote);
        applySyncableToLocal(remoteSyncable,
          remote.fap?.escaloes?remote.fap:localFapBefore);
        mergeCloudDatabase({...cloneSync(remote),...remoteSyncable,
          fap:remote.fap?.escaloes?remote.fap:localFapBefore,
          schema:"handball_muse_database",revision:remote.revision});
        fragmentNote+=" Drive descendente: copia local substituida pela Drive apos backup, contagens e checksum; jogo activo/TESTE local preservado.";
      }else if(ancestryState.relation==="frente"){
        const localSyncable=HandballSmartSync.syncableStore(ctx.store);
        applySyncableToLocal(localSyncable,localFapBefore);
        mergeCloudDatabase({...localSyncable,fap:localFapBefore,
          schema:"handball_muse_database",revision:remote.revision,
          deletedGames:localSyncable.deletedGames,
          deletedTreinos:localSyncable.deletedTreinos,
          deletedAtletas:localSyncable.deletedAtletas});
        fragmentNote+=" Aparelho descendente: Drive nao foi fundida para tras; publica-se a copia local como filha da revisao da Drive.";
      }else if(["divergente","conflito"].includes(ancestryState.relation)&&
               ancestryState.legacyBootstrap){
        mergeCloudDatabase(remote);
        fragmentNote+=" Bootstrap legado sem base comum: fusao existente uma vez para estabelecer ascendencia; a partir desta revisao pai/base comum mandam e conflito do mesmo registo pede escolha.";
      }else if(["divergente","conflito"].includes(ancestryState.relation)){
        let choices={};
        if(recordAnalysis.conflicts.length){
          if(!manual)throw new Error("Conflito por resolver; sincronizacao automatica nao grava nada.");
          choices=await HandballSmartSyncConflicts.resolveConflictsUi(
            recordAnalysis.conflicts,{});
          if(!choices)throw new Error("Sincronizacao cancelada no conflito. Nada foi gravado nem substituido; os dois lados ficam como estavam e o backup da Drive ficou guardado.");
        }
        const applied=HandballSmartSyncConflicts.applyRecordDecisions({
          localStore:ctx.store,remoteStore:remote,
          decisions:recordAnalysis.decisions,conflicts:recordAnalysis.conflicts,
          choices});
        conflictArchive=applied.archive;
        await saveConflictArchive(conflictArchive);
        const baseFapChecksum=syncBase?.fapChecksum||null;
        const localFapChecksum=await officialChecksumOf(localFapBefore,
          reusedFapEntry?null:null);
        const remoteFapChecksum=await officialChecksumOf(remote.fap,
          remote.fapChecksum||reusedFapEntry?.checksum||reusedFapSeparate?.checksum||null);
        let chosenFap=localFapBefore;
        if(deviceRole()==="live")chosenFap=remote.fap?.escaloes?remote.fap:localFapBefore;
        else if(localFapChecksum&&localFapChecksum===remoteFapChecksum)chosenFap=localFapBefore;
        else if(baseFapChecksum&&localFapChecksum===baseFapChecksum)
          chosenFap=remote.fap?.escaloes?remote.fap:localFapBefore;
        else if(baseFapChecksum&&remoteFapChecksum===baseFapChecksum)chosenFap=localFapBefore;
        else if(remote.fap?.escaloes&&localFapBefore?.escaloes){
          const stampOf=f=>Date.parse(f?.actualizado||f?.updatedAt||f?.dataRecolha||"")||0;
          chosenFap=stampOf(remote.fap)>stampOf(localFapBefore)?remote.fap:localFapBefore;
          fragmentNote+=" FAP alterado dos dois lados: escolhido o bloco oficial mais recente por inteiro, sem unir apagamentos oficiais antigos.";
        }else if(remote.fap?.escaloes)chosenFap=remote.fap;
        applySyncableToLocal(applied.localStore,chosenFap);
        mergeCloudDatabase({...cloneSync(remote),...applied.remoteStore,
          fap:chosenFap,schema:"handball_muse_database",revision:remote.revision});
        fragmentNote+=" Divergente fundido por registos/tombstones desde a base comum: "+
          recordAnalysis.decisions.length+" decisao(oes) automatica(s), "+
          recordAnalysis.conflicts.length+" conflito(s) resolvido(s) por escolha.";
      }else{
        mergeCloudDatabase(remote);
      }
      enforcePostgameScope(remote);
      if(activeBefore&&!ctx.store.games.some(g=>g.id===activeBefore.id))
        ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{store.games.push(activeBefore);store.activeGameId=activeBefore.id;},{snapshotKeys:["games","activeGameId"]});
      else if(activeBefore)ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{store.activeGameId=activeBefore.id;},{snapshotKeys:["activeGameId"]});
      if(deviceRole()==="live"&&ancestryState.relation==="frente")
        fragmentNote+=" Limite do iPad: só jogos/eventos, atletas de plantel e preferências avançam; gestão/base/FAP/pós-jogo ficam nos valores da Drive.";
      const postMergeShrink=assertPostMergeNoUnexpectedShrink(remote,safety,manual,ancestryState);
      if(postMergeShrink&&postMergeShrink.strongConfirmed)
        fragmentNote+=" ⚠ Encolhimento pós-fusão confirmado manualmente ("+
          postMergeShrink.items.map(x=>x.key+" -"+x.unexpected).join(", ")+").";
      recordSyncDiagnostic(remote,null);
      rerenderAfterOfficialAdoption();
      revision=Math.max(Number(remote.revision)||0,
        (previousManifest&&Number(previousManifest.revision))||0,
        Number(localHead?.revision)||0)+1;
    }
    mark("fusao");
    const snapshotCounter=ctx.localChangeCounter;
    const fragmented=ctx.driveConfig.fragmented===true;
    const repairKeys=ctx.driveConfig.fragmentRepairKeys||[];
    let plan=null;
    if(fragmented){
      progress(70,"a calcular delta");
      try{
        plan=await planFragmentedCloud(revision,previousManifest,repairKeys,
          reusedFapEntry?{fap:reusedFapEntry}:{});
      }catch(e){
        fragmentNote+=" ⚠ Delta indisponível ("+(e.message||e)+"); base central gravada como recuperação.";
        ctx.driveConfig.pendingFragments=HandballFragments.pendingEntries(null,revision,e);
        saveCloudConfig();
      }
    }
    let postgameMigrationBlocked=false;
    if(plan&&deviceRole()==="live"){
      const restricted=await restrictPostgamePlan(plan,previousManifest,remote,repairKeys);
      if(restricted)plan=restricted;
      else{ plan=null; postgameMigrationBlocked=true;
        fragmentNote+=" ⚠ Migração fragmentada não é feita no iPad: sem manifesto alinhado com a base lida, só o espelho central com âmbito Ao vivo é gravado; fragmentos migram/reparam no Mac Principal."; }
      if(plan){const ps=HandballPostgameSync.assessRoleWrite({role:"live",
        payloadFragments:plan.toWrite,remoteFragments:previousManifest?.fragments||[]});
        if(ps.blockers.length)throw new Error(ps.blockers.join("\n\n"));}

    }
    postgameUnchanged=deviceRole()==="live"&&((!!plan&&!plan.toWrite.length&&!plan.diff.removed.length)||(!plan&&!localDirty&&["igual","tras"].includes(ancestryState?.relation)));
    const mirrorDue=HandballFragments.centralMirrorDue(ctx.driveConfig,today,opts.forceCentralMirror);
    const checksumRecovery=!!(remote&&remote._checksumRecovery);
    const metaRev=f=>f&&f.appProperties?Number(f.appProperties.hmRevision):NaN;
    const staleRemoteMetadata=
      previousManifest&&Number(previousManifest.revision)===expectedRevision&&
      Number.isFinite(metaRev(prefetched[HandballFragments.MANIFEST_NAME]))&&
      metaRev(prefetched[HandballFragments.MANIFEST_NAME])<expectedRevision;
    const repairWritableKeys=deviceRole()==="live"
      ? repairKeys.filter(k=>k==="meta"||k==="atletas"||k.startsWith("jogo:")) : repairKeys;
    const centralNoDelta=!!(!fragmented&&remote&&
      ["igual","tras"].includes(ancestryState?.relation)&&
      !checksumRecovery&&!staleRemoteMetadata&&!repairWritableKeys.length);
    const noDelta=!!(!checksumRecovery&&!staleRemoteMetadata&&
      !repairWritableKeys.length&&
      (centralNoDelta||
       (fragmented&&previousManifest&&plan&&!plan.toWrite.length&&
        !plan.diff.removed.length)||
       (deviceRole()==="live"&&remote&&postgameUnchanged)));
    if(noDelta){
      finalAncestry=remoteHead;
    }else if(remote||localSummary0.realGames>0){
      const contentChecksum=plan?.built?.fragments
        ?await HandballSmartSync.contentChecksumForFragments(plan.built.fragments)
        :await HandballSmartSync.contentChecksumForStore(ctx.store,
          await officialChecksumOf(ctx.store.fap,null));
      const counts=HandballSmartSync.sanitizeCounts(
        finalDatabaseSummary(revision,null,null,null));
      let parents=[];
      if(remoteHead&&localHead&&localHead.revisionId!==remoteHead.revisionId){
        if(["divergente","conflito"].includes(ancestryState.relation)&&
           HandballSmartSync.isAncestorId(localHead.revisionId,remoteHead)){
          const branch=HandballSmartSync.makeAncestry({
            revision:Math.max(1,localHead.revision),parents:[localHead],
            deviceId:ctx.driveConfig.localDeviceId,
            deviceName:deviceDisplayName(),role:deviceRole(),
            appVersion:ctx.APP_VERSION,contentChecksum,counts});
          parents=[remoteHead,branch];
        }else parents=[remoteHead,localHead];
      }else if(remoteHead)parents=[remoteHead];
      else if(localHead)parents=[localHead];
      finalAncestry=HandballSmartSync.makeAncestry({
        revision,parents,deviceId:ctx.driveConfig.localDeviceId,
        deviceName:deviceDisplayName(),role:deviceRole(),
        appVersion:ctx.APP_VERSION,contentChecksum,counts});
    }
    let saved=manifestFile||existing||null, publishedManifestChecksum=null;
    if(noDelta){
      await assertRemoteUnchanged(databaseFolderId,expectedRevision,
        (previousManifest&&previousManifest.revision)||expectedRevision,canonicalSeen);
      revision=expectedRevision;
      fragmentsWritten=0;
      fragmentsReused=plan?plan.built.fragments.length:(previousManifest?.fragments?.length||0);
      fragmentNote+=" Fragmentada: 0 fragmento(s) gravado(s), "+
        (plan?plan.built.fragments.length:0)+
        " reutilizado(s), sem alterações — manifesto não reescrito (revisão "+revision+").";
      if(mirrorDue&&!(deviceRole()==="live"&&postgameUnchanged)){
        if(await ensureLocalOfficialComplete(reusedFapEntry,reusedFapSeparate,existingFapFile)){
          const payload=await cloudDatabasePayload(revision,finalAncestry);
          const parsed=JSON.parse(payload);
          await assertCompleteDatabase(parsed,"espelho central");
          await verifyDatabaseChecksum(parsed,"base preparada para gravar");
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,revision,canonicalSeen);
          saved=await uploadCloudFile(CLOUD_DATABASE_NAME,payload,"application/json",existing||null,databaseFolderId,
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
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store._fapSeparateSaved=!!reusedFapEntry;
        store._fapChecksum=null;
      },{snapshotKeys:["_fapSeparateSaved","_fapChecksum"]});
      const fapChanged=deviceRole()!=="live"&&(!plan||plan.toWrite.some(f=>f.kind==="fap"));
      if(!reusedFapEntry&&fapChanged&&ctx.store.fap&&ctx.store.fap.escaloes){
        const fapChecksum=await HandballFragments.contentChecksum(ctx.store.fap).catch(()=>null);
        ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
          store._fapChecksum=fapChecksum;
        },{snapshotKeys:["_fapChecksum"]});
        const existingChecksum=existingFapFile&&existingFapFile.appProperties?existingFapFile.appProperties.hmFapChecksum:null;
        if(!fapChecksum){
          fragmentNote+=" ⚠ FAP separado não gravado: sem SHA-256 para o verificar.";
        }else if(existingFapFile&&existingChecksum===fapChecksum){
          fragmentNote+=" FAP separado inalterado (checksum igual), não reescrito.";
        }else{
          const fapDoc={schema:"handball_muse_fap",version:1,revision,checksum:fapChecksum,
            ancestry:finalAncestry,ancestryId:finalAncestry?.revisionId||null,
            updatedAt:new Date().toISOString(),fap:ctx.store.fap};
          assertNoLocalCredentials(fapDoc,"ficheiro FAP separado");
          const fapText=JSON.stringify(fapDoc);
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,expectedRevision,canonicalSeen);
          const savedFap=await uploadCloudFile(CLOUD_OFFICIAL_NAME,fapText,
            "application/json",existingFapFile||null,databaseFolderId,
            {appProperties:{hmFapChecksum:fapChecksum,hmRevision:String(revision)}});
          await verifyUploadedText(savedFap,fapText,"ficheiro FAP separado");
          canonicalSeen.fapId=savedFap.id;
          const fapMeta=await cloudFileMetadata(savedFap.id).catch(()=>null);
          if(fapMeta)canonicalSeen.fapModified=fapMeta.modifiedTime||canonicalSeen.fapModified;
          fragmentNote+=" FAP separado gravado e relido com checksum.";
        }
        ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
          store._fapSeparateSaved=true;
        },{snapshotKeys:["_fapSeparateSaved"]});
      }else if(reusedFapEntry){
        fragmentNote+=" FAP separado não reescrito (lazy).";
      }
      mark("fap");
      let fragmentedOk=false;
      if(fragmented&&plan){
        progress(80,"a gravar fragmentos alterados");
        try{
          const fw=await writeFragmentedCloud(revision,previousManifest,manifestFile,databaseFolderId,repairKeys,plan,
            ()=>assertRemoteUnchanged(databaseFolderId,expectedRevision,expectedRevision,canonicalSeen),
            finalAncestry);
          fragmentedOk=true;
          fragmentsWritten=fw.changed; fragmentsReused=fw.unchanged;
          publishedManifestChecksum=fw.manifest&&fw.manifest.checksum||null;
          if(fw.manifestFile&&fw.manifestFile.id){
            canonicalSeen.manifestId=fw.manifestFile.id;
            canonicalSeen.manifestChecksum=publishedManifestChecksum;
            canonicalSeen.manifestRevision=revision;
            canonicalSeen.manifestWriter=ctx.driveConfig.localDeviceId;
            const manifestMeta=await cloudFileMetadata(fw.manifestFile.id).catch(()=>null);
            if(manifestMeta)canonicalSeen.manifestModified=
              manifestMeta.modifiedTime||canonicalSeen.manifestModified;
          }
          ctx.driveConfig.pendingFragments=[];
          ctx.driveConfig.fragmentRepairKeys=deviceRole()==="live"
            ? repairKeys.filter(k=>!(k==="meta"||k==="atletas"||k.startsWith("jogo:"))) : [];
          ctx.driveConfig.lastFragmentRevision=revision;
          saveCloudConfig();
          fragmentNote+=" Fragmentada: "+fw.changed+" fragmento(s) gravado(s) e relido(s) com checksum, "+
            fw.unchanged+" reutilizado(s), manifesto na revisão "+revision+".";
          saved=manifestFile||saved;
        }catch(e){
          if(e&&(e.code==="drive-concurrent-write"||e.code==="drive-duplicate"))throw e;
          ctx.driveConfig.pendingFragments=e.pendingFragments||
            HandballFragments.pendingEntries(null,revision,e);
          saveCloudConfig();
          fragmentNote+=" ⚠ Fragmentada falhou ("+(e.message||e)+"); "+
            ctx.driveConfig.pendingFragments.length+" pendente(s) registado(s). "+
            "O manifesto antigo continua válido e a base central é gravada a seguir como recuperação.";
        }
      }
      mark("fragmentos");
      const writeMirror=!fragmented||mirrorDue||!fragmentedOk||checksumRecovery||staleRemoteMetadata;
      if(writeMirror){
        const fapComplete=await ensureLocalOfficialComplete(reusedFapEntry,reusedFapSeparate,existingFapFile);
        if(!fapComplete&&fragmentedOk){
          fragmentNote+=" ⚠ Espelho central adiado: FAP por resolver; nenhum espelho incompleto foi gravado (fragmentos/manifesto são a cópia válida).";
        }else if(!fapComplete){
          throw new Error("Integridade: FAP por resolver e sem fragmentos válidos; base central não gravada incompleta. Nada foi sobrescrito na central; sincroniza outra vez para resolver o FAP.");
        }else{
          const payload=await cloudDatabasePayload(revision,finalAncestry);
          const parsed=JSON.parse(payload);
          await assertCompleteDatabase(parsed,"espelho central");
          await verifyDatabaseChecksum(parsed,"base preparada para gravar");
          await assertRemoteUnchanged(databaseFolderId,expectedRevision,
            fragmentedOk?revision:expectedRevision,canonicalSeen);
          saved=await uploadCloudFile(CLOUD_DATABASE_NAME,payload,"application/json",existing||null,databaseFolderId,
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
        ((previousManifest&&revision===expectedRevision)?previousManifest.checksum:null),
        finalAncestry);
      const finalWriter=noDelta&&safety.summary&&safety.summary.lastWriter
        ? safety.summary.lastWriter : currentWriter(revision);
      recordKnownBase(finalSummary,finalWriter);
      let finalFragmentChecksums=null;
      if(plan&&plan.built){
        finalFragmentChecksums=Object.fromEntries(plan.built.fragments.map(f=>[f.key,f.checksum]));
        ctx.driveConfig.knownFragmentChecksums={revision,appVersion:ctx.APP_VERSION,
          fragmentVersion:HandballFragments.FRAGMENT_VERSION,
          checksums:finalFragmentChecksums};
      }else if(noDelta&&previousManifest){
        finalFragmentChecksums=Object.fromEntries(previousManifest.fragments.map(f=>[f.key,f.checksum]));
        ctx.driveConfig.knownFragmentChecksums={revision,appVersion:ctx.APP_VERSION,
          fragmentVersion:HandballFragments.FRAGMENT_VERSION,
          checksums:finalFragmentChecksums};
      }else{
        ctx.driveConfig.knownFragmentChecksums=null;
      }
      if(finalAncestry){
        ctx.driveConfig.syncAncestry=finalAncestry;
        ctx.driveConfig.syncAncestryFolderId=ctx.driveConfig.folderId;
        ctx.driveConfig.syncAncestryState={relation:"igual",label:"Igual",
          reason:"sincronizacao concluida com backup, contagens, checksum e readback",
          localHead:finalAncestry,remoteHead:finalAncestry,proven:true,
          at:new Date().toISOString()};
        const baseSaved=await saveSyncBase(finalAncestry,revision,
          publishedManifestChecksum||previousManifest?.checksum||null,
          finalFragmentChecksums,
          await officialChecksumOf(ctx.store.fap,reusedFapEntry?.checksum||null));
        fragmentNote+=" "+HandballSmartSync.ancestryText(ctx.driveConfig.syncAncestryState)+
          (baseSaved?" Base comum guardada neste aparelho para a proxima divergencia.":
            " ⚠ Base comum nao coube no armazenamento local; proxima divergencia usa fragmentos e pode pedir mais escolhas, sem perda silenciosa.");
      }
      ctx.driveConfig.lastConflict=null;
      if(ctx.driveConfig.firstConnection&&ctx.driveConfig.firstConnection.status==="confirmed")
        ctx.driveConfig.firstConnection.syncedRevision=revision;
      fragmentNote+=" "+HandballDeviceSafety.writerText(finalWriter)+".";
    }
    const derivedQueued=queueDerivedGames(revision);
    if(derivedQueued)fragmentNote+=" "+derivedQueued+" derivado(s) em segundo plano.";
    progress(100,"concluído");
    ctx.driveConfig.lastSync=new Date().toLocaleString("pt-PT");
    recordSyncDiagnostic(remote,null);
    if(ctx.localChangeCounter===snapshotCounter)
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store.pendingDriveSync=false;
      },{snapshotKeys:["pendingDriveSync"]});
    phases.total=Date.now()-syncStart;
    const timings=HandballFragments.formatSyncTimings(phases,ctx._syncStats);
    ctx.driveConfig.lastSyncTimings=timings;
    fragmentNote+=" Tempos: "+timings+".";
    ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
    saveCloudConfig(); renderCloud();
    rerenderAfterOfficialAdoption();
    cloudStatus("Base de dados sincronizada. "+timings+".");
    if(officialCalendarCount(ctx.store.fap)===0&&(reusedFapEntry||reusedFapSeparate))
      scheduleDeferredOfficial(reusedFapEntry,reusedFapSeparate);
    if(manual){
      if(!plan&&previousManifest)fragmentsReused=previousManifest.fragments.length;
      const summary=finalDatabaseSummary(revision,null,null,finalAncestry);
      const next=noDelta?"Próximo: sincroniza o outro aparelho e confirma Igual.":"Próximo: sincroniza outra vez; deve escrever 0 fragmentos.";
      mostrarMensagem("✓ Sincronizado · Igual\n"+
        "Revisão "+revision+" · "+summary.realGames+" jogos · "+
        summary.realEvents+" eventos · "+summary.atletas+" atletas\n"+
        "Fragmentos: "+fragmentsWritten+" escritos · "+fragmentsReused+" reutilizados\n"+next,
        "info",fragmentNote.trim());
    }
    return saved;
  })();
  let syncResult;
  try { syncResult=await ctx.driveSyncPromise; }
  catch(e){
    recordSyncDiagnostic(syncRemoteSeen,e);
    rerenderAfterOfficialAdoption();
    throw e;
  }
  finally { ctx.driveSyncPromise=null; ctx._syncStats=null;
    const btn=$("driveBtn"); if(btn)btn.textContent="Sincronizar Drive"; }
  // Derivados só retomam após sync com sucesso: conflito/erro parado
  // significa nada gravado, incluindo eventos.csv em segundo plano.
  resumeDerivedGames();
  return syncResult;
}
export function scheduleCloudSync(){
  if(!ctx.driveConfig || ctx.driveConfig.database === false || !ctx.driveConfig.folderChosen) return;
  if(ctx._readOnlyInspection||!deviceRole()||!firstConnectionConfirmed()) return; // so-leitura: nunca automatica
  if(isLiveLocked() && ctx.game && ctx.game.clockStart) return;
  if(!ctx.driveConfig.lastSync){
    if(document.getElementById("cloudStatus"))
      cloudStatus("Primeira sincronização aguarda Ligar e sincronizar no primeiro acesso.");
    return;
  }
  if(!ctx.driveToken || Date.now() >= ctx.driveTokenExpiry - 60000 || !navigator.onLine){
    if(typeof ctx.renderCloud === "function" && document.getElementById("cloudStatus")) renderCloud();
    return;
  }
  clearTimeout(ctx.driveSyncTimer);
  ctx.driveSyncTimer = setTimeout(() => {
    syncCloudDatabase(false).catch(e => cloudStatus("Sincronização pendente: "+(e.message || e)));
  }, 3000);
}
window.addEventListener("online", ()=>{ scheduleCloudSync(); resumeDerivedGames(); });
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "hidden" && ctx.store.pendingDriveSync) scheduleCloudSync();
  if(document.visibilityState === "visible") resumeDerivedGames();
});
resumeDerivedGames();
export async function uploadGameToCloud(){
  readCloudConfigFromInputs();
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseCloudFolder();
    cloudStatus("Pasta escolhida. Carrega outra vez para guardar este jogo na estrutura.");
    return;
  }
  const synced=await syncCloudDatabase(false);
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
  await flushDerivedGames().catch(()=>{});
  const path = cloudGamePath(ctx.game);
  cloudStatus("A guardar o jogo em handballmuse/"+path.join("/")+"…");
  const folderId = await ensureCloudPath(path);
  const csvText=csvContent(),jsonText=jsonContent();
  assertNoLocalCredentialsInText(csvText,"eventos.csv manual");
  assertNoLocalCredentialsInText(jsonText,"jogo.json manual");
  const csv = await uploadCloudFile("eventos.csv", csvText, "text/csv", undefined, folderId);
  await verifyUploadedText(csv,csvText,"eventos.csv manual");
  const json = await uploadCloudFile("jogo.json", jsonText, "application/json", undefined, folderId);
  await verifyUploadedText(json,jsonText,"jogo.json manual");
  const oppPath=[ctx.game.season,ctx.game.escalao,ctx.game.oppName,ctx.game.competition,"Jogos"];
  const oppFolderId=await ensureCloudPath(oppPath);
  const pointer={equipa:ctx.game.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
    jogos:ctx.store.games.filter(g=>!g.teste&&g.oppName===ctx.game.oppName&&g.escalao===ctx.game.escalao&&g.season===ctx.game.season&&g.competition===ctx.game.competition).map(g=>({id:g.id,data:g.date,jornada:g.jornada,
      caminhoCanonico:"handballmuse/"+cloudGamePath(g).join("/")}))};
  assertNoLocalCredentials(pointer,"indice_jogos.json manual");
  const pointerText=JSON.stringify(pointer);
  const savedPointer=await uploadCloudFile("indice_jogos.json",pointerText,"application/json",undefined,oppFolderId);
  await verifyUploadedText(savedPointer,pointerText,"indice_jogos.json manual");
  recordDerivedPath(ctx.game);
  if((ctx.driveConfig.pendingDerivedCleanups||[]).length)scheduleDerivedGames();
  ctx.driveConfig.lastUpload = new Date().toLocaleString("pt-PT");
  saveCloudConfig(); renderCloud();
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    g.driveSavedAt=new Date().toISOString();
  },{validate:"lifecycle",snapshot:false});
  save();
  mostrarMensagem("Base de dados sincronizada.\n\nJogo guardado em:\nhandballmuse/"+path.join("/")+"\n\n"+csv.name+"\n"+json.name);
}
export const cloudAction = fn => async () => {
  try { await fn(); }
  catch(e){
    $("driveDetails").open = true;
    const msg=translateCloudError(e);
    cloudStatus(msg); mostrarMensagem(msg);
  }
};
export const api = registerModule("09h-drive-sync.mjs", { syncCloudDatabase, scheduleCloudSync, uploadGameToCloud, cloudAction }, "drive");
