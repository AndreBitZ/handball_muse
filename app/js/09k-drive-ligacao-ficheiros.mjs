// handball_muse dominio drive: 09k-drive-ligacao-ficheiros.mjs (bloco C, extraido de 09-drive.mjs sem mudar comportamento).
// handball_muse modulo 09-drive.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.126.0";
import {APP_VERSION, escHtml, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.126.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.126.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.126.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.126.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.126.0";
import { CloudFilesAdapter, AiHelperAdapter } from "./00e-adaptadores.mjs?v=v8.126.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.126.0";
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
import { assertCloudWriteNoCredentials, renderCloud, renderPreflight } from "./09j-drive-ui-restauro.mjs?v=v8.126.0";
// __HM_BODY__
export async function testCloudConnection(){
  readCloudConfigFromInputs();
  await cloudAccessToken(false);
  if(!ctx.driveConfig.folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const root=await cloudFetch(CloudFilesAdapter.fileUrl(ctx.driveConfig.folderId,"?fields=id,name,mimeType"));
  const baseFolder=await findCloudChild("00 - Base de Dados",ctx.driveConfig.folderId,CloudFilesAdapter.folderMimeType);
  const dbFile=baseFolder ? await findCloudFile(CLOUD_DATABASE_NAME,baseFolder.id) : null;
  ctx.driveConfig.lastTest=new Date().toLocaleString("pt-PT"); saveCloudConfig(); renderCloud();
  const msg="Ligação OK: conta Google autorizada, pasta handballmuse acessível"+
    (dbFile?", base de dados encontrada.":", base de dados ainda não encontrada.");
  cloudStatus(msg); mostrarMensagem(msg);
  return {root,baseFolder,dbFile};
}
export async function dryRunCloudSync(){
  const inv=renderPreflight();
  const paths=[...new Set(ctx.store.games.map(g=>"handballmuse/"+cloudGamePath(g).join("/")))];
  let remoteInfo="Conta/pasta ainda não ligadas: simulação local apenas, sem ler nem gravar na Drive.";
  if(ctx.driveConfig.clientId && ctx.driveConfig.apiKey && ctx.driveConfig.folderChosen){
    await cloudAccessToken(false);
    const baseFolder=ctx.driveConfig.folderId?await findCloudChild("00 - Base de Dados",ctx.driveConfig.folderId,CloudFilesAdapter.folderMimeType):null;
    const dbFile=baseFolder ? await findCloudFile(CLOUD_DATABASE_NAME,baseFolder.id) : null;
    if(dbFile){
      const remote=await cloudFetch(CloudFilesAdapter.mediaUrl(dbFile.id));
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

export function readCloudConfigFromInputs(){
  const idEl=$("driveClientId"), keyEl=$("driveApiKey");
  const newClientId=idEl?idEl.value.trim():"";
  const newApiKey=keyEl?keyEl.value.trim():"";
  const candidateClientId=newClientId||ctx.driveConfig.clientId||"";
  const candidateApiKey=newApiKey||ctx.driveConfig.apiKey||"";
  if(idEl)idEl.value=""; if(keyEl)keyEl.value="";
  if(!CloudFilesAdapter.isClientId(candidateClientId))
    throw new Error("Client ID inválido. Tem de terminar em " + CloudFilesAdapter.clientIdSuffix + ".");
  if(String(candidateApiKey).length < 20)
    throw new Error("API key inválida ou incompleta.");
  const credentialsChanged=candidateClientId!==ctx.driveConfig.clientId||
    candidateApiKey!==ctx.driveConfig.apiKey;
  if(credentialsChanged&&typeof ctx.invalidateCloudTrust==="function")
    ctx.invalidateCloudTrust("credenciais-mudaram");
  ctx.driveConfig.clientId=candidateClientId;
  ctx.driveConfig.apiKey=candidateApiKey;
  const dbBox=$("driveDatabase");
  if(dbBox)ctx.driveConfig.database = dbBox.checked;
  const fragBox=$("driveFragmented");
  if(fragBox) ctx.driveConfig.fragmented = fragBox.checked === true;
  saveCloudConfig(); renderCloud();
}
export const loadScriptOnce = (src,timeoutMs=20000) => new Promise((resolve,reject) => {
  if(CloudFilesAdapter.isIdentityScript(src)&&CloudFilesAdapter.isIdentityReady(window))return resolve();
  if(CloudFilesAdapter.isPickerScript(src)&&CloudFilesAdapter.isPickerLoaderReady(window))return resolve();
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
export async function cloudAccessToken(forceConsent,opts){
  readCloudConfigFromInputs();
  const refresh=!!(opts&&opts.refresh);
  if(!refresh&&ctx.driveToken && ctx.driveTokenClientId===ctx.driveConfig.clientId &&
      Date.now() < ctx.driveTokenExpiry - 60000 && !forceConsent)
    return ctx.driveToken;
  if(ctx._driveTokenPromise) return ctx._driveTokenPromise;
  ctx._driveTokenPromise=(async()=>{
    await loadScriptOnce(CloudFilesAdapter.identityScript);
    const token=await new Promise((resolve,reject) => {
      let settled=false;
      const timer=setTimeout(()=>{ if(!settled){settled=true;
        reject(new Error("Login Google interrompido (tempo esgotado). Tenta outra vez."));} },180000);
      const done=(fn,v)=>{ if(!settled){settled=true;clearTimeout(timer);fn(v);} };
      const client = CloudFilesAdapter.createTokenClient(window,{
        client_id: ctx.driveConfig.clientId,
        scope: CLOUD_SCOPE,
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
function adoptCloudFolder(doc,sourceLabel){
  if(!doc||!doc.id)throw new Error("Pasta handballmuse sem identificador. Nada foi escolhido nem gravado.");
  if(String(doc.name||"").trim().toLowerCase()!=="handballmuse")
    throw new Error("Pasta escolhida não se chama handballmuse ("+(doc.name||"sem nome")+
      "). Não foi adoptada, para não criar base paralela. Escolhe a pasta existente handballmuse.");
  if(doc.mimeType&&doc.mimeType!==CloudFilesAdapter.folderMimeType)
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
  saveCloudConfig(); renderCloud();
  const msg="Pasta handballmuse existente "+(sourceLabel||"escolhida")+
    ". Nada foi sincronizado nem gravado: carrega Ligar e sincronizar; a app inspecciona jogos/eventos/revisão antes de gravar.";
  cloudStatus(msg); mostrarMensagem(msg);
  return {folderId:doc.id,folderName:ctx.driveConfig.folderName,source:sourceLabel||"picker"};
}
function pickerFailure(message,code){
  const err=new Error(message); err.code=code||"picker-falhou"; return err;
}
async function loadCloudAccountPicker(onStatus,opts){
  const status=typeof onStatus==="function"?onStatus:()=>{};
  const timeoutMs=Math.max(10,Number(opts&&opts.watchdogMs)||8000);
  status("A carregar o selector de pastas Google… Se não responder, cancela e volta a Ligar e sincronizar.");
  await loadScriptOnce(CloudFilesAdapter.pickerScript,timeoutMs);
  if(!CloudFilesAdapter.isPickerLoaderReady(window))
    throw pickerFailure("Selector Google não carregou. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-nao-carregou");
  if(!CloudFilesAdapter.isPickerReady(window)){
    await new Promise((resolve,reject)=>{
      let settled=false;
      const done=(fn,v)=>{if(!settled){settled=true;clearTimeout(timer);fn(v);}};
      const timer=setTimeout(()=>done(reject,pickerFailure(
        "Selector Google não respondeu em "+Math.round(timeoutMs/1000)+" segundos e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.","picker-timeout")),timeoutMs);
      try{
        CloudFilesAdapter.loadPicker(window,{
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
  if(!CloudFilesAdapter.isPickerReady(window))
    throw pickerFailure("Selector Google carregou sem Picker. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-nao-carregou");
}
export async function chooseCloudFolder(onStatus,opts){
  const status=typeof onStatus==="function"?onStatus:(msg=>cloudStatus(msg));
  const signal=opts&&opts.signal;
  const watchdogMs=Math.max(10,Number(opts&&opts.watchdogMs)||8000);
  const loadedWatchdogMs=Math.max(10,Number(opts&&opts.loadedWatchdogMs)||15000);
  const cancelled=()=>pickerFailure(
    "Selector Google cancelado. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-cancelado");
  const throwIfCancelled=()=>{if(signal&&signal.aborted)throw cancelled();};
  throwIfCancelled();
  status("A ligar à conta Google para escolher a pasta… Podes cancelar e voltar a Ligar e sincronizar.");
  const token=await cloudAccessToken(false);
  throwIfCancelled();
  await loadCloudAccountPicker(status,{watchdogMs});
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
      const view=CloudFilesAdapter.createFolderView(window).setQuery("handballmuse");
      const appId=String(ctx.driveConfig.clientId||"").split("-")[0];
      const builder=CloudFilesAdapter.createPickerBuilder(window)
        .setTitle("Escolhe a pasta existente handballmuse")
        .setAppId(appId)
        .setDeveloperKey(ctx.driveConfig.apiKey)
        .setOAuthToken(token)
        .addView(view)
        .setCallback(data=>{
          if(settled)return;
          const action=data&&data.action;
          if(action===CloudFilesAdapter.pickerAction(window,"LOADED")){
            loaded=true;
            armWatchdog(loadedWatchdogMs,
              "O selector Google deixou de responder e foi desbloqueado. Volta a Ligar e sincronizar para procurar a pasta autorizada, ou carrega Escolher pasta manualmente; nada foi gravado.",
              "picker-sem-resposta");
            status("Selector Google aberto. Escolhe a pasta handballmuse existente; se não aparecer ou bloquear, carrega Cancelar selector e volta a Ligar e sincronizar.");
            return;
          }
          if(action===CloudFilesAdapter.pickerAction(window,"CANCEL")){
            done(reject,pickerFailure(
              "Selector Google fechado sem escolher pasta. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-cancelado"));
            return;
          }
          if(action!==CloudFilesAdapter.pickerAction(window,"PICKED"))return;
          const doc=data.docs&&data.docs[0];
          if(!doc){done(reject,pickerFailure(
            "Selector Google terminou sem pasta. A app foi desbloqueada: carrega Ligar e sincronizar para procurar a pasta autorizada, ou Escolher pasta manualmente; nada foi gravado.","picker-sem-pasta"));return;}
          try{done(resolve,adoptCloudFolder(doc,"escolhida no selector Google"));}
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
async function cloudListFilesReadOnly(q,pageSize){
  const found=await cloudFetch(CloudFilesAdapter.spacesListUrl(q,"files(id,name,mimeType,modifiedTime,parents)",pageSize||20));
  return found.files||[];
}
// Fallback seguro ao Picker: procura, SO LEITURA, pastas handballmuse ja
// autorizadas para esta app/conta (scope drive.file). Nunca cria pasta.
// So adopta se houver exactamente uma com base valida dentro; ambiguidade
// ou ausencia param com instrucao visivel.
export async function findAuthorizedCloudFolder(onStatus){
  const status=typeof onStatus==="function"?onStatus:(msg=>cloudStatus(msg));
  status("A procurar pasta handballmuse já autorizada, só leitura…");
  await cloudAccessToken(false);
  const folders=await cloudListFilesReadOnly(
    "name = 'handballmuse' and mimeType = CloudFilesAdapter.folderMimeType and trashed = false",20);
  if(!folders.length)
    throw pickerFailure("Não encontrei nenhuma pasta handballmuse já autorizada para esta app nesta conta Google. "+
      "Com o âmbito drive.file a app só vê pastas criadas/autorizadas por ela. Confirma que ligaste a mesma conta Google do iPad e carrega Escolher pasta manualmente; nada foi criado nem gravado.","pasta-nao-autorizada");
  const checked=[];
  for(const folder of folders){
    status("A verificar só de leitura uma pasta handballmuse encontrada…");
    let valid=false,detail="sem 00 - Base de Dados";
    try{
      const children=await cloudListFilesReadOnly(
        "'"+cloudQueryEscape(folder.id)+"' in parents and trashed = false",50);
      const bases=children.filter(f=>f.name==="00 - Base de Dados"&&
        f.mimeType===CloudFilesAdapter.folderMimeType);
      if(bases.length>1)detail="duplicado 00 - Base de Dados";
      else if(bases.length===1){
        const baseChildren=await cloudListFilesReadOnly(
          "'"+cloudQueryEscape(bases[0].id)+"' in parents and trashed = false",50);
        const names=new Set(baseChildren.map(f=>f.name));
        valid=names.has(CLOUD_DATABASE_NAME)||names.has("handball_muse_manifesto.json");
        detail=valid?"base encontrada":"00 - Base de Dados sem base/manifesto";
      }
    }catch(e){detail="não foi possível verificar: "+(e.message||e);}
    checked.push({folder,valid,detail});
  }
  const valid=checked.filter(x=>x.valid);
  if(valid.length===1){
    const result=adoptCloudFolder(valid[0].folder,"encontrada já autorizada");
    return {...result,candidates:checked.length,validCandidates:1};
  }
  if(valid.length>1)
    throw pickerFailure("Encontrei "+valid.length+" pastas handballmuse autorizadas com base válida. "+
      "Não escolhi nenhuma para não ligar à base errada. Carrega Escolher pasta manualmente e escolhe a pasta certa; nada foi gravado.","pasta-ambigua");
  throw pickerFailure("Encontrei "+checked.length+" pasta(s) handballmuse autorizada(s), mas nenhuma com base válida ("+
    checked.map(x=>x.detail).join("; ")+"). Não adoptei nenhuma nem criei pasta nova. "+
    "Confirma a conta Google do iPad e carrega Escolher pasta manualmente.","pasta-sem-base");
}
const cloudQueryEscape = v => String(v).replace(/\\/g,"\\\\").replace(/'/g,"\\'");
export function purgeCachedCloudId(id){
  if(!id) return false;
  let changed=false;
  for(const field of ["folderIds","fileIds"]){
    const cache=ctx.driveConfig[field]||{};
    Object.keys(cache).forEach(k=>{ if(cache[k]===id){ delete cache[k]; changed=true; } });
  }
  if(ctx.driveConfig.databaseFileId===id){ ctx.driveConfig.databaseFileId=null; changed=true; }
  if(changed) saveCloudConfig();
  return changed;
}
const cloudSleep = ms => new Promise(r=>setTimeout(r,ms));
// Drive: timeout por pedido, retry com backoff+jitter em 429/5xx/rede
// (escritas POST nao idempotentes so repetem em 429/401, antes de a Drive
// processar, para nao duplicar ficheiros/pastas), e 401 com refresh de
// token unico partilhado + uma repeticao.
export async function cloudFetch(url, options){
  options=options||{};
  const method=String(options.method||"GET").toUpperCase();
  // Choke point: nenhuma escrita Drive sai com credencial no URL/corpo.
  // O header Authorization e acrescentado depois e nunca entra nesta prova.
  if(method!=="GET"){
    assertCloudWriteNoCredentials(String(url),"URL de escrita Drive");
    if(options.body!==undefined&&options.body!==null)
      assertCloudWriteNoCredentials(String(options.body),"corpo de escrita Drive");
  }
  const timeoutMs=options.timeoutMs||30000;
  const maxAttempts=options.maxAttempts||3;
  const fetchOptions=Object.assign({},options);
  delete fetchOptions.timeoutMs; delete fetchOptions.maxAttempts; delete fetchOptions.rawText;
  let refreshed=false;
  for(let attempt=1;;attempt++){
    const token=await cloudAccessToken(false);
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
        await cloudSleep(Math.min(8000,500*Math.pow(2,attempt-1))+Math.random()*400);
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
        assertCloudWriteNoCredentials(text,"conteudo lido da Drive");
      return options.rawText?text:data;
    }
    const detail=data.error&&data.error.message?data.error.message:("HTTP "+res.status);
    const err=new Error("Drive: "+detail);
    err.status=res.status;
    if(res.status===401&&!refreshed){
      refreshed=true;
      // So o primeiro 401 limpa/renova; os outros esperam pelo mesmo
      // pedido unico em cloudAccessToken.
      if(ctx.driveToken===token){ ctx.driveToken=null; ctx.driveTokenExpiry=0; }
      await cloudAccessToken(false,{refresh:true});
      continue;
    }
    if(res.status===404){
      // ID em cache stale: purgar qualquer cache que aponte para IDs
      // presentes no URL para a proxima resolucao pesquisar de novo.
      let decoded=url; try{ decoded=decodeURIComponent(url); }catch(e){}
      const ids=new Set([...Object.values(ctx.driveConfig.folderIds||{}),
        ...Object.values(ctx.driveConfig.fileIds||{}),ctx.driveConfig.databaseFileId]);
      ids.forEach(id=>{ if(id&&decoded.includes(id)) purgeCachedCloudId(id); });
    }
    const retryableStatus=res.status===429||res.status>=500;
    const retryable=retryableStatus&&(method!=="POST"||res.status===429);
    if(retryable&&attempt<maxAttempts){
      const retryAfter=Number(res.headers&&res.headers.get&&res.headers.get("retry-after"));
      const wait=Number.isFinite(retryAfter)&&retryAfter>0
        ? Math.min(30000,retryAfter*1000)
        : Math.min(8000,500*Math.pow(2,attempt-1))+Math.random()*400;
      await cloudSleep(wait);
      continue;
    }
    throw err;
  }
}
export function duplicateCloudError(name,files,kind){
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
export async function findCloudChild(name,parentId,mimeType){
  const q = "name = '"+cloudQueryEscape(name)+"' and '"+cloudQueryEscape(parentId)+"' in parents and trashed = false"+
    (mimeType ? " and mimeType = '"+cloudQueryEscape(mimeType)+"'" : "");
  const found = await cloudFetch(CloudFilesAdapter.listFieldsUrl(q,"files(id,name,mimeType,webViewLink,modifiedTime,appProperties)",10));
  const files=found.files||[];
  if(files.length>1)throw duplicateCloudError(name,files,
    mimeType===CloudFilesAdapter.folderMimeType?"pastas":"ficheiros");
  return files[0];
}
export async function ensureCloudPath(parts,retried){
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
          let folder=await findCloudChild(name,parentAtStart,CloudFilesAdapter.folderMimeType);
          if(!folder){
            folder=await cloudFetch(CloudFilesAdapter.createUrl("id,name,mimeType,webViewLink"),{
              method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({name,mimeType:CloudFilesAdapter.folderMimeType,parents:[parentAtStart]})
            });
          }
          ctx.driveConfig.folderIds[key]=folder.id;
          saveCloudConfig();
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
      saveCloudConfig();
      return ensureCloudPath(parts,true);
    }
    throw e;
  }
}
// Organizacao por equipas: pais/epoca/clube/equipa/competicao/fase-zona/Jogos/jogo.
// Escalao e atributo da equipa, nao pasta.
export const cloudGamePath = g => { classifyGame(g);
  return HandballOrganization.cloudGamePathParts(g,ctx.store&&ctx.store.organizacao); };
export async function findCloudFiles(names,folderId){
  // Medida 4: metadados em lote, um pedido para central+manifesto+FAP.
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const q = "("+names.map(n=>"name = '"+cloudQueryEscape(n)+"'").join(" or ")+") and '"+cloudQueryEscape(folderId)+"' in parents and trashed = false";
  const found = await cloudFetch(CloudFilesAdapter.listFieldsUrl(q,"files(id,name,webViewLink,modifiedTime,appProperties)",50));
  const byName={};
  // Prioridade 3: duplicado com o mesmo nome e alarme/bloqueio. Escolher
  // o mais recente podia trocar a base canonica sem ninguem ver.
  const grouped={};
  (found.files||[]).forEach(f=>{(grouped[f.name]=grouped[f.name]||[]).push(f);});
  const duplicate=Object.entries(grouped).find(([,files])=>files.length>1);
  if(duplicate)throw duplicateCloudError(duplicate[0],duplicate[1],"ficheiros");
  (found.files||[]).forEach(f=>{byName[f.name]=f;});
  ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
  Object.values(byName).forEach(f=>{ ctx.driveConfig.fileIds[folderId+"/"+f.name]=f.id; });
  return byName;
}
export async function findCloudFile(name,folderId){
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const byName=await findCloudFiles([name],folderId);
  return byName[name];
}
export async function cloudFileMetadata(fileId){
  if(!fileId) return null;
  try{ return await cloudFetch(CloudFilesAdapter.fileUrl(fileId,"?fields=id,name,modifiedTime,appProperties,trashed")); }
  catch(e){
    if(e.status===404){ purgeCachedCloudId(fileId); return null; }
    throw e; // rede/5xx nao e "ficheiro ausente": quem decide tem de saber
  }
}
export async function uploadCloudFile(name, content, mimeType, existingFile, folderId, metadataExtra,retried){
  assertCloudWriteNoCredentials(String(name||""),"nome de ficheiro Drive");
  assertCloudWriteNoCredentials(String(content||""),"conteudo "+String(name||"Drive"));
  if(metadataExtra)assertCloudWriteNoCredentials(metadataExtra,"metadados "+String(name||"Drive"));
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const existing = existingFile === undefined ? await findCloudFile(name,folderId) : existingFile;
  const boundary = "muse_andebol_"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const metadata = Object.assign(existing ? {name} : {name, parents:[folderId]}, metadataExtra || {});
  const body = "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+
    JSON.stringify(metadata)+"\r\n--"+boundary+"\r\nContent-Type: "+mimeType+"; charset=UTF-8\r\n\r\n"+
    content+"\r\n--"+boundary+"--";
  const url = existing
    ? CloudFilesAdapter.uploadUrl(existing.id,"id,name,webViewLink")
    : CloudFilesAdapter.uploadUrl(null,"id,name,webViewLink");
  try{
    const saved=await cloudFetch(url, {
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
      if(existing) purgeCachedCloudId(existing.id);
      purgeCachedCloudId(folderId);
      const found=await findCloudFile(name,folderId).catch(()=>null);
      if(found&&(!existing||found.id!==existing.id))
        return uploadCloudFile(name,content,mimeType,found,folderId,metadataExtra,true);
      if(existing&&!found)
        return uploadCloudFile(name,content,mimeType,null,folderId,metadataExtra,true);
    }
    throw e;
  }
}
export const api = registerModule("09k-drive-ligacao-ficheiros.mjs", { purgeCachedCloudId, testCloudConnection, dryRunCloudSync, readCloudConfigFromInputs, loadScriptOnce, cloudAccessToken, chooseCloudFolder, findAuthorizedCloudFolder, cloudFetch, duplicateCloudError, findCloudChild, ensureCloudPath, cloudGamePath, findCloudFile, findCloudFiles, cloudFileMetadata, uploadCloudFile }, "drive");
