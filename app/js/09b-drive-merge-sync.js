// handball_muse modulo 09b-drive-merge-sync.js - Merge, integridade, payload e sincronizacao Drive.
"use strict";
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
  const deletedTreinos=Object.assign({},store.deletedTreinos||{});
  Object.entries(remote.deletedTreinos||{}).forEach(([id,when])=>{
    if(!deletedTreinos[id]||when>deletedTreinos[id])deletedTreinos[id]=when;
  });
  const treinoById=new Map();
  [...(store.treinos||[]),...(remote.treinos||[])].forEach(t=>{
    if(!t||!t.id||!t.date||!t.escalao||!t.teamName)return;
    const prev=treinoById.get(t.id);
    if(!prev||String(t.updatedAt||"")>=String(prev.updatedAt||""))treinoById.set(t.id,t);
  });
  const treinos=[...treinoById.values()].filter(t=>{
    const deletedAt=deletedTreinos[t.id];
    return !deletedAt||String(t.updatedAt||"")>deletedAt;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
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
  store.fap = (remote.fap && remote.fap.escaloes) ? remote.fap
    : ((store.fap && store.fap.escaloes) ? store.fap : (remote.fap || store.fap || null));
  if(store.fastModeDefault===undefined && remote.fastModeDefault!==undefined)
    store.fastModeDefault=!!remote.fastModeDefault;
  if(remote.goalZoneEnabled!==undefined && !store.goalZoneEnabled) store.goalZoneEnabled=!!remote.goalZoneEnabled;
  if(remote.playEnabled!==undefined && !store.playEnabled) store.playEnabled=!!remote.playEnabled;
  if(Array.isArray(remote.plays) && remote.plays.length && !(store.plays||[]).length) store.plays=remote.plays;
  if(remote.voiceEnabled!==undefined && store.voiceEnabled===undefined) store.voiceEnabled=!!remote.voiceEnabled;
  store.treinos=treinos;
  store.deletedTreinos=deletedTreinos;
  store.games = games;
  store.deletedGames = deleted;
  store.current = currentId;
  linkAthletesToRosters();
  game = games.find(g => g.id === currentId) || games[0] || newGame("Sem jogo");
  save();
  applyingRemote = false;
  render();
}
function validateDatabaseObject(db,label){
  if(!db || db.schema!=="handball_muse_database" || !Array.isArray(db.games))
    throw new Error("Integridade: "+label+" sem formato reconhecido. Nada foi gravado nem apagado.");
  const ids=new Set();
  db.games.forEach(g=>{
    if(!g || !g.id || !Array.isArray(g.events))
      throw new Error("Integridade: jogo inválido em "+label+". Nada foi gravado nem apagado.");
    if(ids.has(g.id)) throw new Error("Integridade: jogo duplicado ("+g.id+") em "+label+". Nada foi gravado.");
    ids.add(g.id);
    g.events.forEach(e=>{ if(!e || typeof e!=="object" || !e.resultado)
      throw new Error("Integridade: evento inválido no jogo "+g.id+" em "+label+". Nada foi gravado."); });
  });
  if(db.atletas && (typeof db.atletas!=="object" || Array.isArray(db.atletas)))
    throw new Error("Integridade: atletas inválidos em "+label+". Nada foi gravado.");
  if(db.treinos!==undefined && !Array.isArray(db.treinos))
    throw new Error("Integridade: treinos inválidos em "+label+". Nada foi gravado.");
  (db.treinos||[]).forEach(t=>{ if(!t||!t.id||!t.date||!t.escalao||!t.teamName||!Array.isArray(t.presencas))
    throw new Error("Integridade: sessão de treino inválida em "+label+". Nada foi gravado."); });
  return true;
}
async function verifyDatabaseChecksum(db,label){
  validateDatabaseObject(db,label);
  if(!db.checksum) return true; // bases antigas sem checksum continuam legíveis
  const core={revision:db.revision,current:db.current,atletas:db.atletas||{},
    games:db.games,deletedGames:db.deletedGames||{}};
  if(db.treinos!==undefined||db.deletedTreinos!==undefined){
    core.treinos=db.treinos||[];core.deletedTreinos=db.deletedTreinos||{};
  }
  const calc=await sha256Hex(JSON.stringify(core));
  if(calc && calc!==db.checksum)
    throw new Error("Integridade: checksum não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  return true;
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
  const core={revision,current:store.current,atletas,games:store.games,deletedGames:store.deletedGames||{},
    treinos:store.treinos||[],deletedTreinos:store.deletedTreinos||{}};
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
    fap: store.fap ? (store._fapSeparateSaved && store.fap.escaloes
      ? {ref:DRIVE_FAP_NAME,revision,actualizado:store.fap.actualizado||null,
         equipas:store.fap.equipas||{},atletas:store.fap.atletas||{}}
      : store.fap) : null,
    fastModeDefault: !!store.fastModeDefault, goalZoneEnabled: !!store.goalZoneEnabled,
    playEnabled: !!store.playEnabled, plays: store.plays||[], voiceEnabled: store.voiceEnabled!==false,
    treinos: store.treinos||[], deletedTreinos: store.deletedTreinos||{},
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
function shellSyncBlock(){
  // Bloqueio só no caso perigoso: primeira sincronização deste aparelho,
  // sem nenhum jogo real e só com cascas vazias por terminar. Um jogo
  // preparado vazio num aparelho já sincronizado/com jogos reais não bloqueia.
  if(driveConfig.lastSync || realGames().length) return [];
  return emptyUnfinishedGames().filter(g=>g.id!==store.activeGameId);
}
async function syncDriveDatabase(manual){
  const cascas=shellSyncBlock();
  if(cascas.length){
    const msg="Sincronização parada: tens "+cascas.length+" jogo(s) vazio(s) por terminar neste aparelho (0 eventos).\n\n"+
      "Não sincronizes antes de os apagar, senão estas cascas entram na base central.\n"+
      "Vai a Jogos e carrega Apagar jogo vazio em cada uma. Depois sincroniza.";
    if(manual)alert(msg);
    if(typeof driveStatus==="function"&&document.getElementById("driveStatus"))driveStatus(msg.replace(/\n+/g," "));
    return null;
  }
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
      await verifyDatabaseChecksum(remote,"base lida da Drive");
      if(remote.fap && remote.fap.ref && !remote.fap.escaloes){
        const fapFile=await findDriveFile(DRIVE_FAP_NAME,databaseFolderId);
        if(!fapFile){
          if(!(store.fap && store.fap.escaloes))
            throw new Error("Integridade: base referencia FAP separado mas o ficheiro falta na Drive. Nada foi sobrescrito.");
        }else{
          const fapDoc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fapFile.id)+"?alt=media");
          if(!fapDoc || !fapDoc.fap || !fapDoc.fap.escaloes)
            throw new Error("Integridade: ficheiro FAP separado inválido. Nada foi sobrescrito.");
          remote.fap=fapDoc.fap;
        }
      }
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
    progress(75,"a preparar gravação");
    store._fapSeparateSaved=false;
    if(store.fap && store.fap.escaloes){
      const existingFap=await findDriveFile(DRIVE_FAP_NAME,databaseFolderId);
      await uploadDriveFile(DRIVE_FAP_NAME,JSON.stringify({
        schema:"handball_muse_fap",version:1,revision,
        updatedAt:new Date().toISOString(),fap:store.fap},null,2),
        "application/json",existingFap||null,databaseFolderId);
      store._fapSeparateSaved=true; // só depois disto a base central pode omitir escaloes
    }
    const payload = await driveDatabasePayload(revision);
    await verifyDatabaseChecksum(JSON.parse(payload),"base preparada para gravar");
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
  const synced=await syncDriveDatabase(false);
  if(!synced && shellSyncBlock().length){
    alert("Não guardado na Drive: apaga primeiro os jogos vazios por terminar em Jogos (Apagar jogo vazio).");
    return;
  }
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
  f.text().then(txt => {
    const data = JSON.parse(txt);
    const r = mergeSessionGame(data);
    save(); render();
    alert(r.created
      ? "Sessão/jogo importado ("+r.code+"): "+r.total+" evento(s). Regista neste mesmo jogo; no fim exporta a sessão para devolver."
      : "Segundo registador: sessão "+r.code+" fundida sem duplicar. "+r.added+" evento(s) novo(s), "+r.total+" no total.");
  }).catch(()=>alert("Ficheiro JSON/sessão não reconhecido. Nada foi alterado."));
  e.target.value="";
};
