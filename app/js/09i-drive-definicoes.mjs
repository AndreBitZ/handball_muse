// handball_muse dominio definicoes: 09i-drive-definicoes.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.172.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.172.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.172.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.172.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.172.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.172.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.172.0";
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
import { confirmInspectedBase, inspectCloudBaseReadOnly } from "./09d-drive-inspeccao.mjs?v=v8.172.0";
import { cloudAction, syncCloudDatabase, uploadGameToCloud } from "./09h-drive-sync.mjs?v=v8.172.0";
// __HM_BODY__
export const clearCred=(field,label)=>{ if(!ctx.driveConfig[field]){mostrarMensagem(label+" ja nao esta configurado neste aparelho.");return;}
  if(!confirm("Apagar "+label+" guardado neste aparelho?\n\nA sincronizacao Drive deixa de funcionar ate colares um valor novo. Jogos e dados nao sao apagados."))return;
  if(!confirm("Confirmar outra vez: apagar "+label+" deste aparelho?"))return;
  ctx.driveConfig[field]="";
  if(typeof ctx.invalidateCloudTrust==="function")ctx.invalidateCloudTrust("credencial-apagada");
  saveCloudConfig(); renderCloud(); mostrarMensagem(label+" apagado deste aparelho. Confiança Drive invalidada: nova inspecção obrigatória."); };
export const clearClientBtn=$("driveClearClientIdBtn"); if(clearClientBtn)clearClientBtn.onclick=()=>clearCred("clientId","o Client ID");
export const clearKeyBtn=$("driveClearApiKeyBtn"); if(clearKeyBtn)clearKeyBtn.onclick=()=>clearCred("apiKey","a API key");

