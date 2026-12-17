// handball_muse modulo 09b-drive-merge-sync.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.25.2";
import { slugId , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.25.2";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.25.2";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.25.2";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const DRIVE_DATABASE_NAME = ctx.DRIVE_DATABASE_NAME;
const DRIVE_FAP_NAME = ctx.DRIVE_FAP_NAME;
const chooseDriveFolder = (...args) => callModule("chooseDriveFolder", ...args);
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
// handball_muse modulo 09b-drive-merge-sync.js - Merge, integridade, payload e sincronizacao Drive.
function linkAthletesToRosters(){
  const atletas=Object.values(ctx.store.atletas||{});
  if(!atletas.length) return;
  ctx.store.games.forEach(g=>{
    classifyGame(g);
    [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([key,team])=>{
      if(!g.rosters || !Array.isArray(g.rosters[key])) return;
      g.rosters[key]=g.rosters[key].map(p=>{
        if(p[2])return p;
        const numero=p[0],nome=p[1];
        const hits=atletas.filter(a=>(a.inscricoes||[]).some(i=>
          i.epoca===g.season && i.escalao===g.escalao &&
          HandballIdentity.sameTeamIdentity(i.equipa,team) && Number(i.numero)===Number(numero)) &&
          HandballIdentity.athleteNameKey(a.nomeCurto)===HandballIdentity.athleteNameKey(nome));
        if(hits.length!==1)return p; // ambiguo: revisao, nao inventar
        const found=hits[0];
        (g.events||[]).forEach(e=>{
          if(e.equipa===key&&!e.cipa&&Number(e.numero)===Number(numero)&&
            HandballIdentity.athleteNameKey(e.jogadora)===HandballIdentity.athleteNameKey(nome))
            e.cipa=found.cipa;
        });
        return [numero,found.nomeCurto,found.cipa];
      });
    });
  });
}
function mergeDriveDatabase(remote){
  if(!remote || remote.schema !== "handball_muse_database" || !Array.isArray(remote.games))
    throw new Error("O ficheiro de base de dados na Drive não tem formato reconhecido. Nada foi apagado.");
  if((Number(remote.version)||1) > 2)
    throw new Error("A base de dados na Drive é de uma versão mais nova ("+remote.version+"). Actualiza a app antes de sincronizar; nada foi sobrescrito.");
  const deleted = Object.assign({}, ctx.store.deletedGames || {});
  Object.entries(remote.deletedGames || {}).forEach(([id,when]) => {
    if(!deleted[id] || when > deleted[id]) deleted[id] = when;
  });
  const versionsById = new Map();
  [...ctx.store.games, ...remote.games].forEach(g => { normalizeGameKeys(g);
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
        // Edicao geral: mesmo id, copia editada mais recente vence a antiga.
        const sameIdx=e.id?grp.items.findIndex(x=>x.id===e.id):-1;
        if(sameIdx>=0){
          if(String(e.editadoEm||"")>String(grp.items[sameIdx].editadoEm||""))grp.items[sameIdx]=e;
          return;
        }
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
  const currentId = games.some(g => g.id === ctx.store.current) ? ctx.store.current :
    (games.some(g => g.id === remote.current) ? remote.current : (games[0]?games[0].id:null));
  const deletedTreinos=Object.assign({},ctx.store.deletedTreinos||{});
  Object.entries(remote.deletedTreinos||{}).forEach(([id,when])=>{
    if(!deletedTreinos[id]||when>deletedTreinos[id])deletedTreinos[id]=when;
  });
  const treinoById=new Map();
  [...(ctx.store.treinos||[]),...(remote.treinos||[])].forEach(t=>{
    if(!t||!t.id||!t.date||!t.escalao||!t.teamName)return;
    const prev=treinoById.get(t.id);
    if(!prev||String(t.updatedAt||"")>=String(prev.updatedAt||""))treinoById.set(t.id,t);
  });
  const treinos=[...treinoById.values()].filter(t=>{
    const deletedAt=deletedTreinos[t.id];
    return !deletedAt||String(t.updatedAt||"")>deletedAt;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const deletedAtletas=Object.assign({},ctx.store.deletedAtletas||{});
  Object.entries(remote.deletedAtletas||{}).forEach(([cipa,when])=>{
    if(!deletedAtletas[cipa]||when>deletedAtletas[cipa])deletedAtletas[cipa]=when;});
  const atletas=Object.assign({},ctx.store.atletas||{});
  Object.entries(remote.atletas||{}).forEach(([cipa,a])=>{
    if(deletedAtletas[cipa])return;
    atletas[cipa]=HandballFragments.mergeAthlete(atletas[cipa],a);
  });
  Object.keys(deletedAtletas).forEach(k=>delete atletas[k]);
  Object.values(atletas).forEach(a=>{
    if(a.dataNascimento){ a.anoNascimento=a.anoNascimento||String(a.dataNascimento).slice(0,4); delete a.dataNascimento; }
  });
  games.forEach(classifyGame);
  const equipas=new Map();
  [...(remote.equipas||[]),...(ctx.store.equipas||[])].forEach(t=>{
    if(!t||!t.name)return; const k=[t.season||"",t.escalao||"",slugId(t.name)].join("|");
    const prev=equipas.get(k);
    if(!prev||String(t.updatedAt||"")>String(prev.updatedAt||"")||Object.keys(t).length>Object.keys(prev).length)equipas.set(k,t);
  });
  ctx.applyingRemote = true;
  if(!ctx.store.minhaEquipa && remote.minhaEquipa) ctx.store.minhaEquipa=remote.minhaEquipa;
  ctx.store.equipas=[...equipas.values()];
  ctx.store.atletas = atletas;
  ctx.store.fap = HandballFragments.chooseFap(ctx.store.fap,remote.fap);
  ctx.store.posicoesZerozero = ctx.HandballZerozero?ctx.HandballZerozero.chooseZerozeroBlock(ctx.store.posicoesZerozero,remote.posicoesZerozero):(ctx.store.posicoesZerozero||remote.posicoesZerozero||null);
  // Preferencias com carimbo: vence o mais recente; sem carimbo remoto,
  // nunca regredir a escolha local (desligar explicito fica desligado).
  const localPrefsAt=String(ctx.store.prefsUpdatedAt||""), remotePrefsAt=String(remote.prefsUpdatedAt||"");
  if(remotePrefsAt && remotePrefsAt>localPrefsAt){
    if(remote.fastModeDefault!==undefined)ctx.store.fastModeDefault=!!remote.fastModeDefault;
    if(remote.goalZoneEnabled!==undefined)ctx.store.goalZoneEnabled=!!remote.goalZoneEnabled;
    if(remote.playEnabled!==undefined)ctx.store.playEnabled=!!remote.playEnabled;
    if(Array.isArray(remote.plays))ctx.store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined)ctx.store.voiceEnabled=!!remote.voiceEnabled;
    if(remote.photosSenior!==undefined)ctx.store.photosSenior=!!remote.photosSenior;
    if(remote.photosYouth!==undefined)ctx.store.photosYouth=!!remote.photosYouth;
    if(Array.isArray(remote.dashboardTiles))ctx.store.dashboardTiles=remote.dashboardTiles;
    ctx.store.prefsUpdatedAt=remotePrefsAt;
  }else if(!localPrefsAt && !remotePrefsAt){
    if(ctx.store.fastModeDefault===undefined && remote.fastModeDefault!==undefined)ctx.store.fastModeDefault=!!remote.fastModeDefault;
    if(Array.isArray(remote.plays) && remote.plays.length && !(ctx.store.plays||[]).length)ctx.store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined && ctx.store.voiceEnabled===undefined)ctx.store.voiceEnabled=!!remote.voiceEnabled;
  }
  ctx.store.treinos=treinos;
  ctx.store.deletedTreinos=deletedTreinos;
  ctx.store.deletedAtletas=deletedAtletas;
  // Tombstone limpa identidade tambem em jogos/treinos vindos de outro aparelho.
  Object.keys(deletedAtletas).forEach(k=>{try{ctx.scrubAthleteIdentity&&ctx.scrubAthleteIdentity(ctx.store,k);}catch(e){}});
  games.forEach(g=>Object.keys(deletedAtletas).forEach(k=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===k){delete e.cipa;e.jogadora="";}});
    Object.values(g.rosters||{}).forEach(r=>(r||[]).forEach(pl=>{if(String(pl[2]||"")===k){pl[1]="";pl[2]="";}}));
  }));
  ctx.store.games = games;
  ctx.store.deletedGames = deleted;
  ctx.store.current = currentId;
  linkAthletesToRosters();
  ctx.game = games.find(g => g.id === currentId) || games[0] || newGame("Sem jogo");
  save();
  ctx.applyingRemote = false;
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
  if(db.deletedAtletas!==undefined)core.deletedAtletas=db.deletedAtletas||{};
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
function isShellGame(g){ return !!g&&!g.teste&&!g.finished&&(!Array.isArray(g.events)||g.events.length===0); }
// Vista de sincronizacao: cascas vazias nao activas ficam so no aparelho,
// fora de central/fragmentos/derivados. Jogo activo vazio (preparado/ao
// vivo) sincroniza; jogo terminado vazio tambem (resultado pode ser 0-0).
function syncGames(){ return ctx.store.games.filter(g=>!isShellGame(g)||g.id===ctx.store.activeGameId); }
function syncStoreView(){
  const games=syncGames();
  return Object.assign({},ctx.store,{games,
    current:games.some(g=>g.id===ctx.store.current)?ctx.store.current:(games[0]?games[0].id:null)});
}
async function driveDatabasePayload(revision){
  const view=syncStoreView(); view.games.forEach(classifyGame);
  const uniq = key => [...new Set(view.games.map(g=>g[key]).filter(Boolean))].sort();
  const atletas={};
  Object.entries(ctx.store.atletas||{}).forEach(([cipa,a])=>{
    if((ctx.store.deletedAtletas||{})[cipa])return;
    const copy=Object.assign({},a);
    if(copy.dataNascimento){ copy.anoNascimento=copy.anoNascimento||String(copy.dataNascimento).slice(0,4); delete copy.dataNascimento; }
    atletas[cipa]=copy;
  });
  const adversarios={};
  view.games.forEach(g=>{
    const key=g.oppTeamId||slugId(g.oppName);
    if(!adversarios[key]) adversarios[key]={equipa:g.oppName,jogos:[]};
    adversarios[key].jogos.push({id:g.id,data:g.date,epoca:g.season,escalao:g.escalao,
      campeonato:g.competition,jornada:g.jornada,fpaGameId:g.fpaGameId,
      caminhoCanonico:"handballmuse/"+driveGamePath(g).join("/")});
  });
  const validacao={};
  view.games.forEach(g=>{ const issues=validateGame(g); if(issues.length) validacao[g.id]=issues; });
  const core={revision,current:view.current,atletas,games:view.games,deletedGames:ctx.store.deletedGames||{},
    treinos:ctx.store.treinos||[],deletedTreinos:ctx.store.deletedTreinos||{},
    deletedAtletas:ctx.store.deletedAtletas||{}};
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
    deviceId: ctx.store.deviceId,
    current: view.current,
    atletas,
    fap: ctx.store.fap ? (ctx.store._fapSeparateSaved && ctx.store.fap.escaloes
      ? {ref:DRIVE_FAP_NAME,revision,checksum:ctx.store._fapChecksum||null,actualizado:ctx.store.fap.actualizado||null,
         equipas:ctx.store.fap.equipas||{},atletas:ctx.store.fap.atletas||{}}
      : ctx.store.fap) : null,
    fastModeDefault: !!ctx.store.fastModeDefault, goalZoneEnabled: !!ctx.store.goalZoneEnabled,
    playEnabled: !!ctx.store.playEnabled, plays: ctx.store.plays||[], voiceEnabled: ctx.store.voiceEnabled!==false,
    prefsUpdatedAt: ctx.store.prefsUpdatedAt||null,
    treinos: ctx.store.treinos||[], deletedTreinos: ctx.store.deletedTreinos||{},
    deletedAtletas: ctx.store.deletedAtletas||{},
    photosSenior: ctx.store.photosSenior!==false, photosYouth: !!ctx.store.photosYouth,
    dashboardTiles: Array.isArray(ctx.store.dashboardTiles)?ctx.store.dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"],
    posicoesZerozero: ctx.store.posicoesZerozero||null,
    games: view.games,
    deletedGames: ctx.store.deletedGames || {}
  }, null, 2);
}
async function writeDerivedGames(revision){
  for(const g of syncGames()){
    classifyGame(g);
    const key=[g.updatedAt||"",g.events.length,g.events.filter(e=>e.resultado==="Golo").length].join("|");
    if(g.derivedKey===key) continue;
    const folderId=await ensureDrivePath(driveGamePath(g));
    await uploadDriveFile("eventos.csv",csvContent(g),"text/csv",undefined,folderId);
    await uploadDriveFile("jogo.json",jsonContent(g),"application/json",undefined,folderId);
    const oppPath=[g.season,g.escalao,g.oppName,g.competition,"Jogos"];
    const oppFolderId=await ensureDrivePath(oppPath);
    const pointer={equipa:g.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
      jogos:syncGames().filter(x=>x.oppName===g.oppName&&x.escalao===g.escalao).map(x=>({id:x.id,data:x.date,jornada:x.jornada,
        caminhoCanonico:"handballmuse/"+driveGamePath(x).join("/")}))};
    await uploadDriveFile("indice_jogos.json",JSON.stringify(pointer,null,2),"application/json",undefined,oppFolderId);
    g.derivedKey=key; g.derivedRevision=revision;
  }
}
function shellSyncBlock(){
  // Bloqueio só no caso perigoso: primeira sincronização deste aparelho,
  // sem nenhum jogo real e só com cascas vazias por terminar. Um jogo
  // preparado vazio num aparelho já sincronizado/com jogos reais não bloqueia.
  if(ctx.driveConfig.lastSync || realGames().length) return [];
  return emptyUnfinishedGames().filter(g=>g.id!==ctx.store.activeGameId);
}

