// handball_muse dominio drive: 09h-drive-sync.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.100.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.100.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.100.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.100.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.100.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.100.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.100.0";
import { DriveAdapter } from "./00e-adaptadores.mjs?v=v8.100.0";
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
import { assertPostMergeNoUnexpectedShrink, assertRoleWriteScope, assertSyncSafety, currentWriter, enforcePostgameScope, finalDatabaseSummary, recordKnownBase, summaryReadBackMatches, verifyCentralReadBack } from "./09d-drive-inspeccao.mjs?v=v8.100.0";
import { assertCompleteDatabase, driveDatabasePayload, mergeDriveDatabase, syncGames, validateDatabaseObject, verifyDatabaseChecksum } from "./09e-drive-merge.mjs?v=v8.100.0";
import { queueDerivedGames, recordDerivedPath, resumeDerivedGames, scheduleDerivedGames, shellSyncBlock, verifyUploadedText } from "./09f-drive-derivados.mjs?v=v8.100.0";
import { assertRemoteUnchanged, canonicalSnapshot, completeRemoteForBackup, ensureLocalFapComplete, fapCalendarCount, fetchDeferredFap, localFapNeedsRemote, planFragmentedDrive, postgameUnchangedVsRemote, readFragmentedRemote, recordSyncDiagnostic, rerenderAfterFapAdoption, resolveRemoteFap, restrictPostgamePlan, rotateBackups, scheduleDeferredFap, writeFragmentedDrive } from "./09g-drive-fragmentos.mjs?v=v8.100.0";
// __HM_BODY__
export async function syncDriveDatabase(manual,opts){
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
      remote = await driveFetch(DriveAdapter.mediaUrl(existing.id));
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
          const backupBack=await driveFetch(DriveAdapter.mediaUrl(savedBackup.id));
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
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store._fapSeparateSaved=!!reusedFapEntry;
        store._fapChecksum=null;
      },{snapshotKeys:["_fapSeparateSaved","_fapChecksum"]});
      const fapChanged=deviceRole()!=="postgame"&&(!plan||plan.toWrite.some(f=>f.kind==="fap"));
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
    if(ctx.localChangeCounter===snapshotCounter)
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store.pendingDriveSync=false;
      },{snapshotKeys:["pendingDriveSync"]});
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
export function scheduleDriveSync(){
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
export async function uploadGameToDrive(){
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
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    g.driveSavedAt=new Date().toISOString();
  },{validate:"lifecycle",snapshot:false});
  save();
  mostrarMensagem("Base de dados sincronizada.\n\nJogo guardado em:\nhandballmuse/"+path.join("/")+"\n\n"+csv.name+"\n"+json.name);
}
export const driveAction = fn => async () => {
  try { await fn(); }
  catch(e){
    $("driveDetails").open = true;
    const msg=translateDriveError(e);
    driveStatus(msg); mostrarMensagem(msg);
  }
};
export const api = registerModule("09h-drive-sync.mjs", { syncDriveDatabase, scheduleDriveSync, uploadGameToDrive, driveAction }, "drive");