// Etapa 1: papel, inspeccao e confirmacao.
export const roleSaveBtn=$("deviceRoleSaveBtn");
if(roleSaveBtn)roleSaveBtn.onclick=()=>{
  const role=HandballDeviceSafety.normalizeDeviceRole($("deviceRoleSelect").value);
  if(!role){mostrarMensagem("Escolhe o papel deste aparelho: Principal (Mac) ou Ao vivo/consulta (iPad).");return;}
  const activeRoleGame=(ctx.store.games||[]).find(g=>g.id===ctx.store.activeGameId&&!g.finished);
  if(role==="principal"&&activeRoleGame&&!activeRoleGame.teste){
    mostrarMensagem("Há um jogo real ao vivo por terminar neste aparelho. Termina-o primeiro; o Mac Principal não regista jogos reais.");return;}
  const roleChanged=role!==ctx.driveConfig.deviceRole;
  if(roleChanged&&!confirm("Mudar papel deste aparelho para "+HandballDeviceSafety.roleLabel(role)+"?\n\nPrincipal (Mac): gestão, base de dados, análise, pós-jogo, TESTE e sincronização completa.\nAo vivo/consulta (iPad): jogos reais/eventos e consulta, sem gestão estrutural.\n\nDados não são apagados; sincroniza depois para confirmar."))return;
  if(roleChanged&&typeof ctx.invalidateCloudTrust==="function")
    ctx.invalidateCloudTrust("papel-mudou");
  ctx.driveConfig.deviceRole=role;
  ctx.driveConfig.deviceName=String($("deviceNameInput").value||"").trim().slice(0,60);
  saveCloudConfig(); renderCloud();
  mostrarMensagem("Papel guardado só neste aparelho: "+HandballDeviceSafety.roleLabel(role)+
    (ctx.driveConfig.deviceName?" · "+ctx.driveConfig.deviceName:"")+
    (firstConnectionConfirmed()?".":". Primeira ligação continua em só leitura: inspecciona e confirma a base da Drive antes de sincronizar."));
};
export const inspectBtn=$("driveInspectBtn");
if(inspectBtn)inspectBtn.onclick=cloudAction(async()=>{
  const r=await inspectCloudBaseReadOnly();
  mostrarMensagem("Inspecção só leitura concluída. Nada foi gravado na Drive.\n\n"+
    (r.remote?HandballDeviceSafety.summaryText(r.summary):"Base não encontrada nesta pasta.")+"\n"+
    HandballDeviceSafety.writerText(r.summary.lastWriter)+
    (r.assessment.blockers.length?"\n\n⛔ "+r.assessment.blockers.join("\n\n"):"")+
    (r.assessment.strongConfirmations.length?"\n\n⚠ "+r.assessment.strongConfirmations.join("\n\n"):""));
});
export const confirmBaseBtn=$("driveConfirmBaseBtn");
if(confirmBaseBtn)confirmBaseBtn.onclick=cloudAction(confirmInspectedBase);
$("driveSaveConfigBtn").onclick = cloudAction(async () => {
  readCloudConfigFromInputs();
  mostrarMensagem("Configuração Google guardada neste aparelho.");
});
$("driveConnectBtn").onclick = cloudAction(async () => {
  await cloudAccessToken(true);
  if(ctx.driveConfig.folderChosen){
    cloudStatus("Conta Google ligada nesta sessão. Nada foi sincronizado ainda.");
    mostrarMensagem("Conta Google ligada. Nada foi sincronizado ainda.\n\nCarrega Sincronizar agora quando quiseres.");
  } else {
    cloudStatus("Conta Google ligada nesta sessão. Agora escolhe a pasta raiz handballmuse.");
    mostrarMensagem("Conta Google ligada. Volta ao primeiro acesso e carrega Ligar e sincronizar, ou procura a pasta existente aqui.");
  }
});
$("driveDatabase").onchange = cloudAction(async () => {
  readCloudConfigFromInputs();
  if(ctx.driveConfig.database && ctx.driveConfig.folderChosen)
    cloudStatus("Sincronização automática activa só depois da primeira sincronização manual confirmada.");
});
export const driveFragmentedBox=$("driveFragmented");
if(driveFragmentedBox) driveFragmentedBox.onchange = () => {
  ctx.driveConfig.fragmented = driveFragmentedBox.checked === true;
  ctx.driveConfig.fragmentedExplicit = true;
  saveCloudConfig(); renderCloud();
  cloudStatus(ctx.driveConfig.fragmented
    ? "Fragmentada ligada. Nada foi sincronizado agora: na próxima sincronização grava fragmentos alterados + manifesto e continua a gravar a base central como espelho. Actualiza e sincroniza todos os aparelhos; nao mistures ligada e desligada."
    : "Fragmentada desligada por preferência explícita deste aparelho. A sincronização volta a ser só a base central; manifesto e fragmentos ficam na Drive, nada é apagado. Nao mistures aparelhos com a fragmentada ligada e desligada.");
};
$("driveFolderBtn").onclick = cloudAction(()=>chooseCloudFolder(msg=>cloudStatus(msg)));
export const driveFindFolderBtn=$("driveFindFolderBtn");
if(driveFindFolderBtn)driveFindFolderBtn.onclick=cloudAction(()=>findAuthorizedCloudFolder(msg=>cloudStatus(msg)));
$("driveSyncBtn").onclick = cloudAction(() => syncCloudDatabase(true));
export const mirrorBox=$("driveCentralMirrorDaily");
if(mirrorBox) mirrorBox.onchange=()=>{
  ctx.driveConfig.centralMirrorDaily=mirrorBox.checked;
  ctx.driveConfig.centralMirrorDailyExplicit=true;
  saveCloudConfig(); renderCloud();
  mostrarMensagem(mirrorBox.checked
    ? "Espelho central só diário/manual/recuperação. Sincronização normal grava só delta + manifesto."
    : "Espelho central em cada sincronização (modo antigo, mais lento).");
};
export const mirrorBtn=$("driveMirrorBtn");
if(mirrorBtn) mirrorBtn.onclick=cloudAction(() => syncCloudDatabase(true,{forceCentralMirror:true,forceBackup:true}));
$("driveUploadBtn").onclick = cloudAction(uploadGameToCloud);
$("driveBtn").onclick = () => {
  if(isLiveLocked()){
    mostrarMensagem("Modo Ao vivo bloqueado. A sincronização fica pendente e pode ser feita no intervalo com relógio parado ou no Fim do jogo.");
    return;
  }
  if(!ctx.driveConfig.clientId || !ctx.driveConfig.apiKey || !ctx.driveConfig.folderChosen){
    setTab("definicoes"); $("driveDetails").open = true;
    $("driveCard").scrollIntoView({behavior:"smooth", block:"start"});
    renderCloud();
    return;
  }
  cloudAction(() => syncCloudDatabase(true))();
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
$("driveTestBtn").onclick=cloudAction(testCloudConnection);
$("driveDryRunBtn").onclick=cloudAction(dryRunCloudSync);
$("restoreLocalBtn").onclick=cloudAction(async()=>{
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
renderCloud(); renderPreflight();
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
export const api = registerModule("09i-drive-definicoes.mjs", {}, "definicoes");