// ---- Fase 3: Drive fragmentada/delta (opt-in, central continua espelho) ----
// Leitura por caminho sem criar pastas: ler nunca escreve na Drive.
async function findDrivePathFile(parts){
  let parentId = ctx.driveConfig.folderId; if(!parentId) return null;
  const walked=[];
  for(let i=0;i<parts.length-1;i++){
    walked.push(parts[i]);
    const cached = ctx.driveConfig.folderIds[walked.join("/")];
    const folder = cached ? {id:cached}
      : await findDriveChild(parts[i],parentId,"application/vnd.google-apps.folder");
    if(!folder) return null;
    parentId = folder.id;
  }
  return (await findDriveFile(parts[parts.length-1],parentId)) || null;
}
async function resolveRemoteFap(remote,databaseFolderId){
  if(remote.fap && remote.fap.ref && !remote.fap.escaloes){
    const fapFile=await findDriveFile(DRIVE_FAP_NAME,databaseFolderId);
    if(!fapFile){
      if(!(ctx.store.fap && ctx.store.fap.escaloes))
        throw new Error("Integridade: base referencia FAP separado mas o ficheiro falta na Drive. Nada foi sobrescrito.");
    }else{
      const fapDoc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fapFile.id)+"?alt=media");
      if(!fapDoc || !fapDoc.fap || !fapDoc.fap.escaloes)
        throw new Error("Integridade: ficheiro FAP separado inválido. Nada foi sobrescrito.");
      const calc=await HandballFragments.contentChecksum(fapDoc.fap).catch(()=>null);
      const declared=fapDoc.checksum||remote.fap.checksum||(fapFile.appProperties||{}).hmFapChecksum;
      if(declared && calc && declared!==calc)
        throw new Error("Integridade: checksum FAP não bate. Sincronização parada, nada foi sobrescrito.");
      remote.fap=fapDoc.fap; remote.fapChecksum=calc;
    }
  }
  return remote;
}
// Cache local de fragmentos por checksum (conteudo imutavel): segunda
// leitura nao volta a descarregar o que nao mudou. Limite ~1,5 MB,
// despejo dos mais antigos; checksum continua verificado na montagem.
const FRAG_CACHE_KEY="muse_andebol_fragment_cache_v1";
function fragCacheRead(){ try{return JSON.parse(localStorage.getItem(FRAG_CACHE_KEY)||"{}");}catch(e){return {};} }
function fragCacheGet(checksum){ const c=fragCacheRead(); return c[checksum]||null; }
function fragCachePut(checksum,frag){
  try{ const c=fragCacheRead(); c[checksum]=frag;
    let txt=JSON.stringify(c);
    while(txt.length>1500000 && Object.keys(c).length>1){ delete c[Object.keys(c)[0]]; txt=JSON.stringify(c); }
    localStorage.setItem(FRAG_CACHE_KEY,txt);
  }catch(e){/* quota: cache e opcional, sync continua */}
}
function fragCacheEvict(checksum){ try{const c=fragCacheRead();delete c[checksum];localStorage.setItem(FRAG_CACHE_KEY,JSON.stringify(c));}catch(e){} }
// Le manifesto+fragmentos se existirem e forem validos. Devolve remote null
// (com manifesto, para diff) se a central for mais nova. Lanca erro com
// .manifestFile/.manifest se o manifesto existir mas nao validar: quem
// chama cai para a central antiga, ou recusa se nao houver central.
async function readFragmentedRemote(databaseFolderId,existingCentral){
  const manifestFile=await findDriveFile(HandballFragments.MANIFEST_NAME,databaseFolderId);
  if(!manifestFile) return {remote:null,manifest:null,manifestFile:null,source:null};
  let manifest=null;
  try{
    manifest=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(manifestFile.id)+"?alt=media");
    await HandballFragments.validateManifest(manifest);
    const hint=existingCentral && existingCentral.appProperties
      ? Number(existingCentral.appProperties.hmRevision) : NaN;
    if(existingCentral && Number.isFinite(hint) && manifest.revision < hint)
      return {remote:null,manifest,manifestFile,source:"central-mais-nova"};
    const byKey={}; let cacheHits=0;
    await HandballFragments.mapLimit(manifest.fragments,4,async entry=>{
      const cached=fragCacheGet(entry.checksum);
      if(cached && cached.checksum===entry.checksum && cached.key===entry.key){ byKey[entry.key]=cached; cacheHits++; return; }
      const file=await findDrivePathFile(entry.path);
      if(!file){ const err=new Error("Fragmento em falta na Drive: "+entry.key+" ("+entry.path.join("/")+")");
        err.fragmentKey=entry.key; throw err; }
      byKey[entry.key]=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.id)+"?alt=media");
      fragCachePut(entry.checksum,byKey[entry.key]);
    });
    let assembled;
    try{ assembled=await HandballFragments.assembleFragments(manifest,byKey); }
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
      const central=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existingCentral.id)+"?alt=media");
      await verifyDatabaseChecksum(central,"base lida da Drive");
      if((Number(central.revision)||0) > manifest.revision){
        await resolveRemoteFap(central,databaseFolderId);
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
async function writeFragmentedDrive(revision,previousManifest,manifestFile,databaseFolderId,repairKeys){
  ctx.store.games.forEach(classifyGame);
  let built;
  try{ built=await HandballFragments.buildFragments(syncStoreView(),revision,{gamePathParts:driveGamePath}); }
  catch(e){ e.pendingFragments=HandballFragments.pendingEntries(null,revision,e); throw e; }
  const diff=HandballFragments.diffFragments(built.fragments,previousManifest);
  const repair=new Set(repairKeys||[]);
  const toWrite=[...diff.changed];
  await HandballFragments.mapLimit(diff.unchanged,4,async f=>{
    if(repair.has(f.key) || !await findDrivePathFile(f.path)) toWrite.push(f);
  });
  const remaining=new Set(toWrite);
  try{
    // Pastas primeiro em serie (evitar duplicar pastas em paralelo),
    // uploads depois com limite 3.
    const folders={};
    for(const f of toWrite){ const k=f.path.slice(0,-1).join("/");
      if(!folders[k]) folders[k]=await ensureDrivePath(f.path.slice(0,-1)); }
    await HandballFragments.mapLimit(toWrite,3,async f=>{
      const already=await findDrivePathFile(f.path);
      if(!already){
        await uploadDriveFile(f.fileName,f.content,"application/json",null,folders[f.path.slice(0,-1).join("/")]);
      }else if(repair.has(f.key)){
        await uploadDriveFile(f.fileName,f.content,"application/json",already,folders[f.path.slice(0,-1).join("/")]);
      }
      fragCachePut(f.checksum,JSON.parse(f.content));
      remaining.delete(f);
    });
    const manifest=await HandballFragments.buildManifest(built.fragments,revision,previousManifest);
    await uploadDriveFile(HandballFragments.MANIFEST_NAME,JSON.stringify(manifest,null,2),
      "application/json",manifestFile||null,databaseFolderId,
      {appProperties:{hmRevision:String(revision)}});
    return {changed:toWrite.length,unchanged:built.fragments.length-toWrite.length,
      removed:diff.removed.length,manifest};
  }catch(e){
    const pending=remaining.size ? [...remaining]
      : [{key:"manifesto",path:["00 - Base de Dados",HandballFragments.MANIFEST_NAME],checksum:null}];
    e.pendingFragments=HandballFragments.pendingEntries(pending,revision,e);
    throw e;
  }
}
// Guarda de concorrencia: reler revisoes (metadados) antes de gravar.
// Drive nao tem compare-and-swap, por isso a janela final e pequena mas
// nao zero; o que ela impede e o ultimo-ganha silencioso detectavel.
async function assertRemoteUnchanged(databaseFolderId,expectedRevision,ownRevision){
  const [central,manifest]=await Promise.all([
    findDriveFile(DRIVE_DATABASE_NAME,databaseFolderId),
    findDriveFile(HandballFragments.MANIFEST_NAME,databaseFolderId)]);
  const revOf=f=>f&&f.appProperties?Number(f.appProperties.hmRevision):NaN;
  const seen=[revOf(central),revOf(manifest)].filter(Number.isFinite);
  const newest=seen.length?Math.max(...seen):null;
  if(newest!==null && newest!==expectedRevision && newest!==ownRevision)
    throw new Error("Outro aparelho sincronizou entretanto (revisão "+newest+" na Drive, esta tentativa partiu da "+expectedRevision+"). Nada foi gravado nesta tentativa; sincroniza outra vez para fundir.");
  if(expectedRevision===0 && (central||manifest) && newest===null)
    throw new Error("Outro aparelho criou a base entretanto. Nada foi gravado nesta tentativa; sincroniza outra vez para fundir.");
  return true;
}
async function rotateBackups(backupFolderId){
  const q="'"+backupFolderId+"' in parents and trashed = false";
  const found=await driveFetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(q)+"&fields=files(id,name,modifiedTime)&pageSize=100");
  const plan=HandballFragments.backupRetention(found.files||[]);
  // Lixo recuperavel, nunca delete permanente; politica em 13-fragmentos.
  await HandballFragments.mapLimit(plan.trash,3,f=>driveFetch(
    "https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(f.id),
    {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})}));
  return plan;
}
async function syncDriveDatabase(manual){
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
  if(manual && !ctx.driveConfig.lastSync){
    const inv=renderPreflight();
    if(!confirm("Primeira sincronização com a Drive\n\n"+
      inv.rows.length+" jogo(s) neste aparelho, "+inv.totalEvents+" eventos, "+
      inv.duplicates.length+" possível(is) duplicado(s).\n\n"+
      "A app vai ler a base da Drive, fundir sem apagar jogos e gravar a nova revisão. Continuar?"))
      return null;
  }
  if(ctx.driveConfig.database === false) throw new Error("A sincronização automática está desligada. Activa Drive como base de dados.");
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    return null;
  }
  if(ctx.driveSyncPromise) return ctx.driveSyncPromise;
  ctx.driveSyncPromise = (async () => {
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
    // Fase 3: manifesto/fragmentos validos mandam na leitura; qualquer
    // falha de manifesto/checksum cai para a base central antiga. Sem
    // central e com manifesto invalido, recusa sem sobrescrever.
    let previousManifest=null, manifestFile=null, fragmentNote="";
    let remote=null;
    try{
      progress(25,"a ler manifesto/fragmentos");
      const fragRead=await readFragmentedRemote(databaseFolderId,existing);
      previousManifest=fragRead.manifest; manifestFile=fragRead.manifestFile;
      remote=fragRead.remote;
      if(fragRead.source==="fragmentos")
        fragmentNote=" Base lida dos fragmentos (manifesto revisão "+previousManifest.revision+").";
    }catch(e){
      previousManifest=e.manifest||null; manifestFile=e.manifestFile||null;
      if(!existing)
        throw new Error("Manifesto/fragmentos inválidos ("+(e.message||e)+") e sem base central para cair. Sincronização parada, nada foi sobrescrito.");
      fragmentNote=" ⚠ Manifesto/fragmentos inválidos ("+(e.message||e)+"); usada a base central antiga.";
      if(e.fragmentKey){
        // Proxima escrita fragmentada regrava este fragmento mesmo que o
        // diff o desse como inalterado: existir nao chega, tem de validar.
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
      remote = await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existing.id)+"?alt=media"); progress(45,"base lida");
      await verifyDatabaseChecksum(remote,"base lida da Drive");
      await resolveRemoteFap(remote,databaseFolderId);
    }
    const expectedRevision=remote?(Number(remote.revision)||0):0;
    if(remote){
      try{ const db=await ctx.idbOpen(); if(db)db.transaction("kv","readwrite").objectStore("kv")
        .put(JSON.stringify({savedAt:new Date().toISOString(),store:ctx.store}),"backup_local"); }catch(e){}
      const today=new Date().toISOString().slice(0,10);
      if(manual || ctx.driveConfig.lastBackupDate !== today){
        const backupFolderId=await ensureDrivePath(["00 - Base de Dados","Backups"]);
        const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
        await uploadDriveFile("handball_muse_base_dados_"+stamp+"_rev"+(Number(remote.revision)||0)+".json",
          JSON.stringify(remote,null,2),"application/json",null,backupFolderId);
        ctx.driveConfig.lastBackupDate=today; saveDriveConfig();
        try{ const rot=await rotateBackups(backupFolderId);
          if(rot.trash.length) fragmentNote+=" Backups: "+rot.trash.length+" antigo(s) para o lixo recuperável (retenção 14 recentes + 1/mês).";
        }catch(e){ fragmentNote+=" ⚠ Rotação de backups falhou ("+(e.message||e)+"); nenhum backup foi apagado."; }
      }
      progress(60,"a fundir dados"); mergeDriveDatabase(remote);
      revision = (Number(remote.revision) || 0) + 1;
    }
    const snapshotCounter = ctx.localChangeCounter;
    progress(75,"a preparar gravação");
    await assertRemoteUnchanged(databaseFolderId,expectedRevision);
    ctx.store._fapSeparateSaved=false; ctx.store._fapChecksum=null;
    if(ctx.store.fap && ctx.store.fap.escaloes){
      const fapChecksum=await HandballFragments.contentChecksum(ctx.store.fap).catch(()=>null);
      ctx.store._fapChecksum=fapChecksum;
      const existingFap=await findDriveFile(DRIVE_FAP_NAME,databaseFolderId);
      const existingChecksum=existingFap&&existingFap.appProperties?existingFap.appProperties.hmFapChecksum:null;
      if(existingFap && fapChecksum && existingChecksum===fapChecksum){
        fragmentNote+=" FAP separado inalterado (checksum igual), não reescrito.";
      }else{
        let sameContent=false;
        if(existingFap && !existingChecksum){
          // Legado sem checksum nos metadados: ler uma vez e comparar.
          try{ const doc=await driveFetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(existingFap.id)+"?alt=media");
            sameContent=!!(doc&&doc.fap&&fapChecksum&&(await HandballFragments.contentChecksum(doc.fap).catch(()=>null))===fapChecksum);
          }catch(e){ sameContent=false; }
        }
        if(sameContent) fragmentNote+=" FAP separado inalterado (conteúdo igual), não reescrito.";
        else await uploadDriveFile(DRIVE_FAP_NAME,JSON.stringify({
          schema:"handball_muse_fap",version:1,revision,checksum:fapChecksum,
          updatedAt:new Date().toISOString(),fap:ctx.store.fap},null,2),
          "application/json",existingFap||null,databaseFolderId,
          {appProperties:{hmFapChecksum:fapChecksum,hmRevision:String(revision)}});
      }
      ctx.store._fapSeparateSaved=true; // só depois disto a base central pode omitir escaloes
    }
    if(ctx.driveConfig.fragmented === true){
      progress(78,"a gravar fragmentos alterados");
      await assertRemoteUnchanged(databaseFolderId,expectedRevision);
      try{
        const fw=await writeFragmentedDrive(revision,previousManifest,manifestFile,databaseFolderId,ctx.driveConfig.fragmentRepairKeys);
        ctx.driveConfig.pendingFragments=[]; ctx.driveConfig.fragmentRepairKeys=[];
        ctx.driveConfig.lastFragmentRevision=revision;
        saveDriveConfig();
        fragmentNote+=" Fragmentada: "+fw.changed+" fragmento(s) gravado(s), "+
          fw.unchanged+" reutilizado(s), manifesto na revisão "+revision+".";
      }catch(e){
        ctx.driveConfig.pendingFragments=e.pendingFragments ||
          HandballFragments.pendingEntries(null,revision,e);
        saveDriveConfig();
        fragmentNote+=" ⚠ Fragmentada falhou ("+(e.message||e)+"); "+
          ctx.driveConfig.pendingFragments.length+" pendente(s) registado(s). "+
          "O manifesto antigo continua válido e a base central é gravada a seguir como espelho.";
      }
    }
    await assertRemoteUnchanged(databaseFolderId,expectedRevision,revision);
    const payload = await driveDatabasePayload(revision);
    await verifyDatabaseChecksum(JSON.parse(payload),"base preparada para gravar");
    const saved = await uploadDriveFile(DRIVE_DATABASE_NAME, payload, "application/json", existing || null, databaseFolderId,
      {appProperties:{hmRevision:String(revision)}});
    progress(85,"base gravada"); ctx.driveConfig.databaseFileId = saved.id;
    ctx.driveConfig.lastRevision = revision;
    progress(92,"a gravar ficheiros dos jogos"); await writeDerivedGames(revision); progress(100,"concluído");
    ctx.driveConfig.lastSync = new Date().toLocaleString("pt-PT");
    if(ctx.localChangeCounter === snapshotCounter) ctx.store.pendingDriveSync = false;
    ctx.applyingRemote = true; save(); ctx.applyingRemote = false;
    saveDriveConfig(); renderDrive();
    if(manual) mostrarMensagem("Base de dados sincronizada com a Drive:\nhandballmuse/00 - Base de Dados/"+DRIVE_DATABASE_NAME+"\n\n"+syncGames().length+" jogo(s) na base de dados."+fragmentNote);
    return saved;
  })();
  try { return await ctx.driveSyncPromise; }
  finally { ctx.driveSyncPromise = null; const btn=$("driveBtn"); if(btn)btn.textContent="Sincronizar Drive"; }
}
function scheduleDriveSync(){
  if(!ctx.driveConfig || ctx.driveConfig.database === false || !ctx.driveConfig.folderChosen) return;
  if(isLiveLocked() && ctx.game && ctx.game.clockStart) return;
  if(!ctx.driveConfig.lastSync){
    if(document.getElementById("driveStatus"))
      driveStatus("Primeira sincronização aguarda a tua confirmação manual em Sincronizar agora.");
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
window.addEventListener("online", scheduleDriveSync);
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "hidden" && ctx.store.pendingDriveSync) scheduleDriveSync();
});
async function uploadGameToDrive(){
  readDriveConfigFromInputs();
  if(!ctx.driveConfig.folderChosen){
    $("driveDetails").open = true;
    await chooseDriveFolder();
    driveStatus("Pasta escolhida. Carrega outra vez para guardar este jogo na estrutura.");
    return;
  }
  const synced=await syncDriveDatabase(false);
  if(!synced && shellSyncBlock().length){
    mostrarMensagem("Não guardado na Drive: apaga primeiro os jogos vazios por terminar em Jogos (Apagar jogo vazio).");
    return;
  }
  const path = driveGamePath(ctx.game);
  driveStatus("A guardar o jogo em handballmuse/"+path.join("/")+"…");
  const folderId = await ensureDrivePath(path);
  const csv = await uploadDriveFile("eventos.csv", csvContent(), "text/csv", undefined, folderId);
  const json = await uploadDriveFile("jogo.json", jsonContent(), "application/json", undefined, folderId);
  const oppPath=[ctx.game.season,ctx.game.escalao,ctx.game.oppName,ctx.game.competition,"Jogos"];
  const oppFolderId=await ensureDrivePath(oppPath);
  const pointer={equipa:ctx.game.oppName,nota:"Índice de apontadores. O registo canónico vive na pasta da equipa do André e na base central.",
    jogos:ctx.store.games.filter(g=>g.oppName===ctx.game.oppName).map(g=>({id:g.id,data:g.date,jornada:g.jornada,
      caminhoCanonico:"handballmuse/"+driveGamePath(g).join("/")}))};
  await uploadDriveFile("indice_jogos.json",JSON.stringify(pointer,null,2),"application/json",undefined,oppFolderId);
  ctx.driveConfig.lastUpload = new Date().toLocaleString("pt-PT");
  saveDriveConfig(); renderDrive();
  ctx.game.driveSavedAt = new Date().toISOString(); save();
  mostrarMensagem("Base de dados sincronizada.\n\nJogo guardado em:\nhandballmuse/"+path.join("/")+"\n\n"+csv.name+"\n"+json.name);
}
const driveAction = fn => async () => {
  try { await fn(); }
  catch(e){
    $("driveDetails").open = true;
    const msg=translateDriveError(e);
    driveStatus(msg); mostrarMensagem(msg);
  }
};
const clearCred=(field,label)=>{ if(!ctx.driveConfig[field]){mostrarMensagem(label+" ja nao esta configurado neste aparelho.");return;}
  if(!confirm("Apagar "+label+" guardado neste aparelho?\n\nA sincronizacao Drive deixa de funcionar ate colares um valor novo. Jogos e dados nao sao apagados."))return;
  if(!confirm("Confirmar outra vez: apagar "+label+" deste aparelho?"))return;
  ctx.driveConfig[field]=""; saveDriveConfig(); renderDrive(); mostrarMensagem(label+" apagado deste aparelho."); };
