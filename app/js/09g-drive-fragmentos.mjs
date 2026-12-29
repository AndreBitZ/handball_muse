// handball_muse dominio drive: 09g-drive-fragmentos.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.137.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.137.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.137.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.137.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.137.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.137.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.137.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.137.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.137.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.137.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.137.0";
import { CloudFilesAdapter, OfficialDataAdapter } from "./00e-adaptadores.mjs?v=v8.137.0";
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
import { currentWriter } from "./09d-drive-inspeccao.mjs?v=v8.137.0";
import { assertCompleteDatabase, sha256Hex, syncStoreView, verifyDatabaseChecksum } from "./09e-drive-merge.mjs?v=v8.137.0";
// __HM_BODY__
// Leitura por caminho sem criar pastas: ler nunca escreve na Drive.
export async function findCloudPathFile(parts,opts){
  // Medida 4: IDs reutilizados; fragmento imutavel por checksum nao precisa
  // de nova pesquisa de pastas em cada sincronizacao. Na escrita
  // (opts.validate) o ID em cache e revalidado: ficheiro apagado nao pode
  // fazer o manifesto apontar para o vazio.
  const cacheKey="path/"+parts.join("/");
  ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
  if(ctx.driveConfig.fileIds[cacheKey]){
    const cachedId=ctx.driveConfig.fileIds[cacheKey];
    if(!(opts&&opts.validate)) return {id:cachedId,name:parts[parts.length-1]};
    const meta=await cloudFileMetadata(cachedId);
    if(meta&&!meta.trashed) return {id:cachedId,name:parts[parts.length-1]};
    delete ctx.driveConfig.fileIds[cacheKey]; saveCloudConfig();
  }
  let parentId = ctx.driveConfig.folderId; if(!parentId) return null;
  const walked=[];
  for(let i=0;i<parts.length-1;i++){
    walked.push(parts[i]);
    const cached = ctx.driveConfig.folderIds[walked.join("/")];
    const folder = cached ? {id:cached}
      : await findCloudChild(parts[i],parentId,CloudFilesAdapter.folderMimeType);
    if(!folder) return null;
    parentId = folder.id;
  }
  const found=(await findCloudFile(parts[parts.length-1],parentId)) || null;
  if(found){ ctx.driveConfig.fileIds[cacheKey]=found.id; saveCloudConfig(); }
  return found;
}
export function officialCalendarCount(fap){ return OfficialDataAdapter.calendarCount(fap); }
export async function databaseCoreChecksum(db){
  const core={revision:db.revision,current:db.current,atletas:db.atletas||{},
    games:db.games,deletedGames:db.deletedGames||{}};
  if(db.treinos!==undefined||db.deletedTreinos!==undefined){
    core.treinos=db.treinos||[];core.deletedTreinos=db.deletedTreinos||{};}
  if(db.deletedAtletas!==undefined)core.deletedAtletas=db.deletedAtletas||{};
  if(Number(db.checksumVersion)>=2){core.fap=db.fap||null;core.fapChecksum=db.fapChecksum||null;core.equipas=db.equipas||[];}
  return sha256Hex(JSON.stringify(core));
}
export function recordSyncDiagnostic(remote,error){
  ctx.driveConfig.lastSyncAttempt=new Date().toLocaleString("pt-PT");
  if(remote){
    ctx.driveConfig.lastRemoteRevision=Number(remote.revision)||null;
    ctx.driveConfig.lastRemoteCalendarCount=officialCalendarCount(remote.fap);
  }
  ctx.driveConfig.lastSyncError=error?String(error.message||error):null;
  saveCloudConfig();
}
export function localOfficialNeedsRemote(remoteRevision){
  if(officialCalendarCount(ctx.store.fap)===0)return true;
  const known=Math.max(Number(ctx.driveConfig.lastRevision)||0,
    Number(ctx.driveConfig.lastFragmentRevision)||0);
  return Number(remoteRevision)>known;
}
export function rerenderAfterOfficialAdoption(){
  if(typeof ctx.weekendCacheWrite==="function"&&officialCalendarCount(ctx.store.fap)>0){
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
    }else if(tab==="coach"&&typeof ctx.renderCoachTab==="function"){
      if(typeof ctx.redrawPreserving==="function")ctx.redrawPreserving("coach",ctx.renderCoachTab);
      else ctx.renderCoachTab();
    }else if(tab==="calendario")callModule("renderCalendarTab");
  }catch(e){}
}
export async function resolveRemoteOfficial(remote,databaseFolderId,opts){
  if(remote.fap && remote.fap.ref && !remote.fap.escaloes){
    const fapFile=await findCloudFile(CLOUD_OFFICIAL_NAME,databaseFolderId);
    if(!fapFile){
      if(!(ctx.store.fap && ctx.store.fap.escaloes))
        throw new Error("Integridade: base referencia FAP separado mas o ficheiro falta na Drive. Nada foi sobrescrito.");
    }else if(opts&&opts.lazy&&!localOfficialNeedsRemote(remote.revision)){
      // Medida 3: calendario/plantel local compacto primeiro; bloco FAP
      // completo entra em segundo plano depois da sincronizacao.
      remote._fapSeparateFile=fapFile; remote.fap=ctx.store.fap||remote.fap;
    }else{
      const fapDoc=await cloudFetch(CloudFilesAdapter.mediaUrl(fapFile.id));
      if(!fapDoc || !fapDoc.fap || !fapDoc.fap.escaloes)
        throw new Error("Integridade: ficheiro FAP separado inválido. Nada foi sobrescrito.");
      const calc=await HandballFragments.contentChecksum(fapDoc.fap).catch(()=>null);
      const declared=fapDoc.checksum||remote.fap.checksum||(fapFile.appProperties||{}).hmFapChecksum;
      if(declared && calc && declared!==calc){
        // Escritor externo pode deixar wrapper/metadados da revisao anterior
        // com conteudo novo valido. Calendario presente + revisao do doc
        // nao inferior a base: adoptar e reparar checksum na proxima escrita,
        // em vez de prender o aparelho sem calendario.
        if(officialCalendarCount(fapDoc.fap)>0&&(Number(fapDoc.revision)||0)>=(Number(remote.revision)||0)){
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
export const FRAG_CACHE_KEY="muse_andebol_fragment_cache_v1";
export const FRAG_CACHE_MAX_CHARS=1500000;
export const FRAG_CACHE_MAX_ENTRIES=60;
export let fragCacheQuotaWarned=false;
export function fragCacheWarn(){
  if(fragCacheQuotaWarned) return; fragCacheQuotaWarned=true;
  const msg="Cache local de fragmentos cheia (quota do browser): a sincronização continua sem cache local, só mais lenta. Nada foi apagado dos dados.";
  if(document.getElementById("cloudStatus"))cloudStatus(msg);
  mostrarMensagem(msg);
}
export function fragCacheRead(){
  try{ const raw=localStorage.getItem(FRAG_CACHE_KEY);
    const parsed=raw?JSON.parse(raw):{};
    return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};
  }catch(e){ try{localStorage.removeItem(FRAG_CACHE_KEY);}catch(e2){} return {}; }
}
export function fragCacheGet(checksum){ const c=fragCacheRead(); return c[checksum]||null; }
export function fragCachePut(checksum,frag){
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
export function fragCacheEvict(checksum){ try{const c=fragCacheRead();delete c[checksum];localStorage.setItem(FRAG_CACHE_KEY,JSON.stringify(c));}catch(e){} }
// Le manifesto+fragmentos se existirem e forem validos. Devolve remote null
// (com manifesto, para diff) se a central for mais nova. Lanca erro com
// .manifestFile/.manifest se o manifesto existir mas nao validar: quem
// chama cai para a central antiga, ou recusa se nao houver central.
export async function readFragmentedRemote(databaseFolderId,existingCentral,prefetched){
  const manifestFile=(prefetched&&prefetched[HandballFragments.MANIFEST_NAME]) ||
    await findCloudFile(HandballFragments.MANIFEST_NAME,databaseFolderId);
  if(!manifestFile) return {remote:null,manifest:null,manifestFile:null,source:null};
  let manifest=null;
  try{
    manifest=await cloudFetch(CloudFilesAdapter.mediaUrl(manifestFile.id));
    await HandballFragments.validateManifest(manifest);
    const hint=existingCentral && existingCentral.appProperties
      ? Number(existingCentral.appProperties.hmRevision) : NaN;
    if(existingCentral && Number.isFinite(hint) && manifest.revision < hint)
      return {remote:null,manifest,manifestFile,source:"central-mais-nova"};
    const byKey={}; let cacheHits=0; const reuseKinds=[];
    await HandballFragments.mapLimit(manifest.fragments,4,async entry=>{
      const cached=fragCacheGet(entry.checksum);
      if(entry.kind==="fap" && !cached && !localOfficialNeedsRemote(manifest.revision)){ reuseKinds.push("fap"); return; }
      if(cached && cached.checksum===entry.checksum && cached.key===entry.key){ byKey[entry.key]=cached; cacheHits++; return; }
      const file=await findCloudPathFile(entry.path);
      if(!file){ const err=new Error("Fragmento em falta na Drive: "+entry.key+" ("+entry.path.join("/")+")");
        err.fragmentKey=entry.key; throw err; }
      try{ byKey[entry.key]=await cloudFetch(CloudFilesAdapter.mediaUrl(file.id)); }
      catch(e){ // ID em cache stale: pesquisar uma vez e repetir
        delete ctx.driveConfig.fileIds["path/"+entry.path.join("/")]; saveCloudConfig();
        const retry=await findCloudPathFile(entry.path);
        if(!retry) throw e;
        byKey[entry.key]=await cloudFetch(CloudFilesAdapter.mediaUrl(retry.id));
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
      const central=await cloudFetch(CloudFilesAdapter.mediaUrl(existingCentral.id));
      await verifyDatabaseChecksum(central,"base lida da Drive");
      if((Number(central.revision)||0) > manifest.revision){
        await resolveRemoteOfficial(central,databaseFolderId,{lazy:true});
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
export async function planFragmentedCloud(revision,previousManifest,repairKeys,reuseEntries){
  ctx.store.games.forEach(classifyGame);
  const built=await HandballFragments.buildFragments(syncStoreView(),revision,
    {gamePathParts:cloudGamePath,reuseEntries:reuseEntries||{}});
  const diff=HandballFragments.diffFragments(built.fragments,previousManifest);
  const repair=new Set(repairKeys||[]);
  const toWrite=[...diff.changed];
  // Inalterados: manifesto imutavel manda, sem pesquisar existencia um a um.
  // So reparacao explicita volta a entrar na escrita.
  diff.unchanged.forEach(f=>{ if(repair.has(f.key)&&!f.reused) toWrite.push(f); });
  return {built,diff,toWrite,repair};
}
export async function writeFragmentedCloud(revision,previousManifest,manifestFile,databaseFolderId,repairKeys,plan,assertBeforeManifest){
  let built,diff,toWrite,repair;
  // Defesa em profundidade: mesmo com plano errado, o Mac nunca grava
  // fragmento fora de posjogo/meta/playbook/recuperacao/coachos/gestao.
  if(deviceRole()==="postgame"&&plan&&plan.toWrite&&
     plan.toWrite.some(f=>!HandballPostgameSync.POSTGAME_WRITABLE_KINDS.includes(f.kind)))
    throw new Error("Âmbito de escrita do Mac: plano fragmentado com fragmentos proibidos ("+
      plan.toWrite.filter(f=>!HandballPostgameSync.POSTGAME_WRITABLE_KINDS.includes(f.kind))
        .map(f=>f.key).join(", ")+"). Nada foi gravado.");
  try{
    const planned=plan||await planFragmentedCloud(revision,previousManifest,repairKeys);
    built=planned.built; diff=planned.diff; toWrite=planned.toWrite; repair=planned.repair;
  }catch(e){ e.pendingFragments=HandballFragments.pendingEntries(null,revision,e); throw e; }
  const remaining=new Set(toWrite);
  try{
    const folders={};
    await HandballFragments.mapLimit([...new Set(toWrite.map(f=>f.path.slice(0,-1).join("/")))],3,async k=>{
      folders[k]=await ensureCloudPath(k.split("/"));
    });
    toWrite.forEach(f=>{assertNoLocalCredentials(f.data,"fragmento "+f.key);assertNoLocalCredentialsInText(f.content,"fragmento "+f.key);});
    await HandballFragments.mapLimit(toWrite,3,async f=>{
      const already=await findCloudPathFile(f.path,{validate:true});
      if(!already){
        const up=await uploadCloudFile(f.fileName,f.content,"application/json",null,folders[f.path.slice(0,-1).join("/")]);
        ctx.driveConfig.fileIds["path/"+f.path.join("/")]=up.id;
      }else if(repair.has(f.key)){
        await uploadCloudFile(f.fileName,f.content,"application/json",already,folders[f.path.slice(0,-1).join("/")]);
      }
      fragCachePut(f.checksum,JSON.parse(f.content));
      remaining.delete(f);
    });
    saveCloudConfig();
    // Relê fragmentos alterados ANTES de publicar manifesto novo.
    await HandballFragments.mapLimit(toWrite,3,async f=>{
      const file=await findCloudPathFile(f.path,{validate:true});
      if(!file)throw new Error("Leitura de volta: fragmento "+f.key+" não encontrado na Drive.");
      const back=await cloudFetch(CloudFilesAdapter.mediaUrl(file.id));
      const calc=await HandballFragments.fragmentChecksum(back.kind,back.key,back.data);
      if(calc!==f.checksum||back.checksum!==f.checksum)
        throw new Error("Leitura de volta: checksum não bate no fragmento "+f.key+". Manifesto antigo continua válido.");
    });
    // Reutilizados têm de existir: manifesto nunca aponta para o vazio.
    const reused=built.fragments.filter(f=>f.reused||!toWrite.includes(f));
    await HandballFragments.mapLimit(reused,3,async f=>{
      const file=await findCloudPathFile(f.path,{validate:true});
      if(!file)throw new Error("Fragmento reutilizado em falta na Drive: "+f.key+". Manifesto novo não publicado; sincroniza para reparar.");
    });
    const manifest=await HandballFragments.buildManifest(built.fragments,revision,previousManifest,
      new Date().toISOString(),currentWriter(revision));
    assertNoLocalCredentials(manifest,"manifesto");
    // Prioridade 3: reler identidade canonica imediatamente antes de
    // publicar o manifesto. Fragmentos imutaveis ja gravados nao sao
    // referenciados se outro aparelho ganhou a corrida entretanto.
    if(typeof assertBeforeManifest==="function")await assertBeforeManifest();
    const savedManifest=await uploadCloudFile(HandballFragments.MANIFEST_NAME,JSON.stringify(manifest),
      "application/json",manifestFile||null,databaseFolderId,
      {appProperties:{hmRevision:String(revision)}});
    // Leitura de volta: manifesto relido e validado (checksum inclui
    // escritor), fragmentos alterados relidos e checksum conferido.
    const manifestBack=await cloudFetch(CloudFilesAdapter.mediaUrl(savedManifest.id));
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
// os casos. So escreve posjogo/meta/playbook/recuperacao/coachos/gestao; os outros fragmentos reutilizam as
// entradas do manifesto. Sem manifesto alinhado com a base lida (sem
// manifesto, central mais nova ou fragmento proibido sem entrada
// anterior) nao ha migracao fragmentada pelo Mac: devolve null e a
// sincronizacao grava so o espelho central com ambito forcado, ate o
// iPad migrar/reparar os fragmentos.
export async function restrictPostgamePlan(plan,previousManifest,remote,repairKeys){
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
export function postgameUnchangedVsRemote(remote){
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
  if(canon(HandballPlaybook.normalizePlaybook(ctx.store.playbook))!==
     canon(HandballPlaybook.normalizePlaybook(remote.playbook)))return false;
  if(canon(HandballRecovery.normalizeRecovery(ctx.store.recuperacao))!==
     canon(HandballRecovery.normalizeRecovery(remote.recuperacao)))return false;
  if(canon(HandballCoachCoverage.normalizeCoachOsPrefs(ctx.store.coachOs))!==
     canon(HandballCoachCoverage.normalizeCoachOsPrefs(remote.coachOs)))return false;
  if(canon(HandballGestao.normalizeGestao(ctx.store.gestao))!==
     canon(HandballGestao.normalizeGestao(remote.gestao)))return false;
  return canon(prefsOf(ctx.store))===canon(prefsOf(remote));
}
// Guarda de concorrencia: reler identidade canonica antes de gravar e
// imediatamente antes de publicar manifesto/central. Drive nao tem
// compare-and-swap, por isso a janela final e pequena mas nao zero; o
// que ela impede e o ultimo-ganha silencioso detectavel, incluindo
// mesma revisao com ficheiro/conteudo/escritor diferente.
export function canonicalSnapshot(prefetched,remote,previousManifest){
  const central=prefetched&&prefetched[CLOUD_DATABASE_NAME]||null;
  const manifest=prefetched&&prefetched[HandballFragments.MANIFEST_NAME]||null;
  const fap=prefetched&&prefetched[CLOUD_OFFICIAL_NAME]||null;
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
export async function assertRemoteUnchanged(databaseFolderId,expectedRevision,ownRevision,snapshot){
  const found=await findCloudFiles(
    [CLOUD_DATABASE_NAME,HandballFragments.MANIFEST_NAME,CLOUD_OFFICIAL_NAME],databaseFolderId);
  const central=found[CLOUD_DATABASE_NAME]||null;
  const manifest=found[HandballFragments.MANIFEST_NAME]||null;
  const fap=found[CLOUD_OFFICIAL_NAME]||null;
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
      const current=await cloudFetch(CloudFilesAdapter.mediaUrl(manifest.id));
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
export async function rotateBackups(backupFolderId){
  const q="'"+backupFolderId+"' in parents and trashed = false";
  const found=await cloudFetch(CloudFilesAdapter.listFieldsUrl(q,"files(id,name,modifiedTime)",100));
  const plan=HandballFragments.backupRetention(found.files||[]);
  // Lixo recuperavel, nunca delete permanente; politica em 13-fragmentos.
  await HandballFragments.mapLimit(plan.trash,3,f=>cloudFetch(
    CloudFilesAdapter.fileUrl(f.id),
    {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})}));
  return plan;
}
export async function fetchDeferredOfficial(reusedEntry,separateFile){
  // Medida 3: bloco FAP completo depois da sincronizacao, sem bloquear.
  // Adota o remoto localmente; nao marca pendente nem reescreve a Drive.
  try{
    let fap=null;
    if(reusedEntry){
      const file=await findCloudPathFile(reusedEntry.path);
      if(!file) return false;
      const frag=await cloudFetch(CloudFilesAdapter.mediaUrl(file.id));
      const calc=await HandballFragments.fragmentChecksum(frag.kind,frag.key,frag.data);
      if(calc!==reusedEntry.checksum) return false;
      fragCachePut(reusedEntry.checksum,frag);
      fap=frag.data&&frag.data.fap;
    }else if(separateFile){
      const doc=await cloudFetch(CloudFilesAdapter.mediaUrl(separateFile.id));
      fap=doc&&doc.fap;
      if(fap&&fap.escaloes){
        const calc=await HandballFragments.contentChecksum(fap).catch(()=>null);
        const declared=(doc&&doc.checksum)||
          (separateFile.appProperties&&separateFile.appProperties.hmFapChecksum);
        if(declared&&calc!==declared&&officialCalendarCount(fap)===0) return false; // sem calendario, nao adoptar FAP nao verificado
      }
    }
    if(fap&&fap.escaloes){
      ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
        store.fap=HandballFragments.chooseOfficial(store.fap,fap);
      },{snapshotKeys:["fap"]});
      ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
      rerenderAfterOfficialAdoption();
      return true;
    }
  }catch(e){/* lazy: proxima abertura/sync tenta outra vez */}
  return false;
}
export function scheduleDeferredOfficial(reusedEntry,separateFile){
  if(!reusedEntry&&!separateFile)return;
  const run=()=>{ ctx._deferredFapPromise=fetchDeferredOfficial(reusedEntry,separateFile); };
  if(typeof requestIdleCallback==="function")requestIdleCallback(run,{timeout:5000});
  else setTimeout(run,0);
}
// Resolver o FAP completo local antes de gravar espelho/backup: lazy
// (fragmento reutilizado ou ficheiro separado) e descarregado e
// verificado agora; sem resolucao, o espelho e adiado, nunca incompleto.
export async function ensureLocalOfficialComplete(reusedFapEntry,reusedFapSeparate,existingFapFile){
  if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
  if(reusedFapEntry||reusedFapSeparate){
    await fetchDeferredOfficial(reusedFapEntry,reusedFapSeparate);
    if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
  }
  if(existingFapFile){
    try{
      const doc=await cloudFetch(CloudFilesAdapter.mediaUrl(existingFapFile.id));
      if(doc&&doc.fap&&doc.fap.escaloes){
        const calc=await HandballFragments.contentChecksum(doc.fap).catch(()=>null);
        const declared=doc.checksum||
          (existingFapFile.appProperties&&existingFapFile.appProperties.hmFapChecksum);
        if(!declared||calc===declared){
          ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
            store.fap=HandballFragments.chooseOfficial(store.fap,doc.fap);
          },{snapshotKeys:["fap"]});
          if(ctx.store.fap&&ctx.store.fap.escaloes) return true;
        }
      }
    }catch(e){/* sem resolucao: espelho adiado, nao incompleto */}
  }
  // Ausente/legacy embute como esta; so referencia lazy bloqueia.
  return !HandballFragments.officialIsRefPlaceholder(ctx.store.fap);
}
export async function completeRemoteForBackup(remote,databaseFolderId){
  const copy=JSON.parse(JSON.stringify(remote));
  delete copy._reusedFragmentEntries; delete copy._fapSeparateFile;
  delete copy._fragmentCacheHits; delete copy._fapIncomplete;
  if(HandballFragments.officialIsRefPlaceholder(copy.fap)||remote._fapIncomplete){
    const reused=remote._reusedFragmentEntries&&remote._reusedFragmentEntries.fap;
    if(reused){
      const file=await findCloudPathFile(reused.path,{validate:true});
      if(!file) throw new Error("fragmento FAP em falta na Drive");
      const frag=await cloudFetch(CloudFilesAdapter.mediaUrl(file.id));
      const calc=await HandballFragments.fragmentChecksum(frag.kind,frag.key,frag.data);
      if(calc!==reused.checksum||!frag.data||!frag.data.fap||!frag.data.fap.escaloes)
        throw new Error("fragmento FAP nao verificavel");
      copy.fap=frag.data.fap;
    }else if(HandballFragments.officialIsRefPlaceholder(copy.fap)){
      await resolveRemoteOfficial(copy,databaseFolderId,{});
      if(HandballFragments.officialIsRefPlaceholder(copy.fap)&&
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
  copy.gestao=HandballGestao.normalizeGestao(copy.gestao);
  copy.gestaoChecksum=await HandballFragments.contentChecksum(copy.gestao).catch(()=>null);
  await assertCompleteDatabase(copy,"backup");
  await verifyDatabaseChecksum(copy,"backup");
  return copy;
}
export const api = registerModule("09g-drive-fragmentos.mjs", { fetchDeferredOfficial, findCloudPathFile, resolveRemoteOfficial, readFragmentedRemote, planFragmentedCloud, writeFragmentedCloud, assertRemoteUnchanged, rotateBackups }, "drive");
