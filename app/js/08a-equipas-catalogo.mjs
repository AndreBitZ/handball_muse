import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.183.0";
import { normalizeEscalao, officialKeyForEscalao, normalizeGenero, escalaoBase, escalaoComGenero, GENEROS } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, ESCALOES_BASE, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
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
ctx.currentTab= "inicio";
ctx.selectedGameId= null;
export const TABS = ["inicio","calendario","live","analise-video","jogos","equipas","campeonatos","video","playbook","relatorios","definicoes","faq","mais","jogadoras","treino","coach","gestao"];
export function teamCatalog(){
  const org=ctx.store.organizacao||{}, deleted=org.deleted||{}, manual=org.manual||{};
  const tombstone=(type,row)=>HandballOrganization.organizationTombstone(
    deleted,type,row,(manual[type]||[]).find(r=>String(r.id)===String(row.id)));
  const rows=[];
  const add=(name,season,escalao,competition,extra={})=>{
    if(!name) return null;
    escalao=normalizeEscalao(escalao);
    const ent=HandballOrganization.teamEntityFor(name,escalao,extra);
    const cand={name,season:season||"",escalao,escalaoBase:ent.escalaoBase,
      genero:ent.genero,variant:ent.variant,countryId:extra.countryId||ent.countryId||"pais:pt",
      countryName:extra.countryName||ent.countryName||"Portugal",
      teamEntityId:extra.teamEntityId||ent.teamEntityId,cipas:extra.cipas||[]};
    const tombTarget=HandballOrganization.organizationTombstoneTarget(
      deleted,rows,{...cand,clubId:extra.clubId||ent.clubId,
        clubName:extra.clubName||ent.clubName,clubKey:ent.clubKey},
      manual,target=>{
        if(name!==target.name&&!target.aliases.includes(name))
          target.aliases.push(name);
        target.cipas=[...new Set([...(target.cipas||[]),
          ...(extra.cipas||[])].map(String))];});
    if(tombTarget!==undefined)return tombTarget;
    if(tombstone("escaloes",{id:"escalao:"+slugId(ent.escalao),
      label:ent.escalao}))return null;
    const found=HandballIdentity.resolveTeamCandidate(rows,cand);
    if(found.row){const e=found.row;
      if(!e.season&&season)e.season=season;
      if(name!==e.name&&!e.aliases.includes(name))e.aliases.push(name);
      e.cipas=[...new Set([...(e.cipas||[]),...(extra.cipas||[])].map(String))];
      return e;}
    const row={id:slugId(name),name,season:season||"",escalao:escalao||"",
      escalaoBase:ent.escalaoBase,genero:ent.genero,variant:ent.variant,
      countryId:cand.countryId,countryName:cand.countryName,aliases:[...(extra.aliases||[])],
      cipas:[...(extra.cipas||[])].map(String),ambiguous:found.ambiguous,
      competition:competition||"",clubId:extra.clubId||ent.clubId,
      clubName:extra.clubName||ent.clubName,teamEntityId:cand.teamEntityId,
      teamEntityName:extra.teamEntityName||ent.teamEntityName};
    rows.push(row);return row;
  };
  (org.teams||[]).forEach(t=>(t.seasons?.length?t.seasons:[""]).forEach(season=>
    add(t.clubName||t.name,season,t.escalao,"",{...t,teamEntityId:t.id,
      cipas:(org.memberships||[]).filter(m=>m.teamEntityId===t.id&&
        (!season||m.season===season)).map(m=>m.cipa)})));
  (ctx.store.equipas||[]).forEach(t=>add(t.name,t.season,t.escalao,t.competition,t));
  ctx.store.games.forEach(g=>{ classifyGame(g);
    add(g.teamName,g.season,g.escalao,g.competition,{...g,teamEntityId:g.teamEntityId,
      cipas:(g.rosters?.MinhaEquipa||[]).map(p=>p[2]).filter(Boolean)});
    add(g.oppName,g.season,g.escalao,g.competition,{countryId:g.countryId,
      countryName:g.countryName,clubId:g.oppClubId,clubName:g.oppClubName,
      teamEntityId:g.oppTeamEntityId,genero:g.oppGenero||g.genero,
      cipas:(g.rosters?.["Adversário"]||[]).map(p=>p[2]).filter(Boolean)});
  });
  Object.values(ctx.store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>
    add(i.equipa,i.epoca,i.escalao,i.campeonato,{...i,cipas:a.cipa?[a.cipa]:[]})));
  Object.entries((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(([key,esc])=>
    (esc.equipas||[]).forEach(t=>add(t.nome,esc.epoca||esc.season||"",
      normalizeEscalao(esc.label||esc.escalao,key),esc.competicao||"",
      {countryId:esc.countryId,countryName:esc.countryName||esc.pais,
       cipas:(t.plantel||[]).map(p=>p.cipa).filter(Boolean)})));
  return rows.sort((a,b)=>a.clubName.localeCompare(b.clubName,"pt")||
    a.escalao.localeCompare(b.escalao,"pt")||a.name.localeCompare(b.name,"pt"));
}
export function rosterForTeam(team,season,escalao){
  escalao=normalizeEscalao(escalao);
  const ent=HandballOrganization.teamEntityFor(team,escalao);
  const orgTeam=(ctx.store.organizacao?.teams||[])
    .find(t=>t.id===ent.teamEntityId)||null;
  const removed=new Set(Object.values(ctx.store.organizacao?.deleted?.memberships||{})
    .flatMap(t=>(t.keys||[]).map(k=>String(k).split("|"))
      .filter(parts=>parts[0]==="membership"&&parts[2]===ent.teamEntityId&&
        (!season||parts[3]===season)).map(parts=>parts[1])));
  const byCipa=new Map();
  const sourceRank=m=>m.sources?.includes("manual")?0:
    m.sources?.includes("inscricao")?1:m.sources?.includes("fap")?2:3;
  (ctx.store.organizacao?.memberships||[])
    .filter(m=>m.teamEntityId===ent.teamEntityId&&(!season||m.season===season)&&
      sourceRank(m)<3)
    .sort((a,b)=>sourceRank(a)-sourceRank(b))
    .forEach(m=>{
      if([...byCipa.values()].some(r=>Number(r[0])===Number(m.numero)&&
          String(r[2])!==String(m.cipa)))return;
      const a=ctx.store.atletas?.[m.cipa];
      byCipa.set(m.cipa,[m.numero,a?.nomeCurto||m.nome,m.cipa]);
    });
  Object.values(ctx.store.atletas||{}).forEach(a=>{
    if(removed.has(String(a.cipa||"")))return;
    const ins=(a.inscricoes||[]).filter(i=>((i.teamEntityId&&i.teamEntityId===ent.teamEntityId)||
      (!i.teamEntityId&&HandballIdentity.sameTeamIdentity(i.equipa,team)))&&
      i.epoca===season&&normalizeEscalao(i.escalao)===escalao)
      .sort((x,y)=>String(y.data||"").localeCompare(String(x.data||"")))[0];
    if(ins&&!byCipa.has(a.cipa)&&![...byCipa.values()].some(r=>
        Number(r[0])===Number(ins.numero)&&String(r[2])!==String(a.cipa)))
      byCipa.set(a.cipa,[ins.numero,a.nomeCurto,a.cipa]);
  });
  const fapKey=officialKeyForEscalao(escalao);
  const escFap=fapKey&&ctx.store.fap&&ctx.store.fap.escaloes?ctx.store.fap.escaloes[fapKey]:null;
  if(escFap&&(!escFap.epoca||!season||escFap.epoca===season||escFap.season===season)){
    const tm=HandballIdentity.matchTeamIdentity(team,escFap.equipas||[]);const t=tm.match;
    if(t&&(t.plantel||[]).length){
      const merged=[...byCipa.values()];
      for(const pl of t.plantel){
        if(removed.has(String(pl.cipa||"")))continue;
        const exists=merged.some(r=>(pl.cipa&&String(r[2]||"")===String(pl.cipa))||
          Number(r[0])===Number(pl.numero)||
          (Number(r[0])===Number(pl.numero)&&HandballIdentity.athleteNameKey(r[1])===HandballIdentity.athleteNameKey(pl.nomeCurto||pl.nome)));
        if(!exists)merged.push(pl.cipa?[pl.numero,pl.nomeCurto||pl.nome,pl.cipa]:[pl.numero,pl.nomeCurto||pl.nome]);
      }
      return uniqueRoster(merged);
    }}
  if(byCipa.size) return uniqueRoster([...byCipa.values()]);
  const last=[...ctx.store.games].filter(g=>g.season===season&&normalizeEscalao(g.escalao)===escalao&&
    (HandballIdentity.sameTeamIdentity(g.teamName,team)||HandballIdentity.sameTeamIdentity(g.oppName,team)))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(last) return uniqueRoster(JSON.parse(JSON.stringify(HandballIdentity.sameTeamIdentity(last.teamName,team)?last.rosters.MinhaEquipa:last.rosters["Adversário"]))
    .filter(pl=>!removed.has(String(pl[2]||""))));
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
  const season=opts.season||seasonOf(opts.date||g.date);
  const escalao=opts.genero?escalaoComGenero(opts.escalaoBase||opts.escalao||g.escalao,opts.genero)
    :normalizeEscalao(opts.escalao||g.escalao);
  const home=String(opts.home||"").trim(),away=String(opts.away||"").trim();
  if(!home||!away||HandballIdentity.sameTeamIdentity(home,away))return null;
  const rosterHome=uniqueRoster(rosterForTeam(home,season,escalao));
  const rosterAway=uniqueRoster(rosterForTeam(away,season,escalao));
  let grHome=null,grAway=null;
  try{
    ctx.mutateGame(ctx.domainActions.ROSTER_REPLACED,game=>{
        const entOpts={genero:opts.genero||normalizeGenero("",escalao),
          countryName:opts.countryName||opts.country||g.countryName,
          countryId:opts.countryId||g.countryId};
        const homeEnt=HandballOrganization.teamEntityFor(home,escalao,entOpts);
        const awayEnt=HandballOrganization.teamEntityFor(away,escalao,entOpts);
        const parsedStage=HandballOrganization.parseCompetition(
          opts.competition||g.competition||"Campeonato",
          {season,escalao,countryName:opts.countryName||opts.country||g.countryName,
           countryId:opts.countryId||g.countryId,phaseName:opts.phaseName,
           zone:opts.zone,phaseLabel:opts.phaseLabel||g.phaseLabel,
           eliminatoria:opts.eliminatoria,jornada:opts.jornada});
        Object.assign(game,{season,escalao,teamName:home,homeName:home,oppName:away,
          clubId:homeEnt.clubId,clubName:homeEnt.clubName,
          teamEntityId:homeEnt.teamEntityId,teamEntityName:homeEnt.teamEntityName,
          oppClubId:awayEnt.clubId,oppClubName:awayEnt.clubName,
          oppTeamEntityId:awayEnt.teamEntityId,oppTeamEntityName:awayEnt.teamEntityName,
          escalaoBase:homeEnt.escalaoBase,genero:homeEnt.genero,
          oppEscalaoBase:awayEnt.escalaoBase,oppGenero:awayEnt.genero,
          countryName:opts.countryName||opts.country||g.countryName||"Portugal",
          competition:opts.competition||g.competition||"Campeonato",
          competitionCode:parsedStage.code,competitionName:parsedStage.name,
          competitionKind:parsedStage.kind,stageKind:parsedStage.stageKind,
          phaseName:parsedStage.phaseName,zone:parsedStage.zone,
          eliminatoria:parsedStage.eliminatoria,
          eliminatoriaOrder:parsedStage.eliminatoriaOrder,
          phaseLabel:parsedStage.phaseLabel,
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
    ctx.lastCreateGameError="Equipas/plantéis recusados pelo contrato e nada foi alterado: "+e.message;
    mostrarMensagem(ctx.lastCreateGameError);
    return null;
  }
  return {rosterHome,rosterAway,grHome,grAway};
}
export function criarJogoComEquipas(opts,teste){
  ctx.lastCreateGameError="";
  const roleNow=ctx.driveConfig&&ctx.driveConfig.deviceRole;
  const analiseVideo=!!opts.analiseVideo;
  // TESTE é local, não conta para estatísticas nem sincroniza: pode ser
  // criado também no Mac Principal para provar upgrades. Jogo real continua
  // reservado ao aparelho Ao vivo.
  if(analiseVideo&&roleNow!=="principal"){
    ctx.lastCreateGameError="Análise de vídeo cria-se e edita-se no Mac Principal; no iPad Ao vivo/consulta só se consulta.";
    mostrarMensagem(ctx.lastCreateGameError);
    return null;
  }
  if(!teste&&!analiseVideo&&(roleNow==="principal"||(!roleNow&&!(ctx.driveConfig&&ctx.driveConfig.lastSync)))){
    ctx.lastCreateGameError=roleNow==="principal"
      ? "Mac Principal: gestão, base de dados, análise e pós-jogo aqui; jogos reais registam-se no iPad Ao vivo/consulta. Podes criar TESTE local."
      : "Escolhe primeiro o papel em Definições: Principal (Mac) gere/analisa e cria TESTE local; Ao vivo/consulta (iPad) regista jogos reais. Aparelho novo nasce em só leitura.";
    mostrarMensagem(ctx.lastCreateGameError);
    return null;
  }
  if(teste&&!roleNow&&!(ctx.driveConfig&&ctx.driveConfig.lastSync)){
    ctx.lastCreateGameError="Escolhe primeiro o papel deste aparelho em Definições ou sincroniza a base: sem base assumida, o TESTE nasceria sem plantéis reais.";
    mostrarMensagem(ctx.lastCreateGameError);
    return null;
  }
  const jornada=String(opts.jornada||"").match(/\d+/);
  const fixtureName=opts.fixtureHome&&opts.fixtureAway?opts.fixtureHome+" x "+opts.fixtureAway:opts.home+" x "+opts.away;
  const g=newGame((teste?"TESTE ":analiseVideo?"Análise de vídeo ":"")+fixtureName+(jornada?" — J"+String(+jornada[0]).padStart(2,"0"):""));
  g.teste=!!teste;
  if(analiseVideo){g.analiseVideo=true;g.analise=opts.analise||{estado:"aberta"};
    g.origem="app";}
  const applied=aplicarEquipasAoJogo(g,{...opts,jornada:jornada?"J"+String(+jornada[0]).padStart(2,"0"):""});
  if(!applied)return null;
  ctx.mutateStore(ctx.domainActions.GAME_ADDED,store=>{
    store.games.push(g);
    if(analiseVideo){store.activeAnalysisId=g.id;store.uiTab="analise-video";}
    else{store.current=g.id;store.activeGameId=g.id;}
    HandballOrganization.applyOrganization(store);
  },{snapshotKeys:["games","current","activeGameId","activeAnalysisId","uiTab","organizacao"]});
  ctx.game=g;
  save();setTab(analiseVideo?"analise-video":"live");render();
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
export let aggCache=null;
export function aggregateEvents(games,options={}){
  games=(games||[]).filter(Boolean);
  games.forEach(g=>classifyGame(g));
  if(!aggCache){ try{ aggCache=HandballFase4.createAggregateCache(window.localStorage); }
    catch(e){ aggCache=HandballFase4.createAggregateCache(null); } }
  const {agg}=aggCache.get(games,options);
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
  const base=val("Escalao"),genero=normalizeGenero(val("Genero"));
  return {country:val("Country"),season:val("Season"),club:val("Club"),
    escalaoBase:base,genero,
    escalao:base&&genero?escalaoComGenero(base,genero):"",
    competition:val("Competition"),phase:val("Phase")};
}
export function matchesEscalaoGenero(escalao,genero,f){
  if(!f)return true;
  const base=f.escalaoBase||(f.escalao?escalaoBase(f.escalao):"");
  const gen=f.genero||(f.escalao?normalizeGenero("",f.escalao):"");
  return (!base||escalaoBase(escalao)===base)&&
    (!gen||normalizeGenero(genero,escalao)===gen);
}
export function filteredGames(prefix,finishedOnly){
  const f=filterValues(prefix);
  return ctx.store.games.filter(g=>{ classifyGame(g);
    const parsed=HandballOrganization.parseCompetition(g.competition,
      {season:g.season,escalao:g.escalao,countryId:g.countryId,
       countryName:g.countryName,phaseName:g.phaseName,zone:g.zone,
       phaseLabel:g.phaseLabel,eliminatoria:g.eliminatoria,
       competitionCode:g.competitionCode,competitionName:g.competitionName,
       competitionEntityId:g.competitionEntityId,
       phaseEntityId:g.phaseEntityId});
    const countryId=g.countryId||parsed.country.id;
    const competitionId=parsed.competitionId;
    const phaseId=parsed.phaseId;
    return (!finishedOnly||g.finished) &&
      (!f.country||countryId===f.country||g.countryName===f.country) &&
      (!f.season||g.season===f.season)&&(!f.club||g.clubId===f.club||g.oppClubId===f.club||g.clubName===f.club||g.oppClubName===f.club)&&matchesEscalaoGenero(g.escalao,g.genero,f)&&
      (!f.competition||competitionId===f.competition||g.competition===f.competition)&&
      (!f.phase||phaseId===f.phase||parsed.phaseLabel===f.phase||
       f.phase==="eliminatoria:"+parsed.phaseLabel);
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
export function filterHtml(prefix,current,extraClubs){
  const currentSeason=seasonOf(localIsoDate());
  const seasons=[...new Set(ctx.store.games.map(g=>g.season).filter(Boolean)
    .concat((ctx.store.organizacao?.seasons||[]).map(x=>x.season),currentSeason))]
    .filter(Boolean).sort().reverse();
  const hasCurrent=current&&("escalao" in current||"escalaoBase" in current||"genero" in current);
  const defComposite=hasCurrent?(current.escalao||""):"";
  const defBase=hasCurrent?(current.escalaoBase||(defComposite?escalaoBase(defComposite):"")):
    escalaoBase(defComposite);
  const defGenero=hasCurrent?(current.genero||normalizeGenero("",defComposite)):
    normalizeGenero("",defComposite);
  const org=ctx.store.organizacao||{};
  const countries=(org.countries&&org.countries.length?org.countries:
    [HandballOrganization.DEFAULT_COUNTRY]);
  const defCountry=(current&&current.country)||"";
  const compRows=f=>{
    const rows=new Map();
    (org.competitions||[]).filter(c=>matchesEscalaoGenero(c.escalao,c.genero,f))
      .forEach(c=>rows.set(c.id,{id:c.id,kind:c.kind||HandballOrganization.competitionKindFor(c.name,c.code),
        label:c.name+(c.season?" · "+c.season:"")}));
    ctx.store.games.filter(g=>matchesEscalaoGenero(g.escalao,g.genero,f))
      .forEach(g=>{const parsed=HandballOrganization.parseCompetition(g.competition,
        {season:g.season,escalao:g.escalao,countryId:g.countryId,countryName:g.countryName,
         phaseName:g.phaseName,zone:g.zone,phaseLabel:g.phaseLabel,
         eliminatoria:g.eliminatoria,competitionCode:g.competitionCode,
         competitionName:g.competitionName,
         competitionEntityId:g.competitionEntityId});
        const id=parsed.competitionId;
        if(!rows.has(id))rows.set(id,{id,kind:parsed.kind,
          label:(g.competitionName||parsed.name)+
          (g.season?" · "+g.season:"")});});
    return [...rows.values()].sort((a,b)=>a.label.localeCompare(b.label,"pt"));
  };
  // Filtro de etapa dinâmico: competição de campeonato mostra
  // Fase/Zona; Taça mostra Eliminatória com as opções ordenadas
  // (1.ª, 2.ª, 16 avos, 8 avos, quartos, meias, final), mesmo as
  // ainda sem jogos — opções, sem inventar jogos.
  const phaseRows=(f,competitionId)=>{
    const rows=new Map();
    const comp=compRows(f).find(c=>c.id===competitionId);
    const kind=comp?comp.kind:"";
    (org.phases||[]).filter(ph=>matchesEscalaoGenero(ph.escalao,ph.genero,f)&&ph.label&&
      (!competitionId||ph.competitionId===competitionId))
      .forEach(ph=>rows.set(ph.id,{id:ph.id,label:ph.label,
        competitionId:ph.competitionId,kind:ph.kind||kind}));
    ctx.store.games.filter(g=>matchesEscalaoGenero(g.escalao,g.genero,f))
      .forEach(g=>{const parsed=HandballOrganization.parseCompetition(g.competition,
        {season:g.season,escalao:g.escalao,countryId:g.countryId,countryName:g.countryName,
         phaseName:g.phaseName,zone:g.zone,phaseLabel:g.phaseLabel,
         eliminatoria:g.eliminatoria,competitionCode:g.competitionCode,
         competitionName:g.competitionName,
         competitionEntityId:g.competitionEntityId,
         phaseEntityId:g.phaseEntityId});
        if(competitionId&&parsed.competitionId!==competitionId)return;
        if(parsed.phaseLabel&&![...rows.values()].some(r=>r.label===parsed.phaseLabel&&
            r.competitionId===parsed.competitionId))
          rows.set(parsed.phaseId,{id:parsed.phaseId,label:parsed.phaseLabel,
            competitionId:parsed.competitionId,kind:parsed.kind});});
    if(kind==="taca")HandballOrganization.TACA_ELIMINATORIAS.forEach(r=>{
      if(![...rows.values()].some(x=>x.label===r.label))
        rows.set("eliminatoria:"+r.label,{id:"eliminatoria:"+r.label,
          label:r.label,competitionId,kind});});
    return [...rows.values()].sort((a,b)=>
      String(a.competitionId).localeCompare(String(b.competitionId))||
      HandballOrganization.compareStageLabels(a.label,b.label));
  };
  const stageTexts=competitionId=>{
    const comp=compRows({escalaoBase:defBase,genero:defGenero})
      .find(c=>c.id===competitionId);
    if(comp&&comp.kind==="taca")
      return {label:"Eliminatória",all:"Todas as eliminatórias"};
    if(comp)return {label:"Fase/Zona",all:"Todas as fases/zonas"};
    return {label:"Fase/Zona · Eliminatória",all:"Todas as fases/zonas e eliminatórias"};
  };
  const defFilter={escalaoBase:defBase,genero:defGenero};
  const comps=compRows(defFilter);
  const defCompetition=(current&&current.competition)||"";
  const phases=phaseRows(defFilter,defCompetition);
  const defStage=stageTexts(defCompetition);
  const clubs=[...new Map([...(org.clubs||[]).map(c=>[c.id,{id:c.id,name:c.name}]),
    ...(extraClubs||[]).map(c=>[c.id,{id:c.id,name:c.name}]),
    ...ctx.store.games.flatMap(g=>[[g.clubId,g.clubName],[g.oppClubId,g.oppClubName]])
      .filter(x=>x[0]&&x[1]).map(x=>[x[0],{id:x[0],name:x[1]}])]).values()]
    .sort((a,b)=>a.name.localeCompare(b.name,"pt"));
  setTimeout(()=>{const e=$(prefix+"Escalao"),gn=$(prefix+"Genero"),
      c=$(prefix+"Competition"),ph=$(prefix+"Phase");
    if(!e||!c)return;
    const refresh=()=>{const cur=c.value,curPhase=ph?ph.value:"",
      f={escalaoBase:e.value,genero:gn?gn.value:""};
      c.innerHTML=`<option value="">Todas as competições</option>`+compRows(f).map(x=>`<option value="${escHtml(x.id)}" ${x.id===cur?"selected":""}>${escHtml(x.label)}</option>`).join("");
      if(c.value!==cur)c.value="";
      if(ph){const rows=phaseRows(f,c.value),texts=stageTexts(c.value);
        const keep=rows.some(x=>x.id===curPhase)?curPhase:"";
        ph.innerHTML=`<option value="">${texts.all}</option>`+rows.map(x=>`<option value="${escHtml(x.id)}" ${x.id===keep?"selected":""}>${escHtml(x.label)}</option>`).join("");
        ph.setAttribute("aria-label",texts.label);
        const lab=document.getElementById(prefix+"PhaseLabel");
        if(lab)lab.textContent=texts.label;}
      if(c.value!==cur||(ph&&ph.value!==curPhase))
        ph&&ph.dispatchEvent(new Event("change",{bubbles:true}));};
    e.addEventListener("change",refresh);
    if(gn)gn.addEventListener("change",refresh);
    c.addEventListener("change",refresh);
  },0);
  return `<div class="filters" aria-label="País, época, clube, género, escalão, competição e etapa">
    <select id="${prefix}Country" aria-label="País"><option value="">Todos os países</option>${countries.map(x=>`<option value="${escHtml(x.id)}" ${x.id===defCountry?"selected":""}>${escHtml(x.name)}</option>`).join("")}</select>
    <select id="${prefix}Season" aria-label="Época"><option value="">Todas as épocas</option>${seasons.map(x=>`<option value="${escHtml(x)}" ${x===((current&&current.season)||"")?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    ${prefix==="team"?`<select id="${prefix}Club" aria-label="Clube"><option value="">Todos os clubes</option>${clubs.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.club?"selected":""}>${escHtml(x.name)}</option>`).join("")}</select>`:""}
    <select id="${prefix}Genero" aria-label="Género"><option value="" ${!defGenero?"selected":""}>Todos os géneros</option>${GENEROS.map(x=>`<option value="${x.key}" ${x.key===defGenero?"selected":""}>${x.label}</option>`).join("")}</select>
    <select id="${prefix}Escalao" aria-label="Escalão"><option value="" ${!defBase?"selected":""}>Todos os escalões</option>${ESCALOES_BASE.map(x=>`<option value="${escHtml(x)}" ${x===defBase?"selected":""}>${escHtml(x)}</option>`).join("")}</select>
    <select id="${prefix}Competition" aria-label="Competição"><option value="">Todas as competições</option>${comps.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.competition?"selected":""}>${escHtml(x.label)}</option>`).join("")}</select>
    <label><span id="${prefix}PhaseLabel">${defStage.label}</span> <select id="${prefix}Phase" aria-label="${defStage.label}"><option value="">${defStage.all}</option>${phases.map(x=>`<option value="${escHtml(x.id)}" ${current&&x.id===current.phase?"selected":""}>${escHtml(x.label)}</option>`).join("")}</select></label>
  </div>`;
}
export function scoreOf(g){
  const evs=(g.events||[]).filter(e=>!isAnnulledEvent(e));
  return [evs.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length,
          evs.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length];
}
export const api = registerModule("08a-equipas-catalogo.mjs", { TABS, teamCatalog, rosterForTeam, uniqueRoster, knownGoalkeeper, aplicarEquipasAoJogo, criarJogoComEquipas, officialCompletoDisponivel, garantirOfficialCompleto, aggregateEvents, filterValues, filteredGames, filterHtml, matchesEscalaoGenero, scoreOf }, "equipas");
