// handball_muse dominio drive: 09f-drive-derivados.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.126.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.126.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.126.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.126.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.126.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.126.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.126.0";
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.126.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.126.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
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
import { syncGames } from "./09e-drive-merge.mjs?v=v8.126.0";
// __HM_BODY__
// Assinatura incremental por conteudo (nao so updatedAt/contagens):
// editar zona/jogadora/resultado/plantel/nome/video muda a assinatura e
// os derivados sao regravados. cyrb53 com duas sementes + comprimento.
export function derivedKeyOf(g){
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
export async function verifyUploadedText(saved,expectedText,label){
  if(!saved||!saved.id)throw new Error("Leitura de volta: "+label+" sem id devolvido pela Drive.");
  const back=await cloudFetch(CloudFilesAdapter.mediaUrl(saved.id),{rawText:true});
  if(String(back)!==String(expectedText))
    throw new Error("Leitura de volta de "+label+" não bate com o conteúdo gravado. Fica pendente; a base canónica não foi alterada por este derivado.");
  return true;
}

export function derivedRegistry(){
  if(!ctx.driveConfig.derivedPaths||typeof ctx.driveConfig.derivedPaths!=="object")
    ctx.driveConfig.derivedPaths={};
  return ctx.driveConfig.derivedPaths;
}
export function derivedEntryForGame(g){
  classifyGame(g);
  return {gameId:g.id,path:cloudGamePath(g),
    oppPath:HandballOrganization.cloudOpponentPathParts(g,ctx.store&&ctx.store.organizacao),
    season:g.season,escalao:g.escalao,oppName:g.oppName,competition:g.competition,
    countryId:g.countryId||null,countryName:g.countryName||"Portugal",
    competitionEntityId:g.competitionEntityId||null,competitionName:g.competitionName||null,
    phaseEntityId:g.phaseEntityId||null,phaseLabel:g.phaseLabel||null,
    clubId:g.clubId||null,teamEntityId:g.teamEntityId||null,oppClubId:g.oppClubId||null,
    oppClubName:g.oppClubName||null,oppTeamEntityId:g.oppTeamEntityId||null,
    oppTeamEntityName:g.oppTeamEntityName||null,
    updatedAt:new Date().toISOString()};
}
export function samePath(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.join("/")===b.join("/");}
export function queueDerivedCleanup(entry,reason){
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
export function recordDerivedPath(g){
  const entry=derivedEntryForGame(g);
  const old=derivedRegistry()[g.id];
  if(old&&(!samePath(old.path,entry.path)||!samePath(old.oppPath,entry.oppPath)))
    queueDerivedCleanup(old,"jogo-mudou-de-caminho");
  derivedRegistry()[g.id]=entry;
  saveCloudConfig();
  return entry;
}
export async function findCloudFolderPath(parts){
  let parentId=ctx.driveConfig.folderId;
  if(!parentId)return null;
  for(const name of parts||[]){
    const folder=await findCloudChild(name,parentId,CloudFilesAdapter.folderMimeType);
    if(!folder)return null;
    parentId=folder.id;
  }
  return parentId;
}
export async function trashDerivedFile(folderId,name){
  const file=await findCloudFile(name,folderId);
  if(!file)return false;
  await cloudFetch(CloudFilesAdapter.fileUrl(file.id),
    {method:"PATCH",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({trashed:true})});
  return true;
}
export async function processDerivedCleanups(generation){
  const cleanups=[...(ctx.driveConfig.pendingDerivedCleanups||[])];
  if(!cleanups.length)return {done:0,failed:[]};
  const aliveGames=syncGames().filter(g=>!g.teste);
  const alivePaths=new Set(aliveGames.map(g=>cloudGamePath(g).join("/")));
  const doneKeys=new Set(),failed=[];
  for(const cleanup of cleanups){
    try{
      if(!derivedCanRun()||Number(ctx.driveConfig.configGeneration||0)!==generation)
        throw new Error("Configuração/papel/credenciais mudaram durante limpeza de derivados.");
      if(!alivePaths.has((cleanup.path||[]).join("/"))){
        const folderId=await findCloudFolderPath(cleanup.path);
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
          const saved=await uploadCloudFile("derivado_apagado.json",text,
            "application/json",undefined,folderId);
          await verifyUploadedText(saved,text,"derivado_apagado.json");
        }
      }
      const oppFolderId=await findCloudFolderPath(cleanup.oppPath);
      if(oppFolderId){
        const pointer={equipa:cleanup.oppTeamEntityName||cleanup.oppName,clube:cleanup.oppClubName||null,equipaId:cleanup.oppTeamEntityId||null,escalao:cleanup.escalao,
          nota:"Índice de apontadores. O registo canónico vive nos fragmentos/manifesto e no espelho central.",
          jogos:aliveGames.filter(x=>(cleanup.oppTeamEntityId?x.oppTeamEntityId===cleanup.oppTeamEntityId:x.oppName===cleanup.oppName&&x.escalao===cleanup.escalao)&&x.season===cleanup.season&&
            (cleanup.phaseEntityId?x.phaseEntityId===cleanup.phaseEntityId:
              x.competition===cleanup.competition))
            .map(x=>({id:x.id,data:x.date,jornada:x.jornada,
              caminhoCanonico:"handballmuse/"+cloudGamePath(x).join("/")}))};
        assertNoLocalCredentials(pointer,"indice_jogos.json limpeza derivado");
        const text=JSON.stringify(pointer);
        const saved=await uploadCloudFile("indice_jogos.json",text,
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
  saveCloudConfig();
  return {done:doneKeys.size,failed};
}
export function queueDerivedGames(revision){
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
  saveCloudConfig();
  scheduleDerivedGames();
  return changed.length+cleanupsQueued;
}
export function derivedCanRun(){
  return !!(!ctx._readOnlyInspection&&ctx.driveConfig&&ctx.driveConfig.folderChosen&&ctx.driveConfig.folderId&&
    ctx.driveConfig.clientId&&ctx.driveConfig.apiKey&&
    deviceRole()==="live"&&firstConnectionConfirmed()&&
    ctx.driveToken&&ctx.driveTokenClientId===ctx.driveConfig.clientId&&
    Date.now()<ctx.driveTokenExpiry-60000);
}
export function scheduleDerivedGames(){
  if(ctx._derivedTimer||ctx._derivedPromise) return;
  if(!(ctx.driveConfig.pendingDerivedKeys||[]).length&&
     !(ctx.driveConfig.pendingDerivedCleanups||[]).length) return;
  const run=()=>{ ctx._derivedTimer=null; flushDerivedGames().catch(()=>{}); };
  if(typeof requestIdleCallback==="function") ctx._derivedTimer=requestIdleCallback(run,{timeout:4000});
  else ctx._derivedTimer=setTimeout(run,0);
}
// Retomar derivados ao reabrir: so com token valido (nunca abrir popup
// OAuth sozinho); sem token, a fila fica e retoma apos ligar/sincronizar.
export function resumeDerivedGames(){
  if(!((ctx.driveConfig&&ctx.driveConfig.pendingDerivedKeys||[]).length||
       (ctx.driveConfig&&ctx.driveConfig.pendingDerivedCleanups||[]).length)) return false;
  if(!derivedCanRun()) return false;
  scheduleDerivedGames(); return true;
}
export async function flushDerivedGames(){
  if(ctx._derivedPromise) return ctx._derivedPromise;
  const keys=[...(ctx.driveConfig.pendingDerivedKeys||[])];
  const cleanupCount=(ctx.driveConfig.pendingDerivedCleanups||[]).length;
  if(!keys.length&&!cleanupCount) return 0;
  if(!derivedCanRun()){
    if(document.getElementById("cloudStatus"))
      cloudStatus(deviceRole()==="postgame"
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
        const folderId=await ensureCloudPath(cloudGamePath(g));
        const csv=csvContent(g),json=jsonContent(g);
        assertNoLocalCredentialsInText(csv,"eventos.csv derivado");
        assertNoLocalCredentialsInText(json,"jogo.json derivado");
        const savedCsv=await uploadCloudFile("eventos.csv",csv,"text/csv",undefined,folderId);
        await verifyUploadedText(savedCsv,csv,"eventos.csv derivado");
        const savedJson=await uploadCloudFile("jogo.json",json,"application/json",undefined,folderId);
        await verifyUploadedText(savedJson,json,"jogo.json derivado");
        if(derivedKeyOf(g)===keyAtStart){
          g.derivedKey=keyAtStart; g.derivedRevision=revision; done.add(g.id);
        } // mudou durante a gravacao: fica pendente para regravar
      }catch(e){ errors.push(e); }
    });
    const doneGames=games.filter(g=>done.has(g.id));
    const oppKeys=[...new Map(doneGames.map(g=>[(g.oppTeamEntityId||g.season+"|"+g.escalao+"|"+g.oppName)+"|"+(g.phaseEntityId||g.competition),g])).values()];
    await HandballFragments.mapLimit(oppKeys,2,async g=>{
      try{
        const oppFolderId=await ensureCloudPath(HandballOrganization.cloudOpponentPathParts(g,ctx.store&&ctx.store.organizacao));
        const pointer={pais:g.countryName||"Portugal",paisId:g.countryId||null,epoca:g.season,equipa:g.oppTeamEntityName||g.oppName,clube:g.oppClubName||null,equipaId:g.oppTeamEntityId||null,escalao:g.escalao,competicao:g.competitionName||g.competition,competicaoId:g.competitionEntityId||null,fase:g.phaseLabel||null,faseId:g.phaseEntityId||null,nota:"Índice de apontadores. O registo canónico vive nos fragmentos/manifesto e no espelho central.",
          jogos:syncGames().filter(x=>!x.teste&&(g.oppTeamEntityId?x.oppTeamEntityId===g.oppTeamEntityId:x.oppName===g.oppName&&x.escalao===g.escalao)&&x.season===g.season&&(g.phaseEntityId?x.phaseEntityId===g.phaseEntityId:x.competition===g.competition))
            .map(x=>({id:x.id,data:x.date,jornada:x.jornada,
              caminhoCanonico:"handballmuse/"+cloudGamePath(x).join("/")}))};
        assertNoLocalCredentials(pointer,"indice_jogos.json derivado");
      const pointerText=JSON.stringify(pointer);
      const savedPointer=await uploadCloudFile("indice_jogos.json",pointerText,"application/json",undefined,oppFolderId);
      await verifyUploadedText(savedPointer,pointerText,"indice_jogos.json derivado");
      }catch(e){
        errors.push(e);
        doneGames.filter(x=>x.season===g.season&&(g.phaseEntityId?x.phaseEntityId===g.phaseEntityId:x.competition===g.competition)&&(g.oppTeamEntityId?x.oppTeamEntityId===g.oppTeamEntityId:x.escalao===g.escalao&&x.oppName===g.oppName))
          .forEach(x=>done.delete(x.id));
      }
    });
    games.filter(g=>done.has(g.id)).forEach(g=>recordDerivedPath(g));
    const cleanupResult=await processDerivedCleanups(generation);
    cleanupResult.failed.forEach(e=>errors.push(e));
    const alive=new Set(syncGames().filter(g=>!g.teste).map(g=>g.id));
    ctx.driveConfig.pendingDerivedKeys=(ctx.driveConfig.pendingDerivedKeys||[])
      .filter(k=>alive.has(k)&&!done.has(k));
    saveCloudConfig();
    ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
    if(errors.length) throw errors[0];
    return done.size+cleanupResult.done;
  })();
  let flushOk=false;
  try{ const n=await ctx._derivedPromise; flushOk=true; return n; }
  catch(e){
    if(document.getElementById("cloudStatus"))
      cloudStatus("Sincronização concluída; derivados em segundo plano pendentes ("+(e.message||e)+"). Retomam na próxima abertura/sincronização.");
    throw e;
  } finally{ ctx._derivedPromise=null;
    // So reagendar apos sucesso (jogo editado durante a gravacao); em
    // erro persistente nao entrar em loop de retries.
    if(flushOk&&((ctx.driveConfig.pendingDerivedKeys||[]).length||
       (ctx.driveConfig.pendingDerivedCleanups||[]).length)&&derivedCanRun())
      scheduleDerivedGames(); }
}
export async function writeDerivedGames(revision){ queueDerivedGames(revision); return flushDerivedGames(); }
export function shellSyncBlock(){
  // Bloqueio só no caso perigoso: primeira sincronização deste aparelho,
  // sem nenhum jogo real e só com cascas vazias por terminar. Um jogo
  // preparado vazio num aparelho já sincronizado/com jogos reais não bloqueia.
  if(ctx.driveConfig.lastSync || realGames().length) return [];
  return emptyUnfinishedGames().filter(g=>g.id!==ctx.store.activeGameId);
}

// ---- Fase 3: Drive fragmentada/delta (opt-in, central continua espelho) ----
export const api = registerModule("09f-drive-derivados.mjs", { derivedKeyOf, writeDerivedGames, queueDerivedGames, flushDerivedGames, scheduleDerivedGames, resumeDerivedGames, shellSyncBlock }, "drive");
