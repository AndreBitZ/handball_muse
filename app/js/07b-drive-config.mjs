// handball_muse dominio definicoes: 07b-drive-config.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.121.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.121.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.121.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.121.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.121.0";
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.121.0";
// Prioridade 6: APIs pos-jogo lazy (24-30), resolvidas em ctx so depois
// de abrir a aba Video. Proxy falha visivelmente se usado antes disso.
/** @type {(name: string) => any} */ const lazyPostgameApi = name => new Proxy({}, {
  get(_target, prop) {
    const api = ctx[name];
    if (!api) throw new Error("Modulo pos-jogo nao carregado: " + name);
    const value = api[prop];
    return typeof value === "function" ? value.bind(api) : value;
  }
});
const HandballAutomaticClips = lazyPostgameApi("HandballAutomaticClips");
const HandballClipReview = lazyPostgameApi("HandballClipReview");
const HandballClipExport = lazyPostgameApi("HandballClipExport");
const HandballClipConsultation = lazyPostgameApi("HandballClipConsultation");
const HandballLocalAnalysis = lazyPostgameApi("HandballLocalAnalysis");
const HandballAiPoc = lazyPostgameApi("HandballAiPoc");
const HandballTrackingPoc = lazyPostgameApi("HandballTrackingPoc");
const HandballVideoTabs = lazyPostgameApi("HandballVideoTabs");
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const cloudGamePath = (...args) => callModule("cloudGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
// __HM_BODY__
// Google Drive: OAuth no browser (drive.file), sem segredos na app publicada.
// A pasta raiz handballmuse é autorizada uma vez no Google Picker; a app cria a estrutura.
export const CLOUD_SCOPE = CloudFilesAdapter.scope;
ctx.driveConfig= {};
try { ctx.driveConfig = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}"); } catch(e) { ctx.driveConfig = {}; }
ctx.driveToken= null; ctx.driveTokenExpiry= 0;
export const CLOUD_DATABASE_NAME = "handball_muse_base_dados.json";
export const CLOUD_OFFICIAL_NAME = "handball_muse_fap.json";
ctx.driveSyncPromise= null; ctx.driveSyncTimer= null;
if(ctx.driveConfig.database===undefined) ctx.driveConfig.database = true;
// Fase 3 activa por defeito (v6.2.0, ordem do André): aparelhos novos e
// existentes sem escolha explicita registada passam a fragmentada ligada.
// O false que a v6.1.0 gravava por defeito nao era escolha do utilizador.
// So a checkbox em Definicoes marca fragmentedExplicit=true; a partir dai
// ligar/desligar e preferencia explicita deste aparelho e nunca e apagada
// por uma actualizacao. A base central continua espelho/rollback.
if(ctx.driveConfig.fragmentedExplicit===true)
  ctx.driveConfig.fragmented = ctx.driveConfig.fragmented===true;
else
  ctx.driveConfig.fragmented = true;
if(!Array.isArray(ctx.driveConfig.pendingFragments)) ctx.driveConfig.pendingFragments = [];
if(!ctx.driveConfig.folderIds) ctx.driveConfig.folderIds = {};
if(!ctx.driveConfig.fileIds) ctx.driveConfig.fileIds = {};
if(!Array.isArray(ctx.driveConfig.pendingDerivedKeys)) ctx.driveConfig.pendingDerivedKeys = [];
// v8.87: a chave Nvidia saiu do browser. CORS da Nvidia bloqueava o teste e
// guardar a chave na pagina nao servia; apaga a copia antiga deste aparelho.
if(ctx.driveConfig.nvidiaApiKey) delete ctx.driveConfig.nvidiaApiKey;
// Etapa 1 pos-jogo (seguranca iPad/Mac): papel, identidade e confirmacao da
// primeira ligacao vivem SO neste aparelho (driveConfig local). Nunca entram
// na base sincronizada, fragmentos, backups ou exports. Aparelho que ja
// sincronizou antes desta versao fica confirmado (grandfather) e o papel
// por defeito e Ao vivo, editavel em Definicoes; aparelho novo nasce sem
// papel e em so-leitura ate inspeccionar e confirmar a base da Drive.
if(!ctx.driveConfig.localDeviceId)
  ctx.driveConfig.localDeviceId = Date.now().toString(36)+Math.random().toString(36).slice(2,10);
ctx.driveConfig.deviceRole = HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole);
if(!ctx.driveConfig.deviceRole && ctx.driveConfig.lastSync) ctx.driveConfig.deviceRole = "live";
if(typeof ctx.driveConfig.deviceName !== "string") ctx.driveConfig.deviceName = "";
if(!ctx.driveConfig.firstConnection || typeof ctx.driveConfig.firstConnection !== "object")
  ctx.driveConfig.firstConnection = ctx.driveConfig.lastSync
    ? {status:"confirmed",legacy:true,confirmedAt:null,revision:Number(ctx.driveConfig.lastRevision)||null}
    : {status:"read-only-pending"};
