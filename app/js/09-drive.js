// handball_muse modulo 09-drive.js - Google Drive: ligacao, merge, sincronizacao e ficheiros derivados.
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
    exportedAt:new Date().toISOString(),appVersion:"v5.0.0",store},null,2);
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

function linkAthletesToRosters(){
  const atletas=Object.values(store.atletas||{});
  if(!atletas.length) return;
  store.games.forEach(g=>{
    classifyGame(g);
    [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([key,team])=>{
      if(!g.rosters || !Array.isArray(g.rosters[key])) return;
      g.rosters[key]=g.rosters[key].map(p=>{
        const numero=p[0];
        const found=atletas.find(a=>(a.inscricoes||[]).some(i=>
          i.epoca===g.season && i.escalao===g.escalao && i.equipa===team && i.numero===numero &&
          (!g.jornada || i.jornada===g.jornada)));
        return found ? [numero,found.nomeCurto,found.cipa] : p;
      });
    });
  });
}
function mergeDriveDatabase(remote){
  if(!remote || remote.schema !== "handball_muse_database" || !Array.isArray(remote.games))
    throw new Error("O ficheiro de base de dados na Drive não tem formato reconhecido. Nada foi apagado.");
  if((Number(remote.version)||1) > 2)
    throw new Error("A base de dados na Drive é de uma versão mais nova ("+remote.version+"). Actualiza a app antes de sincronizar; nada foi sobrescrito.");
  const deleted = Object.assign({}, store.deletedGames || {});
  Object.entries(remote.deletedGames || {}).forEach(([id,when]) => {
    if(!deleted[id] || when > deleted[id]) deleted[id] = when;
  });
  const versionsById = new Map();
  [...store.games, ...remote.games].forEach(g => { normalizeGameKeys(g);
    if(!g || !g.id || !Array.isArray(g.events)) return;
    if(!versionsById.has(g.id)) versionsById.set(g.id,[]);
    versionsById.get(g.id).push(g);
  });
  const eventKey = e => e.id || [e.t,e.parte,e.equipa,e.numero,e.resultado,e.tipo,e.zona,e.situacao].join("|");
  const byId = new Map();
  versionsById.forEach((versions,id)=>{
    const latest=[...versions].sort((a,b)=>String(a.updatedAt||"").localeCompare(String(b.updatedAt||""))).pop();
    const deletedIds=new Set(versions.flatMap(g=>g.deletedEventIds||[]));
    const groups=new Map();
    versions.forEach(g=>{
      const counts=new Map();
      g.events.forEach(e=>{
        if(deletedIds.has(e.id))return;
        const k=eventKey(e);
        if(!counts.has(k))counts.set(k,{cipa:0,semCipa:0});
        counts.get(k)[e.cipa?"cipa":"semCipa"]++;
        if(!groups.has(k))groups.set(k,{max:0,items:[]});
        const grp=groups.get(k);
        // Cópia com CIPA e cópia antiga sem CIPA do mesmo evento contam uma vez.
        if(e.cipa&&!grp.items.some(x=>x.cipa))grp.items.unshift(e);
        else if(!e.cipa&&grp.items.some(x=>x.cipa))return;
        else if(grp.items.length<Math.max(counts.get(k).cipa,counts.get(k).semCipa))grp.items.push(e);
      });
      counts.forEach((n,k)=>{
        const effective=(n.cipa&&n.semCipa)?Math.max(n.cipa,n.semCipa):n.cipa+n.semCipa;
        groups.get(k).max=Math.max(groups.get(k).max,effective);
      });
    });
    const mergedEvents=[...groups.values()].flatMap(grp=>grp.items.slice(0,grp.max));
    const merged=Object.assign({},latest,{
      events:mergedEvents.sort((a,b)=>(a.parte||1)-(b.parte||1)||a.t-b.t),
      deletedEventIds:[...deletedIds]
    });
    byId.set(id,merged);
  });
  let games = [...byId.values()].filter(g => {
    const deletedAt = deleted[g.id];
    return !deletedAt || (g.updatedAt || "") > deletedAt;
  });
  const currentId = games.some(g => g.id === store.current) ? store.current :
    (games.some(g => g.id === remote.current) ? remote.current : (games[0]?games[0].id:null));
  const atletas=Object.assign({},store.atletas||{});
  Object.entries(remote.atletas||{}).forEach(([cipa,a])=>{
    if(!atletas[cipa] || (a.updatedAt||"")>=(atletas[cipa].updatedAt||"")) atletas[cipa]=a;
  });
  Object.values(atletas).forEach(a=>{
    if(a.dataNascimento){ a.anoNascimento=a.anoNascimento||String(a.dataNascimento).slice(0,4); delete a.dataNascimento; }
  });
  games.forEach(classifyGame);
  const equipas=new Map();
  [...(store.equipas||[]),...(remote.equipas||[])].forEach(t=>{
    if(t&&t.name)equipas.set([t.season||"",t.escalao||"",slugId(t.name)].join("|"),t);
  });
  applyingRemote = true;
  store.equipas=[...equipas.values()];
  store.atletas = atletas;
  store.fap = remote.fap || store.fap || null;
  store.games = games;
  store.deletedGames = deleted;
  store.current = currentId;
  linkAthletesToRosters();
  game = games.find(g => g.id === currentId) || games[0] || newGame("Sem jogo");
  save();
  applyingRemote = false;
  render();
}
async function sha256Hex(text){
  if(!window.crypto || !crypto.subtle) return null;
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
async function driveDatabasePayload(revision){
  store.games.forEach(classifyGame);
  const uniq = key => [...new Set(store.games.map(g=>g[key]).filter(Boolean))].sort();
  const atletas={};
  Object.entries(store.atletas||{}).forEach(([cipa,a])=>{
    const copy=Object.assign({},a);
    if(copy.dataNascimento){ copy.anoNascimento=copy.anoNascimento||String(copy.dataNascimento).slice(0,4); delete copy.dataNascimento; }
    atletas[cipa]=copy;
  });
  const adversarios={};
  store.games.forEach(g=>{
    const key=g.oppTeamId||slugId(g.oppName);
    if(!adversarios[key]) adversarios[key]={equipa:g.oppName,jogos:[]};
    adversarios[key].jogos.push({id:g.id,data:g.date,epoca:g.season,escalao:g.escalao,
      campeonato:g.competition,jornada:g.jornada,fpaGameId:g.fpaGameId,
      caminhoCanonico:"handballmuse/"+driveGamePath(g).join("/")});
  });
  const validacao={};
  store.games.forEach(g=>{ const issues=validateGame(g); if(issues.length) validacao[g.id]=issues; });
  const core={revision,current:store.current,atletas,games:store.games,deletedGames:store.deletedGames||{}};
  const checksum=await sha256Hex(JSON.stringify(core));
  return JSON.stringify({
    schema: "handball_muse_database",
    version: 2,
    fonteCanonica: true,
    nota: "Esta base manda. jogo.json e eventos.csv nas pastas dos jogos são derivados.",
    estrutura: "handballmuse/epoca/escalao/equipa/campeonato/Jogos/jogo",
    epocas: uniq("season"), escaloes: uniq("escalao"), equipas: teamCatalog(),
    campeonatos: uniq("competition"), adversarios, validacao,
    revision, checksum,
    updatedAt: new Date().toISOString(),
    deviceId: store.deviceId,
    current: store.current,
    atletas,
    fap: store.fap || null,
    games: store.games,
    deletedGames: store.deletedGames || {}
  }, null, 2);
}
async function writeDerivedGames(revision){
  for(const g of store.games){
    classifyGame(g);
    const key=[g.updatedAt||"",g.events.length,g.events.filter(e=>e.resultado==="Golo").length].join("|");
    if(g.derivedKey===key) continue;
    const folderId=await ensureDrivePath(driveGamePath(g));
    await uploadDriveFile("eventos.csv",csvContent(g),"text/csv",undefined,folderId);
    await uploadDriveFile("jogo.json",jsonContent(g),"application/json",undefined,folderId);
    const oppPath=[g.season,g.escalao,g.oppName,g.competition,"Jogos"];
    const oppFolderId=await ensureDrivePath(oppPath);
    const pointer={equipa:g.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
      jogos:store.games.filter(x=>x.oppName===g.oppName&&x.escalao===g.escalao).map(x=>({id:x.id,data:x.date,jornada:x.jornada,
        caminhoCanonico:"handballmuse/"+driveGamePath(x).join("/")}))};
    await uploadDriveFile("indice_jogos.json",JSON.stringify(pointer,null,2),"application/json",undefined,oppFolderId);
    g.derivedKey=key; g.derivedRevision=revision;
  }
}
async function syncDriveDatabase(manual){
  readDriveConfigFromInputs();
  if(manual && !driveConfig.lastSync){
    const inv=renderPreflight();
    if(!confirm("Primeira sincronização com a Drive\n\n"+
      inv.rows.length+" jogo(s) neste aparelho, "+inv.totalEvents+" eventos, "+
      inv.duplicates.length+" possível(is) duplicado(s).\n\n"+
      "A app vai ler a base da Drive, fundir sem apagar jogos e gravar a nova revisão. Continuar?"))
      return null;
  }
  if(driveConfig.database === false) throw new Error("A sincronização automática está desligada. Activa Drive como base de dados.");
  if(!driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    return null;
  }
  if(driveSyncPromise) return driveSyncPromise;
  driveSyncPromise = (async () => {
    const syncStart=Date.now();
    const progress=(pct,label)=>{
      const elapsed=(Date.now()-syncStart)/1000;
      const eta=pct>0&&pct<100?Math.max(1,Math.round(elapsed/pct*(100-pct))):0;
      const txt=`Sincronizar Drive · ${pct}%`+(eta?` · ~${eta}s`:"");
      const btn=$("driveBtn"); if(btn)btn.textContent=txt;
      driveStatus(`A sincronizar ${pct}%`+(eta?` · tempo estimado ~${eta}s`:"")+` · ${label}`);
    };
    progress(5,"a preparar");
    const databaseFolderId = await ensureDrivePath(["00 - Base de Dados"]); progress(15,"pasta da base");
    let existing = await findDriveFile(DRIVE_DATABASE_NAME,databaseFolderId);
    let revision = 1;
    if(existing){
      progress(30,"a ler a base da Drive");
      const remote = await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existing.id)+"?alt=media"); progress(45,"base lida");
      try{ localStorage.setItem("muse_andebol_backup_local",JSON.stringify({savedAt:new Date().toISOString(),store})); }catch(e){}
      const today=new Date().toISOString().slice(0,10);
      if(manual || driveConfig.lastBackupDate !== today){
        const backupFolderId=await ensureDrivePath(["00 - Base de Dados","Backups"]);
        const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
        await uploadDriveFile("handball_muse_base_dados_"+stamp+"_rev"+(Number(remote.revision)||0)+".json",
          JSON.stringify(remote,null,2),"application/json",null,backupFolderId);
        driveConfig.lastBackupDate=today; saveDriveConfig();
      }
      progress(60,"a fundir dados"); mergeDriveDatabase(remote);
      revision = (Number(remote.revision) || 0) + 1;
    }
    const snapshotCounter = localChangeCounter;
    progress(75,"a preparar gravação"); const payload = await driveDatabasePayload(revision);
    const saved = await uploadDriveFile(DRIVE_DATABASE_NAME, payload, "application/json", existing || null, databaseFolderId);
    progress(85,"base gravada"); driveConfig.databaseFileId = saved.id;
    driveConfig.lastRevision = revision;
    progress(92,"a gravar ficheiros dos jogos"); await writeDerivedGames(revision); progress(100,"concluído");
    driveConfig.lastSync = new Date().toLocaleString("pt-PT");
    if(localChangeCounter === snapshotCounter) store.pendingDriveSync = false;
    applyingRemote = true; save(); applyingRemote = false;
    saveDriveConfig(); renderDrive();
    if(manual) alert("Base de dados sincronizada com a Drive:\nhandballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+"\n\n"+store.games.length+" jogo(s) na base de dados.");
    return saved;
  })();
  try { return await driveSyncPromise; }
  finally { driveSyncPromise = null; const btn=$("driveBtn"); if(btn)btn.textContent="Sincronizar Drive"; }
}
function scheduleDriveSync(){
  if(!driveConfig || driveConfig.database === false || !driveConfig.folderChosen) return;
  if(isLiveLocked() && game && game.clockStart) return;
  if(!driveConfig.lastSync){
    if(document.getElementById("driveStatus"))
      driveStatus("Primeira sincronização aguarda a tua confirmação manual em Sincronizar agora.");
    return;
  }
  if(!driveToken || Date.now() >= driveTokenExpiry - 60000 || !navigator.onLine){
    if(typeof renderDrive === "function" && document.getElementById("driveStatus")) renderDrive();
    return;
  }
  clearTimeout(driveSyncTimer);
  driveSyncTimer = setTimeout(() => {
    syncDriveDatabase(false).catch(e => driveStatus("Sincronização pendente: "+(e.message || e)));
  }, 3000);
}
window.addEventListener("online", scheduleDriveSync);
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "hidden" && store.pendingDriveSync) scheduleDriveSync();
});
async function uploadGameToDrive(){
  readDriveConfigFromInputs();
  if(!driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    driveStatus("Pasta escolhida. Carrega outra vez para guardar este jogo na estrutura.");
    return;
  }
  await syncDriveDatabase(false);
  const path = driveGamePath(game);
  driveStatus("A guardar o jogo em handballmuse/"+path.join("/")+"…");
  const folderId = await ensureDrivePath(path);
  const csv = await uploadDriveFile("eventos.csv", csvContent(), "text/csv", undefined, folderId);
  const json = await uploadDriveFile("jogo.json", jsonContent(), "application/json", undefined, folderId);
  const oppPath=[game.season,game.escalao,game.oppName,game.competition,"Jogos"];
  const oppFolderId=await ensureDrivePath(oppPath);
  const pointer={equipa:game.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
    jogos:store.games.filter(g=>g.oppName===game.oppName).map(g=>({id:g.id,data:g.date,jornada:g.jornada,
      caminhoCanonico:"handballmuse/"+driveGamePath(g).join("/")}))};
  await uploadDriveFile("indice_jogos.json",JSON.stringify(pointer,null,2),"application/json",undefined,oppFolderId);
  driveConfig.lastUpload = new Date().toLocaleString("pt-PT");
  saveDriveConfig(); renderDrive();
  game.driveSavedAt = new Date().toISOString(); save();
  alert("Base de dados sincronizada.\n\nJogo guardado em:\nhandballmuse/"+path.join("/")+"\n\n"+csv.name+"\n"+json.name);
}
const driveAction = fn => async () => {
  try { await fn(); }
  catch(e){
    $("driveDetails").open = true;
    const msg=translateDriveError(e);
    driveStatus(msg); alert(msg);
  }
};
$("driveSaveConfigBtn").onclick = driveAction(async () => {
  readDriveConfigFromInputs();
  alert("Configuração Google guardada neste aparelho.");
});
$("driveConnectBtn").onclick = driveAction(async () => {
  await driveAccessToken(true);
  if(driveConfig.folderChosen){
    driveStatus("Conta Google ligada nesta sessão. Nada foi sincronizado: testa e simula antes de Sincronizar agora.");
    alert("Conta Google ligada. Nada foi sincronizado ainda.\n\nCarrega Testar ligação e Simular sincronização.");
  } else {
    driveStatus("Conta Google ligada nesta sessão. Agora escolhe a pasta raiz handballmuse.");
    alert("Conta Google ligada. Agora carrega Escolher pasta handballmuse.");
  }
});
$("driveDatabase").onchange = driveAction(async () => {
  readDriveConfigFromInputs();
  if(driveConfig.database && driveConfig.folderChosen)
    driveStatus("Sincronização automática activa só depois da primeira sincronização manual confirmada.");
});
$("driveFolderBtn").onclick = driveAction(chooseDriveFolder);
$("driveSyncBtn").onclick = driveAction(() => syncDriveDatabase(true));
$("driveUploadBtn").onclick = driveAction(uploadGameToDrive);
$("driveBtn").onclick = () => {
  if(isLiveLocked()){
    alert("Modo Ao vivo bloqueado. A sincronização fica pendente e pode ser feita no intervalo com relógio parado ou no Fim do jogo.");
    return;
  }
  if(!driveConfig.clientId || !driveConfig.apiKey || !driveConfig.folderChosen){
    setTab("definicoes"); $("driveDetails").open = true;
    $("driveCard").scrollIntoView({behavior:"smooth", block:"start"});
    renderDrive();
    return;
  }
  driveAction(() => syncDriveDatabase(true))();
};
$("preflightBtn").onclick=()=>{ renderPreflight(); alert("Inventário actualizado."); };
$("localBackupBtn").onclick=()=>{
  const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
  download("handball_muse_backup_local_"+stamp+".json",localBackupContent(),"application/json");
  alert("Backup completo descarregado. Guarda-o fora do browser antes da primeira sincronização.");
};
$("driveTestBtn").onclick=driveAction(testDriveConnection);
$("driveDryRunBtn").onclick=driveAction(dryRunDriveSync);
$("restoreLocalBtn").onclick=driveAction(async()=>{
  const raw=localStorage.getItem("muse_andebol_backup_local");
  if(!raw) throw new Error("Ainda não há cópia local anterior a uma fusão neste aparelho.");
  const parsed=JSON.parse(raw);
  restoreStore(parsed.store||parsed,"a cópia local anterior à fusão");
});
$("importDatabaseBtn").onclick=()=>$("importDatabaseFile").click();
$("importDatabaseFile").onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(txt=>{
    const data=JSON.parse(txt);
    if(data.schema==="handball_muse_local_backup") restoreStore(data.store,"o backup local importado");
    else if(data.schema==="handball_muse_database")
      restoreStore({games:data.games,current:data.current,atletas:data.atletas||{},equipas:data.equipas||[],
        deletedGames:data.deletedGames||{},deviceId:store.deviceId,pendingDriveSync:true},"a base de dados importada");
    else throw new Error("formato");
  }).catch(()=>alert("Ficheiro de base/backup não reconhecido. Nada foi alterado."));
};
renderDrive(); renderPreflight();
$("importBtn").onclick = () => $("importFile").click();
$("importFile").onchange = e => {
  const f = e.target.files[0]; if(!f) return;
  f.text().then(txt => { const g = JSON.parse(txt);
    if(!g.events) throw new Error("formato");
    g.id = Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    g.updatedAt = new Date().toISOString(); delete store.deletedGames[g.id];
    store.games.push(g); store.current=g.id; game=g; save(); render();
  }).catch(()=>alert("Ficheiro JSON não reconhecido.")); };
