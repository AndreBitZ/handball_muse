// handball_muse dominio equipas: 08a-equipas-catalogo.mjs (etapa 4, extraido de 08-tabs-consulta.mjs sem mudar comportamento).
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.136.0";
import { normalizeEscalao, officialKeyForEscalao } from "./00f-ecra-escalao.mjs?v=v8.136.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.136.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.136.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.136.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.136.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.136.0";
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
const renderCloud = (...args) => callModule("renderCloud", ...args);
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
  const key = officialKeyForEscalao(esc);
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
// __HM_BODY__
// Navegacao principal: Hoje, Ao vivo, Jogos, Clubes, Mais. Bloqueio Ao vivo exacto.
ctx.currentTab= "inicio";
ctx.selectedGameId= null;
export const TABS = ["inicio","calendario","live","jogos","equipas","video","relatorios","definicoes","mais","jogadoras","treino","coach","gestao"];
export function teamCatalog(){
  const map=new Map();
  const add=(name,season,escalao,competition)=>{
    if(!name) return;
    escalao=normalizeEscalao(escalao);
    const existing=[...map.values()].find(t=>t.escalao===(escalao||"")&&
      (!t.season||!season||t.season===season)&&HandballIdentity.sameTeamIdentity(t.name,name));
    if(existing){if(!existing.season&&season)existing.season=season;return;}
    const key=[season||"",escalao||"",HandballIdentity.teamIdentityKey(name)].join("|");
    if(!map.has(key)){const ent=HandballOrganization.teamEntityFor(name,escalao);
      map.set(key,{id:slugId(name),name,season:season||"",escalao:escalao||"",
        competition:competition||"",clubId:ent.clubId,clubName:ent.clubName,
        teamEntityId:ent.teamEntityId,teamEntityName:ent.teamEntityName});}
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
  return [...map.values()].sort((a,b)=>a.clubName.localeCompare(b.clubName,"pt")||
    a.escalao.localeCompare(b.escalao,"pt")||a.name.localeCompare(b.name,"pt"));
}
export function rosterForTeam(team,season,escalao){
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
  const fapKey=officialKeyForEscalao(escalao);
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
export function uniqueRoster(roster){
  const seen=new Set(),out=[];
  (roster||[]).forEach(p=>{
    if(!p||p[0]==null||!p[1])return;
    const key=p[2]?"cipa:"+String(p[2]):"num:"+Number(p[0])+"|"+HandballIdentity.athleteNameKey(p[1]);
    if(seen.has(key))return;seen.add(key);out.push(p[2]?[Number(p[0]),p[1],String(p[2])]:[Number(p[0]),p[1]]);
  });
  return out.sort((a,b)=>a[0]-b[0]);
}
export function knownGoalkeeper(roster,team,escalao){
  const esc=normalizeEscalao(escalao);
  const fapKey=officialKeyForEscalao(esc);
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
export function aplicarEquipasAoJogo(g,opts){
  const season=opts.season||seasonOf(opts.date||g.date),escalao=normalizeEscalao(opts.escalao||g.escalao);
  const home=String(opts.home||"").trim(),away=String(opts.away||"").trim();
  if(!home||!away||HandballIdentity.sameTeamIdentity(home,away))return null;
  const rosterHome=uniqueRoster(rosterForTeam(home,season,escalao));
  const rosterAway=uniqueRoster(rosterForTeam(away,season,escalao));
  // Reparacao/criacao nunca toca eventos, relogio, parte ou marcador:
  // so identidade das equipas, planteis e seleccoes que deixaram de existir.
  // Etapa A: uma so transaccao central validada; contrato invalido repõe.
  let grHome=null,grAway=null;
  try{
    ctx.mutateGame(ctx.domainActions.ROSTER_REPLACED,game=>{
        const homeEnt=HandballOrganization.teamEntityFor(home,escalao);
        const awayEnt=HandballOrganization.teamEntityFor(away,escalao);
        Object.assign(game,{season,escalao,teamName:home,homeName:home,oppName:away,
          clubId:homeEnt.clubId,clubName:homeEnt.clubName,
          teamEntityId:homeEnt.teamEntityId,teamEntityName:homeEnt.teamEntityName,
          oppClubId:awayEnt.clubId,oppClubName:awayEnt.clubName,
          oppTeamEntityId:awayEnt.teamEntityId,oppTeamEntityName:awayEnt.teamEntityName,
          countryName:opts.countryName||opts.country||g.countryName||"Portugal",
          competition:opts.competition||g.competition||"Campeonato",
          phaseName:opts.phaseName||"",zone:opts.zone||"",
          phaseLabel:opts.phaseLabel||g.phaseLabel||"",
          jornada:opts.jornada||g.jornada||"",date:opts.date||g.date,
          fpaGame:opts.fpaGame||g.fpaGame||"",
          fixtureHome:opts.fixtureHome||g.fixtureHome||home,
          fixtureAway:opts.fixtureAway||g.fixtureAway||away,
          fixtureHora:opts.fixtureHora||g.fixtureHora||"",fixtureRecinto:opts.fixtureRecinto||g.fixtureRecinto||""});
        game.rosters.MinhaEquipa=rosterHome;game.rosters["Adversário"]=rosterAway;
        const inRoster=(roster,value)=>!!value&&(roster||[]).some(p=>value===p[1]||value===p[0]+" "+p[1]);
        grHome=knownGoalkeeper(rosterHome,home,escalao);
        grAway=knownGoalkeeper(rosterAway,away,escalao);
        if(!inRoster(rosterHome,game.gr))game.gr=grHome?grHome[1]:null;
        if(!inRoster(rosterAway,game.grAdv))game.grAdv=grAway?grAway[0]+" "+grAway[1]:null;
        if(game.player&&!game.rosters[game.team].some(p=>Number(p[0])===Number(game.player[0])&&
          HandballIdentity.athleteNameKey(p[1])===HandballIdentity.athleteNameKey(game.player[1])))game.player=null;
        if(!game.onCourtByTeam||typeof game.onCourtByTeam!=="object")
          game.onCourtByTeam={MinhaEquipa:[...(game.onCourt||[])],"Adversário":[]};
        /** @type {any[]} */ ([["MinhaEquipa",rosterHome],["Adversário",rosterAway]]).forEach(([team,roster])=>{
          const keys=new Set(roster.map(p=>String(p[2]||p[1])));
          game.onCourtByTeam[team]=(game.onCourtByTeam[team]||[]).filter(k=>keys.has(String(k)));
        });
        game.onCourt=[...game.onCourtByTeam.MinhaEquipa];
        if(game.focusPlayer){
          const fr=game.rosters[game.focusPlayer.equipa]||[];
          if(!fr.some(p=>Number(p[0])===Number(game.focusPlayer.numero)))game.focusPlayer=null;
        }
        game.updatedAt=new Date().toISOString();classifyGame(game);
    },{game:g});
  }catch(e){
    mostrarMensagem("Equipas/plantéis recusados pelo contrato e nada foi alterado: "+e.message);
    return null;
  }
  return {rosterHome,rosterAway,grHome,grAway};
}
export function criarJogoComEquipas(opts,teste){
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
  ctx.mutateStore(ctx.domainActions.GAME_ADDED,store=>{
    store.games.push(g);store.current=g.id;store.activeGameId=g.id;
    HandballOrganization.applyOrganization(store);
  },{snapshotKeys:["games","current","activeGameId","organizacao"]});
  ctx.game=g;
  save();setTab("live");render();
  return {game:g,...applied};
}
export function officialCompletoDisponivel(){
  return !!(ctx.store.fap&&ctx.store.fap.escaloes&&
    Object.values(ctx.store.fap.escaloes).some(e=>(e.equipas||[]).some(t=>(t.plantel||[]).length)));
}
export async function garantirOfficialCompleto(){
  if(officialCompletoDisponivel())return true;
  if(typeof ctx.loadDeferredData==="function"){
    try{await ctx.loadDeferredData();}catch(e){}
  }
  return !!(ctx.store.fap&&ctx.store.fap.escaloes);
}
// Fase 4: agregados em cache derivada local (hash dos eventos invalida).
// A cache nunca entra no store nem sincroniza para a Drive.
export let aggCache=null;
export function aggregateEvents(games,options={}){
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
export function filterValues(prefix){
  const val=id=>{const el=$(prefix+id);return el?el.value:"";};
  return {country:val("Country"),season:val("Season"),club:val("Club"),escalao:val("Escalao"),
    competition:val("Competition"),phase:val("Phase")};
}
export function filteredGames(prefix,finishedOnly){
  const f=filterValues(prefix);
  return ctx.store.games.filter(g=>{ classifyGame(g);
    const parsed=HandballOrganization.parseCompetition(g.competition,
      {season:g.season,escalao:g.escalao,countryId:g.countryId,
       countryName:g.countryName,phaseName:g.phaseName,zone:g.zone});
    const countryId=g.countryId||parsed.country.id;
    const competitionId=g.competitionEntityId||parsed.competitionId;
    const phaseId=g.phaseEntityId||parsed.phaseId;
    return (!finishedOnly||g.finished) &&
      (!f.country||countryId===f.country||g.countryName===f.country) &&
      (!f.season||g.season===f.season)&&(!f.club||g.clubId===f.club||g.oppClubId===f.club||g.clubName===f.club||g.oppClubName===f.club)&&(!f.escalao||normalizeEscalao(g.escalao)===normalizeEscalao(f.escalao))&&
      (!f.competition||competitionId===f.competition||g.competition===f.competition)&&
      (!f.phase||phaseId===f.phase||g.phaseLabel===f.phase);
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
export function filterHtml(prefix,current,extraClubs){
  const currentSeason=seasonOf(localIsoDate());
  const seasons=[...new Set(ctx.store.games.map(g=>g.season).filter(Boolean).concat(currentSeason))].sort().reverse();
  const escaloes=ESCALOES;
  const defEsc=normalizeEscalao((current&&current.escalao)||(ctx.game&&ctx.game.escalao?ctx.game.escalao:"Sénior Feminino"));
  const org=ctx.store.organizacao||{};
  const countries=(org.countries&&org.countries.length?org.countries:
    [HandballOrganization.DEFAULT_COUNTRY]);
  const defCountry=(current&&current.country)||
    (countries.find(c=>c.id===HandballOrganization.DEFAULT_COUNTRY.id)||countries[0]).id;
  const compRows=esc=>{
    const rows=new Map();
    (org.competitions||[]).filter(c=>normalizeEscalao(c.escalao)===normalizeEscalao(esc))
      .forEach(c=>rows.set(c.id,{id:c.id,label:c.name+(c.season?" · "+c.season:"")}));
    ctx.store.games.filter(g=>normalizeEscalao(g.escalao)===normalizeEscalao(esc))
      .forEach(g=>{const parsed=HandballOrganization.parseCompetition(g.competition,
        {season:g.season,escalao:g.escalao,countryId:g.countryId,countryName:g.countryName,
         phaseName:g.phaseName,zone:g.zone});
        const id=g.competitionEntityId||parsed.competitionId;
        if(!rows.has(id))rows.set(id,{id,label:(g.competitionName||parsed.name)+
          (g.season?" · "+g.season:"")});});
    if(COMPETITIONS[normalizeEscalao(esc)]&&!rows.size){
      const parsed=HandballOrganization.parseCompetition(COMPETITIONS[normalizeEscalao(esc)],
        {season:currentSeason,escalao:esc});
      rows.set(parsed.competitionId,{id:parsed.competitionId,label:parsed.name+" · "+currentSeason});
    }
    return [...rows.values()].sort((a,b)=>a.label.localeCompare(b.label,"pt"));
  };
  const phaseRows=esc=>{
    const rows=new Map();
    (org.phases||[]).filter(ph=>normalizeEscalao(ph.escalao)===normalizeEscalao(esc)&&ph.label)
      .forEach(ph=>rows.set(ph.id,{id:ph.id,label:ph.label}));
    ctx.store.games.filter(g=>normalizeEscalao(g.escalao)===normalizeEscalao(esc))
      .forEach(g=>{const parsed=HandballOrganization.parseCompetition(g.competition,
        {season:g.season,escalao:g.escalao,countryId:g.countryId,countryName:g.countryName,
         phaseName:g.phaseName,zone:g.zone});
        if(parsed.phaseLabel)rows.set(g.phaseEntityId||parsed.phaseId,
          {id:g.phaseEntityId||parsed.phaseId,label:g.phaseLabel||parsed.phaseLabel});});
    return [...rows.values()].sort((a,b)=>a.label.localeCompare(b.label,"pt"));
  };
  const comps=compRows(defEsc), phases=phaseRows(defEsc);
  const clubs=[...new Map([...(org.clubs||[]).map(c=>[c.id,{id:c.id,name:c.name}]),
    ...(extraClubs||[]).map(c=>[c.id,{id:c.id,name:c.name}]),
    ...ctx.store.games.flatMap(g=>[[g.clubId,g.clubName],[g.oppClubId,g.oppClubName]])
      .filter(x=>x[0]&&x[1]).map(x=>[x[0],{id:x[0],name:x[1]}])]).values()]
    .sort((a,b)=>a.name.localeCompare(b.name,"pt"));
  setTimeout(()=>{const e=$(prefix+"Escalao"),c=$(prefix+"Competition"),ph=$(prefix+"Phase");
    if(!e||!c)return;
    e.addEventListener("change",()=>{const cur=c.value,curPhase=ph?ph.value:"";
      c.innerHTML=`<option value="">Todas as competições</option>`+compRows(e.value).map(x=>`<option value="${escHtml(x.id)}" ${x.id===cur?"selected":""}>${escHtml(x.label)}</option>`).join("");
      if(ph)ph.innerHTML=`<option value="">Todas as fases/zonas</option>`+phaseRows(e.value).map(x=>`<option value="${escHtml(x.id)}" ${x.id===curPhase?"selected":""}>${escHtml(x.label)}</option>`).join("");});
  },0);
  return `<div class="filters" aria-label="${prefix==="team"?"País, época, clube, escalão, competição e fase":"País, época, escalão, competição e fase"}">
    <select id="${prefix}Country" aria-label="País"><option value="">Todos os países</option>${countries.map(x=>`<option value="${escHtml(x.id)}" ${x.id===defCountry?"selected":""}>${escHtml(x.name)}</option>`).join("")}</select>
    <select id="${prefix}Season" aria-label="Época"><option value="">Todas as épocas</option>${seasons.map(x=>`<option value="${escHtml(x)}" ${x===((current&&current.season)||currentSeason)?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    ${prefix==="team"?`<select id="${prefix}Club" aria-label="Clube"><option value="">Todos os clubes</option>${clubs.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.club?"selected":""}>${escHtml(x.name)}</option>`).join("")}</select>`:""}
    <select id="${prefix}Escalao" aria-label="Escalão da equipa">${escaloes.map(x=>`<option value="${escHtml(x)}" ${x===defEsc?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    <select id="${prefix}Competition" aria-label="Competição"><option value="">Todas as competições</option>${comps.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.competition?"selected":""}>${escHtml(x.label)}</option>`).join("")}</select>
    <select id="${prefix}Phase" aria-label="Fase ou zona"><option value="">Todas as fases/zonas</option>${phases.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.phase?"selected":""}>${escHtml(x.label)}</option>`).join("")}</select>
  </div>`;
}
export function scoreOf(g){
  const evs=(g.events||[]).filter(e=>!isAnnulledEvent(e));
  return [evs.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length,
          evs.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length];
}
export const api = registerModule("08a-equipas-catalogo.mjs", { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, officialCompletoDisponivel, garantirOfficialCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf }, "equipas");
