// handball_muse modulo 09-drive.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.26.0";
import {APP_VERSION, escHtml , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.26.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const DRIVE_DATABASE_NAME = ctx.DRIVE_DATABASE_NAME;
const DRIVE_SCOPE = ctx.DRIVE_SCOPE;
const classifyGame = (...args) => callModule("classifyGame", ...args);
const driveStatus = (...args) => callModule("driveStatus", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const render = (...args) => callModule("render", ...args);
const save = (...args) => callModule("save", ...args);
const saveDriveConfig = (...args) => callModule("saveDriveConfig", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
// handball_muse modulo 09-drive.js - Ligacao, configuracao, leitura/escrita de ficheiros Drive.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function renderDrive(){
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
    check(!!ctx.driveConfig.lastSync,"Primeira sincronização confirmada"+(ctx.driveConfig.lastSync?": "+ctx.driveConfig.lastSync:""));
  if(!ctx.driveConfig.clientId || !ctx.driveConfig.apiKey)
    driveStatus("Base de dados Drive por ligar: falta a configuração única do Google, Client ID e API key. Os jogos estão guardados neste aparelho.");
  else if(!ctx.driveConfig.folderChosen)
    driveStatus("Configuração guardada. Falta ligar a conta Google e escolher a pasta raiz handballmuse.");
  else if(ctx.store.pendingDriveSync)
    driveStatus("Base de dados: handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+". Há alterações neste aparelho por sincronizar"+(ctx.driveConfig.lastSync ? " (última sincronização: "+ctx.driveConfig.lastSync+")" : "")+".");
  else
    driveStatus("Base de dados sincronizada com handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+(ctx.driveConfig.lastSync ? ". Última sincronização: "+ctx.driveConfig.lastSync+"." : "."));
}

function gameInventory(){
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
function renderPreflight(){
  const inv=gameInventory();
  $("preflightInventory").innerHTML =
    `<b>Inventário deste aparelho:</b> ${inv.rows.length} jogo(s), ${inv.totalEvents} eventos, `+
    `${Object.keys(ctx.store.atletas||{}).length} atleta(s) com CIPA na cópia local, ${inv.empty} jogo(s) vazio(s).`+
    inv.rows.map(r=>`<div>• ${escHtml(r.g.date)} · ${escHtml(r.g.season)} · ${escHtml(r.g.escalao)} · ${r.g.jornada||"sem jornada"} · `+
      `${escHtml(r.g.teamName)} ${r.goalsL}–${r.goalsA} ${escHtml(r.g.oppName)} · ${r.g.events.length} eventos · `+
      `CIPA ${r.withCipa}/${r.roster}${r.issues.length?" · ⚠ "+r.issues.length+" aviso(s)":" · ✓"}</div>`).join("")+
    (inv.duplicates.length?`<div><b>⚠ Possíveis duplicados:</b> ${escHtml(inv.duplicates.join("; "))}</div>`:"<div>✓ Sem duplicados detectados.</div>");
  return inv;
}
function localBackupContent(){
  return JSON.stringify({schema:"handball_muse_local_backup",version:1,
    exportedAt:new Date().toISOString(),appVersion:APP_VERSION,store:ctx.store},null,2);
}
function snapshotBeforeRestore(){
  const payload=JSON.stringify({savedAt:new Date().toISOString(),store:ctx.store});
  if(typeof ctx.idbOpen==="function")ctx.idbOpen().then(db=>{
    if(db)db.transaction("kv","readwrite").objectStore("kv").put(payload,"backup_antes_restauro");
  }).catch(()=>{});
}
function restoreStore(newStore,label){
  if(!newStore || !Array.isArray(newStore.games))
    throw new Error("Backup sem jogos reconhecidos. Nada foi alterado.");
  if(!confirm("Restaurar "+label+"?\n\nJogos no backup: "+newStore.games.length+
    "\nEventos: "+newStore.games.reduce((n,g)=>n+(g.events||[]).length,0)+
    "\n\nA cópia actual fica guardada como backup antes do restauro.")) return false;
  snapshotBeforeRestore();
  ctx.store=newStore;
  if(!ctx.store.deletedGames) ctx.store.deletedGames={};
  if(!ctx.store.deletedAtletas) ctx.store.deletedAtletas={};
  if(!ctx.store.atletas) ctx.store.atletas={};
  Object.keys(ctx.store.deletedAtletas).forEach(k=>delete ctx.store.atletas[k]);
  if(ctx.store.photosSenior===undefined)ctx.store.photosSenior=true;
  if(ctx.store.photosYouth===undefined)ctx.store.photosYouth=false;
  if(!ctx.store.deviceId) ctx.store.deviceId=Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  ctx.store.pendingDriveSync=true;
  ctx.store.games.forEach(classifyGame);
  ctx.store.games.forEach(normalizeGameKeys);
  ctx.game=ctx.store.games.find(g=>g.id===ctx.store.current)||ctx.store.games[0]||newGame("Sem jogo");
  ctx.store.current=ctx.store.games.length?ctx.game.id:null;
  ctx.applyingRemote=true; save(); ctx.applyingRemote=false;
  ctx.store.pendingDriveSync=true; if(typeof ctx.writeEmergency==="function")ctx.writeEmergency();
  render(); renderDrive(); renderPreflight();
  mostrarMensagem("Restauro concluído: "+ctx.store.games.length+" jogo(s). Sincroniza com a Drive quando confirmares que está correcto.");
  return true;
}
async function testDriveConnection(){
  readDriveConfigFromInputs();
  await driveAccessToken(false);
  if(!ctx.driveConfig.folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const root=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(ctx.driveConfig.folderId)+"?fields=id,name,mimeType");
  const baseFolder=await findDriveChild("00 - Base de Dados",ctx.driveConfig.folderId,"application/vnd.google-apps.folder");
  const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
  ctx.driveConfig.lastTest=new Date().toLocaleString("pt-PT"); saveDriveConfig(); renderDrive();
  const msg="Ligação OK: conta Google autorizada, pasta handballmuse acessível"+
    (dbFile?", base de dados encontrada.":", base de dados ainda não encontrada.");
  driveStatus(msg); mostrarMensagem(msg);
  return {root,baseFolder,dbFile};
}
async function dryRunDriveSync(){
  const inv=renderPreflight();
  const paths=[...new Set(ctx.store.games.map(g=>"handballmuse/"+driveGamePath(g).join("/")))];
  let remoteInfo="Conta/pasta ainda não ligadas: simulação local apenas, sem ler nem gravar na Drive.";
  if(ctx.driveConfig.clientId && ctx.driveConfig.apiKey && ctx.driveConfig.folderChosen){
    await driveAccessToken(false);
    const baseFolder=ctx.driveConfig.folderId?await findDriveChild("00 - Base de Dados",ctx.driveConfig.folderId,"application/vnd.google-apps.folder"):null;
    const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
    if(dbFile){
      const remote=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(dbFile.id)+"?alt=media");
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
  const html=`<b>Simulação sem gravar:</b> ${inv.rows.length} jogo(s) locais, ${inv.totalEvents} eventos, `+
    `${inv.duplicates.length} possível(is) duplicado(s).<div>${escHtml(remoteInfo)}</div>`+
    `<div>Pastas de jogo previstas:</div>`+paths.map(p=>`<div>• ${p}</div>`).join("");
  $("dryRunResult").innerHTML=html;
  return html;
}
function translateDriveError(e){
  const msg=e.message||String(e);
  if(/origin|redirect_uri|idpiframe|not.*allowed/i.test(msg))
    return "Origem não autorizada no Google Cloud. Confirma a origem JavaScript https://andrebitz.github.io no cliente OAuth. Detalhe: "+msg;
  if(/access_denied|not.*test user|verification/i.test(msg))
    return "Google recusou o acesso. Confirma que andretojal91@gmail.com está como utilizador de teste no ecrã de consentimento OAuth. Detalhe: "+msg;
  if(/api.*not.*enabled|SERVICE_DISABLED|has not been used/i.test(msg))
    return "API Google não activada. Activa Google Drive API e Google Picker API no projecto. Detalhe: "+msg;
  if(/popup|interrompido/i.test(msg))
    return "Login Google interrompido ou janela fechada. Tenta outra vez sem fechar a janela de autorização. Detalhe: "+msg;
  return msg;
}
function readDriveConfigFromInputs(){
  // Campo vazio = manter o valor guardado (nunca mostrado). Valor colado
  // substitui. Apagar e botao proprio com confirmacao.
  const newClientId=$("driveClientId").value.trim();
  const newApiKey=$("driveApiKey").value.trim();
  if(newClientId)ctx.driveConfig.clientId=newClientId;
  if(newApiKey)ctx.driveConfig.apiKey=newApiKey;
  $("driveClientId").value=""; $("driveApiKey").value="";
  ctx.driveConfig.database = $("driveDatabase").checked;
  const fragBox=$("driveFragmented");
  if(fragBox) ctx.driveConfig.fragmented = fragBox.checked === true;
  if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(ctx.driveConfig.clientId))
    throw new Error("Client ID inválido. Tem de terminar em .apps.googleusercontent.com.");
  if(ctx.driveConfig.apiKey.length < 20)
    throw new Error("API key inválida ou incompleta.");
  saveDriveConfig(); renderDrive();
}
const loadScriptOnce = src => new Promise((resolve,reject) => {
  if(document.querySelector('script[src="'+src+'"]')) return resolve();
  const sc = document.createElement("script");
  sc.src = src; sc.async = true; sc.onload = resolve;
  sc.onerror = () => reject(new Error("Sem rede para carregar o login Google."));
  document.head.appendChild(sc);
});
async function driveAccessToken(forceConsent){
  readDriveConfigFromInputs();
  if(ctx.driveToken && Date.now() < ctx.driveTokenExpiry - 60000 && !forceConsent) return ctx.driveToken;
  await loadScriptOnce("https://accounts.google.com/gsi/client");
  return new Promise((resolve,reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: ctx.driveConfig.clientId,
      scope: DRIVE_SCOPE,
      callback: resp => {
        if(resp.error) return reject(new Error("Google recusou a autorização: "+resp.error));
        ctx.driveToken = resp.access_token;
        ctx.driveTokenExpiry = Date.now() + ((resp.expires_in || 3600) * 1000);
        resolve(ctx.driveToken);
      },
      error_callback: err => reject(new Error("Login Google interrompido"+(err && err.type ? " ("+err.type+")" : "")+"."))
    });
    client.requestAccessToken({prompt: forceConsent ? "consent" : ""});
  });
}
async function chooseDriveFolder(){
  const token = await driveAccessToken(false);
  await loadScriptOnce("https://apis.google.com/js/api.js");
  await new Promise(resolve => gapi.load("picker", resolve));
  const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
    .setIncludeFolders(true)
    .setSelectFolderEnabled(true)
    .setMimeTypes("application/vnd.google-apps.folder")
    .setQuery("handballmuse");
  const appId = ctx.driveConfig.clientId.split("-")[0];
  const picker = new google.picker.PickerBuilder()
    .setTitle("Escolhe a pasta raiz handballmuse")
    .setAppId(appId)
    .setDeveloperKey(ctx.driveConfig.apiKey)
    .setOAuthToken(token)
    .addView(view)
    .setCallback(data => {
      if(data.action !== google.picker.Action.PICKED) return;
      const doc = data.docs && data.docs[0];
      if(!doc) return;
      ctx.driveConfig.folderId = doc.id;
      ctx.driveConfig.folderName = doc.name||"";
      ctx.driveConfig.folderChosen = true;
      ctx.driveConfig.database = true;
      saveDriveConfig(); renderDrive();
      driveStatus("Pasta handballmuse escolhida. Nada foi sincronizado: carrega Testar ligação e Simular sincronização.");
      mostrarMensagem("Pasta handballmuse escolhida. Nada foi sincronizado ainda.\n\nCarrega Testar ligação e depois Simular sincronização.");
    })
    .build();
  picker.setVisible(true);
}
async function driveFetch(url, options){
  const token = await driveAccessToken(false);
  const stats=ctx._syncStats;
  if(stats){ stats.requests++; stats.bytesUp+=new TextEncoder().encode(String((options&&options.body)||"")).length; }
  const res = await fetch(url, Object.assign({}, options || {}, {
    headers: Object.assign({Authorization: "Bearer "+token}, (options && options.headers) || {})
  }));
  const text = await res.text();
  if(stats) stats.bytesDown+=new TextEncoder().encode(text).length;
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch(e) {}
  if(!res.ok){
    const detail = data.error && data.error.message ? data.error.message : ("HTTP "+res.status);
    throw new Error("Drive: "+detail);
  }
  return data;
}
async function findDriveChild(name,parentId,mimeType){
  const q = "name = '"+name.replace(/'/g,"\\'")+"' and '"+parentId+"' in parents and trashed = false"+
    (mimeType ? " and mimeType = '"+mimeType+"'" : "");
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,mimeType,webViewLink,modifiedTime,appProperties)&pageSize=10");
  return found.files && found.files[0];
}
async function ensureDrivePath(parts){
  // Dedupe por prefixo: caminhos paralelos que partilham pastas nao criam
  // pastas duplicadas (fragmento gravado numa copia e manifesto noutra).
  ctx._ensureFolderPromises=ctx._ensureFolderPromises||{};
  let parentId=ctx.driveConfig.folderId;
  if(!parentId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const walked=[];
  for(const name of parts){
    walked.push(name);
    const key=walked.join("/");
    if(!ctx._ensureFolderPromises[key]){
      const parentAtStart=parentId;
      ctx._ensureFolderPromises[key]=(async()=>{
        let folder=ctx.driveConfig.folderIds[key]?{id:ctx.driveConfig.folderIds[key],name}:null;
        if(!folder)folder=await findDriveChild(name,parentAtStart,"application/vnd.google-apps.folder");
        if(!folder){
          folder=await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({name,mimeType:"application/vnd.google-apps.folder",parents:[parentAtStart]})
          });
        }
        ctx.driveConfig.folderIds[key]=folder.id;
        saveDriveConfig();
        return folder.id;
      })();
    }
    try{ parentId=await ctx._ensureFolderPromises[key]; }
    finally{ delete ctx._ensureFolderPromises[key]; }
  }
  return parentId;
}
const driveGamePath = g => { classifyGame(g); return [g.season,g.escalao,g.teamName,g.competition,"Jogos",
  g.date+" - "+(g.jornada||"Jogo")+" - "+g.name.replace(/\s+—\s+J\d+$/,"")]; };
async function findDriveFiles(names,folderId){
  // Medida 4: metadados em lote, um pedido para central+manifesto+FAP.
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const esc=n=>n.replace(/'/g,"\\'");
  const q = "("+names.map(n=>"name = '"+esc(n)+"'").join(" or ")+") and '"+folderId+"' in parents and trashed = false";
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,webViewLink,modifiedTime,appProperties)&pageSize=20");
  const byName={};
  (found.files||[]).forEach(f=>{ if(!byName[f.name])byName[f.name]=f; });
  ctx.driveConfig.fileIds=ctx.driveConfig.fileIds||{};
  Object.values(byName).forEach(f=>{ ctx.driveConfig.fileIds[folderId+"/"+f.name]=f.id; });
  return byName;
}
async function findDriveFile(name,folderId){
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const byName=await findDriveFiles([name],folderId);
  return byName[name];
}
async function driveFileMetadata(fileId){
  if(!fileId) return null;
  try{ return await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?fields=id,name,modifiedTime,appProperties,trashed"); }
  catch(e){ return null; }
}
async function uploadDriveFile(name, content, mimeType, existingFile, folderId, metadataExtra){
  folderId = folderId || ctx.driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const existing = existingFile === undefined ? await findDriveFile(name,folderId) : existingFile;
  const boundary = "muse_andebol_"+Date.now().toString(36);
  const metadata = Object.assign(existing ? {name} : {name, parents:[folderId]}, metadataExtra || {});
  const body = "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+
    JSON.stringify(metadata)+"\r\n--"+boundary+"\r\nContent-Type: "+mimeType+"; charset=UTF-8\r\n\r\n"+
    content+"\r\n--"+boundary+"--";
  const url = existing
    ? "https://www.googleapis.com/upload/drive/v3/files/"+encodeURIComponent(existing.id)+"?uploadType=multipart&fields=id,name,webViewLink"
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink";
  return driveFetch(url, {
    method: existing ? "PATCH" : "POST",
    headers: {"Content-Type": "multipart/related; boundary="+boundary},
    body
  });
}
export const api = registerModule("09-drive.mjs", { renderDrive, gameInventory, renderPreflight, localBackupContent, snapshotBeforeRestore, restoreStore, testDriveConnection, dryRunDriveSync, translateDriveError, readDriveConfigFromInputs, loadScriptOnce, driveAccessToken, chooseDriveFolder, driveFetch, findDriveChild, ensureDrivePath, driveGamePath, findDriveFile, findDriveFiles, driveFileMetadata, uploadDriveFile });
export { renderDrive, gameInventory, renderPreflight, localBackupContent, snapshotBeforeRestore, restoreStore, testDriveConnection, dryRunDriveSync, translateDriveError, readDriveConfigFromInputs, loadScriptOnce, driveAccessToken, chooseDriveFolder, driveFetch, findDriveChild, ensureDrivePath, driveGamePath, findDriveFile, findDriveFiles, driveFileMetadata, uploadDriveFile };
