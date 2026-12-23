// handball_muse modulo 08-tabs-consulta.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule, normalizeEscalao, fapKeyForEscalao, captureFormState, restoreFormState } from "./contexto.mjs?v=v8.90.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.90.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.90.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.90.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.90.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const download = (...args) => callModule("download", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const deleteEmptyGame = (...args) => callModule("deleteEmptyGame", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderVoicePanel = (...args) => callModule("renderVoicePanel", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const dashboardHtml = (...args) => callModule("dashboardHtml", ...args);
// logoEquipaUrl vive no modulo lazy de relatorios: Hoje nao pode crashar
// nem esperar por ele. Fallback local no FAP ja adoptado/cache do fim de
// semana; sem logo, iniciais. Escalao normalizado (Senior -> Sénior).
const logoEquipaUrl = (name, escalao) => {
  const esc = normalizeEscalao(escalao);
  const fromLazy = tryCallModule("logoEquipaUrl", null, name, esc);
  if (fromLazy) return fromLazy;
  const key = fapKeyForEscalao(esc);
  const escFap = key && ctx.store && ctx.store.fap && ctx.store.fap.escaloes
    ? ctx.store.fap.escaloes[key] : null;
  const match = escFap ? HandballIdentity.matchTeamIdentity(name, escFap.equipas || []).match : null;
  if (match && match.logoUrl) return match.logoUrl;
  const created = (ctx.store && ctx.store.equipas || []).find(t =>
    normalizeEscalao(t.escalao) === esc && HandballIdentity.sameTeamIdentity(t.name, name) &&
    (t.logoUrl || t.logo));
  return created ? (created.logoUrl || created.logo) : null;
};
const localIsoDate = (d = new Date()) => {
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
const bindDashboard = (...args) => callModule("bindDashboard", ...args);
// handball_muse modulo 08-tabs-consulta.js - Catalogo, agregados, filtros, definicoes e criar jogo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
// Navegacao principal: Hoje, Ao vivo, Jogos, Equipas, Mais. Bloqueio Ao vivo exacto.
ctx.currentTab= "inicio";
ctx.selectedGameId= null;
const TABS = ["inicio","live","jogos","equipas","mais","jogadoras","relatorios","treino","definicoes"];
function teamCatalog(){
  const map=new Map();
  const add=(name,season,escalao,competition)=>{
    if(!name) return;
    escalao=normalizeEscalao(escalao);
    const existing=[...map.values()].find(t=>t.escalao===(escalao||"")&&
      (!t.season||!season||t.season===season)&&HandballIdentity.sameTeamIdentity(t.name,name));
    if(existing){if(!existing.season&&season)existing.season=season;return;}
    const key=[season||"",escalao||"",HandballIdentity.teamIdentityKey(name)].join("|");
    if(!map.has(key)) map.set(key,{id:slugId(name),name,season:season||"",escalao:escalao||"",competition:competition||""});
  };
  (ctx.store.equipas||[]).forEach(t=>add(t.name,t.season,t.escalao,t.competition));
  ctx.store.games.forEach(g=>{ classifyGame(g);
    add(g.teamName,g.season,g.escalao,g.competition);
    add(g.oppName,g.season,g.escalao,g.competition);
  });
  Object.values(ctx.store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>add(i.equipa,i.epoca,i.escalao,i.campeonato)));
  Object.entries((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(([key,esc])=>
    (esc.equipas||[]).forEach(t=>add(t.nome,esc.epoca||esc.season||"",
      normalizeEscalao(esc.label||esc.escalao,key),esc.competicao||"")));
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function rosterForTeam(team,season,escalao){
  escalao=normalizeEscalao(escalao);
  const byCipa=new Map();
  Object.values(ctx.store.atletas||{}).forEach(a=>{
    const ins=(a.inscricoes||[]).filter(i=>HandballIdentity.sameTeamIdentity(i.equipa,team)&&i.epoca===season&&normalizeEscalao(i.escalao)===escalao)
      .sort((x,y)=>String(y.data||"").localeCompare(String(x.data||"")))[0];
    if(ins) byCipa.set(a.cipa,[ins.numero,a.nomeCurto,a.cipa]);
  });
  // Plantel criado/inscricoes complementado pelo FAP do mesmo escalao/epoca:
  // CIPA primeiro, depois numero+nome; nunca duplicar nem exigir nome exacto.
  // Etapa 3: plantel FAP so do escalao exacto; nunca herdar de outro escalao.
  const fapKey=fapKeyForEscalao(escalao);
  const escFap=fapKey&&ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap.escaloes[fapKey]:null;
  if(escFap&&(!escFap.epoca||!season||escFap.epoca===season||escFap.season===season)){
    const tm=HandballIdentity.matchTeamIdentity(team,escFap.equipas||[]);const t=tm.match;
    if(t&&(t.plantel||[]).length){
      const merged=[...byCipa.values()];
      for(const pl of t.plantel){
        const exists=merged.some(r=>(pl.cipa&&String(r[2]||"")===String(pl.cipa))||
          (Number(r[0])===Number(pl.numero)&&HandballIdentity.athleteNameKey(r[1])===HandballIdentity.athleteNameKey(pl.nomeCurto||pl.nome)));
        if(!exists)merged.push(pl.cipa?[pl.numero,pl.nomeCurto||pl.nome,pl.cipa]:[pl.numero,pl.nomeCurto||pl.nome]);
      }
      return uniqueRoster(merged);
    }}
  if(byCipa.size) return uniqueRoster([...byCipa.values()]);
  const last=[...ctx.store.games].filter(g=>g.season===season&&normalizeEscalao(g.escalao)===escalao&&
    (HandballIdentity.sameTeamIdentity(g.teamName,team)||HandballIdentity.sameTeamIdentity(g.oppName,team)))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(last) return uniqueRoster(JSON.parse(JSON.stringify(HandballIdentity.sameTeamIdentity(last.teamName,team)?last.rosters.MinhaEquipa:last.rosters["Adversário"])));
  return [];
}
function uniqueRoster(roster){
  const seen=new Set(),out=[];
  (roster||[]).forEach(p=>{
    if(!p||p[0]==null||!p[1])return;
    const key=p[2]?"cipa:"+String(p[2]):"num:"+Number(p[0])+"|"+HandballIdentity.athleteNameKey(p[1]);
    if(seen.has(key))return;seen.add(key);out.push(p[2]?[Number(p[0]),p[1],String(p[2])]:[Number(p[0]),p[1]]);
  });
  return out.sort((a,b)=>a[0]-b[0]);
}
function knownGoalkeeper(roster,team,escalao){
  const esc=normalizeEscalao(escalao);
  const fapKey=fapKeyForEscalao(esc);
  const escFap=fapKey&&ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap.escaloes[fapKey]:null;
  const fapTeam=escFap?HandballIdentity.matchTeamIdentity(team,escFap.equipas||[]).match:null;
  return (roster||[]).find(p=>{
    const athlete=p[2]&&ctx.store.atletas?ctx.store.atletas[p[2]]:null;
    const fapPlayer=fapTeam&&(fapTeam.plantel||[]).find(pl=>
      (p[2]&&String(pl.cipa||"")===String(p[2]))||
      (Number(pl.numero)===Number(p[0])&&HandballIdentity.athleteNameKey(pl.nomeCurto||pl.nome)===HandballIdentity.athleteNameKey(p[1])));
    const ef=HandballIdentity.effectivePosition(athlete,
      {posicaoFap:fapPlayer&&(fapPlayer.posicao||fapPlayer.posicaoFap)});
    return ef.posicao==="GR";
  })||null;
}
function aplicarEquipasAoJogo(g,opts){
  const season=opts.season||seasonOf(opts.date||g.date),escalao=normalizeEscalao(opts.escalao||g.escalao);
  const home=String(opts.home||"").trim(),away=String(opts.away||"").trim();
  if(!home||!away||HandballIdentity.sameTeamIdentity(home,away))return null;
  const rosterHome=uniqueRoster(rosterForTeam(home,season,escalao));
  const rosterAway=uniqueRoster(rosterForTeam(away,season,escalao));
  // Reparacao/criacao nunca toca eventos, relogio, parte ou marcador:
  // so identidade das equipas, plantéis e seleccoes que deixaram de existir.
  Object.assign(g,{season,escalao,teamName:home,homeName:home,oppName:away,
    competition:opts.competition||g.competition||"Campeonato",
    jornada:opts.jornada||g.jornada||"",date:opts.date||g.date,
    fpaGame:opts.fpaGame||g.fpaGame||"",
    fixtureHome:opts.fixtureHome||g.fixtureHome||home,
    fixtureAway:opts.fixtureAway||g.fixtureAway||away,
    fixtureHora:opts.fixtureHora||g.fixtureHora||"",fixtureRecinto:opts.fixtureRecinto||g.fixtureRecinto||""});
  g.rosters.MinhaEquipa=rosterHome;g.rosters["Adversário"]=rosterAway;
  const inRoster=(roster,value)=>!!value&&(roster||[]).some(p=>value===p[1]||value===p[0]+" "+p[1]);
  const grHome=knownGoalkeeper(rosterHome,home,escalao);
  const grAway=knownGoalkeeper(rosterAway,away,escalao);
  if(!inRoster(rosterHome,g.gr))g.gr=grHome?grHome[1]:null;
  if(!inRoster(rosterAway,g.grAdv))g.grAdv=grAway?grAway[0]+" "+grAway[1]:null;
  if(g.player&&!g.rosters[g.team].some(p=>Number(p[0])===Number(g.player[0])&&
    HandballIdentity.athleteNameKey(p[1])===HandballIdentity.athleteNameKey(g.player[1])))g.player=null;
  if(!g.onCourtByTeam||typeof g.onCourtByTeam!=="object")
    g.onCourtByTeam={MinhaEquipa:[...(g.onCourt||[])],"Adversário":[]};
  [["MinhaEquipa",rosterHome],["Adversário",rosterAway]].forEach(([team,roster])=>{
    const keys=new Set(roster.map(p=>String(p[2]||p[1])));
    g.onCourtByTeam[team]=(g.onCourtByTeam[team]||[]).filter(k=>keys.has(String(k)));
  });
  g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
  if(g.focusPlayer){
    const fr=g.rosters[g.focusPlayer.equipa]||[];
    if(!fr.some(p=>Number(p[0])===Number(g.focusPlayer.numero)))g.focusPlayer=null;
  }
  g.updatedAt=new Date().toISOString();classifyGame(g);
  return {rosterHome,rosterAway,grHome,grAway};
}
function criarJogoComEquipas(opts,teste){
  const roleNow=ctx.driveConfig&&ctx.driveConfig.deviceRole;
  if(roleNow==="postgame"||(!roleNow&&!(ctx.driveConfig&&ctx.driveConfig.lastSync))){
    mostrarMensagem(roleNow==="postgame"
      ? "Este aparelho está em modo Pós-jogo (Mac): não cria nem regista jogos ao vivo. Regista no iPad (Ao vivo) e sincroniza; aqui consultas e produzes o pós-jogo."
      : "Escolhe primeiro o papel deste aparelho em Definições: Ao vivo (iPad) regista; Pós-jogo (Mac) não cria jogos. Aparelho novo nasce em só leitura.");
    return null;
  }
  const jornada=String(opts.jornada||"").match(/\d+/);
  const fixtureName=opts.fixtureHome&&opts.fixtureAway?opts.fixtureHome+" x "+opts.fixtureAway:opts.home+" x "+opts.away;
  const g=newGame((teste?"TESTE ":"")+fixtureName+(jornada?" — J"+String(+jornada[0]).padStart(2,"0"):""));
  g.teste=!!teste;
  const applied=aplicarEquipasAoJogo(g,{...opts,jornada:jornada?"J"+String(+jornada[0]).padStart(2,"0"):""});
  if(!applied)return null;
  ctx.store.games.push(g);ctx.store.current=g.id;ctx.store.activeGameId=g.id;ctx.game=g;
  save();setTab("live");render();
  return {game:g,...applied};
}
function fapCompletoDisponivel(){
  return !!(ctx.store.fap&&ctx.store.fap.escaloes&&
    Object.values(ctx.store.fap.escaloes).some(e=>(e.equipas||[]).some(t=>(t.plantel||[]).length)));
}
async function garantirFapCompleto(){
  if(fapCompletoDisponivel())return true;
  if(typeof ctx.loadDeferredData==="function"){
    try{await ctx.loadDeferredData();}catch(e){}
  }
  return !!(ctx.store.fap&&ctx.store.fap.escaloes);
}
// Fase 4: agregados em cache derivada local (hash dos eventos invalida).
// A cache nunca entra no store nem sincroniza para a Drive.
let aggCache=null;
function aggregateEvents(games,options={}){
  games=(games||[]).filter(Boolean);
  games.forEach(g=>classifyGame(g));
  if(!aggCache){ try{ aggCache=HandballFase4.createAggregateCache(window.localStorage); }
    catch(e){ aggCache=HandballFase4.createAggregateCache(null); } }
  const {agg}=aggCache.get(games,options);
  // Revive players.games como Set e aliases inequivocos perdidos no JSON
  // da cache, em copia para nao mutar a cache.
  const players={}; Object.entries(agg.players).forEach(([k,p])=>players[k]={...p,games:new Set(p.games)});
  const teams={}; Object.entries(agg.teams).forEach(([k,t])=>teams[k]={...t});
  const alias=(obj,key,value)=>{if(key&&!Object.prototype.hasOwnProperty.call(obj,key))
    Object.defineProperty(obj,key,{value,enumerable:false,configurable:true});};
  const teamNames={};Object.values(teams).forEach(t=>teamNames[t.name]=(teamNames[t.name]||0)+1);
  Object.values(teams).forEach(t=>{if(teamNames[t.name]===1)alias(teams,t.name,t);});
  const cipaCounts={};Object.values(players).forEach(p=>{if(p.cipa)cipaCounts[p.cipa]=(cipaCounts[p.cipa]||0)+1;});
  Object.values(players).forEach(p=>{if(p.cipa&&cipaCounts[p.cipa]===1)alias(players,p.cipa,p);});
  return {teams,players,goalkeepers:agg.goalkeepers,scope:agg.scope};
}
function filterValues(prefix){
  return {season:$(prefix+"Season").value,escalao:$(prefix+"Escalao").value,
    competition:$(prefix+"Competition").value};
}
function filteredGames(prefix,finishedOnly){
  const f=filterValues(prefix);
  return ctx.store.games.filter(g=>{ classifyGame(g);
    return (!finishedOnly||g.finished) &&
      (!f.season||g.season===f.season)&&(!f.escalao||normalizeEscalao(g.escalao)===normalizeEscalao(f.escalao))&&
      (!f.competition||g.competition===f.competition);
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function filterHtml(prefix,current){
  const currentSeason=seasonOf(localIsoDate());
  const seasons=[...new Set(ctx.store.games.map(g=>g.season).filter(Boolean).concat(currentSeason))].sort().reverse();
  const escaloes=ESCALOES;
  const defEsc=normalizeEscalao((current&&current.escalao)||(ctx.game&&ctx.game.escalao?ctx.game.escalao:"Sénior Feminino"));
  const compsFor=esc=>[...new Set(ctx.store.games.filter(g=>normalizeEscalao(g.escalao)===normalizeEscalao(esc)).map(g=>g.competition)
    .concat(COMPETITIONS[normalizeEscalao(esc)]?[COMPETITIONS[normalizeEscalao(esc)]]:[]))];
  const comps=compsFor(defEsc);
  setTimeout(()=>{const e=$(prefix+"Escalao"),c=$(prefix+"Competition");if(!e||!c)return;
    e.addEventListener("change",()=>{const cur=c.value;
      c.innerHTML=`<option value="">Todos os campeonatos</option>`+compsFor(e.value).map(x=>`<option value="${escHtml(x)}" ${x===cur?"selected":""}>${escHtml(x)}</option>`).join("");});
  },0);
  return `<div class="filters">
    <select id="${prefix}Season"><option value="">Todas as épocas</option>${seasons.map(x=>`<option value="${escHtml(x)}" ${x===((current&&current.season)||currentSeason)?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    <select id="${prefix}Escalao">${escaloes.map(x=>`<option value="${escHtml(x)}" ${x===defEsc?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    <select id="${prefix}Competition"><option value="">Todos os campeonatos</option>${comps.map(x=>`<option value="${escHtml(x)}" ${current&&x===current.competition?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
  </div>`;
}
function scoreOf(g){
  const evs=(g.events||[]).filter(e=>!isAnnulledEvent(e));
  return [evs.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length,
          evs.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length];
}
function renderSettingsTab(){
  const preserved=captureFormState($("panel-definicoes"));
  const card=$("driveCard");
  const nvidiaCard=$("nvidiaSettingsCard");
  $("panel-definicoes").innerHTML=`<section class="card"><div class="screenHero"><span class="screenEyebrow">Definições</span>
    <h2>Está tudo seguro e ligado?</h2><p>API Nvidia e Drive primeiro. O resto fica recolhido até precisares.</p>
    <div class="heroStats"><div class="heroStat"><b>${realGames().length}</b><span>jogos reais</span></div>
    <div class="heroStat"><b>${ctx.store.games.reduce((n,g)=>n+g.events.length,0)}</b><span>eventos guardados</span></div>
    <div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas na base</span></div></div></div>
    <div id="settingsNvidiaSlot"></div>
    <div id="settingsDriveSlot"></div>
    <h3>Registo ao vivo</h3>
    <p class="hint"><label><input type="checkbox" id="focusModeEnabled" ${ctx.store.focusModeEnabled?"checked":""}>
    Modo uma jogadora (scouting focado) activo. Só se activa/desactiva aqui nas Definições; no Ao vivo escolhes apenas a atleta focada.</label></p>
    <p class="hint"><label><input type="checkbox" id="fastModeDefault" ${ctx.store.fastModeDefault?"checked":""}>
    Modo registo rápido activo (sem minutos/substituições). Só se activa/desactiva aqui nas Definições e aplica-se ao jogo activo e aos jogos novos.</label></p>
    <p class="hint"><label><input type="checkbox" id="goalZoneEnabled" ${ctx.store.goalZoneEnabled?"checked":""}>
    Zona da baliza GR (opcional): toque extra só em remate enquadrado (golo/defesa), com botão Saltar. Desligado por defeito.</label></p>
    <p class="hint"><label><input type="checkbox" id="playEnabled" ${ctx.store.playEnabled?"checked":""}>
    Jogada ofensiva nomeada (opcional, desligada por defeito): escolher no Ao vivo, fica nos eventos até mudar. Nunca obrigatória.</label></p>
    <p class="hint">Jogadas editáveis (uma por linha, nomes teus):</p>
    <textarea id="playsList" rows="4" placeholder="Jogada 1&#10;Jogada 2">${escHtml((ctx.store.plays||[]).join("\n"))}</textarea>
    <p class="row"><button id="playsSaveBtn">Guardar jogadas</button></p>
    <p class="hint"><label><input type="checkbox" id="voiceEnabled" ${ctx.store.voiceEnabled===true?"checked":""}>
    Voz opcional no Ao vivo (pt-PT, só com confirmação visual; nunca substitui o toque). No iOS/Safari pode ficar indisponível.</label></p>
    <h3>Privacidade e fotos</h3>
    <p class="hint"><label><input type="checkbox" id="photosSenior" ${ctx.store.photosSenior!==false?"checked":""}>
    Fotos de atletas sénior (FPA) visíveis na app</label></p>
    <p class="hint"><label><input type="checkbox" id="photosYouth" ${ctx.store.photosYouth?"checked":""}>
    Fotos de atletas jovens/Sub18 visíveis (desligado por defeito; só ligar com autorização e necessidade)</label></p>
    <details class="detailBox"><summary>Privacidade Sub18 — detalhe</summary><p class="hint">Sub18: sem partilha nova a partir da app. Vídeo YouTube tem privacidade não verificada pela app; MP4 local não sai do aparelho. Tracking jovem só anónimo por equipa salvo prova e autorização.</p></details>
    <details class="detailBox"><summary>Snapshot e diagnóstico</summary><h3>Snapshot antes de migração</h3>
    <p class="hint" id="snapshotInfo"></p>
    <p class="row"><button id="snapshotDownloadBtn">Descarregar snapshot pré-migração</button>
    <button id="snapshotRestoreBtn">Restaurar snapshot pré-migração</button></p>
    <h3>Diagnóstico</h3>
    <p class="hint">Versão ${APP_VERSION} · ${realGames().length} jogo(s) real(is) · ${emptyUnfinishedGames().length} vazio(s) por terminar · ${ctx.store.games.length} no total · ${ctx.store.games.reduce((n,g)=>n+g.events.length,0)} eventos · ${Object.keys(ctx.store.atletas||{}).length} atletas · contratos de dados v1 (jogo/evento/atleta/treino, origem e confiança) · armazenamento: IndexedDB por entidades como fonte principal, gravação incremental, localStorage só definições/emergência do jogo activo, rollback antigo intacto e Drive como base canónica.</p></details>
    </section>`;
  if(nvidiaCard)$("settingsNvidiaSlot").appendChild(nvidiaCard);
  if(card)$("settingsDriveSlot").appendChild(card);
  const snapRaw=localStorage.getItem("muse_andebol_snapshot_antes_migracao");
  let snap=null; try{snap=snapRaw?JSON.parse(snapRaw):null;}catch(e){}
  $("snapshotInfo").textContent=snap?
    ("Snapshot guardado em "+new Date(snap.savedAt).toLocaleString("pt-PT")+
     " ("+snap.fromVersion+" → "+snap.toVersion+"). Descarregável e restaurável; restaurar não apaga a cópia actual, que fica guardada como backup antes do restauro."):
    "Ainda sem snapshot de migração neste aparelho. É criado automaticamente, datado, antes de qualquer mudança de formato/versão.";
  $("snapshotDownloadBtn").disabled=!snap;
  $("snapshotRestoreBtn").disabled=!snap;
  $("snapshotDownloadBtn").onclick=()=>{ if(!snap)return;
    download("handball_muse_snapshot_pre_migracao_"+snap.savedAt.slice(0,16).replace("T","_").replace(":","")+".json",
      JSON.stringify({schema:"handball_muse_local_backup",version:1,exportedAt:new Date().toISOString(),
        appVersion:APP_VERSION,snapshot:{savedAt:snap.savedAt,fromVersion:snap.fromVersion,toVersion:snap.toVersion},
        store:JSON.parse(snap.raw)},null,2),"application/json"); };
  $("snapshotRestoreBtn").onclick=()=>{ if(!snap)return;
    restoreStore(JSON.parse(snap.raw),"o snapshot pré-migração de "+new Date(snap.savedAt).toLocaleString("pt-PT")); };
  const fme=$("focusModeEnabled");
  if(fme)fme.onchange=()=>{
    ctx.store.focusModeEnabled=!!fme.checked;
    if(!ctx.store.focusModeEnabled)(ctx.store.games||[]).forEach(g=>{
      if(g&&!g.finished&&g.focusPlayer){g.focusPlayer=null;g.updatedAt=new Date().toISOString();}
    });
    ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});render();
  };
  const fmd=$("fastModeDefault");
  if(fmd)fmd.onchange=()=>{
    ctx.store.fastModeDefault=!!fmd.checked;
    (ctx.store.games||[]).forEach(g=>{
      if(g&&!g.finished){g.fastMode=!!fmd.checked;g.updatedAt=new Date().toISOString();}
    });
    ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});render();
  };
  const gze=$("goalZoneEnabled");
  if(gze)gze.onchange=()=>{ctx.store.goalZoneEnabled=!!gze.checked;ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});render();};
  const ple=$("playEnabled");
  if(ple)ple.onchange=()=>{ctx.store.playEnabled=!!ple.checked;ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});render();};
  const ven=$("voiceEnabled");
  if(ven)ven.onchange=()=>{ctx.store.voiceEnabled=!!ven.checked;ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});if(typeof ctx.renderVoicePanel==="function")renderVoicePanel();};
  const phS=$("photosSenior"),phY=$("photosYouth");
  if(phS)phS.onchange=()=>{ctx.store.photosSenior=!!phS.checked;ctx.store.prefsUpdatedAt=new Date().toISOString();if(!phS.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  if(phY)phY.onchange=()=>{ctx.store.photosYouth=!!phY.checked;ctx.store.prefsUpdatedAt=new Date().toISOString();if(!phY.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  const psb=$("playsSaveBtn");
  if(psb)psb.onclick=()=>{ctx.store.plays=$("playsList").value.split("\n").map(x=>semAcentos(x.trim())).filter(Boolean);ctx.store.prefsUpdatedAt=new Date().toISOString();save({touchGame:false});render();mostrarMensagem("Jogadas guardadas: "+ctx.store.plays.length);};
  renderDrive();
  restoreFormState($("panel-definicoes"),preserved);
}
// v8.33.0: cache compacta do calendario (so fixtures proximos + logos),
// para o Hoje mostrar o fim de semana antes do FAP completo carregar.
// Derivada local, nunca sincroniza, nunca inventa: sem cache e sem FAP,
// o estado honesto de sincronizar continua.
const WEEKEND_CACHE_KEY="hm_weekend_cache_v1";
function weekendCacheRead(){
  try{const raw=localStorage.getItem(WEEKEND_CACHE_KEY);const x=raw?JSON.parse(raw):null;
    return x&&x.escaloes?x:null;}catch(e){return null;}
}
function weekendCacheWrite(fap){
  try{
    if(!fap||!fap.escaloes)return;
    const today=new Date();today.setHours(0,0,0,0);
    const from=new Date(today);from.setDate(from.getDate()-2);
    const to=new Date(today);to.setDate(to.getDate()+35);
    const iso=d=>localIsoDate(d);
    const out={savedAt:new Date().toISOString(),escaloes:{}};
    let total=0;
    Object.entries(fap.escaloes).forEach(([key,esc])=>{
      const logos={};(esc.equipas||[]).forEach(t=>{if(t.nome&&t.logoUrl)logos[t.nome]=t.logoUrl;});
      const rows=[...((esc&&esc.calendario)||[]),...((esc&&esc.jogos)||[])];
      const seen=new Set();const cal=[];
      rows.forEach(j=>{
        const data=String(j&&(j.data||j.date||j.dataJogo)||"").slice(0,10);
        if(!data||data<iso(from)||data>iso(to))return;
        const id=String(j.id||j.jogoNum||data+"|"+j.casa+"|"+j.fora);
        if(seen.has(id))return;seen.add(id);
        cal.push({id:j.id||null,jogoNum:j.jogoNum||null,data,hora:j.hora||"",casa:j.casa,fora:j.fora,
          jornada:j.jornada||"",recinto:j.recinto||"",golosCasa:j.golosCasa??null,golosFora:j.golosFora??null,
          casaLogo:logos[j.casa]||"",foraLogo:logos[j.fora]||""});
      });
      total+=cal.length;
      out.escaloes[key]={label:normalizeEscalao(esc.label||esc.escalao,key),competicao:esc.competicao||"",calendario:cal,jogos:[]};
    });
    if(total)localStorage.setItem(WEEKEND_CACHE_KEY,JSON.stringify(out));
  }catch(e){}
}
function renderCreateTab(){
  const preserved=captureFormState($("panel-inicio"));
  const existingDriveCard=$("driveCard");
  if(existingDriveCard)existingDriveCard.remove();
  const teams=teamCatalog();
  const namesFor=(season,esc)=>[...new Set(teams.filter(t=>normalizeEscalao(t.escalao)===normalizeEscalao(esc)&&(!t.season||t.season===season)).map(t=>t.name))].sort();
  const compsForEsc=esc=>[...new Set(ctx.store.games.filter(g=>normalizeEscalao(g.escalao)===normalizeEscalao(esc)).map(g=>g.competition).filter(Boolean)
    .concat(((ctx.store.fap&&ctx.store.fap.escaloes||{})[fapKeyForEscalao(esc)]?.competicao||[])))];
  const names=namesFor(seasonOf(localIsoDate()),"Sénior Feminino");
  const finished=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const last=finished[0];
  const jogosReais=realGames();
  const vaziosPorTerminar=emptyUnfinishedGames();
  const baseVazia=!ctx.store.games.length && !Object.keys(ctx.store.atletas||{}).length &&
    !(ctx.store.fap && ctx.store.fap.escaloes && Object.keys(ctx.store.fap.escaloes).length);
  const crest=(name,escalao,logoOverride)=>{const url=safeImageUrl(logoOverride||logoEquipaUrl(name,escalao));
    const ini=semAcentos(name||"?").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?";
    return url?`<span class="crest"><img src="${escHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-img-fallback></span>`
      :`<span class="crest crestIni" aria-hidden="true">${escHtml(ini)}</span>`;};
  const lastAgg=last?aggregateEvents([last]):null;
  const lastTeams=lastAgg?Object.values(lastAgg.teams):[];
  const formGames=last?finished.filter(g=>g.escalao===last.escalao&&g.teamName===last.teamName).slice(0,5):[];
  const formDots=formGames.map(g=>{const s=scoreOf(g);const r=s[0]>s[1]?"V":s[0]<s[1]?"D":"E";
    return `<span class="formPill form${r}" title="${escHtml(g.date)} ${escHtml(g.oppName)} ${s.join("–")}">${r}</span>`;}).join("");
  const weekendCandidates=[ctx.store.minhaEquipa,...finished.map(g=>g.teamName),...jogosReais.map(g=>g.teamName)].filter(Boolean);
  const fapTemCalendario=!!(ctx.store.fap&&ctx.store.fap.escaloes&&
    Object.values(ctx.store.fap.escaloes).some(e=>(e.calendario||[]).length));
  if(fapTemCalendario)weekendCacheWrite(ctx.store.fap);
  const weekendSource=fapTemCalendario?ctx.store.fap:(weekendCacheRead()||ctx.store.fap);
  let fimSemana=HandballPriority.weekendFixtures(weekendSource,weekendCandidates,new Date());
  fimSemana.jogos=(fimSemana.jogos||[]).map(j=>({...j,
    escalao:normalizeEscalao(j.escalao,j.escalaoKey)}));
  const weekendDiag=fimSemana.diagnostico||{};
  let weekendFallback=false;
  if(!fimSemana.jogos.length&&weekendDiag.calendarioNaJanela>0){
    fimSemana=HandballPriority.weekendFixtures(weekendSource,null,new Date());
    fimSemana.jogos=(fimSemana.jogos||[]).map(j=>({...j,
      escalao:normalizeEscalao(j.escalao,j.escalaoKey)}));weekendFallback=true;
  }
  const fmtData=d=>{const x=new Date(d+"T12:00:00");return x.toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"});};
  const weekendHtml=`<section class="card coachCard"><p class="sectionLead">Jogos do fim de semana</p>
    <p class="sectionQuestion">${escHtml(fmtData(fimSemana.janela.sabado))} e ${escHtml(fmtData(fimSemana.janela.domingo))}</p>
    ${fimSemana.jogos.length?fimSemana.jogos.map((j,i)=>`<article class="coachLast" style="margin:10px 0">
      <div class="coachTeam">${crest(j.casa,j.escalao,j.casaLogo)}<b>${escHtml(j.casa)}</b></div>
      <div class="coachScore"><b>${j.realizado?escHtml(j.golosCasa)+"–"+escHtml(j.golosFora):escHtml(j.hora||"hora por confirmar")}</b>
      <span>${escHtml(fmtData(j.data))} · ${escHtml(j.escalao)}${j.jornada?" · "+escHtml(j.jornada):""}</span>
      <span>${escHtml(j.competicao||"")}${j.recinto?" · "+escHtml(j.recinto):""}</span>
      ${j.realizado?"":`<button class="primary" data-weekend-prepare="${i}">Preparar jogo</button>
      <button data-weekend-test="${i}" style="margin-top:6px;font-weight:800;border:2px dashed #b45309">Criar TESTE com estas equipas</button>`}</div>
      <div class="coachTeam">${crest(j.fora,j.escalao,j.foraLogo)}<b>${escHtml(j.fora)}</b></div></article>`).join("")
      :`<div class="coachEmpty"><b>${weekendDiag.semCalendario?"Calendário FAP futuro ainda não está neste aparelho.":"Sem jogos FAP deste fim de semana na base."}</b><span>Toca Sincronizar Drive uma vez para receber a revisão mais recente com calendário sénior e Sub18. Se a sincronização parar, a mensagem diz a causa; nada é apagado. À segunda-feira esta secção passa automaticamente para o fim de semana seguinte.</span><button class="primary" id="weekendSyncBtn">Sincronizar agora com a Drive</button></div>`}
    ${weekendFallback?`<p class="hint">⚠ A minha equipa guardada (${escHtml(ctx.store.minhaEquipa||"por definir")}) não casou com o calendário; a mostrar todos os jogos FAP do fim de semana para não esconder jogos. Confirma A minha equipa em Definições.</p>`:""}
    ${!fapTemCalendario&&!fimSemana.jogos.length&&!ctx._deferredLoaded&&!ctx._deferredError?`<p class="hint">A carregar calendário FAP em segundo plano… os jogos do fim de semana aparecem aqui sem bloquear o Hoje.</p>`:""}
    ${ctx._deferredError&&!ctx._deferredLoaded?`<p class="hint">⚠ FAP/treinos ainda não carregaram do IndexedDB (demorou/bloqueado). O núcleo está visível, nada foi apagado nem tratado como vazio. <button id="deferredRetryHoje">Tentar outra vez</button></p>`:""}
    <p class="hint">Diagnóstico neste aparelho: calendário FAP ${weekendDiag.totalCalendario||0} jogo(s), ${weekendDiag.calendarioNaJanela||0} nesta janela (${escHtml(fimSemana.janela.sabado)} a ${escHtml(fimSemana.janela.domingo)}), ${weekendDiag.futuros||0} futuro(s)${weekendDiag.equipaUsada?", equipa casada: "+escHtml(weekendDiag.equipaUsada):""}. Última sincronização confirmada: ${escHtml(ctx.driveConfig.lastSync||"ainda não confirmada")}${ctx.store.pendingDriveSync?" · alterações locais por enviar":""}${ctx.driveConfig.lastSyncAttempt?". Última tentativa: "+escHtml(ctx.driveConfig.lastSyncAttempt):""}${ctx.driveConfig.lastRemoteRevision?"; revisão Drive vista: "+escHtml(ctx.driveConfig.lastRemoteRevision)+", calendário remoto: "+escHtml(ctx.driveConfig.lastRemoteCalendarCount??"?")+" jogo(s)":""}${ctx.driveConfig.lastSyncError?". ⚠ Última tentativa parou: "+escHtml(ctx.driveConfig.lastSyncError):""}. Fonte: calendário FAP guardado na Drive, sénior e Sub18 separados. À segunda-feira muda automaticamente para o próximo fim de semana.</p></section>`;
  const coachPanel=last?`<div class="coachLast">
      <div class="coachTeam">${crest(last.teamName,last.escalao)}<b>${escHtml(last.teamName)}</b></div>
      <div class="coachScore"><b>${scoreOf(last)[0]}–${scoreOf(last)[1]}</b>
        <span>${escHtml(last.date)}${last.jornada?" · "+escHtml(last.jornada):""} · ${escHtml(last.escalao)}</span>
        ${lastTeams.length===2?`<span>xG ${lastTeams[0].xg.toFixed(2).replace(".",",")} (n=${lastTeams[0].xgShots} com xG) · ${lastTeams[1].xg.toFixed(2).replace(".",",")} (n=${lastTeams[1].xgShots} com xG)</span>`:""}
      </div>
      <div class="coachTeam">${crest(last.oppName,last.escalao)}<b>${escHtml(last.oppName)}</b></div>
    </div>
    <div class="coachMeta"><span>Forma ${escHtml(last.teamName)} · ${escHtml(last.escalao)}</span><span class="formPills">${formDots}</span>
    <span class="syncPill ${ctx.store.pendingDriveSync?"syncPending":"syncOk"}">${ctx.store.pendingDriveSync?"Drive por enviar":"Drive em dia"}</span></div>`
    :`<div class="coachEmpty"><b>Sem jogo terminado ainda.</b><span>Sincroniza a Drive ou cria o primeiro jogo abaixo.</span></div>`;
  $("panel-inicio").innerHTML=`
  ${vaziosPorTerminar.length?`<section class="card" style="border:2px solid #b45309"><h2>⚠ ${vaziosPorTerminar.length} jogo(s) vazio(s) por terminar</h2>
    <p>Cascas com 0 eventos, listadas aqui mesmo para não ficarem escondidas por filtros. ${jogosReais.length?"Não bloqueiam a sincronização neste aparelho e ficam fora da base/fragmentos até serem apagadas.":"Numa primeira sincronização sem jogos reais, apaga-as antes de sincronizar."} Jogos com eventos e jogos TESTE apagados não contam aqui.</p>
    ${vaziosPorTerminar.map(g=>`<p class="row"><span style="flex:1">${escHtml(g.date||"")} · ${escHtml(g.escalao||"")} · ${escHtml(g.teamName||"A minha equipa")} x ${escHtml(g.oppName||"Adversário")}</span><button data-delete-empty-hoje="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar jogo vazio</button></p>`).join("")}
    <p class="row"><button class="primary" id="emptyGamesBtn" style="flex:1;padding:14px">Ir a Jogos</button></p>
  </section>`:""}
  ${baseVazia?`<section class="card" style="border:2px solid #b45309"><h2>Base vazia neste aparelho</h2>
    <p><b>Sincroniza com a Drive antes de criar o jogo</b> para carregar equipas, plantéis e dados FAP,
    ou escreve as equipas e os plantéis à mão ao criar o jogo. A app não traz dados de equipa nenhuma embutidos:
    só tem o que estiver neste aparelho ou vier da Drive.</p>
    <p class="row"><button class="primary" id="emptySyncBtn" style="flex:1;padding:14px">Ir sincronizar com a Drive</button></p>
  </section>`:""}
  <section class="card coachCard"><div class="screenHero coachHero"><span class="screenEyebrow">Hoje · Painel do treinador</span>
    <h2>O que decide o próximo passo?</h2><p>Último jogo, forma e estado da base numa leitura. Depois, criar o jogo.</p>
    ${coachPanel}
    <div class="heroStats"><div class="heroStat"><b>${finished.length}</b><span>jogos terminados</span></div>
    <div class="heroStat"><b>${jogosReais.length}</b><span>jogos reais na base</span></div>
    <div class="heroStat"><b>${ctx.store.pendingDriveSync?"Por enviar":"Em dia"}</b><span>sincronização Drive</span></div></div></div>
    ${dashboardHtml()}</section>
  ${weekendHtml}
  <section class="card"><p class="sectionLead">Próximo jogo</p><p class="sectionQuestion">Quem joga, em que escalão e jornada?</p>
    <div class="filters">
      <input id="createSeason" value="${seasonOf(localIsoDate())}" placeholder="Época">
      <select id="createEscalao"><option>Sénior Feminino</option><option>Sub18 Feminino</option><option>Sub16 Feminino</option><option>Sénior Masculino</option><option>Sub18 Masculino</option><option>Sub16 Masculino</option></select>
      <input id="createCompetition" list="createCompetitionList" placeholder="Campeonato"><datalist id="createCompetitionList">${compsForEsc("Sénior Feminino").map(c=>`<option value="${escHtml(c)}">`).join("")}</datalist>
      <input id="createJornada" placeholder="Jornada">
      <input id="createDate" type="date" value="${localIsoDate()}">
      <input id="createFpa" placeholder="Jogo FPA: número / ID">
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="createHome" list="createTeamList" value="${escHtml(ctx.store.minhaEquipa||"")}" placeholder="A minha equipa"><datalist id="createTeamList">${names.map(n=>`<option value="${escHtml(n)}">`).join("")}</datalist>
      <input id="createAway" list="createTeamList" placeholder="Adversário">
    </div>
    <details class="detailBox"><summary>Equipa nova que ainda não existe</summary><div class="filters">
      <input id="createNewTeam" placeholder="Nova equipa, se não existir">
      <button id="createTeamBtn">Criar equipa na base</button></div></details>
    <div id="createRosterPreview" class="hint" style="margin:10px 0"></div>
    <button id="createGameBtn" class="primary" style="width:100%;padding:18px;font-size:18px">Criar jogo e abrir Ao vivo</button>
    <button id="createTestGameBtn" style="width:100%;padding:14px;margin-top:8px;font-weight:800;border:2px dashed #b45309">Criar TESTE com estas equipas e plantéis</button>
  </section>`;
  if(existingDriveCard){const slot=document.createElement("div");slot.style.display="none";slot.appendChild(existingDriveCard);document.body.appendChild(slot);}
  const preview=()=>{
    const season=$("createSeason").value,esc=normalizeEscalao($("createEscalao").value);
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    const rh=rosterForTeam(home,season,esc),ra=rosterForTeam(away,season,esc);
    $("createRosterPreview").innerHTML=
      `<b>${escHtml(home)}:</b> ${rh.length} atleta(s) na base · <b>${escHtml(away)}:</b> ${ra.length} atleta(s) na base.`+
      (rh.length&&ra.length?" Plantéis serão carregados por CIPA.":" Plantel em falta será editável no Ao vivo antes do apito.");
  };
  const refreshLists=()=>{const season=$("createSeason").value,esc=normalizeEscalao($("createEscalao").value);
    $("createTeamList").innerHTML=namesFor(season,esc).map(n=>`<option value="${escHtml(n)}">`).join("");
    $("createCompetitionList").innerHTML=compsForEsc(esc).map(c=>`<option value="${escHtml(c)}">`).join("");};
  ["createSeason","createEscalao","createHome","createAway"].forEach(id=>$(id).onchange=()=>{refreshLists();preview();});
  refreshLists(); preview();
  bindDashboard();
  const wsb=$("weekendSyncBtn"); if(wsb)wsb.onclick=async()=>{wsb.disabled=true;wsb.textContent="A sincronizar com a Drive…";
    try{await callModule("syncDriveDatabase",true);renderCreateTab();}
    catch(e){renderCreateTab();
      mostrarMensagem("Sincronização parada: "+(e.message||e)+"\nNada foi apagado. O diagnóstico no Hoje mostra a revisão/calendário vistos na Drive e a causa.");}};
  const drh=$("deferredRetryHoje"); if(drh)drh.onclick=async()=>{drh.disabled=true;drh.textContent="A tentar…";
    const ok=typeof ctx.loadDeferredData==="function"?await ctx.loadDeferredData():false;
    if(ok)renderCreateTab(); else {drh.disabled=false;drh.textContent="Tentar outra vez";
      mostrarMensagem("FAP/treinos continuam sem carregar do IndexedDB. Nada foi apagado; fecha outras abas da app e tenta outra vez.");}};
  document.querySelectorAll("[data-weekend-prepare]").forEach(btn=>btn.onclick=()=>{
    const j=fimSemana.jogos[Number(btn.dataset.weekendPrepare)]; if(!j)return;
    const mineHome=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,j.casa);
    $("createEscalao").value=normalizeEscalao(j.escalao,j.escalaoKey); $("createCompetition").value=j.competicao||"Campeonato";
    $("createJornada").value=j.jornada||""; $("createDate").value=j.data;
    $("createFpa").value=[j.jogoNum,j.id].filter(Boolean).join(" / ");
    $("createHome").value=mineHome?j.casa:j.fora; $("createAway").value=mineHome?j.fora:j.casa;
    $("createGameBtn").dataset.preparadoFimSemana="1";
    refreshLists(); preview();
    $("createGameBtn").scrollIntoView({behavior:"smooth",block:"center"});
    mostrarMensagem("Jogo preparado no formulário abaixo. Confirma equipas e plantéis antes de criar; nenhum plantel foi inventado.");
  });
  document.querySelectorAll("[data-weekend-test]").forEach(btn=>btn.onclick=async()=>{
    const j=fimSemana.jogos[Number(btn.dataset.weekendTest)];if(!j)return;
    btn.disabled=true;btn.textContent="A carregar plantéis…";
    if(!fapCompletoDisponivel())await garantirFapCompleto();
    const mineHome=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,j.casa);
    const mineAway=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,j.fora);
    const home=mineAway?j.fora:j.casa,away=mineAway?j.casa:j.fora;
    const created=criarJogoComEquipas({season:seasonOf(j.data),escalao:normalizeEscalao(j.escalao,j.escalaoKey),
      home,away,competition:j.competicao||"Campeonato",jornada:j.jornada||"",date:j.data,
      fpaGame:[j.jogoNum,j.id].filter(Boolean).join(" / "),
      fixtureHome:j.casa,fixtureAway:j.fora,fixtureHora:j.hora||"",fixtureRecinto:j.recinto||""},true);
    if(!created){btn.disabled=false;btn.textContent="Criar TESTE com estas equipas";
      return mostrarMensagem("Não foi possível criar o TESTE com estas equipas. Sincroniza com a Drive e tenta outra vez.");}
    mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+" jogadoras) x "+away+
      " ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
  });
  const egb=$("emptyGamesBtn"); if(egb)egb.onclick=()=>setTab("jogos");
  document.querySelectorAll("[data-delete-empty-hoje]").forEach(btn=>btn.onclick=async()=>{
    if(await deleteEmptyGame(btn.dataset.deleteEmptyHoje)){renderCreateTab();renderTabs();}});
  const esb=$("emptySyncBtn"); if(esb)esb.onclick=()=>{setTab("definicoes");
    const dd=$("driveDetails"); if(dd)dd.open=true; renderDrive();};
  $("createTeamBtn").onclick=()=>{
    const name=$("createNewTeam").value.trim(); if(!name)return mostrarMensagem("Escreve o nome da nova equipa.");
    ctx.store.equipas=ctx.store.equipas||[];
    const rec={id:slugId(name),name,season:$("createSeason").value,escalao:normalizeEscalao($("createEscalao").value),
      competition:$("createCompetition").value};
    if(!ctx.store.equipas.some(t=>t.id===rec.id&&t.season===rec.season&&t.escalao===rec.escalao))
      ctx.store.equipas.push(rec);
    save(); renderCreateTab(); renderTabs();
    mostrarMensagem("Equipa criada na base local e marcada para sincronizar com a Drive: "+name);
  };
  const criarDoFormulario=async(teste)=>{
    const season=$("createSeason").value,esc=normalizeEscalao($("createEscalao").value);
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    if(!home||!away)return mostrarMensagem("Escreve as duas equipas, ou sincroniza com a Drive para as carregar.");
    if(HandballIdentity.sameTeamIdentity(home,away))return mostrarMensagem("As duas equipas têm de ser diferentes.");
    if($("createGameBtn").dataset.preparadoFimSemana&&!fapCompletoDisponivel()&&
      (!rosterForTeam(home,season,esc).length||!rosterForTeam(away,season,esc).length))
      await garantirFapCompleto();
    const jornada=($("createJornada").value.match(/\d+/)||[""])[0];
    const created=criarJogoComEquipas({season,escalao:esc,home,away,
      competition:$("createCompetition").value.trim()||"Campeonato",
      jornada:jornada?"J"+String(+jornada).padStart(2,"0"):"",
      date:$("createDate").value||localIsoDate(),fpaGame:$("createFpa").value.trim()},teste);
    if(!created)return mostrarMensagem("Não foi possível criar o jogo com estas equipas.");
    if(teste)mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+" jogadoras) x "+away+
      " ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
    else{
      const g=created.game;
      const prior=ctx.store.games.filter(x=>x.id!==g.id&&x.season===season&&normalizeEscalao(x.escalao)===esc&&x.finished&&!x.teste);
      const agg=Object.values(aggregateEvents(prior).teams).find(t=>HandballIdentity.sameTeamIdentity(t.name,away));
      g.preGameSnapshot=agg?`Resumo ${away} antes do jogo: ${agg.games} jogo(s), ${agg.goals} golos marcados, ${agg.conceded} sofridos, xG ${agg.xg.toFixed(2).replace(".",",")}, ${agg.perdas+agg.roubos} perdas sem remate.`:
        `Sem jogos terminados de ${away} nesta época/escalão na base.`;
      save();render();
    }
  };
  $("createGameBtn").onclick=()=>criarDoFormulario(false);
  $("createTestGameBtn").onclick=()=>criarDoFormulario(true);
  if(preserved&&Object.keys(preserved.fields||{}).length){
    restoreFormState($("panel-inicio"),preserved);
    ["createSeason","createEscalao","createHome","createAway"].forEach(id=>{
      const el=$(id); if(el&&preserved.fields[id])el.dispatchEvent(new Event("change",{bubbles:true}));});
  }
}
export const api = registerModule("08-tabs-consulta.mjs", { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, fapCompletoDisponivel, garantirFapCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab, weekendCacheWrite });
export { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, fapCompletoDisponivel, garantirFapCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab, weekendCacheWrite };
