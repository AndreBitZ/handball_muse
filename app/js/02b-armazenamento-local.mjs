// Etapa 7: nucleo puro de armazenamento local.
// IndexedDB por entidades e a fonte principal; localStorage guarda apenas
// definicoes/emergencia (jogo activo). Sem dependencias nem dados embebidos.
const SETTINGS_KEYS=["current","activeGameId","deletedGames","deletedTreinos","deletedAtletas",
  "photosSenior","photosYouth","minhaEquipa","pendingDriveSync","deviceId","equipas","plays",
  "fastModeDefault","focusModeEnabled","goalZoneEnabled","goalZoneMode","liveRosterMode","liveRosterModeExplicit","playEnabled","voiceEnabled","prefsUpdatedAt","uiTab","dashboardTiles",
  "localRevision","storageVersion","appVersion","schemaVersion","posjogo","playbook","recuperacao","coachOs","gestao","organizacao"];
function clone(x){return x==null?x:JSON.parse(JSON.stringify(x));}
function hashText(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
  return h.toString(16).padStart(8,"0")+":"+s.length;}
function fingerprint(value){try{return hashText(JSON.stringify(value??null));}catch(e){return "erro";}}
function settingsFromStore(store){
  const out={}; SETTINGS_KEYS.forEach(k=>{if(store&&store[k]!==undefined)out[k]=clone(store[k]);});
  return out;
}
function emergencySnapshot(store,game){
  const deleted=(store&&store.deletedGames)||{};
  const active=(store&&store.games||[]).find(g=>g.id===(store&&store.activeGameId)&&!g.finished&&!deleted[g.id])||null;
  return {schema:"handball_muse_emergency",version:1,savedAt:new Date().toISOString(),
    localRevision:Number(store&&store.localRevision)||0,settings:settingsFromStore(store||{}),
    activeGame:active?clone(active):null};
}
function isEmergency(x){return !!x&&x.schema==="handball_muse_emergency"&&x.version===1;}
function storeFromEmergency(em){
  if(!isEmergency(em))return null;
  const s=Object.assign({games:[],current:null,atletas:{},equipas:[],fap:null,minhaEquipa:"",
    treinos:[],deletedGames:{},deletedTreinos:{},deletedAtletas:{}},clone(em.settings||{}));
  const deleted=s.deletedGames||{};
  if(em.activeGame&&!deleted[em.activeGame.id]&&em.activeGame.name!=="Sem jogo"){
    s.games=[clone(em.activeGame)];s.current=em.activeGame.id;
    if(!em.activeGame.finished)s.activeGameId=em.activeGame.id;}
  s._emergencyOnly=true; return s;
}
function gameFingerprint(g){
  if(!g)return "";
  return [g.updatedAt||"",g.events?g.events.length:0,g.finished?1:0,g.part||"",g.clockElapsed||0,
    g.clockStart||"",g.clockHeartbeatAt||"",g.team||"",g.situacao||"",g.situacaoManual?1:0,
    g.gr||"",g.grAdv||"",g.courtFlip?1:0,g.defLus||"",g.defAdv||"",
    g.name||"",g.date||"",g.season||"",g.escalao||"",g.genero||"",g.countryId||"",
    g.clubId||"",g.teamEntityId||"",g.teamName||"",g.oppClubId||"",
    g.oppTeamEntityId||"",g.oppName||"",g.competition||"",g.competitionEntityId||"",
    g.phaseEntityId||"",g.phaseLabel||"",g.jornada||"",g.teste?1:0,
    JSON.stringify(g.rosters||{}),JSON.stringify(g.minutesByCipa||{}),
    JSON.stringify(g.minutesByCourt||{}),JSON.stringify(g.onCourt||[]),JSON.stringify(g.onCourtByTeam||{}),JSON.stringify(g.lineupStints||[]),g.fastMode?1:0,g.videoUrl||"",g.videoOffsetSeconds||0,
    g.trackingRef?JSON.stringify(g.trackingRef):"",JSON.stringify(g.videoOffsets||{}),JSON.stringify(g.focusPlayer||null),JSON.stringify(g.reconciliacao||{}).length,JSON.stringify(g.targets||{})].join("|");
}
function officialFingerprint(fap){
  if(!fap)return "null";
  // Atalho seguro: bloco FAP recolhido traz checksum/revisao proprios;
  // serializar 350KB+ a cada save era custo puro. Sem checksum, completo.
  if(fap.checksum||fap.revision)return ["fap",fap.checksum||"",fap.revision||"",
    fap.actualizado||fap.dataRecolha||"",
    Object.values(fap.escaloes||{}).map(e=>[(e.equipas||[]).length,(e.calendario||[]).length,(e.jogos||[]).length].join("/")).join(",")].join("|");
  return fingerprint(fap);
}
const posjogoSigCache=new WeakMap();
function posjogoFingerprint(posjogo){
  if(!posjogo||typeof posjogo!=="object")return "null";
  const games=posjogo.games&&typeof posjogo.games==="object"?posjogo.games:{};
  const stamp=Object.entries(games).map(([id,g])=>[id,g&&g.updatedAt||"",
    g&&g.clips?Object.keys(g.clips).length:0,
    g&&g.deletedClips?Object.keys(g.deletedClips).length:0,
    g&&g.exports?g.exports.length:0].join(":")).join(",");
  const cached=posjogoSigCache.get(posjogo);
  if(cached&&cached.stamp===stamp)return cached.sig;
  const sig=fingerprint(posjogo);
  posjogoSigCache.set(posjogo,{stamp,sig});
  return sig;
}
function signatures(store){
  const games={}; (store&&store.games||[]).forEach(g=>{games[g.id]=gameFingerprint(g);});
  const settings=settingsFromStore(store||{}); delete settings.posjogo;
  return {games,settings:fingerprint(settings),
    atletas:fingerprint(store&&store.atletas||{}),treinos:fingerprint(store&&store.treinos||[]),
    fap:officialFingerprint(store&&store.fap||null),
    posjogo:posjogoFingerprint(store&&store.posjogo||null)};
}
function diffSignatures(prev,next,currentGameId){
  const p=prev||{games:{}},n=next||{games:{}};
  const changedGames=Object.keys(n.games).filter(id=>p.games[id]!==n.games[id]||id===currentGameId);
  const deletedGames=Object.keys(p.games).filter(id=>!(id in n.games));
  return {changedGames,deletedGames,settings:p.settings!==n.settings,
    atletas:p.atletas!==n.atletas,treinos:p.treinos!==n.treinos,fap:p.fap!==n.fap,
    posjogo:p.posjogo!==n.posjogo,settingsChanged:p.settings!==n.settings||p.posjogo!==n.posjogo};
}
function quotaState(usage,quota){
  const u=Number(usage)||0,q=Number(quota)||0;
  if(!q)return {level:"desconhecido",ratio:null,free:null,usage:u,quota:q};
  const ratio=u/q,free=Math.max(0,q-u);
  return {level:(ratio>=0.9||free<5*1024*1024)?"critico":(ratio>=0.8||free<20*1024*1024)?"aviso":"ok",
    ratio,free,usage:u,quota:q};
}
function chooseBootSource(input){
  const x=input||{};
  const idbRev=Number(x.idbRevision)||0,emRev=Number(x.emergencyRevision)||0;
  if(x.hasEntities&&x.storageVersion>=2)
    return emRev>idbRev?"entidades+emergencia":"entidades";
  if(x.hasLegacy)return "legado-migrar";
  if(x.hasEmergency)return "emergencia";
  return "vazio";
}
function byteLength(s){return new TextEncoder().encode(String(s)).length;}
function measureWrite(store,gameId){
  const full=JSON.stringify(store||{});
  const game=(store&&store.games||[]).find(g=>g.id===gameId)||(store&&store.games||[])[0]||null;
  const incremental=JSON.stringify({settings:settingsFromStore(store||{}),game});
  return {fullBytes:byteLength(full),incrementalBytes:byteLength(incremental),
    ratio:full.length?byteLength(incremental)/byteLength(full):0};
}
export const HandballLocalStorage=Object.freeze({SETTINGS_KEYS:Object.freeze(SETTINGS_KEYS.slice()),
  settingsFromStore,emergencySnapshot,isEmergency,storeFromEmergency,gameFingerprint,
  signatures,officialFingerprint,posjogoFingerprint,diffSignatures,quotaState,chooseBootSource,measureWrite,fingerprint});
