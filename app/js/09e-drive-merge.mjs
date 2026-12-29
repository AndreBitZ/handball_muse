// handball_muse dominio drive: 09e-drive-merge.mjs (etapa 4, extraido de 09b-drive-merge-sync.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.136.0";
import { slugId, clearPhotoCacheUrls , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.136.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.136.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.136.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.136.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.136.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.136.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.136.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.136.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.136.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.136.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.136.0";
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
import { currentWriter } from "./09d-drive-inspeccao.mjs?v=v8.136.0";
// __HM_BODY__
export function linkAthletesToRosters(){
  const atletas=Object.values(ctx.store.atletas||{});
  if(!atletas.length) return;
  ctx.mutateStore(ctx.domainActions.ATHLETE_UPDATED,store=>{
  store.games.forEach(g=>{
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
  },{snapshotKeys:["games"]});
}
export function mergeCloudDatabase(remote){
  if(!remote || remote.schema !== "handball_muse_database" || !Array.isArray(remote.games))
    throw new Error("O ficheiro de base de dados na Drive não tem formato reconhecido. Nada foi apagado.");
  if((Number(remote.version)||1) > 2)
    throw new Error("A base de dados na Drive é de uma versão mais nova ("+remote.version+"). Actualiza a app antes de sincronizar; nada foi sobrescrito.");
  ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,store=>{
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
  versionsById.forEach((rawVersions,id)=>{
    // P0 dados: copia antiga invertida vira antes da fusao se outra
    // versao ja migrou; eventos/setes nao ressuscitam lados trocados.
    const versions=HandballPriority.normalizeInvertedVersions(rawVersions);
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
          const cur=grp.items[sameIdx];
          const enriched=x=>!!(x.contraparteJogadora||x.contraparteNumero||x.contraparteCipa);
          if(String(e.editadoEm||"")>String(cur.editadoEm||"")||
             (String(e.editadoEm||"")===String(cur.editadoEm||"")&&enriched(e)&&!enriched(cur)))
            grp.items[sameIdx]=e;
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
    const stintByKey=new Map();
    versions.forEach(g=>(g.lineupStints||[]).forEach(s=>{
      if(!s||!s.equipa||!Array.isArray(s.jogadoras))return;
      const k=s.id||[s.equipa,s.inicio,[...s.jogadoras].sort().join(",")].join("|");
      const prev=stintByKey.get(k);
      if(!prev||(prev.fim==null&&s.fim!=null)||Number(s.fim||0)>Number(prev.fim||0))
        stintByKey.set(k,structuredClone(s));
    }));
    const merged=Object.assign({},latest,{
      events:mergedEvents.sort((a,b)=>(a.parte||1)-(b.parte||1)||a.t-b.t),
      deletedEventIds:[...deletedIds],
      lineupStints:[...stintByKey.values()].sort((a,b)=>a.inicio-b.inicio||String(a.equipa).localeCompare(String(b.equipa)))
    });
    // Etapa 7: versao recente sem classificacao nao apaga epoca/escalao/
    // jornada/competicao conhecidos noutra versao do mesmo jogo.
    for(const field of ["season","escalao","jornada","competition","teamName","oppName","fpaGameId","fpaProvaId"]){
      const known=[...versions].sort((a,b)=>String(a.updatedAt||"").localeCompare(String(b.updatedAt||"")))
        .filter(g=>g[field]&&g[field]!=="Escalão desconhecido").pop();
      if(known&&(!merged[field]||merged[field]==="Escalão desconhecido"))merged[field]=known[field];
    }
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
  const deletedAtletas=Object.assign({},store.deletedAtletas||{});
  Object.entries(remote.deletedAtletas||{}).forEach(([cipa,when])=>{
    if(!deletedAtletas[cipa]||when>deletedAtletas[cipa])deletedAtletas[cipa]=when;});
  const atletas=Object.assign({},store.atletas||{});
  Object.entries(remote.atletas||{}).forEach(([cipa,a])=>{
    if(deletedAtletas[cipa])return;
    atletas[cipa]=HandballFragments.mergeAthlete(atletas[cipa],a);
  });
  // Atleta apagada (tombstone local ou remoto): foto sai da cache local.
  const fotosApagadas=Object.keys(deletedAtletas)
    .map(k=>(store.atletas||{})[k]&&(store.atletas||{})[k].fotoUrl).filter(Boolean);
  if(fotosApagadas.length)clearPhotoCacheUrls(fotosApagadas).catch(()=>{});
  Object.keys(deletedAtletas).forEach(k=>delete atletas[k]);
  Object.values(atletas).forEach(a=>{
    if(a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    delete a.posicaoZerozero;
    if(a.dataNascimento){ a.anoNascimento=a.anoNascimento||String(a.dataNascimento).slice(0,4); delete a.dataNascimento; }
  });
  games.forEach(classifyGame);
  const equipas=new Map();
  [...(remote.equipas||[]),...(store.equipas||[])].forEach(t=>{
    if(!t||!t.name)return; const k=[t.season||"",t.escalao||"",slugId(t.name)].join("|");
    const prev=equipas.get(k);
    if(!prev||String(t.updatedAt||"")>String(prev.updatedAt||"")||Object.keys(t).length>Object.keys(prev).length)equipas.set(k,t);
  });
  ctx.applyingRemote = true;
  if(!store.minhaEquipa && remote.minhaEquipa) store.minhaEquipa=remote.minhaEquipa;
  store.equipas=[...equipas.values()];
  store.atletas = atletas;
  store.fap = HandballFragments.chooseOfficial(store.fap,remote.fap);
  delete store.posicoesZerozero;
  // Preferencias com carimbo: vence o mais recente; sem carimbo remoto,
  // nunca regredir a escolha local (desligar explicito fica desligado).
  const localPrefsAt=String(store.prefsUpdatedAt||""), remotePrefsAt=String(remote.prefsUpdatedAt||"");
  if(remotePrefsAt && remotePrefsAt>localPrefsAt){
    if(remote.fastModeDefault!==undefined)store.fastModeDefault=!!remote.fastModeDefault;
    if(remote.focusModeEnabled!==undefined)store.focusModeEnabled=!!remote.focusModeEnabled;
    if(remote.goalZoneEnabled!==undefined)store.goalZoneEnabled=!!remote.goalZoneEnabled;
    if(remote.playEnabled!==undefined)store.playEnabled=!!remote.playEnabled;
    if(Array.isArray(remote.plays))store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined)store.voiceEnabled=!!remote.voiceEnabled;
    if(remote.photosSenior!==undefined)store.photosSenior=!!remote.photosSenior;
    if(remote.photosYouth!==undefined)store.photosYouth=!!remote.photosYouth;
    if(Array.isArray(remote.dashboardTiles))store.dashboardTiles=remote.dashboardTiles;
    store.prefsUpdatedAt=remotePrefsAt;
  }else if(!localPrefsAt && !remotePrefsAt){
    if(store.fastModeDefault===undefined && remote.fastModeDefault!==undefined)store.fastModeDefault=!!remote.fastModeDefault;
    if(Array.isArray(remote.plays) && remote.plays.length && !(store.plays||[]).length)store.plays=remote.plays;
    if(remote.voiceEnabled!==undefined && store.voiceEnabled===undefined)store.voiceEnabled=!!remote.voiceEnabled;
  }
  store.treinos=treinos;
  store.deletedTreinos=deletedTreinos;
  store.deletedAtletas=deletedAtletas;
  const deletedAthleteNames={};
  Object.keys(deletedAtletas).forEach(cipa=>{
    const names=new Set();
    [store.atletas,remote.atletas,atletas].forEach(src=>{
      const a=src&&src[cipa]; if(a){[a.nome,a.nomeCompleto,a.nomeCurto].filter(Boolean).forEach(n=>names.add(n));}});
    [...games,...(remote.games||[])].forEach(g=>{
      (g.events||[]).forEach(e=>{if(String(e.cipa||"")===cipa&&e.jogadora)names.add(e.jogadora);});
      Object.values(g.rosters||{}).forEach(r=>(r||[]).forEach(pl=>{
        if(String(pl[2]||"")===cipa&&pl[1])names.add(pl[1]);}));
    });
    deletedAthleteNames[cipa]=[...names];
  });
  // Tombstone limpa identidade tambem em jogos/treinos vindos de outro aparelho.
  Object.keys(deletedAtletas).forEach(k=>{try{ctx.scrubAthleteIdentity&&ctx.scrubAthleteIdentity(store,k);}catch(e){}});
  games.forEach(g=>Object.keys(deletedAtletas).forEach(k=>{
    (g.events||[]).forEach(e=>{if(String(e.cipa||"")===k){delete e.cipa;e.jogadora="";}});
    Object.values(g.rosters||{}).forEach(r=>(r||[]).forEach(pl=>{if(String(pl[2]||"")===k){pl[1]="";pl[2]="";}}));
  }));
  // Etapa 2: metadados pos-jogo fundem por ID de corte com tombstones,
  // separados dos eventos. Legado videoUrl/offsets dentro do jogo semeia
  // os metadados uma vez; depois os metadados mandam na leitura do video.
  // Prioridade 6: limpeza DEPOIS da fusao; copia remota antiga nao
  // ressuscita nome/CIPA/link/cortes de atleta ou jogo apagado.
  store.posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(
      HandballPostgameSync.mergePostgameMetadata(store.posjogo,remote.posjogo),games),
    {deletedGames:deleted,deletedAtletas,athleteNames:deletedAthleteNames});
  // Playbook funde por ID/tombstone: editar no Mac nao apaga jogada
  // criada no iPad e vice-versa.
  store.playbook=HandballPlaybook.mergePlaybook(store.playbook,remote.playbook);
  // Coach OS: recuperacao manual funde por ID/tombstone, escaloes separados.
  store.recuperacao=HandballRecovery.mergeRecovery(store.recuperacao,remote.recuperacao);
  // Coach OS entrevista funde por escalao mais recente; checks por dia/habito.
  store.coachOs=HandballCoachCoverage.mergeCoachOsPrefs(store.coachOs,remote.coachOs);
  store.gestao=HandballGestao.mergeGestao(store.gestao,remote.gestao);
  // Organizacao funde clubes/equipas/memberships e depois re-deriva das
  // fontes fundidas: membership antiga nao ressuscita atleta apagada.
  store.organizacao=HandballOrganization.mergeOrganization(store.organizacao,remote.organizacao);
  Object.keys(deletedAtletas).forEach(k=>{try{ctx.scrubAthleteIdentity&&ctx.scrubAthleteIdentity(store,k);}catch(e){}});
  games.forEach(g=>{
    const meta=store.posjogo.games[g.id];
    if(meta){ g.videoUrl=meta.videoUrl; g.videoOffsets={...meta.videoOffsets};
      g.videoOffsetSeconds=meta.videoOffsets[1]||0;
      if(meta.localMp4)g.videoLocal={...meta.localMp4}; else delete g.videoLocal; }
    else { g.videoUrl=""; g.videoOffsets={1:0,2:0}; g.videoOffsetSeconds=0; delete g.videoLocal; }
  });
  store.games = games;
  // P0 dados: FAP ja escolhido; migrar identidade invertida provada
  // antes de gravar, para a Drive receber o jogo corrigido uma vez.
  HandballPriority.migrateInvertedGames(store);
  store.deletedGames = deleted;
  store.current = currentId;
  linkAthletesToRosters();
  HandballOrganization.applyOrganization(store);
  ctx.game = games.find(g => g.id === currentId) || games[0] || newGame("Sem jogo");
  // Modos so mudam nas Definicoes: preferencia guardada manda no jogo
  // activo apos fusao, sem controlo escondido no Ao vivo.
  games.forEach(g=>{ if(!g.finished){
    g.fastMode=!!store.fastModeDefault;
    if(!store.focusModeEnabled)g.focusPlayer=null;
  }});
  },{onError:()=>{ctx.applyingRemote=false;}});
  save();
  ctx.applyingRemote = false;
  render();
}
export function validateDatabaseObject(db,label){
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
  if(db.playbook!==undefined && db.playbook!==null &&
     (typeof db.playbook!=="object" || Array.isArray(db.playbook) ||
      (db.playbook.plays!==undefined && !Array.isArray(db.playbook.plays))))
    throw new Error("Integridade: playbook inválido em "+label+". Nada foi gravado nem apagado.");
  if(db.recuperacao!==undefined && db.recuperacao!==null &&
     (typeof db.recuperacao!=="object" || Array.isArray(db.recuperacao) ||
      (db.recuperacao.records!==undefined && !Array.isArray(db.recuperacao.records))))
    throw new Error("Integridade: recuperacao invalida em "+label+". Nada foi gravado nem apagado.");
  if(db.coachOs!==undefined && db.coachOs!==null &&
     (typeof db.coachOs!=="object" || Array.isArray(db.coachOs) ||
      (db.coachOs.escaloes!==undefined && (typeof db.coachOs.escaloes!=="object" || Array.isArray(db.coachOs.escaloes)))))
    throw new Error("Integridade: entrevista Coach OS invalida em "+label+". Nada foi gravado nem apagado.");
  if(db.gestao!==undefined && db.gestao!==null &&
     (typeof db.gestao!=="object" || Array.isArray(db.gestao) ||
      (db.gestao.events!==undefined && !Array.isArray(db.gestao.events)) ||
      (db.gestao.deletedEvents!==undefined && (typeof db.gestao.deletedEvents!=="object" || Array.isArray(db.gestao.deletedEvents)))))
    throw new Error("Integridade: gestao invalida em "+label+". Nada foi gravado nem apagado.");
  if(db.organizacao!==undefined && db.organizacao!==null &&
     (typeof db.organizacao!=="object" || Array.isArray(db.organizacao) ||
      (db.organizacao.clubs!==undefined && !Array.isArray(db.organizacao.clubs)) ||
      (db.organizacao.teams!==undefined && !Array.isArray(db.organizacao.teams)) ||
      (db.organizacao.memberships!==undefined && !Array.isArray(db.organizacao.memberships))))
    throw new Error("Integridade: organizacao por equipas invalida em "+label+". Nada foi gravado nem apagado.");
  if(db.treinos!==undefined && !Array.isArray(db.treinos))
    throw new Error("Integridade: treinos inválidos em "+label+". Nada foi gravado.");
  (db.treinos||[]).forEach(t=>{ if(!t||!t.id||!t.date||!t.escalao||!t.teamName||!Array.isArray(t.presencas))
    throw new Error("Integridade: sessão de treino inválida em "+label+". Nada foi gravado."); });
  return true;
}
export async function verifyDatabaseChecksum(db,label){
  validateDatabaseObject(db,label);
  if(!db.checksum) return true; // bases antigas sem checksum continuam legíveis
  const core={revision:db.revision,current:db.current,atletas:db.atletas||{},
    games:db.games,deletedGames:db.deletedGames||{}};
  if(db.treinos!==undefined||db.deletedTreinos!==undefined){
    core.treinos=db.treinos||[];core.deletedTreinos=db.deletedTreinos||{};
  }
  if(db.deletedAtletas!==undefined)core.deletedAtletas=db.deletedAtletas||{};
  // checksumVersion 2 cobre tambem FAP completo + equipas: espelho/backup
  // novos sao verificaveis por inteiro, nao so jogos/atletas.
  if(Number(db.checksumVersion)>=2){
    core.fap=db.fap||null; core.fapChecksum=db.fapChecksum||null;
    core.equipas=db.equipas||[];
  }
  const calc=await sha256Hex(JSON.stringify(core));
  if(calc && calc!==db.checksum)
    throw new Error("Integridade: checksum não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  if(db.posjogo!==undefined&&db.posjogoChecksum){
    const posCalc=await HandballFragments.contentChecksum(
      HandballPostgameSync.normalizePostgameMetadata(db.posjogo)).catch(()=>null);
    if(posCalc&&posCalc!==db.posjogoChecksum)
      throw new Error("Integridade: checksum pos-jogo não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  }
  if(db.playbook!==undefined&&db.playbookChecksum){
    const playCalc=await HandballFragments.contentChecksum(
      HandballPlaybook.normalizePlaybook(db.playbook)).catch(()=>null);
    if(playCalc&&playCalc!==db.playbookChecksum)
      throw new Error("Integridade: checksum playbook não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  }
  if(db.recuperacao!==undefined&&db.recuperacaoChecksum){
    const recCalc=await HandballFragments.contentChecksum(
      HandballRecovery.normalizeRecovery(db.recuperacao)).catch(()=>null);
    if(recCalc&&recCalc!==db.recuperacaoChecksum)
      throw new Error("Integridade: checksum recuperacao nao bate em "+label+". Sincronizacao parada, nada foi sobrescrito.");
  }
  if(db.coachOs!==undefined&&db.coachOsChecksum){
    const coachCalc=await HandballFragments.contentChecksum(
      HandballCoachCoverage.normalizeCoachOsPrefs(db.coachOs)).catch(()=>null);
    if(coachCalc&&coachCalc!==db.coachOsChecksum)
      throw new Error("Integridade: checksum entrevista Coach OS nao bate em "+label+". Sincronizacao parada, nada foi sobrescrito.");
  }
  if(db.gestao!==undefined&&db.gestaoChecksum){
    const gestaoCalc=await HandballFragments.contentChecksum(
      HandballGestao.normalizeGestao(db.gestao)).catch(()=>null);
    if(gestaoCalc&&gestaoCalc!==db.gestaoChecksum)
      throw new Error("Integridade: checksum gestao nao bate em "+label+". Sincronizacao parada, nada foi sobrescrito.");
  }
  if(db.organizacao!==undefined&&db.organizacaoChecksum){
    const orgCalc=await HandballFragments.contentChecksum(db.organizacao).catch(()=>null);
    if(orgCalc&&orgCalc!==db.organizacaoChecksum)
      throw new Error("Integridade: checksum organizacao nao bate em "+label+". Sincronizacao parada, nada foi sobrescrito.");
  }
  if(db.fap&&db.fap.escaloes&&db.fapChecksum){
    const fapCalc=await HandballFragments.contentChecksum(db.fap).catch(()=>null);
    if(fapCalc&&fapCalc!==db.fapChecksum)
      throw new Error("Integridade: checksum FAP não bate em "+label+". Sincronização parada, nada foi sobrescrito.");
  }
  return true;
}
// Espelho/backup so completos: FAP resolvido (escaloes presentes ou FAP
// legitimamente ausente) e checksum FAP verificavel quando ha bloco.
export async function assertCompleteDatabase(db,label){
  validateDatabaseObject(db,label);
  if(HandballFragments.officialIsRefPlaceholder(db.fap)||db._fapIncomplete)
    throw new Error("Integridade: "+label+" com FAP por resolver (so referencia/lazy). Nao gravado como espelho/backup completo.");
  if(db.fap&&db.fap.escaloes){
    const calc=await HandballFragments.contentChecksum(db.fap).catch(()=>null);
    if(!calc)
      throw new Error("Integridade: sem SHA-256 para verificar o FAP de "+label+". Nao gravado como completo.");
    if(db.fapChecksum&&db.fapChecksum!==calc)
      throw new Error("Integridade: checksum FAP não bate em "+label+". Nao gravado.");
    db.fapChecksum=calc;
  }
  return true;
}
export async function sha256Hex(text){
  if(!window.crypto || !crypto.subtle) return null;
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
export function isShellGame(g){ return !!g&&!g.teste&&!g.finished&&(!Array.isArray(g.events)||g.events.length===0); }
// Vista de sincronizacao: cascas vazias nao activas ficam so no aparelho,
// fora de central/fragmentos/derivados. Jogo activo vazio (preparado/ao
// vivo) sincroniza; jogo terminado vazio tambem (resultado pode ser 0-0).
export function syncGames(){ return ctx.store.games.filter(g=>!isShellGame(g)||g.id===ctx.store.activeGameId); }
export function syncStoreView(){
  const games=syncGames();
  return Object.assign({},ctx.store,{games,
    current:games.some(g=>g.id===ctx.store.current)?ctx.store.current:(games[0]?games[0].id:null)});
}
export async function cloudDatabasePayload(revision){
  const view=syncStoreView(); view.games.forEach(classifyGame);
  const uniq = key => [...new Set(view.games.map(g=>g[key]).filter(Boolean))].sort();
  const atletas={};
  Object.entries(ctx.store.atletas||{}).forEach(([cipa,a])=>{
    if((ctx.store.deletedAtletas||{})[cipa])return;
    const copy=Object.assign({},a);
    if(copy.posicaoOrigem==="zerozero"){delete copy.posicao;delete copy.posicaoOrigem;delete copy.posicaoEditadaEm;}
    delete copy.posicaoZerozero;
    if(copy.dataNascimento){ copy.anoNascimento=copy.anoNascimento||String(copy.dataNascimento).slice(0,4); delete copy.dataNascimento; }
    atletas[cipa]=copy;
  });
  // Espelho central completo: FAP resolvido e embutido (nunca so
  // referencia), com checksum proprio coberto pelo checksum da base.
  if(HandballFragments.officialIsRefPlaceholder(ctx.store.fap))
    throw new Error("Integridade: FAP por resolver (so referencia/lazy); espelho central nao gravado incompleto.");
  const fapCompleto=ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap:(ctx.store.fap||null);
  const fapChecksum=fapCompleto&&fapCompleto.escaloes
    ? await HandballFragments.contentChecksum(fapCompleto).catch(()=>null) : null;
  if(fapCompleto&&fapCompleto.escaloes&&!fapChecksum)
    throw new Error("Integridade: sem SHA-256 para verificar o FAP; espelho central nao gravado.");
  const equipas=teamCatalog();
  const posjogo=HandballPostgameSync.applyPostgameDeletions(
    HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,view.games),{
      deletedGames:ctx.store.deletedGames||{},deletedAtletas:ctx.store.deletedAtletas||{}});
  const posjogoChecksum=await HandballFragments.contentChecksum(posjogo).catch(()=>null);
  const playbook=HandballPlaybook.normalizePlaybook(ctx.store.playbook);
  const playbookChecksum=await HandballFragments.contentChecksum(playbook).catch(()=>null);
  const recuperacao=HandballRecovery.normalizeRecovery(ctx.store.recuperacao);
  const recuperacaoChecksum=await HandballFragments.contentChecksum(recuperacao).catch(()=>null);
  const coachOs=HandballCoachCoverage.normalizeCoachOsPrefs(ctx.store.coachOs);
  const coachOsChecksum=await HandballFragments.contentChecksum(coachOs).catch(()=>null);
  const gestao=HandballGestao.normalizeGestao(ctx.store.gestao);
  const gestaoChecksum=await HandballFragments.contentChecksum(gestao).catch(()=>null);
  const organizacaoRaw=HandballOrganization.deriveOrganization(
    Object.assign({},ctx.store,{games:view.games,atletas}));
  const organizacao=HandballOrganization.canonicalOrganization(organizacaoRaw);
  const organizacaoChecksum=await HandballFragments.contentChecksum(organizacao).catch(()=>null);
  const payloadGames=view.games.map(g=>{const c=Object.assign({},g);delete c.videoLocal;delete c.videoUrl;delete c.videoOffsets;delete c.videoOffsetSeconds;return c;});
  // Checksum da base no formato legacy (aparelhos com versao anterior
  // continuam a ler o espelho); o FAP completo e verificado pelo
  // fapChecksum proprio em verifyDatabaseChecksum/assertCompleteDatabase.
  const core={revision,current:view.current,atletas,games:payloadGames,deletedGames:ctx.store.deletedGames||{},
    treinos:ctx.store.treinos||[],deletedTreinos:ctx.store.deletedTreinos||{},
    deletedAtletas:ctx.store.deletedAtletas||{}};
  const checksum=await sha256Hex(JSON.stringify(core));
  if(!checksum)
    throw new Error("Integridade: sem SHA-256 para verificar a base; espelho central nao gravado.");
  const payloadObject={
    schema: "handball_muse_database",
    version: 2,
    fonteCanonica: true,
    nota: "Esta base manda. jogo.json e eventos.csv nas pastas dos jogos são derivados.",
    estrutura: "handballmuse/pais/epoca/clube/equipa/competicao/fase-zona/Jogos/jogo",
    equipas,
    revision, checksum, fapChecksum, posjogo, posjogoChecksum, playbook, playbookChecksum, recuperacao, recuperacaoChecksum, coachOs, coachOsChecksum, gestao, gestaoChecksum, organizacao, organizacaoChecksum,
    updatedAt: new Date().toISOString(),
    deviceId: ctx.driveConfig.localDeviceId,
    lastWriter: currentWriter(revision),
    current: view.current,
    atletas,
    fap: fapCompleto,
    fastModeDefault: !!ctx.store.fastModeDefault, focusModeEnabled: !!ctx.store.focusModeEnabled,
    goalZoneEnabled: !!ctx.store.goalZoneEnabled,
    playEnabled: !!ctx.store.playEnabled, plays: ctx.store.plays||[], voiceEnabled: ctx.store.voiceEnabled===true,
    prefsUpdatedAt: ctx.store.prefsUpdatedAt||null,
    treinos: ctx.store.treinos||[], deletedTreinos: ctx.store.deletedTreinos||{},
    deletedAtletas: ctx.store.deletedAtletas||{},
    photosSenior: ctx.store.photosSenior!==false, photosYouth: !!ctx.store.photosYouth,
    dashboardTiles: Array.isArray(ctx.store.dashboardTiles)?ctx.store.dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"],
    games: payloadGames,
    deletedGames: ctx.store.deletedGames || {}
  };
  assertNoLocalCredentials(payloadObject,"espelho central");
  return JSON.stringify(payloadObject);
}
export const api = registerModule("09e-drive-merge.mjs", { linkAthletesToRosters, mergeCloudDatabase, validateDatabaseObject, verifyDatabaseChecksum, assertCompleteDatabase, sha256Hex, cloudDatabasePayload, syncGames, syncStoreView }, "drive");
