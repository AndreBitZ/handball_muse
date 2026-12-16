// handball_muse modulo 09-drive.js - Ligacao, configuracao, leitura/escrita de ficheiros Drive.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
function renderDrive(){
  $("driveClientId").value = driveConfig.clientId || "";
  $("driveApiKey").value = driveConfig.apiKey || "";
  $("driveDatabase").checked = driveConfig.database !== false;
  const check=(ok,label)=>`<div>${ok?"✓":"○"} ${label}</div>`;
  $("driveChecklist").innerHTML =
    check(/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(driveConfig.clientId||""),"Client ID guardado")+
    check((driveConfig.apiKey||"").length>=20,"API key guardada")+
    check(!!driveToken && Date.now()<driveTokenExpiry-60000,"Conta Google ligada nesta sessão")+
    check(!!driveConfig.folderChosen && !!driveConfig.folderId,"Pasta raiz escolhida na Drive")+
    check(!!driveConfig.lastSync,"Primeira sincronização confirmada"+(driveConfig.lastSync?": "+driveConfig.lastSync:""));
  if(!driveConfig.clientId || !driveConfig.apiKey)
    driveStatus("Base de dados Drive por ligar: falta a configuração única do Google, Client ID e API key. Os jogos estão guardados neste aparelho.");
  else if(!driveConfig.folderChosen)
    driveStatus("Configuração guardada. Falta ligar a conta Google e escolher a pasta raiz handballmuse.");
  else if(store.pendingDriveSync)
    driveStatus("Base de dados: handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+". Há alterações neste aparelho por sincronizar"+(driveConfig.lastSync ? " (última sincronização: "+driveConfig.lastSync+")" : "")+".");
  else
    driveStatus("Base de dados sincronizada com handballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+(driveConfig.lastSync ? ". Última sincronização: "+driveConfig.lastSync+"." : "."));
}

function gameInventory(){
  const seen=new Map(), duplicates=[];
  const rows=store.games.map(g=>{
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
    `${Object.keys(store.atletas||{}).length} atleta(s) com CIPA na cópia local, ${inv.empty} jogo(s) vazio(s).`+
    inv.rows.map(r=>`<div>• ${r.g.date} · ${r.g.season} · ${r.g.escalao} · ${r.g.jornada||"sem jornada"} · `+
      `${r.g.teamName} ${r.goalsL}–${r.goalsA} ${r.g.oppName} · ${r.g.events.length} eventos · `+
      `CIPA ${r.withCipa}/${r.roster}${r.issues.length?" · ⚠ "+r.issues.length+" aviso(s)":" · ✓"}</div>`).join("")+
    (inv.duplicates.length?`<div><b>⚠ Possíveis duplicados:</b> ${inv.duplicates.join("; ")}</div>`:"<div>✓ Sem duplicados detectados.</div>");
  return inv;
}
function localBackupContent(){
  return JSON.stringify({schema:"handball_muse_local_backup",version:1,
    exportedAt:new Date().toISOString(),appVersion:APP_VERSION,store},null,2);
}
function snapshotBeforeRestore(){
  try{ localStorage.setItem("muse_andebol_backup_antes_restauro",
    JSON.stringify({savedAt:new Date().toISOString(),store})); }catch(e){}
}
function restoreStore(newStore,label){
  if(!newStore || !Array.isArray(newStore.games))
    throw new Error("Backup sem jogos reconhecidos. Nada foi alterado.");
  if(!confirm("Restaurar "+label+"?\n\nJogos no backup: "+newStore.games.length+
    "\nEventos: "+newStore.games.reduce((n,g)=>n+(g.events||[]).length,0)+
    "\n\nA cópia actual fica guardada como backup antes do restauro.")) return false;
  snapshotBeforeRestore();
  store=newStore;
  if(!store.deletedGames) store.deletedGames={};
  if(!store.atletas) store.atletas={};
  if(!store.deviceId) store.deviceId=Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  store.pendingDriveSync=true;
  store.games.forEach(classifyGame);
  store.games.forEach(normalizeGameKeys);
  game=store.games.find(g=>g.id===store.current)||store.games[0]||newGame("Sem jogo");
  store.current=store.games.length?game.id:null;
  applyingRemote=true; save(); applyingRemote=false;
  store.pendingDriveSync=true; localStorage.setItem("muse_andebol_v2",JSON.stringify(store));
  render(); renderDrive(); renderPreflight();
  alert("Restauro concluído: "+store.games.length+" jogo(s). Sincroniza com a Drive quando confirmares que está correcto.");
  return true;
}
async function testDriveConnection(){
  readDriveConfigFromInputs();
  await driveAccessToken(false);
  if(!driveConfig.folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const root=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(driveConfig.folderId)+"?fields=id,name,mimeType");
  const baseFolder=await findDriveChild("00 - Base de Dados",driveConfig.folderId,"application/vnd.google-apps.folder");
  const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
  driveConfig.lastTest=new Date().toLocaleString("pt-PT"); saveDriveConfig(); renderDrive();
  const msg="Ligação OK: conta Google autorizada, pasta handballmuse acessível"+
    (dbFile?", base de dados encontrada.":", base de dados ainda não encontrada.");
  driveStatus(msg); alert(msg);
  return {root,baseFolder,dbFile};
}
async function dryRunDriveSync(){
  const inv=renderPreflight();
  const paths=[...new Set(store.games.map(g=>"handballmuse/"+driveGamePath(g).join("/")))];
  let remoteInfo="Conta/pasta ainda não ligadas: simulação local apenas, sem ler nem gravar na Drive.";
  if(driveConfig.clientId && driveConfig.apiKey && driveConfig.folderChosen){
    await driveAccessToken(false);
    const baseFolder=driveConfig.folderId?await findDriveChild("00 - Base de Dados",driveConfig.folderId,"application/vnd.google-apps.folder"):null;
    const dbFile=baseFolder ? await findDriveFile(DRIVE_DATABASE_NAME,baseFolder.id) : null;
    if(dbFile){
      const remote=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(dbFile.id)+"?alt=media");
      const localIds=new Set(store.games.map(g=>g.id));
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
    `${inv.duplicates.length} possível(is) duplicado(s).<div>${remoteInfo}</div>`+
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
  driveConfig.clientId = $("driveClientId").value.trim();
  driveConfig.apiKey = $("driveApiKey").value.trim();
  driveConfig.database = $("driveDatabase").checked;
  if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(driveConfig.clientId))
    throw new Error("Client ID inválido. Tem de terminar em .apps.googleusercontent.com.");
  if(driveConfig.apiKey.length < 20)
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
  if(driveToken && Date.now() < driveTokenExpiry - 60000 && !forceConsent) return driveToken;
  await loadScriptOnce("https://accounts.google.com/gsi/client");
  return new Promise((resolve,reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: driveConfig.clientId,
      scope: DRIVE_SCOPE,
      callback: resp => {
        if(resp.error) return reject(new Error("Google recusou a autorização: "+resp.error));
        driveToken = resp.access_token;
        driveTokenExpiry = Date.now() + ((resp.expires_in || 3600) * 1000);
        resolve(driveToken);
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
  const appId = driveConfig.clientId.split("-")[0];
  const picker = new google.picker.PickerBuilder()
    .setTitle("Escolhe a pasta raiz handballmuse")
    .setAppId(appId)
    .setDeveloperKey(driveConfig.apiKey)
    .setOAuthToken(token)
    .addView(view)
    .setCallback(data => {
      if(data.action !== google.picker.Action.PICKED) return;
      const doc = data.docs && data.docs[0];
      if(!doc) return;
      driveConfig.folderId = doc.id;
      driveConfig.folderName = doc.name||"";
      driveConfig.folderChosen = true;
      driveConfig.database = true;
      saveDriveConfig(); renderDrive();
      driveStatus("Pasta handballmuse escolhida. Nada foi sincronizado: carrega Testar ligação e Simular sincronização.");
      alert("Pasta handballmuse escolhida. Nada foi sincronizado ainda.\n\nCarrega Testar ligação e depois Simular sincronização.");
    })
    .build();
  picker.setVisible(true);
}
async function driveFetch(url, options){
  const token = await driveAccessToken(false);
  const res = await fetch(url, Object.assign({}, options || {}, {
    headers: Object.assign({Authorization: "Bearer "+token}, (options && options.headers) || {})
  }));
  const text = await res.text();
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
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=10");
  return found.files && found.files[0];
}
async function ensureDrivePath(parts){
  let parentId = driveConfig.folderId; if(!parentId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const walked=[];
  for(const name of parts){
    walked.push(name);
    const key=walked.join("/");
    let folder = driveConfig.folderIds[key] ? {id:driveConfig.folderIds[key],name} : null;
    if(!folder) folder = await findDriveChild(name,parentId,"application/vnd.google-apps.folder");
    if(!folder){
      folder = await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({name,mimeType:"application/vnd.google-apps.folder",parents:[parentId]})
      });
    }
    driveConfig.folderIds[key]=folder.id;
    parentId=folder.id;
  }
  saveDriveConfig();
  return parentId;
}
const driveGamePath = g => { classifyGame(g); return [g.season,g.escalao,g.teamName,g.competition,"Jogos",
  g.date+" - "+(g.jornada||"Jogo")+" - "+g.name.replace(/\s+—\s+J\d+$/,"")]; };
async function findDriveFile(name,folderId){
  folderId = folderId || driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const q = "name = '"+name.replace(/'/g,"\\'")+"' and '"+folderId+"' in parents and trashed = false";
  const found = await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,webViewLink,modifiedTime)&pageSize=10");
  return found.files && found.files[0];
}
async function uploadDriveFile(name, content, mimeType, existingFile, folderId){
  folderId = folderId || driveConfig.folderId; if(!folderId) throw new Error("Escolhe primeiro a pasta raiz na Drive.");
  const existing = existingFile === undefined ? await findDriveFile(name,folderId) : existingFile;
  const boundary = "muse_andebol_"+Date.now().toString(36);
  const metadata = existing ? {name} : {name, parents:[folderId]};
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

