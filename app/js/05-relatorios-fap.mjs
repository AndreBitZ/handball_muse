// handball_muse modulo 05-relatorios-fap.mjs - ES module (fase 2 completa).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.182.0";
import { ESCALOES, SHOT_RESULTS, escHtml, officialCollectionSeason, officialEscalaoKey, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, ratingBreakdown, isAnnulledEvent, compareRatingRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.182.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.182.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.182.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.182.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.182.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.182.0";
import { HandballPlaybookTendencies } from "./34-playbook-tendencias.mjs?v=v8.182.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.182.0";
import { GENEROS, escalaoBase, escalaoComGenero, normalizeGenero } from "./00f-ecra-escalao.mjs?v=v8.182.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.182.0";
import { HandballAnalysisCards } from "./48-cartoes-analise.mjs?v=v8.182.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.182.0";
const possessionHtml = HandballPossessions.html;
const sameTeam=(a,b)=>HandballIdentity.sameTeamIdentity(a,b);
const teamEnt=(name,escalao)=>HandballOrganization.teamEntityFor(name,escalao);
const teamLabel=(name,escalao)=>teamEnt(name,escalao).teamEntityName;
function officialEscalaoData(escalao,season){
  const key=officialEscalaoKey(escalao); if(!key)return null;
  const esc=(officialData().escaloes||{})[key]; if(!esc)return null;
  // Epoca pedida tem de ser a da coleccao recolhida (inferida das datas
  // quando o bloco nao a traz): corrente nunca passa por antiga.
  if(season&&officialCollectionSeason(officialData(),esc)!==season)return null;
  return esc;
}
function officialTeamMatch(team,escalao,season){
  const esc=officialEscalaoData(escalao,season);
  if(!esc)return {esc:null,team:null,ambiguous:false,candidates:[]};
  const m=HandballIdentity.matchTeamIdentity(team,esc.equipas||[]);
  return {esc,team:m.match,ambiguous:m.ambiguous,candidates:m.candidates,score:m.score};
}
function legacyOfficialTeam(team,escalao,season){
  const entries=Object.entries(officialData().equipas||{});
  const hits=entries.filter(([k,v])=>{const [nome,esc]=k.split("|");
    if(esc!==escalao||!sameTeam(nome,team))return false;
    if(!season)return true;
    const epoca=(v&&(v.epoca||v.season))||officialCollectionSeason(officialData(),null);
    return epoca===season;});
  return hits.length===1?hits[0][1]:null;
}
function officialHistoryData(team,escalao,season){
  const {esc,team:fapTeam,ambiguous,candidates}=officialTeamMatch(team,escalao,season);
  const legacy=legacyOfficialTeam(team,escalao,season);
  if(!esc&&!legacy)return null;
  const official=fapTeam?fapTeam.nome:team;
  const clas=esc?(esc.classificacao||[]).find(c=>sameTeam(c.equipa||c.nome,official)):null;
  const jogos=esc?(esc.jogos||[]).filter(j=>sameTeam(j.casa,official)||sameTeam(j.fora,official))
    .map(j=>({jornada:j.jornada,data:j.data,casa:j.casa,fora:j.fora,
      resultado:j.resultado||((j.golosCasa??"")+"-"+(j.golosFora??""))})):[];
  return {competicao:(esc&&esc.competicao)||legacy&&legacy.competicao||"",
    classificacao:clas?`${clas.posicao}.º · ${clas.pontos} pts · ${clas.jogos??""} jogos · ${clas.golosMarcados??""}-${clas.golosSofridos??""}`:
      legacy&&legacy.classificacao||"",
    jogos:jogos.length?jogos:(legacy&&legacy.jogos||[]),equipaOficial:official,
    plantel:fapTeam&&fapTeam.plantel||[],ambiguous,candidates};
}
function clipsByGameForReports(gs){
  const out={}; const metaGames=(ctx.store.posjogo&&ctx.store.posjogo.games)||{};
  (gs||[]).forEach(g=>{const meta=metaGames[g.id]||{};
    out[g.id]={clips:Object.values(meta.clips||{}),videoUrl:meta.videoUrl||""};});
  return out;
}
// Cartoes de analise etapa 3: equipa A contra B nos jogos dados.
// Lado pela identidade da equipa em cada jogo (casa/fora varia).
function kickCardsHtml(id,games,labelA,labelB,aggA,aggB){
  const meta=clipsByGameForReports(games);
  const clipsByGame={};Object.entries(meta).forEach(([gid,m])=>clipsByGame[gid]=m.clips);
  return HandballAnalysisCards.analysisCardsHtml({id,labelA,labelB,games,aggA,aggB,
    clipsByGame,
    sideOf:(g,e)=>{
      const aHome=sameTeam(g.teamName,labelA),aAway=sameTeam(g.oppName,labelA);
      const bHome=sameTeam(g.teamName,labelB),bAway=sameTeam(g.oppName,labelB);
      if(e.equipa==="MinhaEquipa")return aHome?0:bHome?1:(aAway?1:null);
      if(e.equipa==="Adversário")return aAway?0:bAway?1:(aHome?1:null);
      return null;},
    urlFor:(g,sec)=>sec!=null&&meta[g.id]&&meta[g.id].videoUrl?
      HostedVideoAdapter.timestampUrl(meta[g.id].videoUrl,sec):""});
}
function sumAggTeams(agg,keep){
  const out={};Object.values(agg.teams||{}).filter(keep).forEach(t=>{
    ["goals","shots","xg","xgShots","perdas","roubos","seteWon","blocosFeitos",
     "roubosFeitos","excl","paceSimples"].forEach(k=>out[k]=(out[k]||0)+(t[k]||0));});
  return out;
}
// Destino na baliza nos relatorios: eventos da equipa com rotulo,
// consulta partilhada (heatmap) e texto com cobertura.
function destinoEventsForTeam(gs,team){
  return (gs||[]).flatMap(g=>(g.events||[])
    .filter(e=>!isAnnulledEvent(e)&&
      ((sameTeam(g.teamName,team)&&e.equipa==="MinhaEquipa")||
       (sameTeam(g.oppName,team)&&e.equipa==="Adversário")))
    .map(e=>({...e,_equipaLabel:team})));
}
function bindReportGoalConsult(id,evs,title){
  HandballCourt.mountGoalConsult(document.getElementById(id),id,evs,{title},
    document.getElementById("perfilOverlay"));
}
function gamesForTeam(games,team,escalao,season){
  return games.filter(g=>(!escalao||g.escalao===escalao)&&(!season||g.season===season)&&(sameTeam(g.teamName,team)||sameTeam(g.oppName,team)));
}
function parsedGameStage(g){
  return HandballOrganization.parseCompetition(g.competition,
    {season:g.season,escalao:g.escalao,countryId:g.countryId,
     countryName:g.countryName,phaseName:g.phaseName,zone:g.zone,
     phaseLabel:g.phaseLabel,eliminatoria:g.eliminatoria,
     competitionCode:g.competitionCode,competitionName:g.competitionName,
     competitionEntityId:g.competitionEntityId,
     phaseEntityId:g.phaseEntityId});
}
function reportStageScopeText(){
  const comp=/** @type {HTMLSelectElement|null} */ (document.getElementById("reportCompetition"));
  const phase=/** @type {HTMLSelectElement|null} */ (document.getElementById("reportPhase"));
  const compLabel=comp&&comp.value?comp.options[comp.selectedIndex]?.textContent:"";
  const phaseLabel=phase&&phase.value?phase.options[phase.selectedIndex]?.textContent:"";
  const stageName=document.getElementById("reportPhaseLabel")?.textContent||"Etapa";
  return [compLabel?"Competição: "+compLabel:"",
    phaseLabel?stageName+": "+phaseLabel:""].filter(Boolean).join(" · ");
}
function reportGamesFiltered(gs){
  const comp=document.getElementById("reportCompetition")?.value||"";
  const phase=document.getElementById("reportPhase")?.value||"";
  if(!comp&&!phase)return gs;
  return gs.filter(g=>{const p=parsedGameStage(g);
    return (!comp||p.competitionId===comp)&&
      (!phase||p.phaseId===phase||phase==="eliminatoria:"+p.phaseLabel);});
}
function reportSeasonValue(games){
  const el=document.getElementById("reportSeason");
  if(el&&el.value)return el.value;
  const seasons=[...new Set((games||[]).map(g=>g.season).filter(Boolean))].sort();
  return seasons[seasons.length-1]||"";
}
function mergedTeamAgg(agg,team){
  const hits=Object.values(agg.teams||{}).filter(t=>sameTeam(t.name,team));
  if(!hits.length)return null;
  const out=JSON.parse(JSON.stringify(hits[0])); out.name=team;
  const merge=(dst,src)=>{for(const [k,v] of Object.entries(src||{})){
    if(typeof v==="number")dst[k]=(dst[k]||0)+v;
    else if(v&&typeof v==="object"&&!Array.isArray(v)){dst[k]=dst[k]||{};merge(dst[k],v);}}};
  for(const t of hits.slice(1))merge(out,t);
  out.perdasSemRemate=(out.perdas||0)+(out.roubos||0);
  out.xgPerShot=out.xgShots?out.xg/out.xgShots:null;
  out.xgAgainstPerShot=out.xgShotsAgainst?out.xgAgainst/out.xgShotsAgainst:null;
  out.efficacy=out.shots?out.goals/out.shots:null;
  out.gkEfficacy=(out.saves+out.conceded)?out.saves/(out.saves+out.conceded):null;
  if(out.possessions){
    const po=out.possessions;
    po.golosPorPosse=po.posses?po.golos/po.posses:null;
    po.xgPorPosse=po.posses?po.xg/po.posses:null;
    po.rematesPorPosse=po.posses?po.remates/po.posses:null;
    po.perdasPorPosse=po.posses?po.perdas/po.posses:null;
    po.duracaoMedia=po.possesComTempo?po.duracao/po.possesComTempo:null;
  }
  out.perGame={};["goals","conceded","shots","shotsAgainst","xg","xgAgainst","perdasSemRemate",
    "blocosFeitos","blocosSofridos","roubosFeitos","roubosSofridos","faltas","faltasCometidas",
    "seteWon","seteConceded","excl","paceSimples","paceCompleto"].forEach(k=>{
      out.perGame[k]=out.games?out[k]/out.games:null;});
  out.perGame.posses=out.games&&out.possessions?out.possessions.posses/out.games:null;
  return out;
}
function playersForTeam(agg,team){
  return Object.values(agg.players||{}).filter(pl=>(pl.teams&&pl.teams.length?pl.teams:[pl.team]).some(t=>sameTeam(t,team)));
}
function playersForTeamGames(gs,team){
  // Agrega por jogo e lado: a mesma atleta nos dois lados nao soma os dois
  // lados; variantes do mesmo nome fundem-se pela identidade.
  const out=new Map();
  for(const g of gs){
    const agg=aggregateEvents([g]);
    for(const pl of playersForTeam(agg,team)){
      const key=pl.cipa||HandballIdentity.normalizeIdentityText(pl.name)+"|"+pl.numero;
      if(!out.has(key))out.set(key,{...pl,team,games:new Set(pl.games),ptsDelta:pl.ptsDelta||0});
      else{const o=out.get(key);
        for(const k of ["goals","shots","xg","xgShots","xgUnknown","perdas","perdasSemRemate","perdaBola","falhaTecnica","excl","exclusoes","desqualificacoes","seteGoals","seteShots","blocosFeitos","blocosSofridos","roubosFeitos","roubosSofridos","events","faltas","sete","minutesSec","savesAgainst","foraPoste"])o[k]=(o[k]||0)+(pl[k]||0);
        const mergeDims=(dst,src)=>{for(const [dk,dv] of Object.entries(src||{})){
          if(typeof dv==="number")dst[dk]=(dst[dk]||0)+dv;
          else if(dv&&typeof dv==="object"){dst[dk]=dst[dk]||{};mergeDims(dst[dk],dv);}}};
        ["zones","types","situations","systems","parts"].forEach(d=>mergeDims(o[d]=o[d]||{},pl[d]));
        o.ptsDelta=(o.ptsDelta||0)+(pl.ptsDelta||0);
        pl.games.forEach(x=>o.games.add(x));}
    }
  }
  return [...out.values()].map(pl=>{const minutes=(pl.minutesSec||0)/60;
    const rb=ratingBreakdown({delta:pl.ptsDelta||0,minutes,events:pl.events||0,games:pl.games.size});
    return {...pl,...rb,minutes,ptsAbsolute:rb.absolutePoints,pts:rb.pointsPerGame};});
}
function positionForPlayer(pl,team,escalao,season){
  const athlete=pl.cipa&&ctx.store.atletas?ctx.store.atletas[pl.cipa]:null;
  const fm=officialTeamMatch(team||pl.team,escalao,season);
  const fapAthlete=fm.team?HandballIdentity.matchAthleteIdentity(
    {cipa:pl.cipa,nome:pl.name||pl.nome,numero:pl.numero},fm.team.plantel||[]).match:null;
  return HandballIdentity.positionLabel(athlete,
    {posicaoFap:fapAthlete&&(fapAthlete.posicao||fapAthlete.posicaoFap)});
}
const fmtRel=(v,d=2)=>Number(v||0).toFixed(d).replace(".",",");
const fmtXgRel=(v,n)=>fmtRel(v)+" (n="+Number(n||0)+" rem.)";
const fmtMinutesRel=pl=>{const sec=Math.max(0,Math.round(Number(pl&&pl.minutes||0)*60));
  return sec?Math.floor(sec/60)+"'"+String(sec%60).padStart(2,"0"):"sem registo";};
function initialsRel(name){
  const p=String(name||"?").trim().split(/\s+/).filter(Boolean);
  return ((p[0]||"?")[0]+(p.length>1?p[p.length-1][0]:"")).toUpperCase();
}
function resolvedReportAthlete(pl,team,escalao,season){
  const fm=officialTeamMatch(team||pl.team,escalao,season);
  const fapAthlete=fm.team?HandballIdentity.matchAthleteIdentity(
    {cipa:pl.cipa,nome:pl.name||pl.nomeCurto||pl.nome,numero:pl.numero},fm.team.plantel||[]).match:null;
  const cipa=pl.cipa||fapAthlete&&fapAthlete.cipa||null;
  const athlete=cipa&&ctx.store.atletas?ctx.store.atletas[cipa]:null;
  return {cipa,athlete,fapAthlete,fapTeam:fm.team};
}
function reportAvatarHtml(pl,team,escalao,season){
  const name=pl.name||pl.nomeCurto||pl.nome||"Jogadora";
  const {cipa,athlete,fapAthlete}=resolvedReportAthlete(pl,team,escalao,season);
  const deleted=cipa&&(ctx.store.deletedAtletas||{})[cipa];
  const insc=(athlete&&athlete.inscricoes)||[];
  const youth=escalao?isYouthEscalao(escalao)
    : !(insc.length&&insc.some(i=>!isYouthEscalao(i.escalao)));
  const photosAllowed=!deleted&&(!youth?ctx.store.photosSenior!==false:ctx.store.photosYouth===true);
  const rawFoto=(athlete&&athlete.fotoUrl)||pl.fotoUrl||(fapAthlete&&fapAthlete.fotoUrl);
  if(youth&&ctx.store.photosYouth!==true)schedulePhotoCacheClear(rawFoto);
  const url=photosAllowed?safeImageUrl(rawFoto):null;
  if(url)prunePhotoCache().catch(()=>{});
  return `<span class="relAvatar" aria-label="${escHtml(name)}"><span class="relInitials">${escHtml(initialsRel(name))}</span>${url?`<img src="${escHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-img-fallback>`:""}<b class="relNumber">${escHtml(pl.numero??"—")}</b></span>`;
}
function reportLogoHtml(team,escalao,cls="relLogo"){
  const url=safeImageUrl(logoEquipaUrl(team,escalao));
  return `<span class="relLogoBox ${cls}"><span>${escHtml(initialsRel(team))}</span>${url?`<img src="${escHtml(url)}" alt="${escHtml(team)}" loading="lazy" referrerpolicy="no-referrer" data-img-fallback>`:""}</span>`;
}
function positionChipHtml(pl,team,escalao,season){
  const label=positionForPlayer(pl,team,escalao,season);
  const origin=label.includes("(FAP)")?"fap":
    label==="posição por definir"?"missing":"manual";
  return `<span class="relPosition relPosition-${origin}">${escHtml(label)}</span>`;
}
function reportSectionHtml(kicker,title,body,note=""){
  return `<section class="relSection"><div class="relSectionHead"><span>${escHtml(kicker)}</span><h3>${escHtml(title)}</h3>${note?`<p>${escHtml(note)}</p>`:""}</div>${body}</section>`;
}
function reportKpisHtml(items){
  return `<div class="relKpis">${items.map(([value,label,tone])=>
    `<div class="relKpi relTone-${tone||"blue"}"><b>${escHtml(value)}</b><span>${escHtml(label)}</span></div>`).join("")}</div>`;
}
function reportPlayerCardHtml(pl,team,escalao,season,metrics,rank){
  const name=pl.name||pl.nomeCurto||pl.nome||"Jogadora";
  const {cipa,athlete}=resolvedReportAthlete(pl,team,escalao,season);
  const clickable=cipa&&athlete&&!(ctx.store.deletedAtletas||{})[cipa];
  return `<article class="hm-card relPlayerCard ${clickable?" nomeClicavel":""}"${clickable?
    ` data-action="perfil-jogadora" data-cipa="${escHtml(cipa)}" data-team="${escHtml(team||pl.team||"")}" data-season="${escHtml(season||"")}" data-escalao="${escHtml(escalao||"")}" role="button" tabindex="0" title="Abrir perfil de ${escHtml(name)}"`:""}>${rank?`<span class="relRank">${escHtml(rank)}</span>`:""}
    ${reportAvatarHtml(pl,team,escalao,season)}
    <div class="relPlayerMain"><h4>${escHtml(name)}</h4>
    <div class="relPlayerMeta"><span>${escHtml(team||pl.team||"")}</span>${positionChipHtml(pl,team,escalao,season)}</div>
    <div class="relMetricChips">${metrics.map(([v,l])=>`<span><b>${escHtml(v)}</b> ${escHtml(l)}</span>`).join("")}</div></div></article>`;
}
function reportPlayersHtml(players,teamOf,escalao,season,metricsOf,ranked=false){
  if(!players.length)return '<p class="relEmpty">Sem jogadoras registadas nesta leitura.</p>';
  return `<div class="relPlayerGrid">${players.map((pl,i)=>
    reportPlayerCardHtml(pl,teamOf(pl),escalao,season,metricsOf(pl),ranked?i+1:0)).join("")}</div>`;
}
function reportHeaderHtml(kicker,title,subtitle,teamA,teamB,escalao,score=""){
  return `<header class="relHero"><div class="relHeroTeams">
    <div class="relHeroTeam">${reportLogoHtml(teamA,escalao)}<b>${escHtml(teamA?teamLabel(teamA,escalao):"")}</b></div>
    ${score?`<div class="relHeroScore">${escHtml(score)}</div>`:'<div class="relHeroVs">VS</div>'}
    ${teamB?`<div class="relHeroTeam">${reportLogoHtml(teamB,escalao)}<b>${escHtml(teamLabel(teamB,escalao))}</b></div>`:""}
    </div><div class="relHeroText"><span>${escHtml(kicker)}</span><h2 id="perfilTitulo">${escHtml(title)}</h2><p>${escHtml(subtitle)}</p></div></header>`;
}
function reportActionsHtml(){
  return `<p class="row noPrint relActions"><button class="hm-btn hm-btn-primary" data-action="print">Imprimir / guardar PDF</button>
    <button class="hm-btn" data-action="fechar-perfil">Fechar</button></p>`;
}
function reportTeamLabels(esc,games,season){
  const labels=[];
  const add=name=>{if(name&&!labels.some(x=>sameTeam(x,name)))labels.push(name);};
  games.filter(g=>g.escalao===esc&&(!season||g.season===season)).forEach(g=>{add(g.teamName);add(g.oppName);});
  (ctx.store.equipas||[]).filter(t=>t.escalao===esc).forEach(t=>add(t.name));
  const fapEsc=officialEscalaoData(esc,season);
  (fapEsc&&fapEsc.equipas||[]).forEach(t=>add(t.nome));
  return labels.sort((a,b)=>teamEnt(a,esc).clubName.localeCompare(teamEnt(b,esc).clubName,"pt")||a.localeCompare(b,"pt"));
}

const $ = (...args) => callModule("$", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const download = (...args) => callModule("download", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const ratingHtml = (...args) => callModule("ratingHtml", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const vsBarHtml = (...args) => callModule("vsBarHtml", ...args);
// handball_muse modulo 05-relatorios-fap.js - Relatorios, dados FAP vindos da Drive, scouting e foco de treino.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function relatorioTexto(tipo){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  if(tipo==="jogo"){
    const own=games.filter(g=>(!g.analiseVideo||g.analise?.propria));
    const g=own.find(x=>x.id===$("reportGame").value)||own[0]; if(!g)return "Sem jogos terminados.";
    const agg=aggregateEvents([g]);
    const fapLines=[];
    [g.teamName,g.oppName].forEach(team=>{
      const f=officialHistoryData(team,g.escalao,g.season);
      if(f){fapLines.push(`${team}${f.equipaOficial&&!sameTeam(f.equipaOficial,team)?" (= "+f.equipaOficial+" FAP)":""} — ${f.competicao||""}: ${f.classificacao||""}`);
        (f.jogos||[]).forEach(j=>fapLines.push(`- ${j.jornada||""} ${j.casa||""} x ${j.fora||""}: ${j.resultado||""}`));}
      else fapLines.push(`${team}: sem correspondência FAP única neste escalão/época (em revisão).`);
    });
    if(officialData().actualizado)fapLines.push("FAP actualizado: "+officialData().actualizado+".");
    const posLines=["","Posições:",
      ...Object.values(agg.players).sort((a,b)=>b.goals-a.goals)
        .map(pl=>`- ${pl.team} · ${pl.numero} ${pl.name}: ${positionForPlayer(pl,pl.team,g.escalao,g.season)}`)];
    const destinoLines=["","Destino na baliza:",
      ...HandballCourt.destinoTexto(destinoEventsForTeam([g],g.teamName),g.teamName),
      ...HandballCourt.destinoTexto(destinoEventsForTeam([g],g.oppName),g.oppName)];
    return HandballDecision.reportText(g,agg,fapLines)+"\n\n"+HandballPlusMinus.plusMinusText(g,{nowSec:3600,possessions:HandballPossessions.stats(g).possessions})+"\n\n"+HandballPossessions.recordedText(g)+posLines.join("\n")+destinoLines.join("\n");
  }
  if(tipo==="adversario"){
    const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(games);
    const gs=reportGamesFiltered(gamesForTeam(games,team,esc,season));
    const agg=aggregateEvents(gs,{allowAnaliseVideo:true});const t=mergedTeamAgg(agg,team);
    const lines=[`FICHA DE ADVERSARIO — ${teamLabel(team,esc)} (${teamEnt(team,esc).clubName} · escalão ${esc}${season?" · "+season:""}${reportStageScopeText()?" · "+reportStageScopeText():""})`,"","Dados obtidos (app):"];
    if(t)lines.push(`${t.games} jogo(s), ${t.wins}-${t.draws}-${t.losses}, ${t.goals} GM, ${t.conceded} GS, ${t.shots} remates, xG total ${fmtRel(t.xg)} (n=${t.xgShots} com xG), ${t.perdas+t.roubos} perdas sem remate, blocos ${t.blocosFeitos||0} feitos/${t.blocosSofridos||0} sofridos, roubos ${t.roubosFeitos||0} feitos/${t.roubosSofridos||0} sofridos, PACE simples/jogo ${t.games?(t.paceSimples/t.games).toFixed(1).replace(".",","):"-"}`);
    else lines.push("Sem jogos registados desta equipa nos dados obtidos.");
    lines.push("","Principais jogadoras:");
    playersForTeamGames(gs,team).sort((a,b)=>b.goals-a.goals)
      .forEach(pl=>lines.push(`- ${pl.numero} ${pl.name} · ${positionForPlayer(pl,team,esc,season)}: ${pl.goals} golos em ${pl.games.size} jogo(s), ${pl.shots} remates, xG total ${fmtRel(pl.xg)} (n=${pl.xgShots} com xG)`));
    lines.push("",HandballPossessions.recordedAggregateText(team,
      HandballPossessions.recordedAggregate(gs,g=>sameTeam(g.teamName,team)?"MinhaEquipa":"Adversário")));
    lines.push("","Destino na baliza:",
      ...HandballCourt.destinoTexto(destinoEventsForTeam(gs,team),team));
    lines.push("",HandballPlaybookTendencies.opponentTendenciesText(gs,team,
      {clipsByGame:clipsByGameForReports(gs)}));
    const f=officialHistoryData(team,esc,season);
    lines.push("","Dados FAP:");
    if(f){lines.push(`${f.equipaOficial} — ${f.competicao}: ${f.classificacao}`);
      (f.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,8)
        .forEach(pl=>lines.push(`- ${pl.numero} ${pl.nomeCurto||pl.nome} · ${positionForPlayer({cipa:pl.cipa,name:pl.nomeCurto||pl.nome,numero:pl.numero},f.equipaOficial,esc,season)}: ${pl.golosFAP!=null?pl.golosFAP+" golos FAP":"golos FAP por recolher"}`));
      (f.jogos||[]).forEach(j=>lines.push(`- ${j.jornada||""} ${j.casa} x ${j.fora}: ${j.resultado}`));
    }else lines.push("Sem correspondência FAP única neste escalão/época (em revisão).");
    return lines.join("\n");
  }
  const lines=["RESUMO DA SEMANA",""];
  const ownGames=games.filter(g=>(!g.analiseVideo||g.analise?.propria));
  const latest=ownGames[0]&&ownGames[0].date;
  const from=latest?new Date(new Date(latest+"T12:00:00").getTime()-6*86400000).toISOString().slice(0,10):"";
  [...new Map(ownGames.map(g=>[g.teamEntityId||teamEnt(g.teamName,g.escalao).teamEntityId,g])).values()]
  .forEach(seed=>{
    const esc=seed.escalao,teamId=seed.teamEntityId||teamEnt(seed.teamName,esc).teamEntityId;
    const gs=ownGames.filter(g=>(g.teamEntityId||teamEnt(g.teamName,g.escalao).teamEntityId)===teamId&&(!from||g.date>=from));
    lines.push((seed.teamEntityName||teamLabel(seed.teamName,esc))+" · escalão "+esc+" ("+(from||"—")+" a "+(latest||"—")+"): "+(gs.length?gs.length+" jogo(s) registado(s)":"sem jogo registado"));
    gs.forEach(g=>lines.push(`- ${g.date} ${g.teamEntityName||teamLabel(g.teamName,esc)} ${scoreOf(g).join("-")} ${g.oppTeamEntityName||teamLabel(g.oppName,esc)} (${g.events.length} eventos)`));
    if(gs.length)lines.push(HandballPossessions.recordedAggregateText(seed.teamName,
      HandballPossessions.recordedAggregate(gs,()=>"MinhaEquipa")));
  });
  return lines.join("\n");
}
function renderReportsTab(){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const seasons=[...new Set(games.map(g=>g.season).filter(Boolean))].sort();
  const curSeason=seasons[seasons.length-1]||"";
  const teamsForEsc=(esc,season)=>reportTeamLabels(esc,games,season||curSeason);
  const _sel=HandballGestao.myTeamsForSeason(ctx.store.gestao,
    HandballGestao.gestaoSeasonFor(ctx.store,new Date().toISOString().slice(0,10)));
  const _prim=_sel.find(t=>t.primary)||_sel[0]||null;
  const defaultEsc=_prim?_prim.escalao:(games[0]?.escalao||"Sénior Feminino");
  const teams=teamsForEsc(defaultEsc,curSeason);
  $("panel-relatorios").innerHTML=`<section class="hm-card hm-card-pad relHub"><div class="relHubHero">
    <span>Relatórios</span><h2>Relatórios</h2>
    <div class="heroStats"><div class="heroStat"><b>${games.filter(g=>(!g.analiseVideo||g.analise?.propria)).length}</b><span>jogos terminados</span></div><div class="heroStat"><b>${games.filter(g=>g.analiseVideo).length}</b><span>análises de vídeo</span></div>
    <div class="heroStat"><b>${teams.length}</b><span>equipas no recorte</span></div></div></div>
    <div class="hm-card relHubCard"><h3>Ficha de jogo</h3>    <div class="filters"><select id="reportGame">${games.filter(g=>(!g.analiseVideo||g.analise?.propria)).map(g=>`<option value="${escHtml(g.id)}">${escHtml(g.date)} · escalão ${escHtml(g.escalao)} · ${escHtml(HandballOrganization.competitionLabel(g))} · ${escHtml(g.teamEntityName||teamLabel(g.teamName,g.escalao))} ${scoreOf(g).join("–")} ${escHtml(g.oppTeamEntityName||teamLabel(g.oppName,g.escalao))}</option>`).join("")}</select>
    <button id="reportGameBtn" class="hm-btn hm-btn-primary">Gerar ficha de jogo</button><button class="hm-btn" id="reportGameVisualBtn">Visual com fotos e logos</button></div></div>
    <div class="hm-card relHubCard"><h3>Ficha de adversário e scouting</h3>    <div class="filters"><select id="reportSeason">${seasons.map(x=>`<option value="${escHtml(x)}" ${x===curSeason?"selected":""}>${escHtml(x)}</option>`).join("")}</select><select id="reportTeam">${teams.map((t,i)=>`<option value="${escHtml(t)}" ${i===Math.max(0,teams.findIndex(x=>!sameTeam(x,ctx.store.minhaEquipa||"")))?"selected":""}>${escHtml(teamLabel(t,defaultEsc))}</option>`).join("")}</select>
    <label>Escalão<select id="reportEscalaoBase">${["Sénior","Sub18","Sub16","Sub14","Sub12"].map(x=>`<option${x===escalaoBase(defaultEsc)?" selected":""}>${x}</option>`).join("")}</select></label>
    <label>Género<select id="reportGenero">${GENEROS.map(g=>`<option value="${g.key}"${g.key===(normalizeGenero("",defaultEsc)||"feminino")?" selected":""}>${g.label}</option>`).join("")}</select></label>
    <input id="reportEscalao" type="hidden" value="${escHtml(defaultEsc)}">
    <label>Competição<select id="reportCompetition"><option value="">Todas as competições</option></select></label>
    <label><span id="reportPhaseLabel">Fase/Zona · Eliminatória</span><select id="reportPhase" aria-label="Etapa da competição"><option value="">Todas as fases/zonas e eliminatórias</option></select></label>
    <button id="reportTeamBtn" class="hm-btn hm-btn-primary">Gerar ficha de adversário</button><button class="hm-btn" id="reportTeamVisualBtn">Visual com fotos e logos</button><button id="reportScoutBtn" class="hm-btn hm-btn-primary">Scouting pré-jogo</button></div></div>
    <div class="relHubGrid"><div class="hm-card relHubCard"><h3>Resumo da semana</h3>    <div class="filters"><button id="reportWeekBtn" class="hm-btn hm-btn-primary">Gerar resumo da semana</button><button class="hm-btn" id="reportWeekVisualBtn">Visual da semana</button></div></div>
    <div class="hm-card relHubCard"><h3>Foco da semana de treino</h3>    <button id="reportTrainBtn" class="hm-btn hm-btn-primary" style="width:100%;padding:14px">Gerar foco de treino do último jogo</button></div></div>
    <details class="detailBox"><summary>Resultado em texto</summary>
    <textarea id="reportOut" rows="16" readonly placeholder="O relatório aparece aqui, pronto a copiar ou descarregar."></textarea>
    <p class="row"><button class="hm-btn" id="reportCopyBtn">Copiar</button><button class="hm-btn" id="reportDownloadBtn">Descarregar .txt</button></p></details>
  </section>`;
  const refreshTeams=()=>{const esc=escalaoComGenero($("reportEscalaoBase").value,$("reportGenero").value);
    $("reportEscalao").value=esc;const cur=$("reportTeam").value;
    const list=teamsForEsc(esc,$("reportSeason").value);
    $("reportTeam").innerHTML=list.map(t=>`<option value="${escHtml(t)}" ${sameTeam(t,cur)?"selected":""}>${escHtml(teamLabel(t,esc))}</option>`).join("")||
      '<option value="">Sem equipas neste escalão/época</option>';
    if(!$("reportTeam").value&&list.length)$("reportTeam").value=list[Math.max(0,list.findIndex(x=>!sameTeam(x,ctx.store.minhaEquipa||"")))]||list[0];};
  const refreshReportStage=()=>{
    const esc=$("reportEscalao").value,season=$("reportSeason").value;
    const compEl=$("reportCompetition"),phaseEl=$("reportPhase");
    if(!compEl||!phaseEl)return;
    const rows=new Map();
    games.filter(g=>g.escalao===esc&&(!season||g.season===season))
      .forEach(g=>{const p=parsedGameStage(g);
        if(!rows.has(p.competitionId))rows.set(p.competitionId,
          {id:p.competitionId,kind:p.kind,
           label:p.name+(g.season?" · "+g.season:"")});});
    const curComp=compEl.value;
    compEl.innerHTML='<option value="">Todas as competições</option>'+
      [...rows.values()].sort((a,b)=>a.label.localeCompare(b.label,"pt"))
        .map(c=>`<option value="${escHtml(c.id)}"${c.id===curComp?" selected":""}>${escHtml(c.label)}</option>`).join("");
    if(compEl.value!==curComp)compEl.value="";
    const comp=[...rows.values()].find(c=>c.id===compEl.value);
    const stageLabel=comp?HandballOrganization.stageFieldLabel(comp.kind)
      :"Fase/Zona · Eliminatória";
    const stageAll=comp&&comp.kind==="taca"?"Todas as eliminatórias"
      :comp?"Todas as fases/zonas":"Todas as fases/zonas e eliminatórias";
    $("reportPhaseLabel").textContent=stageLabel;
    phaseEl.setAttribute("aria-label",stageLabel);
    const curPhase=phaseEl.value;
    let stages;
    if(comp&&comp.kind==="taca")
      stages=HandballOrganization.TACA_ELIMINATORIAS.map(r=>{
        const hit=games.map(g=>parsedGameStage(g)).find(p=>
          p.competitionId===comp.id&&p.phaseLabel===r.label);
        return {id:hit?hit.phaseId:"eliminatoria:"+r.label,label:r.label};});
    else{
      const map=new Map();
      games.filter(g=>g.escalao===esc&&(!season||g.season===season))
        .forEach(g=>{const p=parsedGameStage(g);
          if(compEl.value&&p.competitionId!==compEl.value)return;
          if(p.phaseLabel)map.set(p.phaseId,{id:p.phaseId,label:p.phaseLabel});});
      stages=[...map.values()].sort((a,b)=>
        HandballOrganization.compareStageLabels(a.label,b.label));
    }
    phaseEl.innerHTML=`<option value="">${stageAll}</option>`+
      stages.map(x=>`<option value="${escHtml(x.id)}"${x.id===curPhase?" selected":""}>${escHtml(x.label)}</option>`).join("");
    if(phaseEl.value!==curPhase)phaseEl.value="";
  };
  const refreshAll=()=>{refreshTeams();refreshReportStage();};
  $("reportCompetition").onchange=()=>{$("reportPhase").value="";refreshReportStage();};
  refreshReportStage();
  $("reportEscalaoBase").onchange=refreshAll;
  $("reportGenero").onchange=refreshAll;
  $("reportSeason").onchange=refreshAll;
  $("reportGame").onchange=()=>{const g=games.find(x=>x.id===$("reportGame").value);if(!g)return;
    if(g.season&&[...$("reportSeason").options].some(o=>o.value===g.season))$("reportSeason").value=g.season;
    $("reportEscalaoBase").value=escalaoBase(g.escalao);
    $("reportGenero").value=normalizeGenero(g.genero,g.escalao)||"feminino";
    $("reportEscalao").value=g.escalao;refreshAll();
    const opt=[...$("reportTeam").options].find(o=>sameTeam(o.value,g.oppName));
    if(opt)$("reportTeam").value=opt.value;};
  const show=tipo=>{$("reportOut").value=relatorioTexto(tipo);};
  $("reportGameBtn").onclick=()=>show("jogo");
  $("reportTeamBtn").onclick=()=>show("adversario");
  $("reportWeekBtn").onclick=()=>show("semana");
  $("reportWeekVisualBtn").onclick=()=>semanaVisual();
  $("reportTrainBtn").onclick=()=>treinoVisual($("reportEscalao").value,$("reportSeason").value);
  $("reportGameVisualBtn").onclick=()=>relatorioVisual("jogo");
  $("reportTeamVisualBtn").onclick=()=>relatorioVisual("adversario");
  $("reportScoutBtn").onclick=()=>scoutingVisual();
  $("reportCopyBtn").onclick=async()=>{try{if(!navigator.clipboard)throw new Error("sem clipboard");
      await navigator.clipboard.writeText($("reportOut").value);mostrarMensagem("Relatório copiado.");}
    catch(e){$("reportOut").select();mostrarMensagem("Não foi possível copiar automaticamente; o texto ficou seleccionado.");}};
  $("reportDownloadBtn").onclick=()=>download("relatorio_handball_muse.txt",$("reportOut").value,"text/plain");
}
function officialData(){return ctx.store.fap||{equipas:{},atletas:{},escaloes:{}};}
function logoEquipaUrl(nome,escalao,season){
  // Etapa 3: logo so do escalao pedido; sem escalao ou outro escalao, sem
  // logo. Com epoca pedida, so se for a da coleccao FAP recolhida.
  const key=officialEscalaoKey(escalao); if(!nome||!key)return null;
  const esc=(officialData().escaloes||{})[key]; if(!esc)return null;
  if(season&&officialCollectionSeason(officialData(),esc)!==season)return null;
  const t=HandballIdentity.matchTeamIdentity(nome,esc.equipas||[]).match;
  return t&&t.logoUrl?safeImageUrl(t.logoUrl)||null:null;
}
function logoMinhaEquipaHtml(escalao){
  const nome=ctx.store.minhaEquipa||"";
  const url=nome?logoEquipaUrl(nome,escalao):null;
  const safe=safeImageUrl(url); return safe?`<img class="perfilLogo" src="${escHtml(safe)}" alt="${escHtml(nome)}" referrerpolicy="no-referrer" data-img-fallback>`:"";
}
function officialGamesHtml(jogos,escalao){
  if(!(jogos||[]).length)return '<p class="relEmpty">Sem jogos FAP recolhidos.</p>';
  return `<div class="relGameList">${jogos.map(j=>`<div class="hm-card relGameCard">
    ${reportLogoHtml(j.casa,escalao,"relLogoSmall")}
    <div><b>${escHtml(teamLabel(j.casa,escalao))} x ${escHtml(teamLabel(j.fora,escalao))}</b><small>${escHtml(j.jornada||"")}${j.data?" · "+escHtml(j.data):""}</small></div>
    <b>${escHtml(j.resultado||((j.golosCasa??"")+"–"+(j.golosFora??"")))}</b></div>`).join("")}</div>`;
}
function officialEscalaoHtml(escalao,season){
  const key=officialEscalaoKey(escalao);
  const escRaw=key&&officialData().escaloes&&officialData().escaloes[key];
  const fapSeason=escRaw?officialCollectionSeason(officialData(),escRaw):"";
  const esc=escRaw&&(!season||fapSeason===season)?escRaw:null;
  if(!esc)return reportSectionHtml("Dados FAP · oficial",escalao,
    `<p class="relEmpty">Sem dados FAP recolhidos para ${escHtml(escalao)}${season?" · "+escHtml(season):""}.`+
    (fapSeason&&season&&fapSeason!==season?" A coleccao FAP guardada e de "+escHtml(fapSeason)+" e nao e apresentada como desta epoca.":"")+
    ` Não se usa FAP de outro escalão/época.</p>`);
  const clas=(esc.classificacao||[]).map(c=>`<div class="hm-card relGameCard">
    ${reportLogoHtml(c.equipa||c.nome,escalao,"relLogoSmall")}
    <div><b>${escHtml(c.posicao||"")}. ${escHtml(teamLabel(c.equipa||c.nome||"",escalao))}</b>
    <small>${escHtml(c.jogos??"—")} jogos · ${escHtml(c.golosMarcados??"—")}–${escHtml(c.golosSofridos??"—")} golos</small></div>
    <b>${c.pontos!=null?escHtml(c.pontos)+" pts":"—"}</b></div>`).join("");
  const teams=(esc.equipas||[]).map(t=>`<article class="hm-card relTeamCard">
    <div class="relTeamHead">${reportLogoHtml(t.nome,escalao,"relLogoSmall")}
      <div><h4>${escHtml(teamLabel(t.nome,escalao))}</h4><small>${escHtml(teamEnt(t.nome,escalao).clubName)} · escalão ${escHtml(escalao)} · ${(t.plantel||[]).length} atletas no plantel acumulado</small></div></div>
    ${reportPlayersHtml((t.plantel||[]).slice().sort((a,b)=>a.numero-b.numero),()=>t.nome,escalao,fapSeason,
      pl=>[[pl.golosFAP!=null?pl.golosFAP:"—","golos FAP"],[pl.jogosFAP!=null?pl.jogosFAP:"—","jogos FAP"]])}
    </article>`).join("");
  const divergencias=officialData().validacao&&officialData().validacao.divergenciasBoletimResultado;
  return `<div class="relSection relSectionFap"><div class="relSectionHead">
    <span>Dados FAP · oficial</span><h3>${escHtml(esc.competicao||escalao)}${fapSeason?" · "+escHtml(fapSeason):""}</h3>
    <p>Actualizado ${escHtml(officialData().actualizado||esc.actualizado||"—")}${divergencias&&divergencias.length?" · ⚠ "+divergencias.length+" divergência(s) interna(s) FPA":""}.</p></div>
    ${clas?`<h4>Classificação FAP</h4><div class="relGameList">${clas}</div>`:""}
    <h4>Equipas, fotos e posições</h4><div class="relTeamGrid">${teams}</div>
    <h4>Jogos e resultados FAP</h4>${officialGamesHtml((esc.jogos||[]).map(j=>({...j,resultado:j.resultado||((j.golosCasa??"")+"–"+(j.golosFora??""))})),escalao)}
    <p class="relSource">Fonte: portal FPA e boletins oficiais na Drive.</p></div>`;
}
function officialHistoricoHtml(team,escalao,season){
  const f=officialHistoryData(team,escalao,season);
  if(!f)return `<div class="relSection relSectionFap"><div class="relSectionHead">
    <span>Dados FAP · oficial</span><h3>${escHtml(teamLabel(team,escalao))}</h3>
    <p>⚠ Sem correspondência FAP única neste escalão/época (em revisão).</p></div></div>`;
  const plantel=(f.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)||a.numero-b.numero);
  return `<div class="relSection relSectionFap"><div class="relSectionHead">
    <span>Dados FAP · oficial</span><h3>${escHtml(teamLabel(f.equipaOficial,escalao))}</h3>
    <p>${escHtml(f.competicao||"")}${season?" · "+escHtml(season):""}${f.classificacao?" · "+escHtml(f.classificacao):""}${sameTeam(f.equipaOficial,team)&&f.equipaOficial!==team?" · correspondência por identidade com “"+escHtml(team)+"”":""}</p></div>
    ${reportKpisHtml([[plantel.length,"atletas plantel","amber"],[(f.jogos||[]).length,"jogos FAP","slate"],
      [plantel.reduce((n,pl)=>n+(pl.golosFAP||0),0),"golos plantel","green"]])}
    <h4>Plantel FAP completo, fotos e posições</h4>
    ${reportPlayersHtml(plantel,()=>f.equipaOficial,escalao,season,
      pl=>[[pl.golosFAP!=null?pl.golosFAP:"—","golos FAP"],[pl.jogosFAP!=null?pl.jogosFAP:"—","jogos FAP"]],true)}
    <h4>Histórico oficial</h4>${officialGamesHtml(f.jogos,escalao)}
    <p class="relSource">Fonte: ${escHtml(officialData().fonte||"portal FPA")}, actualizado ${escHtml(officialData().actualizado||"—")}.</p></div>`;
}
function treinoVisual(escalaoArg,seasonArg){
  const escSel=escalaoArg||"";
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!g.analiseVideo||g.analise?.propria)&&(!escSel||g.escalao===escSel)&&(!seasonArg||g.season===seasonArg)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const g=games[0]; if(!g)return mostrarMensagem("Sem jogos terminados neste escalão.");
  const agg=aggregateEvents([g]);
  const A=Object.values(agg.teams).find(t=>sameTeam(t.name,g.teamName))||{};
  const B=Object.values(agg.teams).find(t=>sameTeam(t.name,g.oppName))||{};
  const focus=[];
  if(((A.perdas||0)+(A.roubos||0))>((B.perdas||0)+(B.roubos||0)))focus.push(["Perdas de bola","Perdeste "+((A.perdas||0)+(A.roubos||0))+" contra "+((B.perdas||0)+(B.roubos||0))+". Treino: saída de pressão, passe sob contacto, decisão 2x1."]);
  if(A.shots&&A.goals/A.shots<0.55)focus.push(["Eficácia de remate","Eficácia "+Math.round(100*A.goals/A.shots)+"%. Treino: finalização 6m/ponta sob pressão, escolha de remate."]);
  if((A.xg||0)<(B.xg||0))focus.push(["Criação xG","xG total "+fmtXgRel(A.xg,A.xgShots)+" contra "+fmtXgRel(B.xg,B.xgShots)+". Treino: penetração, pivot, contra-ataque 1ª/2ª vaga."]);
  if((A.conceded||0)>25)focus.push(["Defesa","Sofreste "+A.conceded+". Treino: bloco central, ajuda ao pivot, transição defensiva."]);
  if(!focus.length)focus.push(["Manter nível","Último jogo controlado nos indicadores principais. Treino: ritmo, contra-ataque e finalização."]);
  const players=Object.values(agg.players).sort(compareRatingRows).slice(0,8);
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    ${reportHeaderHtml("Dados obtidos · app","Foco da semana de treino",
      g.date+" · "+g.escalao+" · último jogo registado",g.teamName,g.oppName,g.escalao,scoreOf(g).join(" – "))}
    ${reportSectionHtml("Confronto","Leitura do último jogo",
      vsBarHtml("Golos",A.goals||0,B.goals||0)+vsBarHtml("xG total",A.xg||0,B.xg||0)+
      vsBarHtml("Perdas/roubos sofridos",(A.perdas||0)+(A.roubos||0),(B.perdas||0)+(B.roubos||0)))}
    ${reportSectionHtml("Prioridades","Foco de treino",
      `<div class="relFocusGrid">${focus.map((f,i)=>`<article class="hm-card relFocusCard"><h4>${i+1}. ${escHtml(f[0])}</h4><p>${escHtml(f[1])}</p></article>`).join("")}</div>`)}
    ${reportSectionHtml("Jogadoras","Impacto no último jogo",
      reportPlayersHtml(players,pl=>pl.team,g.escalao,g.season,
        pl=>[[pl.goals,"golos"],[pl.shots,"remates"],[fmtXgRel(pl.xg,pl.xgShots),"xG total"],[fmtRel(pl.rating,1),"rating ajustado"],[fmtMinutesRel(pl),"minutos jogados"],[pl.deltaPer60==null?"—":fmtRel(pl.deltaPer60,1),"contribuição/60"],[pl.confidencePct+"%","confiança"]],true),
      "")}
    ${officialHistoricoHtml(g.teamName,g.escalao,g.season)}${officialHistoricoHtml(g.oppName,g.escalao,g.season)}
    ${reportActionsHtml()}</div>`;
  if(typeof ctx.abrirOverlayPerfil==="function")ctx.abrirOverlayPerfil();else{$("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;}
}
function scoutingVisual(){
  const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(ctx.store.games.filter(g=>g.finished&&!g.teste));
  const games=reportGamesFiltered(gamesForTeam(ctx.store.games.filter(g=>g.finished&&!g.teste),team,esc,season));
  const agg=aggregateEvents(games,{allowAnaliseVideo:true});const t=mergedTeamAgg(agg,team);
  const analises=games.filter(g=>g.analiseVideo).length;
  const threats=playersForTeamGames(games,team).sort((a,b)=>b.goals-a.goals).slice(0,5);
  const totalGoals=threats.reduce((n,pl)=>n+pl.goals,0);
  const fapTeam=officialTeamMatch(team,esc,season).team;
  const fapThreats=fapTeam?(fapTeam.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,5):[];
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    ${reportHeaderHtml("Scouting pré-jogo",teamLabel(team,esc),
      teamEnt(team,esc).clubName+" · escalão "+esc+(season?" · "+season:"")+" · "+games.length+" jogo(s) nos dados obtidos"+(analises?" (inclui "+analises+" análise(s) de vídeo)":"")+(fapTeam&&fapTeam.nome!==team?" · FAP: "+fapTeam.nome:""),
      team,ctx.store.minhaEquipa&&!sameTeam(ctx.store.minhaEquipa,team)?ctx.store.minhaEquipa:"",esc)}
    ${reportSectionHtml("Dados obtidos · app","Perfil registado",
      t?reportKpisHtml([[t.games,"jogos","blue"],[fmtRel(t.goals/t.games,1),"golos/jogo","green"],
        [fmtRel(t.conceded/t.games,1),"sofridos/jogo","red"],[(t.shots?Math.round(100*t.goals/t.shots):0)+"%","eficácia","purple"],
        [fmtRel(t.paceSimples/t.games,1),"PACE simples","amber"],[fmtXgRel(t.xg,t.xgShots),"xG total","slate"]]):
        '<p class="relEmpty">Sem jogos registados contra esta equipa nos dados obtidos.</p>')}
    ${reportSectionHtml("Dados obtidos · app","Principais ameaças",
      reportPlayersHtml(threats,()=>team,esc,season,
        pl=>[[pl.goals,"golos"],[pl.shots,"remates"],[fmtXgRel(pl.xg,pl.xgShots),"xG total"],[fmtRel(pl.rating,1),"rating ajustado"],[fmtMinutesRel(pl),"minutos jogados"],[pl.deltaPer60==null?"—":fmtRel(pl.deltaPer60,1),"contribuição/60"],[pl.confidencePct+"%","confiança"],[pl.perdas,"perdas"],[(pl.roubosFeitos||0)+"/"+(pl.roubosSofridos||0),"roubos F/S"],[(pl.blocosFeitos||0)+"/"+(pl.blocosSofridos||0),"blocos F/S"],[pl.games.size,"jogos"]],true),
      t&&t.goals?"Top 5 = "+Math.round(100*totalGoals/t.goals)+"% dos golos registados da equipa.":"")}
    ${reportSectionHtml("Dados obtidos · app","Cartões de análise",
      kickCardsHtml("rel-scout",games,team,"Adversárias (soma)",t||{},
        sumAggTeams(agg,x=>!sameTeam(x.name,team)))+'<div id="scoutGoalConsult"></div>')}
    ${reportSectionHtml("Dados obtidos · app","Tendências da adversária e playlists",
      HandballPlaybookTendencies.opponentTendenciesHtml(games,team,
        {clipsByGame:clipsByGameForReports(games)}),
      "")}
    ${reportSectionHtml("Dados FAP · oficial","Ameaças oficiais",
      reportPlayersHtml(fapThreats,()=>fapTeam?fapTeam.nome:team,esc,season,
        pl=>[[pl.golosFAP!=null?pl.golosFAP:"—","golos FAP"],[pl.jogosFAP!=null?pl.jogosFAP:"—","jogos FAP"]],true))}
    ${officialHistoricoHtml(team,esc,season)}
    ${reportActionsHtml()}</div>`;
  if(typeof ctx.abrirOverlayPerfil==="function")ctx.abrirOverlayPerfil();else{$("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;}
  HandballAnalysisCards.bindAnalysisCards($("perfilOverlay"),()=>scoutingVisual());
  bindReportGoalConsult("scoutGoalConsult",destinoEventsForTeam(games,team),
    "Destino na baliza — scouting "+team);
}
function semanaVisual(){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!g.analiseVideo||g.analise?.propria)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const latest=games[0]&&games[0].date;
  const from=latest?new Date(new Date(latest+"T12:00:00").getTime()-6*86400000).toISOString().slice(0,10):"";
  const escaloes=[...new Set(games.map(g=>g.escalao))];
  const sections=escaloes.map(esc=>{
    const gs=games.filter(g=>g.escalao===esc&&(!from||g.date>=from));
    const agg=aggregateEvents(gs);const players=Object.values(agg.players).sort((a,b)=>b.goals-a.goals).slice(0,6);
    return reportSectionHtml("Dados obtidos · app",esc,
      (gs.length?`<div class="relGameList">${gs.map(g=>`<div class="hm-card relGameCard">
        ${reportLogoHtml(g.teamName,esc,"relLogoSmall")}
        <div><b>${escHtml(g.teamName)} x ${escHtml(g.oppName)}</b>
        <small>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${g.events.length} eventos</small></div>
        <b>${scoreOf(g).join(" – ")}</b></div>`).join("")}</div>`:
        '<p class="relEmpty">Sem jogo registado nesta janela.</p>')+
      (players.length?`<h4>Jogadoras em destaque</h4>`+reportPlayersHtml(players,pl=>pl.team,esc,gs[0]&&gs[0].season,
        pl=>[[pl.goals,"golos"],[pl.shots,"remates"],[fmtXgRel(pl.xg,pl.xgShots),"xG total"]],true):""),
      (from||"—")+" a "+(latest||"—"));
  }).join("");
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    ${reportHeaderHtml("Resumo visual","Semana de competição",
      (from||"—")+" a "+(latest||"—"),
      ctx.store.minhaEquipa||"A minha equipa","",escaloes[0]||"Sénior Feminino")}
    ${sections||'<p class="relEmpty">Sem jogos terminados.</p>'}
    ${reportActionsHtml()}</div>`;
  if(typeof ctx.abrirOverlayPerfil==="function")ctx.abrirOverlayPerfil();else{$("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;}
}
function teamReportCardHtml(t,alt){
  if(!t)return "";
  return `<article class="hm-card relTeamCard ${alt?" alt":""}">
    <div class="relTeamHead">${reportLogoHtml(t.name,t.escalao||"","relLogoSmall")}
    <div><h4>${escHtml(t.name)}</h4><small>${t.goals} golos · ${t.shots} remates</small></div></div>
    <div class="relMiniKpis">
      <div><b>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</b><span>eficácia</span></div>
      <div><b>${fmtRel(t.xg)}</b><span>xG total n=${t.xgShots}</span></div>
      <div><b>${t.perdas+t.roubos}</b><span>perdas sem remate</span></div>
      <div><b>${t.blocosFeitos||0}/${t.blocosSofridos||0}</b><span>blocos feitos/sofridos</span></div>
      <div><b>${t.roubosFeitos||0}/${t.roubosSofridos||0}</b><span>roubos feitos/sofridos</span></div>
      <div><b>${t.seteGoals}/${t.seteShots}</b><span>7m</span></div>
      <div><b>${t.advertencias||0}</b><span>advertências</span></div>
      <div><b>${t.excl}</b><span>exclusões/desqualificações</span></div>
      <div><b>${t.paceSimples}/${t.paceCompleto}</b><span>PACE s./c.</span></div>
      <div><b>${t.possessions?t.possessions.posses:0}</b><span>posses ligadas</span></div>
      <div><b>${t.shotsAgainst||0}</b><span>remates sofridos</span></div>
      <div><b>${fmtRel(t.xgAgainst||0)}</b><span>xG sofrido n=${t.xgShotsAgainst||0} com xG</span></div>
      <div><b>${t.saves||0}/${(t.saves||0)+(t.conceded||0)}</b><span>defesas GR/enquadrados</span></div>
    </div></article>`;
}
function relatorioVisual(tipo){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&
    (tipo!=="jogo"||(!g.analiseVideo||g.analise?.propria))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  let header="",body="",fap="",relGame=null;
  const relEsc=tipo==="jogo"?(games.find(x=>x.id===$("reportGame").value)?.escalao||games[0]?.escalao||""):$("reportEscalao").value;
  if(tipo==="jogo"){
    const g=games.find(x=>x.id===$("reportGame").value)||games[0]; relGame=g; if(!g)return mostrarMensagem("Sem jogos terminados.");
    const agg=aggregateEvents([g]);const ts=Object.values(agg.teams).map(t=>({...t,escalao:g.escalao}));
    const A=ts.find(t=>sameTeam(t.name,g.teamName))||ts[0]||{},B=ts.find(t=>sameTeam(t.name,g.oppName))||ts[1]||{};
    header=reportHeaderHtml("Ficha de jogo",(g.teamEntityName||teamLabel(g.teamName,g.escalao))+" x "+(g.oppTeamEntityName||teamLabel(g.oppName,g.escalao)),
      g.date+" · "+(g.countryName||"Portugal")+" · "+(g.season||"")+" · "+
      (g.jornada||"")+" · "+g.escalao+" · "+(g.competitionName||g.competition||"")+
      (g.phaseLabel?" · "+HandballOrganization.stageFieldLabel(g.competitionKind)+": "+g.phaseLabel:""),
      g.teamName,g.oppName,g.escalao,scoreOf(g).join(" – "));
    const byTeam=[g.teamName,g.oppName].map(team=>reportSectionHtml("Dados obtidos · app","Jogadoras · "+teamLabel(team,g.escalao),
      reportPlayersHtml(Object.values(agg.players).filter(pl=>sameTeam(pl.team,team)).sort(compareRatingRows),
        ()=>team,g.escalao,g.season,
        pl=>[[pl.goals,"golos"],[pl.shots,"remates"],[fmtXgRel(pl.xg,pl.xgShots),"xG total"],
              [pl.perdas,"perdas sem remate"],[(pl.blocosFeitos||0)+"/"+(pl.blocosSofridos||0),"blocos F/S"],[(pl.roubosFeitos||0)+"/"+(pl.roubosSofridos||0),"roubos F/S"],[fmtRel(pl.rating,1),"rating ajustado"],[fmtMinutesRel(pl),"minutos jogados"],[pl.deltaPer60==null?"—":fmtRel(pl.deltaPer60,1),"contribuição/60"],[pl.confidencePct+"%","confiança"]],true),
      "Foto FPA quando existe e está autorizada; posição manual manda; FAP só preenche vazio quando existe.")).join("");
    body=reportSectionHtml("Dados obtidos · app","Cartões de análise",
      kickCardsHtml("rel-jogo",[g],g.teamName,g.oppName,A,B)+
      `<div class="relTeamGrid">${teamReportCardHtml(A,false)}${teamReportCardHtml(B,true)}</div>`)+
      possessionHtml(g)+reportSectionHtml("Dados obtidos · app","Plus / Minus",`<pre style="white-space:pre-wrap">${escHtml(HandballPlusMinus.plusMinusText(g,{nowSec:3600,possessions:HandballPossessions.stats(g).possessions}))}</pre>`)+byTeam;
    fap=officialHistoricoHtml(g.teamName,g.escalao,g.season)+officialHistoricoHtml(g.oppName,g.escalao,g.season);
  }else{
    const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(games);
    const gs=reportGamesFiltered(gamesForTeam(games,team,esc,season));
    const agg=aggregateEvents(gs,{allowAnaliseVideo:true});const t=mergedTeamAgg(agg,team);
    header=reportHeaderHtml("Ficha de adversário",team,
      esc+(season?" · "+season:"")+" · "+gs.length+" jogo(s) registado(s)"+
      (reportStageScopeText()?" · "+reportStageScopeText():""),
      team,ctx.store.minhaEquipa&&!sameTeam(ctx.store.minhaEquipa,team)?ctx.store.minhaEquipa:"",esc);
    body=reportSectionHtml("Dados obtidos · app","Perfil registado",
      t?reportKpisHtml([[t.games,"jogos","blue"],[t.wins+"-"+t.draws+"-"+t.losses,"V-E-D","slate"],
        [fmtRel(t.goals/t.games,1),"golos/jogo","green"],[fmtRel(t.conceded/t.games,1),"sofridos/jogo","red"],
        [fmtXgRel(t.xg,t.xgShots),"xG total","purple"],[fmtRel(t.paceSimples/t.games,1),"PACE simples","amber"]]):
        '<p class="relEmpty">Sem jogos registados desta equipa nos dados obtidos.</p>')+
      reportSectionHtml("Dados obtidos · app","Cartões de análise",
        kickCardsHtml("rel-adv",gs,team,"Adversárias (soma)",t||{},
          sumAggTeams(agg,x=>!sameTeam(x.name,team))))+
      reportSectionHtml("Dados obtidos · app","Jogadoras registadas",
        reportPlayersHtml(playersForTeamGames(gs,team).sort((a,b)=>b.goals-a.goals),()=>team,esc,season,
          pl=>[[pl.goals,"golos"],[pl.games.size,"jogos"],[pl.shots,"remates"],[fmtXgRel(pl.xg,pl.xgShots),"xG total"],[fmtRel(pl.rating,1),"rating ajustado"],[fmtMinutesRel(pl),"minutos jogados"],[pl.deltaPer60==null?"—":fmtRel(pl.deltaPer60,1),"contribuição/60"],[pl.confidencePct+"%","confiança"],[pl.perdas,"perdas"],[(pl.roubosFeitos||0)+"/"+(pl.roubosSofridos||0),"roubos F/S"],[(pl.blocosFeitos||0)+"/"+(pl.blocosSofridos||0),"blocos F/S"]],true),
        "");
    fap=officialHistoricoHtml(team,esc,season);
  }
  body+=reportSectionHtml("Dados obtidos · app","Destino na baliza",
    '<div id="reportGoalConsult"></div>',
    "");
  $("perfilOverlay").innerHTML=`<div class="relVisual">${header}${body}${fap}
    <p class="relSource">${new Date().toLocaleString("pt-PT")}</p>
    ${reportActionsHtml()}</div>`;
  if(typeof ctx.abrirOverlayPerfil==="function")ctx.abrirOverlayPerfil();else{$("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;}
  HandballAnalysisCards.bindAnalysisCards($("perfilOverlay"),()=>relatorioVisual(tipo));
  if(tipo==="jogo"&&relGame)bindReportGoalConsult("reportGoalConsult",
    [...destinoEventsForTeam([relGame],relGame.teamName),
     ...destinoEventsForTeam([relGame],relGame.oppName)],
    "Destino na baliza — ficha de jogo");
  else{const team=$("reportTeam").value,esc=$("reportEscalao").value,
      season=reportSeasonValue(games);
    bindReportGoalConsult("reportGoalConsult",
      destinoEventsForTeam(reportGamesFiltered(gamesForTeam(games,team,esc,season)),team),
      "Destino na baliza — "+team);}
}
export const api = registerModule("05-relatorios-fap.mjs", { relatorioTexto, renderReportsTab, officialData, logoEquipaUrl, logoMinhaEquipaHtml, officialEscalaoHtml, officialHistoricoHtml, treinoVisual, scoutingVisual, semanaVisual, relatorioVisual });
export { relatorioTexto, renderReportsTab, officialData, logoEquipaUrl, logoMinhaEquipaHtml, officialEscalaoHtml, officialHistoricoHtml, treinoVisual, scoutingVisual, semanaVisual, relatorioVisual };