const clearClientBtn=$("driveClearClientIdBtn"); if(clearClientBtn)clearClientBtn.onclick=()=>clearCred("clientId","o Client ID");
const clearKeyBtn=$("driveClearApiKeyBtn"); if(clearKeyBtn)clearKeyBtn.onclick=()=>clearCred("apiKey","a API key");
$("driveSaveConfigBtn").onclick = driveAction(async () => {
  readDriveConfigFromInputs();
  mostrarMensagem("Configuração Google guardada neste aparelho.");
});
$("driveConnectBtn").onclick = driveAction(async () => {
  await driveAccessToken(true);
  if(ctx.driveConfig.folderChosen){
    driveStatus("Conta Google ligada nesta sessão. Nada foi sincronizado: testa e simula antes de Sincronizar agora.");
    mostrarMensagem("Conta Google ligada. Nada foi sincronizado ainda.\n\nCarrega Testar ligação e Simular sincronização.");
  } else {
    driveStatus("Conta Google ligada nesta sessão. Agora escolhe a pasta raiz handballmuse.");
    mostrarMensagem("Conta Google ligada. Agora carrega Escolher pasta handballmuse.");
  }
});
$("driveDatabase").onchange = driveAction(async () => {
  readDriveConfigFromInputs();
  if(ctx.driveConfig.database && ctx.driveConfig.folderChosen)
    driveStatus("Sincronização automática activa só depois da primeira sincronização manual confirmada.");
});
const driveFragmentedBox=$("driveFragmented");
if(driveFragmentedBox) driveFragmentedBox.onchange = () => {
  ctx.driveConfig.fragmented = driveFragmentedBox.checked === true;
  ctx.driveConfig.fragmentedExplicit = true;
  saveDriveConfig(); renderDrive();
  driveStatus(ctx.driveConfig.fragmented
    ? "Fragmentada ligada. Nada foi sincronizado agora: na próxima sincronização grava fragmentos alterados + manifesto e continua a gravar a base central como espelho. Actualiza e sincroniza todos os aparelhos; nao mistures ligada e desligada."
    : "Fragmentada desligada por preferência explícita deste aparelho. A sincronização volta a ser só a base central; manifesto e fragmentos ficam na Drive, nada é apagado. Nao mistures aparelhos com a fragmentada ligada e desligada.");
};
$("driveFolderBtn").onclick = driveAction(chooseDriveFolder);
$("driveSyncBtn").onclick = driveAction(() => syncDriveDatabase(true));
$("driveUploadBtn").onclick = driveAction(uploadGameToDrive);
$("driveBtn").onclick = () => {
  if(isLiveLocked()){
    mostrarMensagem("Modo Ao vivo bloqueado. A sincronização fica pendente e pode ser feita no intervalo com relógio parado ou no Fim do jogo.");
    return;
  }
  if(!ctx.driveConfig.clientId || !ctx.driveConfig.apiKey || !ctx.driveConfig.folderChosen){
    setTab("definicoes"); $("driveDetails").open = true;
    $("driveCard").scrollIntoView({behavior:"smooth", block:"start"});
    renderDrive();
    return;
  }
  driveAction(() => syncDriveDatabase(true))();
};
$("preflightBtn").onclick=()=>{ renderPreflight(); mostrarMensagem("Inventário actualizado."); };
$("localBackupBtn").onclick=()=>{
  const stamp=new Date().toISOString().slice(0,16).replace("T","_").replace(":","");
  download("handball_muse_backup_local_"+stamp+".json",localBackupContent(),"application/json");
  mostrarMensagem("Backup completo descarregado. Guarda-o fora do browser antes da primeira sincronização.");
};
$("driveTestBtn").onclick=driveAction(testDriveConnection);
$("driveDryRunBtn").onclick=driveAction(dryRunDriveSync);
$("restoreLocalBtn").onclick=driveAction(async()=>{
  let raw=null;
  try{const db=await ctx.idbOpen(); if(db)raw=await ctx.idbGet("kv","backup_local");}catch(e){}
  if(!raw)raw=localStorage.getItem("muse_andebol_backup_local");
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
        deletedGames:data.deletedGames||{},deletedAtletas:data.deletedAtletas||{},
        treinos:data.treinos||[],deletedTreinos:data.deletedTreinos||{},fap:data.fap||null,
        photosSenior:data.photosSenior!==false,photosYouth:!!data.photosYouth,dashboardTiles:data.dashboardTiles,posicoesZerozero:data.posicoesZerozero||null,
        deviceId:ctx.store.deviceId,pendingDriveSync:true},"a base de dados importada");
    else throw new Error("formato");
  }).catch(()=>mostrarMensagem("Ficheiro de base/backup não reconhecido. Nada foi alterado."));
};
renderDrive(); renderPreflight();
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
export const api = registerModule("09b-drive-merge-sync.mjs", { linkAthletesToRosters, mergeDriveDatabase, validateDatabaseObject, verifyDatabaseChecksum, sha256Hex, driveDatabasePayload, writeDerivedGames, shellSyncBlock, findDrivePathFile, resolveRemoteFap, readFragmentedRemote, writeFragmentedDrive, assertRemoteUnchanged, rotateBackups, syncGames, syncStoreView, syncDriveDatabase, scheduleDriveSync, uploadGameToDrive, driveAction });
export { linkAthletesToRosters, mergeDriveDatabase, validateDatabaseObject, verifyDatabaseChecksum, sha256Hex, driveDatabasePayload, writeDerivedGames, shellSyncBlock, findDrivePathFile, resolveRemoteFap, readFragmentedRemote, writeFragmentedDrive, assertRemoteUnchanged, rotateBackups, syncGames, syncStoreView, syncDriveDatabase, scheduleDriveSync, uploadGameToDrive, driveAction };