if(ctx.driveConfig.lastSync && ctx.driveConfig.firstConnection.status!=="confirmed")
  ctx.driveConfig.firstConnection = {status:"confirmed",legacy:true,confirmedAt:null,
    revision:Number(ctx.driveConfig.lastRevision)||null};
export function deviceRole(){ return HandballDeviceSafety.normalizeDeviceRole(ctx.driveConfig.deviceRole); }
export function deviceDisplayName(){
  return String(ctx.driveConfig.deviceName||"").trim() ||
    (deviceRole()==="postgame" ? "Mac Pós-jogo" : deviceRole()==="live" ? "iPad Ao vivo" : "Este aparelho");
}
export function firstConnectionConfirmed(){
  const fc=ctx.driveConfig.firstConnection||{};
  return !!(ctx.driveConfig.lastSync ||
    (fc.status==="confirmed"&&(!fc.folderId||fc.folderId===ctx.driveConfig.folderId)&&
      (!fc.configGeneration||Number(fc.configGeneration)===Number(ctx.driveConfig.configGeneration||0))));
}
export function invalidateCloudTrust(reason){
  ctx.driveToken=null; ctx.driveTokenExpiry=0; ctx.driveTokenClientId=null;
  ctx._driveTokenPromise=null;
  ctx.driveConfig.configGeneration=Number(ctx.driveConfig.configGeneration||0)+1;
  ctx.driveConfig.pendingInspection=null;
  ctx.driveConfig.firstConnection={status:"read-only-pending",
    invalidatedAt:new Date().toISOString(),reason:reason||"configuracao-mudou",
    configGeneration:ctx.driveConfig.configGeneration};
  ctx.driveConfig.knownBaseSummary=null;
  ctx.driveConfig.lastKnownWriter=null;
  ctx.driveConfig.lastRevision=null;
  ctx.driveConfig.lastFragmentRevision=null;
  ctx.driveConfig.lastSync=null;
  ctx.driveConfig.folderIds={}; ctx.driveConfig.fileIds={};
  ctx.driveConfig.databaseFileId=null;
  ctx.driveConfig.pendingFragments=[];
  ctx.driveConfig.fragmentBaseline=null;
  ctx.driveConfig.derivedPaths={};
  ctx.driveConfig.pendingDerivedCleanups=[];
  saveCloudConfig(); renderCloud();
  return ctx.driveConfig.configGeneration;
}
export function credentialValues(){
  const values=[ctx.driveConfig.clientId,ctx.driveConfig.apiKey,
    ctx.driveToken];
  return values.filter(v=>typeof v==="string"&&v.length>=4);
}
export function assertNoLocalCredentials(value,label){
  return HandballDeviceSafety.assertNoCredentials(value,credentialValues(),label);
}
export function assertNoLocalCredentialsInText(text,label){
  return HandballDeviceSafety.assertNoCredentialsInText(text,credentialValues(),label);
}
export const cloudStatus = msg => { $("cloudStatus").textContent = msg; };
export let driveConfigQuotaWarned=false;
export function pruneCloudIdCaches(){
  // IDs em cache crescem sem limite (pastas/fragmentos por epoca): poda
  // os mais antigos; um ID podado so custa uma nova pesquisa na Drive.
  for(const field of ["folderIds","fileIds"]){
    const cache=ctx.driveConfig[field];
    if(!cache||typeof cache!=="object") continue;
    const keys=Object.keys(cache);
    if(keys.length>300) keys.slice(0,keys.length-300).forEach(k=>delete cache[k]);
  }
}
export function saveCloudConfig(){
  pruneCloudIdCaches();
  try{ localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(ctx.driveConfig)); }
  catch(e){
    // Quota cheia: libertar caches de IDs e tentar uma vez; avisar uma vez
    // em vez de falhar a sincronizacao em silencio.
    ctx.driveConfig.folderIds={}; ctx.driveConfig.fileIds={};
    try{ localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(ctx.driveConfig)); }
    catch(e2){
      if(!driveConfigQuotaWarned){ driveConfigQuotaWarned=true;
        mostrarMensagem("Armazenamento do browser cheio: a configuração Drive não ficou guardada neste aparelho. Os jogos não foram apagados; liberta espaço e sincroniza outra vez."); }
    }
  }
}

export const api = registerModule("07b-drive-config.mjs", { CLOUD_SCOPE, CLOUD_DATABASE_NAME, CLOUD_OFFICIAL_NAME, cloudStatus, saveCloudConfig, deviceRole, deviceDisplayName, firstConnectionConfirmed, invalidateCloudTrust, credentialValues, assertNoLocalCredentials, assertNoLocalCredentialsInText }, "definicoes");
