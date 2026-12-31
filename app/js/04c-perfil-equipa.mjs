// handball_muse dominio equipas: 04c-perfil-equipa.mjs (etapa 4, extraido de 04-jogos-equipas-perfis.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.160.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, RATING_FORMULA_PT, officialCollectionSeason, officialEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf, isAnnulledEvent, isLossEventForTeam, SAMPLE_RULES, compareRatingRows, compareGoalkeeperRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.160.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.160.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.160.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.160.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.160.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.160.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.160.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.160.0";
const possessionHtml = HandballPossessions.html;
const $ = (...args) => callModule("$", ...args);
const abrirRelatorios = (...args) => callModule("abrirRelatorios", ...args);
const fecharPerfil = (...args) => callModule("fecharPerfil", ...args);
const activeExclusions = (...args) => callModule("activeExclusions", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const bindVideoSection = (...args) => callModule("bindVideoSection", ...args);
const fase4MapasHtml = () => ctx.fase4MapasHtml ? ctx.fase4MapasHtml() : "";
const bindFase4 = g => { if(ctx.bindFase4) ctx.bindFase4(g); };
const classifyGame = (...args) => callModule("classifyGame", ...args);
const officialData = (...args) => callModule("officialData", ...args);
const officialHistoricoHtml = (...args) => callModule("officialHistoricoHtml", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const logoEquipaUrl = (...args) => callModule("logoEquipaUrl", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const save = (...args) => callModule("save", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const trainingHistoryHtml = (...args) => callModule("trainingHistoryHtml", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const deleteAthleteWithTombstone = (...args) => callModule("deleteAthleteWithTombstone", ...args);
const videoLinkHtml = (...args) => callModule("videoLinkHtml", ...args);
const videoSectionHtml = (...args) => callModule("videoSectionHtml", ...args);
const sessionSectionHtml = (...args) => callModule("sessionSectionHtml", ...args);
const plusMinusHtml = (...args) => callModule("plusMinusHtml", ...args);
const reconciliationHtml = (...args) => callModule("reconciliationHtml", ...args);
const bindReconciliation = (...args) => callModule("bindReconciliation", ...args);
const defensiveReviewHtml = (...args) => callModule("defensiveReviewHtml", ...args);
const bindDefensiveReview = (...args) => callModule("bindDefensiveReview", ...args);
// handball_muse modulo 04-jogos-equipas-perfis.js - Lista de jogos, perfis de atleta/equipa e pagina do jogo.
import { fotoHtml, nomeCurto } from "./04a-jogos.mjs?v=v8.160.0";
import { abrirOverlayPerfil } from "./04b-perfil-atleta.mjs?v=v8.160.0";
// __HM_BODY__
// --- Atalhos Gestão desta equipa: agenda/sessões/disponibilidade/
// operação filtrados por equipa+escalão (época quando registada).
function gestaoTeamHtml(teamName,season,escalao,teamEnt,teamEntityName){
  const today=(()=>{const d=new Date();
    d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
    return d.toISOString().slice(0,10);})();
  const book=HandballGestao.normalizeGestao(ctx.store.gestao);
  const sameTeam=r=>r.escalao===escalao&&
    ((r.teamEntityId&&teamEnt.teamEntityId&&r.teamEntityId===teamEnt.teamEntityId)||
     HandballIdentity.sameTeamIdentity(r.teamName||"",teamName)||
     HandballIdentity.sameTeamIdentity(r.teamEntityName||"",teamEntityName))&&
    (!season||!r.season||r.season===season);
  const occ=HandballGestao.gestaoOccurrences(ctx.store,today,
    HandballGestao.gestaoAddDays(today,60),{includeFap:true})
    .filter(o=>sameTeam(o)&&o.status!=="cancelado");
  const naoResponderam=occ.reduce((n,o)=>n+(o.counts?.intencao?.["nao-respondeu"]||0),0);
  const convocadas=occ.reduce((n,o)=>n+(o.counts?.convocadas||0),0);
  const sessions=book.sessions.filter(r=>sameTeam(r)&&!r.archived);
  const availability=book.availability.filter(r=>sameTeam(r)&&!r.archived&&
    r.status!=="fechado"&&r.status!=="disponivel");
  const operation=book.operation.filter(r=>sameTeam(r)&&!r.archived&&
    r.status!=="fechado"&&r.status!=="devolvido");
  const btn=(tab,label,detail)=>`<button type="button" class="hm-btn"
    data-gestao-open-tab="${tab}" data-gestao-open-team="${escHtml(teamName)}"
    data-gestao-open-escalao="${escHtml(escalao)}"
    data-gestao-open-season="${escHtml(season||"")}"
    data-gestao-open-team-entity="${escHtml(teamEnt.teamEntityId||"")}">
    <b>${label}</b><small>${escHtml(detail)}</small></button>`;
  return `<section class="teamCollectiveSection tcVisualSection teamGestao" data-team-gestao>
    <div class="tcSectionHead"><div><span class="tcEyebrow">Gestão · ${escHtml(escalao)}</span>
    <h3>Gestão desta equipa</h3></div>
    <span class="tcSectionTotal"><b>${occ.length}</b><small>eventos próximos</small></span></div>
    <div class="row gestaoTeamShortcuts">
      ${btn("agenda","Agenda",occ.length+" evento(s) em 60 dias · não responderam "+naoResponderam+"/"+convocadas)}
      ${btn("sessoes","Sessões",sessions.length+" sessão(ões) registada(s)")}
      ${btn("disponibilidade","Disponibilidade",availability.length+" limitação(ões) activa(s)")}
      ${btn("operacao","Operação",operation.length+" documento(s)/tarefa(s) em aberto")}
    </div>
    <p class="hint">Atalhos abrem a Gestão já filtrada para ${escHtml(teamEntityName)} · escalão ${escHtml(escalao)}${season?" · "+escHtml(season):""}; sénior e Sub18 nunca se misturam.</p>
  </section>`;
}
export function abrirPerfilEquipa(teamName,season,escalao,competition){
  const same=(a,b)=>HandballIdentity.sameTeamIdentity(a,b);
  const teamEnt=HandballOrganization.teamEntityFor(teamName,escalao);
  const orgTeam=(ctx.store.organizacao&&ctx.store.organizacao.teams||[])
    .find(t=>t.id===teamEnt.teamEntityId)||null;
  const clubName=(orgTeam&&orgTeam.clubName)||teamEnt.clubName;
  const teamEntityName=(orgTeam&&orgTeam.name)||teamEnt.teamEntityName;
  const membershipCount=(ctx.store.organizacao&&ctx.store.organizacao.memberships||[])
    .filter(m=>m.teamEntityId===teamEnt.teamEntityId&&(!season||m.season===season)).length;
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!season||g.season===season)&&
    g.escalao===escalao&&(!competition||g.competition===competition)&&
    (same(g.teamName,teamName)||same(g.oppName,teamName)))
    .sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const sideOf=g=>same(g.teamName,teamName)?"MinhaEquipa":"Adversário";
  const otherOf=g=>sideOf(g)==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  const agg=aggregateEvents(games);
  const tHits=Object.values(agg.teams).filter(x=>same(x.name,teamName));
  const t=tHits.length?JSON.parse(JSON.stringify({...tHits[0],name:teamName})):null;
  if(t){
    const merge=(dst,src)=>{for(const [k,v] of Object.entries(src||{})){
      if(typeof v==="number")dst[k]=(dst[k]||0)+v;
      else if(v&&typeof v==="object"&&!Array.isArray(v)){dst[k]=dst[k]||{};merge(dst[k],v);}}};
    for(const x of tHits.slice(1))merge(t,x);
    t.name=teamName;t.perdasSemRemate=(t.perdas||0)+(t.roubos||0);
  }
  if(t){t.xgPerShot=t.xgShots?t.xg/t.xgShots:null;t.xgAgainstPerShot=t.xgShotsAgainst?t.xgAgainst/t.xgShotsAgainst:null;}
  const own=[],opp=[];
  games.forEach(g=>(g.events||[]).forEach(e=>{
    if(isAnnulledEvent(e))return;
    if(e.equipa===sideOf(g))own.push({...e,_game:g});
    else if(e.equipa===otherOf(g))opp.push({...e,_game:g});
    const pair=pairInfo(e);
    if(pair&&e.equipa!==sideOf(g)&&pair.victim.equipa===sideOf(g))own.push({...e,_game:g,_pairVictim:true,_pairKind:pair.kind});
    if(pair&&e.equipa!==otherOf(g)&&pair.victim.equipa===otherOf(g))opp.push({...e,_game:g,_pairVictim:true,_pairKind:pair.kind});
  }));
  const losses=["Perda Bola","Falha Técnica","Roubo Sofrido"];
  const count=(evs,pred)=>evs.filter(pred).length;
  const pct=(a,b)=>b?Math.round(100*a/b)+"%":"—";
  const avg=(v,d=1)=>t&&t.games?fmtPt(v/t.games,d):"—";
  const poss={posses:0,golos:0,xg:0,remates:0,rematesComXg:0,perdas:0,terminais:0,semTempo:0,
    paceSimples:0,paceCompleto:0,duracao:0,possesComTempo:0,desfechos:{}};
  games.forEach(g=>{
    const st=HandballPossessions.stats(g)[sideOf(g)];
    ["posses","golos","xg","remates","rematesComXg","perdas","paceSimples","paceCompleto"].forEach(k=>poss[k]+=st[k]||0);
    poss.terminais+=st.possesTerminais||0;poss.semTempo+=st.possesSemTempo||0;
    poss.possesComTempo+=st.possesComTempo||0;poss.duracao+=st.duracao||0;
    Object.entries(st.desfechos||{}).forEach(([k,v])=>poss.desfechos[k]=(poss.desfechos[k]||0)+v);
  });
  const ownShots=t?t.shots:0,oppShots=count(opp,e=>SHOT_RESULTS.includes(e.resultado));
  const oppXg=opp.reduce((n,e)=>n+(xgOf(e)||0),0);const oppXgShots=opp.filter(e=>SHOT_RESULTS.includes(e.resultado)&&xgOf(e)!=null).length;
  const totals=t?[
    ["Jogos",t.games,avg(t.games,2),"jogos terminados registados"],
    ["Vitórias-Empates-Derrotas",`${t.wins}-${t.draws}-${t.losses}`,"—",`${t.games} jogos`],
    ["Golos marcados",t.goals,avg(t.goals),`${t.shots} remates`],
    ["Golos sofridos",t.conceded,avg(t.conceded),`${oppShots} remates sofridos`],
    ["Diferença de golos",t.goals-t.conceded,avg(t.goals-t.conceded),`${t.games} jogos`],
    ["Remates",t.shots,avg(t.shots),`${t.games} jogos`],
    ["Eficácia",pct(t.goals,t.shots),"—",`${t.goals}/${t.shots}`],
    ["xG total",`${fmtPt(t.xg)} (n=${t.xgShots})`,avg(t.xg,2),`${t.shots} remates · n=${t.xgShots} com xG`],
    ["xG/remate",fmtPt(t.xgPerShot),"—",`${fmtPt(t.xg)} / ${t.xgShots}`],
    ["xG sofrido",`${fmtPt(oppXg)} (n=${oppXgShots} com xG)`,avg(oppXg,2),`${oppShots} remates sofridos`],
    ["Perdas sem remate",t.perdas+t.roubos,avg(t.perdas+t.roubos),"Perda Bola + Falha Técnica + Roubo Sofrido"],
    ["Roubos sofridos",t.roubos,avg(t.roubos),`${t.perdas+t.roubos} perdas`],
    ["Faltas sofridas",t.faltas,avg(t.faltas),`${own.length} eventos da equipa`],
    ["7m ganhos",t.seteWon,avg(t.seteWon),`${t.seteShots} remates de 7m`],
    ["7m marcados/remates",`${t.seteGoals}/${t.seteShots}`,pct(t.seteGoals,t.seteShots),`${t.seteShots} remates`],
    ["Exclusões/desqualificações",t.excl,avg(t.excl),`${count(own,e=>e.resultado==="Exclusão 2'")} exclusões + ${count(own,e=>e.resultado==="Desqualificação")} desqualificações`],
    ["Blocos feitos",t.blocosFeitos||0,avg(t.blocosFeitos||0),`${t.blocosSofridos||0} sofridos`],
    ["Blocos sofridos",t.blocosSofridos||0,avg(t.blocosSofridos||0),`${t.blocosFeitos||0} feitos`],
    ["Roubos feitos",t.roubosFeitos||0,avg(t.roubosFeitos||0),`${t.roubosSofridos||0} sofridos`],
    ["Roubos sofridos (par)",t.roubosSofridos||0,avg(t.roubosSofridos||0),`${t.roubosFeitos||0} feitos`],
    ["Posses ligadas",poss.posses,avg(poss.posses),"ataques derivados dos eventos"],
    ["PACE simples",poss.paceSimples,avg(poss.paceSimples),"remates + perdas sem remate + blocos sofridos"],
    ["PACE completo",poss.paceCompleto,avg(poss.paceCompleto),"registos excepto Time-out/exclusão/desqualificação"],
    ["Minutos-atleta registados",Math.round((t.playerMinutesSec||0)/60),avg((t.playerMinutesSec||0)/60,0),"soma dos minutos em campo das atletas"],
    ["Cobertura de registo",`${t.coverage?Math.round(100*t.coverage.withPlayer/Math.max(1,t.coverage.events)):0}% jogadora`,`${t.coverage?t.coverage.withSituation:0}/${t.coverage?t.coverage.events:0} situação`,`${t.coverage?t.coverage.withTime:0}/${t.coverage?t.coverage.events:0} com tempo · xG ${t.coverage?t.coverage.shotsWithXg:0}/${t.coverage?t.coverage.shots:0} remates`]
  ]:[];
  // Plantel unico: inscricoes app + FAP da mesma epoca/escalao, sem duplicar.
  const rosterMap=new Map();
  const addRoster=(numero,athlete,fotoUrl,origin,posicaoFap)=>{
    if(!athlete)return;
    const cipa=athlete.cipa||"";
    let hit=cipa?rosterMap.get("cipa:"+cipa):null;
    if(!hit)hit=[...rosterMap.values()].find(i=>Number(i.numero)===Number(numero)&&
      HandballIdentity.athleteNameKey(i.a.nomeCurto)===HandballIdentity.athleteNameKey(athlete.nomeCurto||athlete.nome));
    if(!hit){hit={numero,a:athlete,fotoUrl:fotoUrl||athlete.fotoUrl||"",posicaoFap:posicaoFap||"",origens:new Set()};
      rosterMap.set(cipa?"cipa:"+cipa:"n:"+numero+"|"+HandballIdentity.athleteNameKey(athlete.nomeCurto||athlete.nome),hit);}
    if((hit.numero==null||hit.numero==="")&&numero!=null)hit.numero=numero;
    if(!hit.fotoUrl&&(fotoUrl||athlete.fotoUrl))hit.fotoUrl=fotoUrl||athlete.fotoUrl;
    if(!hit.posicaoFap&&posicaoFap)hit.posicaoFap=posicaoFap;
    if(origin)hit.origens.add(origin);
  };
  const removedLinks=new Set(Object.values(ctx.store.organizacao?.deleted?.memberships||{})
    .flatMap(t=>(t.keys||[]).filter(k=>String(k).startsWith("membership|"))
      .map(k=>String(k).split("|"))
      .filter(parts=>parts[2]===teamEnt.teamEntityId&&(!season||parts[3]===season))
      .map(parts=>parts[1])));
  const teamMemberships=(ctx.store.organizacao?.memberships||[])
    .filter(m=>m.teamEntityId===teamEnt.teamEntityId&&(!season||m.season===season));
  teamMemberships.forEach(m=>{
    const a=ctx.store.atletas[m.cipa]||{cipa:m.cipa,nomeCurto:m.nome,posicao:""};
    const manualPos=m.sources?.includes("manual")?m.posicao:"";
    addRoster(m.numero,{...a,posicao:manualPos||a.posicao||""},a.fotoUrl,"plantel",m.posicao||"");
    const hit=rosterMap.get("cipa:"+m.cipa);
    if(hit){hit.numero=m.numero;if(m.posicao&&!manualPos)hit.posicaoFap=m.posicao;}
  });
  Object.values(ctx.store.atletas||{}).forEach(a=>{
    if((ctx.store.deletedAtletas||{})[a.cipa]||removedLinks.has(String(a.cipa)))return;
    (a.inscricoes||[]).filter(i=>((i.teamEntityId&&i.teamEntityId===teamEnt.teamEntityId)||
      (!i.teamEntityId&&same(i.equipa,teamName)))&&(!season||i.epoca===season)&&i.escalao===escalao)
      .forEach(i=>addRoster(i.numero,a,a.fotoUrl,"app",i.posicao||""));
  });
  const fapKey2=officialEscalaoKey(escalao);
  const fapEscRaw=fapKey2&&officialData().escaloes?officialData().escaloes[fapKey2]:null;
  const fapSeason=fapEscRaw?officialCollectionSeason(officialData(),fapEscRaw):"";
  const fapEsc2=fapEscRaw&&(!season||fapSeason===season)?fapEscRaw:null;
  const fapTeam2=fapEsc2&&HandballIdentity.matchTeamIdentity(teamName,fapEsc2.equipas||[]).match;
  (fapTeam2&&fapTeam2.plantel||[]).filter(pl=>!removedLinks.has(String(pl.cipa||""))).forEach(pl=>{
    const athlete=(pl.cipa&&ctx.store.atletas[pl.cipa])||
      {cipa:pl.cipa||"",nomeCurto:pl.nomeCurto||pl.nome,posicao:"",fotoUrl:pl.fotoUrl||""};
    addRoster(pl.numero,athlete,pl.fotoUrl,"FAP",pl.posicaoFap||pl.posicao);
  });
  const roster=[...rosterMap.values()].sort((x,y)=>(Number(x.numero)||999)-(Number(y.numero)||999)||
    String(x.a.nomeCurto).localeCompare(String(y.a.nomeCurto),"pt"));
  const availabilityByCipa=new Map();
  (ctx.store.gestao?.availability||[]).filter(r=>!r.archived&&r.cipa&&r.status!=="fechado")
    .sort((x,y)=>String(y.updatedAt||y.date).localeCompare(String(x.updatedAt||x.date)))
    .forEach(r=>{if(!availabilityByCipa.has(String(r.cipa)))
      availabilityByCipa.set(String(r.cipa),r.status);});
  const availabilityLabel=cipa=>{
    const status=availabilityByCipa.get(String(cipa||""));
    return !status?"Sem limitação registada":status==="disponivel"?"Disponível":
      status==="em-retorno"?"Em retorno":status==="indisponivel"?"Indisponível":"Limitada";};
  const otherEscaloes=i=>{
    const labels=new Set();
    (ctx.store.organizacao?.memberships||[])
      .filter(m=>String(m.cipa)===String(i.a.cipa||"")&&(!season||m.season===season)&&
        m.teamEntityId!==teamEnt.teamEntityId)
      .forEach(m=>labels.add(m.escalao));
    (i.a.inscricoes||[]).filter(x=>(!season||x.epoca===season)&&x.escalao!==escalao)
      .forEach(x=>labels.add(x.escalao));
    return [...labels].filter(Boolean);};
  const rosterNameParts=name=>{
    const words=semAcentos(name||"Atleta").trim().split(/\s+/).filter(Boolean);
    return words.length>1?[words[0],words[words.length-1]]:["",words[0]||"Atleta"];};
  const rosterInitials=name=>semAcentos(name||"").split(/\s+/).filter(Boolean)
    .slice(0,2).map(w=>w[0]).join("").toUpperCase()||"—";
  const clas=fapEsc2?(fapEsc2.classificacao||[]).find(c=>same(c.equipa||c.nome,(fapTeam2&&fapTeam2.nome)||teamName)):null;
  const fapGamesRaw=fapEsc2?[...(fapEsc2.jogos||[]),...(fapEsc2.calendario||[])]:[];
  const fapSeen=new Set(),fapGames=[];
  fapGamesRaw.forEach(j=>{
    const official=(fapTeam2&&fapTeam2.nome)||teamName;
    if(!same(j.casa,official)&&!same(j.fora,official)&&!same(j.casa,teamName)&&!same(j.fora,teamName))return;
    const key=String(j.id||j.jogoNum||[j.data,j.casa,j.fora].join("|"));
    if(fapSeen.has(key))return;fapSeen.add(key);fapGames.push(j);
  });
  fapGames.sort((a,b)=>String(a.data||"").localeCompare(String(b.data||"")));
  const logoUrl=safeImageUrl(logoEquipaUrl(teamName,escalao,season));
  const teamInitials=semAcentos(teamName).split(/\s+/).filter(Boolean).slice(0,2)
    .map(x=>x[0]).join("").toUpperCase()||"—";
  const logo=logoUrl?`<img class="perfilLogo" src="${escHtml(logoUrl)}" alt="" referrerpolicy="no-referrer" data-img-fallback>`
    :`<div class="perfilLogo tcLogoFallback" aria-hidden="true">${escHtml(teamInitials)}</div>`;
  const seasonLabel=season||"Todas as épocas";
  const oppGoals=t?t.conceded:count(opp,e=>e.resultado==="Golo");
  const isLossCopy=e=>["Perda Bola","Falha Técnica"].includes(e.resultado)||e.resultado==="Roubo Sofrido"||(e._pairVictim&&e._pairKind==="roubo");
  const ownLosses=t?t.perdas+t.roubos:count(own,isLossCopy);
  const oppLosses=count(opp,isLossCopy);
  const compareBar=(label,left,right,leftName,rightName,format=v=>v,note="")=>{
    const max=Math.max(1,Math.abs(left),Math.abs(right));
    const lw=Math.max(left?4:0,Math.round(100*Math.abs(left)/max));
    const rw=Math.max(right?4:0,Math.round(100*Math.abs(right)/max));
    return `<article class="tcCompare">
      <div class="tcCompareLabels"><span><small>${escHtml(leftName)}</small><b>${escHtml(format(left))}</b></span>
      <strong>${escHtml(label)}</strong>
      <span><small>${escHtml(rightName)}</small><b>${escHtml(format(right))}</b></span></div>
      <div class="tcCompareTracks" role="img" aria-label="${escHtml(label)}: ${escHtml(leftName)} ${escHtml(format(left))}, ${escHtml(rightName)} ${escHtml(format(right))}">
        <span class="tcTrack tcTrackLeft"><i style="width:${lw}%"></i></span>
        <span class="tcTrack tcTrackRight"><i style="width:${rw}%"></i></span></div>
      ${note?`<p>${escHtml(note)}</p>`:""}</article>`;};
  const kpiCard=(value,label,detail,tone="blue")=>`<article class="tcKpi tcKpi-${tone}">
    <b>${escHtml(value)}</b><span>${escHtml(label)}</span><small>${escHtml(detail)}</small></article>`;
  const outcomeRows=Object.entries(poss.desfechos).sort((a,b)=>b[1]-a[1]);
  const outcomeTotal=Math.max(1,outcomeRows.reduce((n,x)=>n+x[1],0));

  // Mapas da equipa (v8.45.0): uma so leitura filtrada substitui as
  // tabelas separadas de zonas/tipos/situacao/sistemas/partes e o mapa
  // GR solto. Ambito acumuladas ou jogo especifico; dimensoes bloco,
  // parte, sistema, situacao e tipo; equipa seleccionada contra
  // adversarias (ou adversaria desse jogo), ataque e GR por zonas.
  const TEAM_MAP_DIMS=[["bloco","Bloco 5 min"],["parte","Parte"],
    ["sistema","Sistema defensivo"],["situacao","Situação numérica"],["tipo","Tipo"]];
  const TEAM_MAP_ZONES=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
    "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir",
    "9m Esq","9m Centro","9m Dir","CA","7m","BA"];
  const teamMapKey=[teamName,season||"",escalao,competition||""].join("|");
  ctx.teamMapStateByTeam=ctx.teamMapStateByTeam||{};
  const teamMapState=ctx.teamMapStateByTeam[teamMapKey]=
    ctx.teamMapStateByTeam[teamMapKey]||{scope:"acumuladas",dim:"bloco",valueByDim:{}};
  if(teamMapState.scope!=="acumuladas"&&!games.some(g=>String(g.id)===String(teamMapState.scope)))
    teamMapState.scope="acumuladas";
  if(!TEAM_MAP_DIMS.some(([d])=>d===teamMapState.dim))teamMapState.dim="bloco";
  teamMapState.valueByDim=teamMapState.valueByDim||{};
  const teamMapZoneKey=e=>{
    if(!e.tipo)return null;
    if(String(e.tipo).startsWith("CA"))return "CA";
    if(e.tipo==="7m"||e.tipo==="BA")return e.tipo;
    const z=(e.tipo+" "+(e.zona||"")).trim();
    return TEAM_MAP_ZONES.includes(z)?z:null;
  };
  const teamMapDimValue=(e,dim)=>{
    if(dim==="bloco"){
      if(e.t==null||!isFinite(Number(e.t)))return ["sem-tempo","Sem tempo registado"];
      const b=Math.min(11,Math.floor(Number(e.t)/300));
      return [String(b),(b*5)+"-"+(b*5+5)+"'"];
    }
    if(dim==="parte"){
      const part=e.parte||(e.t!=null&&Number(e.t)>=1800?2:e.t!=null?1:null);
      return part?[String(part),part+".ª parte"]:["sem-parte","Parte desconhecida"];
    }
    if(dim==="sistema")return e.sistemaDefensivo?
      [e.sistemaDefensivo,"Sistema "+e.sistemaDefensivo]:["sem-sistema","Sistema não registado"];
    if(dim==="situacao")return e.situacao?[e.situacao,e.situacao]:["sem-situacao","Situação desconhecida"];
    if(!e.tipo)return ["sem-tipo","Tipo não registado"];
    return String(e.tipo).startsWith("CA")?["CA","CA (1ª/2ª/3ª)"]:[e.tipo,e.tipo];
  };
  const teamMapIsLoss=e=>["Perda Bola","Falha Técnica"].includes(e.resultado)||
    e.resultado==="Roubo Sofrido"||(e._pairVictim&&e._pairKind==="roubo")||
    (pairInfo(e)?.kind==="roubo"&&pairInfo(e).victim.equipa===e.equipa);
  const teamMapSide=evs=>{
    const shots=evs.filter(e=>SHOT_RESULTS.includes(e.resultado));
    const zones={};
    shots.forEach(e=>{
      const z=teamMapZoneKey(e);if(!z)return;
      const row=zones[z]=zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
      row.shots++;if(e.resultado==="Golo")row.goals++;row.xg+=xgOf(e)||0;if(xgOf(e)!=null)row.xgShots=(row.xgShots||0)+1;
    });
    return {events:evs.length,shots:shots.length,
      goals:shots.filter(e=>e.resultado==="Golo").length,
      xg:shots.reduce((n,e)=>n+(xgOf(e)||0),0),xgShots:shots.filter(e=>xgOf(e)!=null).length,
      perdas:evs.filter(teamMapIsLoss).length,
      faltas:count(evs,e=>e.resultado==="Falta Sofrida"),
      sete:count(evs,e=>e.resultado==="7m"),
      excl:count(evs,e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)),
      unknown:shots.filter(e=>!teamMapZoneKey(e)).length,zones};
  };
  const teamMapCourt=(side,grMode)=>HandballCourt.shotZoneMapSvg(
    Object.fromEntries(TEAM_MAP_ZONES.map(z=>{
      const row=side.zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
      const made=grMode?(row.saves||0):row.goals;
      const style=zoneRateStyle(made,row.shots,{priorRate:grMode?0.35:0.5});
      return [z,{value:made+"/"+row.shots,bg:style.bg,
        title:grMode?z+": "+made+" defesas em "+row.shots+" remates enquadrados enfrentados · "+
            pct(made,row.shots)+" · "+style.sample+" · cor encolhida pela amostra · xG enfrentado "+fmtPt(row.xg)+" (n="+row.xgShots+")"
          :z+": "+row.goals+" golos em "+row.shots+" remates · "+
            pct(row.goals,row.shots)+" · "+style.sample+" · cor encolhida pela amostra · xG "+fmtPt(row.xg)+" (n="+row.xgShots+")"}];
    })),{interactive:true});
  const teamMapRanking=(side,tone,grMode)=>{
    const rows=Object.entries(side.zones)
      .sort((a,b)=>b[1].shots-a[1].shots||((grMode?b[1].saves:b[1].goals)-(grMode?a[1].saves:a[1].goals)))
      .slice(0,5);
    if(!rows.length)return '<p class="hint">Sem remates nesta fatia.</p>';
    const max=Math.max(1,...rows.map(([,r])=>r.shots));
    return `<div class="liveMapRanking">${rows.map(([z,r])=>{
      const made=grMode?(r.saves||0):r.goals;
      return `<div class="liveMapRankRow"><span><b>${escHtml(z)}</b>
        <small>${made}/${r.shots} · ${pct(made,r.shots)} · xG ${fmtPt(r.xg)} (n=${r.xgShots})</small></span>
        <div class="liveMiniTrack ${tone}"><i style="width:${Math.max(4,Math.round(100*r.shots/max))}%"></i></div></div>`;
    }).join("")}</div>`;
  };
  const renderTeamMaps=()=>{
    const box=document.getElementById("teamMapsBox");if(!box)return;
    const scopeGame=teamMapState.scope==="acumuladas"?null:
      games.find(g=>String(g.id)===String(teamMapState.scope))||null;
    const scopedOwn=scopeGame?own.filter(e=>String(e._game.id)===String(scopeGame.id)):own;
    const scopedOpp=scopeGame?opp.filter(e=>String(e._game.id)===String(scopeGame.id)):opp;
    const oppName=scopeGame?(same(scopeGame.teamName,teamName)?scopeGame.oppName:scopeGame.teamName)
      :"Adversárias (acumulado)";
    const dim=teamMapState.dim;
    const counts=new Map();
    [...scopedOwn,...scopedOpp].forEach(e=>{
      const [key,label]=teamMapDimValue(e,dim);
      const o=counts.get(key)||{key,label,n:0};
      if(SHOT_RESULTS.includes(e.resultado))o.n++;
      counts.set(key,o);
    });
    let slices;
    if(dim==="bloco"){
      slices=Array.from({length:12},(_,b)=>counts.get(String(b))||
        {key:String(b),label:(b*5)+"-"+(b*5+5)+"'",n:0});
      if(counts.has("sem-tempo"))slices.push(counts.get("sem-tempo"));
    }else if(dim==="parte"){
      slices=[1,2].map(part=>counts.get(String(part))||{key:String(part),label:part+".ª parte",n:0});
      if(counts.has("sem-parte"))slices.push(counts.get("sem-parte"));
    }else if(dim==="situacao"){
      const order=["Igualdade","Superioridade","Inferioridade","7x6","sem-situacao"];
      slices=[...counts.values()].sort((a,b)=>
        (order.indexOf(a.key)<0?99:order.indexOf(a.key))-(order.indexOf(b.key)<0?99:order.indexOf(b.key))||b.n-a.n);
    }else slices=[...counts.values()].sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label,"pt"));
    const options=[{key:"__todos",label:"Todos",n:slices.reduce((n,o)=>n+o.n,0)},...slices];
    const selected=options.find(o=>o.key===teamMapState.valueByDim[dim])||options[0];
    teamMapState.valueByDim[dim]=selected.key;
    const inSlice=e=>selected.key==="__todos"||teamMapDimValue(e,dim)[0]===selected.key;
    const ownSlice=scopedOwn.filter(inSlice),oppSlice=scopedOpp.filter(inSlice);
    const ownSide=teamMapSide(ownSlice),oppSide=teamMapSide(oppSlice);
    const scopeLabel=scopeGame?
      `${scopeGame.date} · ${scopeGame.jornada||"sem jornada"} · ${teamName} ${same(scopeGame.teamName,teamName)?scoreOf(scopeGame).join("–"):scoreOf(scopeGame).slice().reverse().join("–")} ${oppName}`
      :`Acumuladas · ${games.length} jogo(s) terminado(s)`;
    const gameOptions=games.map(g=>{
      const opponent=same(g.teamName,teamName)?g.oppName:g.teamName;
      const score=same(g.teamName,teamName)?scoreOf(g).join("–"):scoreOf(g).slice().reverse().join("–");
      return `<option value="${escHtml(g.id)}" ${scopeGame&&String(g.id)===String(scopeGame.id)?"selected":""}>
        ${escHtml(g.date)} · ${escHtml(g.jornada||"sem jornada")} · ${escHtml(teamName)} ${escHtml(score)} ${escHtml(opponent)}</option>`;
    }).join("");
    const attackCard=(side,label,small,tone)=>{
      const eff=side.shots?Math.round(100*side.goals/side.shots):null;
      return `<article class="liveMapTeam ${tone}">
        <div class="liveMapTeamHead"><div><small>${escHtml(small)}</small><h3>${escHtml(label)}</h3></div>
          <strong>${side.goals}<small>/${side.shots}</small></strong></div>
        <div class="liveMapKpis">
          <span><b>${eff==null?"—":eff+"%"}</b><small>eficácia · ${side.goals}/${side.shots}</small></span>
          <span><b>${fmtPt(side.xg)}</b><small>xG total (n=${side.xgShots})</small></span>
          <span><b>${side.xgShots?fmtPt(side.xg/side.xgShots):"—"}</b><small>xG/remate</small></span>
        </div>
        <div class="hm-map liveMapCourt">${teamMapCourt(side,false)}</div>
        ${side.unknown?`<p class="hint">Tipo/zona não registado: <b>${side.unknown}</b> remate(s) fora do campo.</p>`:""}
        <div class="tcChipRow teamMapChips"><span>${side.events} eventos</span><span>${side.perdas} perdas</span>
          <span>${side.faltas} faltas sofridas</span><span>${side.sete} 7m ganhos</span>
          <span>${side.excl} exclusões/desqualificações</span></div>
        ${teamMapRanking(side,tone,false)}
      </article>`;
    };
    const grSide=facedEvs=>{
      const faced=facedEvs.filter(e=>["Golo","Defesa"].includes(e.resultado));
      const zones={};
      faced.forEach(e=>{
        const z=teamMapZoneKey(e);if(!z)return;
        const row=zones[z]=zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
        row.shots++;if(e.resultado==="Defesa")row.saves++;else row.goals++;
        row.xg+=xgOf(e)||0;if(xgOf(e)!=null)row.xgShots=(row.xgShots||0)+1;
      });
      const xg=faced.reduce((n,e)=>n+(xgOf(e)||0),0);
      const conceded=faced.filter(e=>e.resultado==="Golo").length;
      const xgShots=faced.filter(e=>xgOf(e)!=null).length;
      const concededKnown=faced.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length;
      return {shots:faced.length,goals:conceded,
        saves:faced.filter(e=>e.resultado==="Defesa").length,xg,xgShots,
        points:xgShots?100+10*(xg-concededKnown):null,
        unknown:faced.filter(e=>!teamMapZoneKey(e)).length,zones};
    };
    const ownGr=grSide(oppSlice),oppGr=grSide(ownSlice);
    const grCard=(side,label,small,tone)=>{
      const eff=side.shots?Math.round(100*side.saves/side.shots):null;
      return `<article class="liveMapTeam liveMapGrTeam ${tone}">
        <div class="liveMapTeamHead"><div><small>${escHtml(small)}</small><h3>${escHtml(label)}</h3></div>
          <strong>${eff==null?"—":eff+"%"}</strong></div>
        <div class="liveMapKpis">
          <span><b>${side.shots}</b><small>enfrentados</small></span>
          <span><b>${side.saves}</b><small>defesas</small></span>
          <span><b>${side.goals}</b><small>golos sofridos</small></span>
          <span><b>${fmtPt(side.xg)}</b><small>xG enfrentado (n=${side.xgShots})</small></span>
        </div>
        <div class="hm-map liveMapCourt">${teamMapCourt(side,true)}</div>
        ${side.unknown?`<p class="hint">Tipo/zona não registado: <b>${side.unknown}</b> enquadrado(s) fora do campo.</p>`:""}
        <div class="tcChipRow teamMapChips"><span>eficácia ${pct(side.saves,side.shots)} · ${side.saves}/${side.shots}</span>
          <span>Pontos GR colectivo ${side.points==null?"—":fmtPt(side.points,1)}</span></div>
        ${teamMapRanking(side,tone,true)}
      </article>`;
    };
    const exactRows=TEAM_MAP_ZONES.map(z=>{
      const a=ownSide.zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
      const b=oppSide.zones[z]||{shots:0,goals:0,xg:0,xgShots:0};
      const ga=ownGr.zones[z]||{shots:0,saves:0,xg:0};
      const gb=oppGr.zones[z]||{shots:0,saves:0,xg:0};
      if(!a.shots&&!b.shots&&!ga.shots&&!gb.shots)return "";
      return `<tr><td><b>${escHtml(z)}</b></td>
        <td>${a.goals}/${a.shots} · ${pct(a.goals,a.shots)}</td><td>${fmtPt(a.xg)} (n=${a.xgShots} com xG)</td>
        <td>${b.goals}/${b.shots} · ${pct(b.goals,b.shots)}</td><td>${fmtPt(b.xg)} (n=${b.xgShots} com xG)</td>
        <td>${ga.saves}/${ga.shots} · ${pct(ga.saves,ga.shots)}</td>
        <td>${gb.saves}/${gb.shots} · ${pct(gb.saves,gb.shots)}</td></tr>`;
    }).join("");
    box.innerHTML=`
      <div class="teamMapScope" role="group" aria-label="Âmbito dos mapas da equipa">
        <button type="button" data-team-map-scope="acumuladas"
          class="hm-btn ${scopeGame?"":"sel"}" aria-pressed="${!scopeGame}">Acumuladas</button>
        <label><span>Por jogo</span><select id="teamMapGameSelect" aria-label="Escolher jogo dos mapas">
          <option value="">Escolher jogo…</option>${gameOptions}</select></label>
      </div>
      <div class="liveMapsHero teamMapsHero">
        <div><small>${escHtml(teamName)}</small><b>${ownSide.goals}/${ownSide.shots}</b>
          <span>xG total ${fmtPt(ownSide.xg)} (n=${ownSide.xgShots})</span></div>
        <div class="liveMapsHeroMid"><strong>${escHtml(selected.label)}</strong>
          <span>${escHtml(scopeLabel)}</span><span>${selected.n} remate(s) na fatia</span>
          <small>Campo normal: Esq à esquerda · Dir à direita</small></div>
        <div><small>${escHtml(oppName)}</small><b>${oppSide.goals}/${oppSide.shots}</b>
          <span>xG total ${fmtPt(oppSide.xg)} (n=${oppSide.xgShots})</span></div>
      </div>
      <div class="liveMapDims" role="group" aria-label="Dimensão dos mapas da equipa">
        ${TEAM_MAP_DIMS.map(([d,label])=>`<button type="button" data-team-map-dim="${d}"
          class="hm-btn ${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
      </div>
      <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas da equipa">
        ${options.map(o=>`<button type="button" data-team-map-value="${escHtml(o.key)}"
          class="hm-btn ${o.key===selected.key?"sel":""} ${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">
          ${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
      </div>
      <p class="hint tcNote">${dim==="sistema"
        ?"Sistema defensivo registado no evento: remates da equipa são contra esse sistema; remates adversários são sofridos com o sistema usado registado."
        :"Uma fatia de cada vez. Denominadores são remates da fatia; xG total mostra n=remates. Cor pálida = amostra pequena; valor é bruto. Sem remates não é zero de desempenho."}</p>
      ${selected.n?"":'<p class="hint">Sem remates registados nesta fatia. Não ler como zero de desempenho.</p>'}
      <div class="liveMapsGrid">
        ${attackCard(ownSide,teamName,"Equipa seleccionada · ataque","home")}
        ${attackCard(oppSide,oppName,scopeGame?"Adversária deste jogo · ataque":"Adversárias acumuladas · ataque","away")}
      </div>
      <div class="tcSectionHead teamMapGrHead"><div><span class="tcEyebrow">Última linha</span>
        <h3>Guarda-redes — colectivo · zonas enfrentadas</h3></div>
        <span class="tcSectionTotal"><b>${ownGr.shots}</b><small>enquadrados sofridos</small></span></div>
      <p class="hint tcNote">Golo do atacante é golo sofrido da GR; remate defendido é defesa. Só Golo/Defesa entram no denominador GR; fora/poste não conta como enfrentado.</p>
      <div class="liveMapsGrid">
        ${grCard(ownGr,teamName,"GR da equipa seleccionada","home")}
        ${grCard(oppGr,oppName,scopeGame?"GR adversária deste jogo":"GR adversárias acumuladas","away")}
      </div>
      <details class="detailBox tcDetails"><summary>Ver zonas exactas — ${escHtml(scopeLabel)} · ${escHtml(selected.label)}</summary>
        <div class="tableWrap"><table><tr><th>Zona</th>
          <th>${escHtml(teamName)} golos/remates</th><th>xG (n)</th>
          <th>${escHtml(oppName)} golos/remates</th><th>xG (n)</th>
          <th>GR ${escHtml(teamName)} defesas/enfrentados</th>
          <th>GR ${escHtml(oppName)} defesas/enfrentados</th></tr>
          ${exactRows||'<tr><td colspan="7">Sem remates nesta fatia.</td></tr>'}
        </table></div></details>
      <p class="hint tcNote">Toca numa zona de campo acima para filtrar o destino na baliza dessa zona.</p>
      <div id="teamGoalConsult"></div>`;
    HandballCourt.mountGoalConsult(box.querySelector("#teamGoalConsult"),"team",
      [...ownSlice.map(e=>({...e,_equipaLabel:teamName})),
       ...oppSlice.map(e=>({...e,_equipaLabel:oppName}))],
      {title:"Destino na baliza — "+scopeLabel+" · "+selected.label},box);
    box.querySelectorAll("[data-team-map-scope]").forEach(btn=>btn.onclick=()=>{
      teamMapState.scope="acumuladas";renderTeamMaps();
    });
    const gameSelect=box.querySelector("#teamMapGameSelect");
    if(gameSelect)gameSelect.onchange=()=>{
      if(gameSelect.value)teamMapState.scope=gameSelect.value;
      renderTeamMaps();
    };
    box.querySelectorAll("[data-team-map-dim]").forEach(btn=>btn.onclick=()=>{
      teamMapState.dim=btn.dataset.teamMapDim;renderTeamMaps();
    });
    box.querySelectorAll("[data-team-map-value]").forEach(btn=>btn.onclick=()=>{
      teamMapState.valueByDim[dim]=btn.dataset.teamMapValue;renderTeamMaps();
    });
  };
  $("perfilOverlay").innerHTML=`<div class="hm-card perfilCard teamCollective" data-team-collective="${escHtml(teamEnt.teamEntityId)}" data-club="${escHtml(teamEnt.clubId)}">
    <div class="tcTopActions">
      <button class="hm-btn" type="button" data-action="voltar-equipas">← Voltar a Clubes</button>
      <button class="hm-btn" type="button" data-action="fechar-perfil">Fechar</button>
    </div>
    <header class="perfilTopo tcHero">${logo}
      <div class="tcHeroMain">
        <span class="screenEyebrow">Acumuladas gerais colectivas · clube → equipa</span>
        <h2 id="perfilTitulo">${escHtml(teamEntityName)}</h2>
        <div class="tcHeroChips">
          <span>${escHtml(clubName)}</span><span>escalão ${escHtml(escalao)}</span><span>${escHtml(seasonLabel)}</span><span>${membershipCount} ligação(ões) CIPA</span>
          ${competition?`<span>${escHtml(competition)}</span>`:""}
          <span>${games.length} jogo(s) terminado(s) registado(s)</span>
          <span>${roster.length} atleta(s) no plantel único</span>
        </div>
        ${fapTeam2&&fapTeam2.nome!==teamName?`<p class="tcOfficialName">Nome oficial FAP: <b>${escHtml(fapTeam2.nome)}</b> · mesma identidade, sem duplicar</p>`:""}
      </div>
      ${t?`<div class="tcHeroRecord" aria-label="${t.wins} vitórias, ${t.draws} empates, ${t.losses} derrotas">
        <small>V-E-D</small><b>${t.wins}-${t.draws}-${t.losses}</b>
        <span>${t.goals}-${t.conceded} golos</span>
        <span>${t.goals-t.conceded>=0?"+":""}${t.goals-t.conceded} diferença</span>
      </div>`:""}
    </header>
    <p class="tcReportRow"><button class="hm-btn" id="teamReportBtn">Relatórios / scouting desta equipa</button>
    <button class="hm-btn" type="button" data-action="base-dados" data-type="teams" data-id="${escHtml(teamEnt.teamEntityId)}">Editar plantel desta equipa</button></p>
    ${gestaoTeamHtml(teamName,season,escalao,teamEnt,teamEntityName)}
    <section class="teamCollectiveSection teamObtained tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Leitura rápida</span>
      <h3>Dados obtidos — acumuladas colectivas</h3></div>
      ${t?`<span class="tcSectionTotal"><b>${t.games}</b><small>jogos</small></span>`:""}</div>
    ${t?`<div class="tcKpiGrid">
      ${kpiCard(t.games,"Jogos",`${t.wins}-${t.draws}-${t.losses} V-E-D`,"blue")}
      ${kpiCard(`${t.goals}-${t.conceded}`,"Golos marcados-sofridos",`${avg(t.goals)} marcados · ${avg(t.conceded)} sofridos/jogo`,"green")}
      ${kpiCard(pct(t.goals,t.shots),"Eficácia",`${t.goals}/${t.shots} remates`,"violet")}
      ${kpiCard(fmtPt(t.xg),"xG total",`n=${t.xgShots} com xG · ${t.shots} remates`,"violet")}
      ${kpiCard(fmtPt(t.xgPerShot),"xG/remate",`${fmtPt(t.xg)} / ${t.xgShots}`,"amber")}
      ${kpiCard(ownLosses,"Perdas sem remate",`${avg(ownLosses)}/jogo`,"red")}
    </div>
    <div class="tcAttackDefence">
      <div class="tcSubHead"><span>Ataque</span><b>contra</b><span>Defesa</span></div>
      ${compareBar("Golos",t.goals,oppGoals,"Marcados","Sofridos")}
      ${compareBar("Remates",t.shots,oppShots,"Feitos","Sofridos")}
      ${compareBar("xG total",t.xg,oppXg,"Criado","Concedido",v=>fmtPt(v),`n=${t.xgShots} com xG feitos · n=${oppXgShots} com xG sofridos`)}
      ${compareBar("Eficácia",t.shots?100*t.goals/t.shots:0,oppShots?100*oppGoals/oppShots:0,"Ataque","Adversários",v=>Math.round(v)+"%",`${t.goals}/${t.shots} contra ${oppGoals}/${oppShots}`)}
      ${compareBar("Perdas sem remate",ownLosses,oppLosses,"Equipa","Adversários",v=>v,"Menos é melhor dos dois lados.")}
    </div>
    <details class="detailBox tcDetails" open><summary>Todas as métricas colectivas</summary>
      <div class="tcMetricGrid">${totals.map(r=>`<article class="tcMetric">
        <span>${escHtml(r[0])}</span><b>${escHtml(r[1])}</b>
        <small>Média/jogo: ${escHtml(r[2])}</small><small>${escHtml(r[3])}</small>
      </article>`).join("")}</div>
    </details>`
    :'<p class="hint">Sem jogos terminados registados para esta equipa neste filtro.</p>'}</section>
    <section class="teamCollectiveSection tcVisualSection teamMapsSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Dados obtidos · filtros</span>
      <h3>Mapas — acumuladas e por jogo</h3></div>
      <span class="tcSectionTotal"><b>${games.length}</b><small>jogos</small></span></div>
      <p class="hint tcNote">Todas as estatísticas acumuladas da equipa ou de um jogo específico, filtradas por bloco, parte, sistema, situação e tipo. Equipa seleccionada contra adversárias, ataque e GR por zonas, sem duplicar as tabelas antigas.</p>
      <div id="teamMapsBox" aria-live="polite"></div>
    </section>
    <section class="teamCollectiveSection tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Ataques derivados</span>
      <h3>Posses e PACE — colectivo</h3></div>
      <span class="tcSectionTotal"><b>${poss.posses}</b><small>posses</small></span></div>
      <div class="tcKpiGrid tcKpiGridCompact">
        ${kpiCard(poss.posses,"Posses ligadas",`${avg(poss.posses)}/jogo`,"blue")}
        ${kpiCard(poss.posses?fmtPt(poss.golos/poss.posses):"—","Golos/posse",`${poss.golos}/${poss.posses}`,"green")}
        ${kpiCard(poss.posses?fmtPt(poss.xg/poss.posses):"—","xG/posse",`xG total ${fmtPt(poss.xg)} (n=${poss.rematesComXg})`,"violet")}
        ${kpiCard(poss.posses?fmtPt(poss.remates/poss.posses):"—","Remates/posse",`${poss.remates}/${poss.posses}`,"amber")}
        ${kpiCard(poss.posses?fmtPt(poss.perdas/poss.posses):"—","Perdas/posse",`${poss.perdas}/${poss.posses}`,"red")}
        ${kpiCard(`${poss.terminais}/${poss.posses}`,"Desfecho terminal",`${poss.semTempo} posses sem tempo`,"blue")}
      </div>
      <div class="tcPaceGrid">
        <article class="hm-card tcPaceCard"><span>PACE simples</span><b>${poss.paceSimples}</b>
          <small>${avg(poss.paceSimples)}/jogo · remates + perdas sem remate + blocos sofridos</small>
          <div class="tcPaceTrack"><i style="width:${poss.paceCompleto?Math.max(4,Math.round(100*poss.paceSimples/poss.paceCompleto)):0}%"></i></div>
        </article>
        <article class="hm-card tcPaceCard tcPaceComplete"><span>PACE completo</span><b>${poss.paceCompleto}</b>
          <small>${avg(poss.paceCompleto)}/jogo · registos excepto Time-out, exclusões e desqualificação</small>
          <div class="tcPaceTrack"><i style="width:100%"></i></div>
        </article>
      </div>
      <div class="hm-card tcOutcomeCard"><div class="tcSubHead"><span>Desfechos das posses</span>
        <b>${poss.possesComTempo?Math.round(poss.duracao/poss.possesComTempo)+"s janela média":"sem tempo"}</b></div>
        ${outcomeRows.length?`<div class="tcOutcomeBar" role="img" aria-label="Desfechos: ${escHtml(outcomeRows.map(([k,v])=>k+" "+v).join(", "))}">
          ${outcomeRows.map(([k,v],i)=>`<span class="tcOutcomeSeg tcOutcome-${i%6}" style="width:${Math.max(2,100*v/outcomeTotal)}%" title="${escHtml(k)}: ${v}"></span>`).join("")}
        </div><div class="tcOutcomeLegend">${outcomeRows.map(([k,v],i)=>
          `<span><i class="tcOutcome-${i%6}"></i>${escHtml(k)} <b>${v}</b> · ${Math.round(100*v/outcomeTotal)}%</span>`).join("")}</div>`
        :'<p class="hint">Sem posses deriváveis.</p>'}
        <p class="hint">Posses são derivadas; ${poss.semTempo} sem tempo e janela média ${poss.possesComTempo?Math.round(poss.duracao/poss.possesComTempo)+"s em "+poss.possesComTempo+" posses com tempo":"sem posses com tempo"}.</p>
      </div>
    </section>
    <section class="teamCollectiveSection teamFap tcVisualSection tcFapSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Fonte oficial</span>
      <h3>Dados FAP — oficial, separados</h3></div>
      ${clas?`<span class="tcSectionTotal"><b>${escHtml(clas.posicao)}.º</b><small>classificação</small></span>`:""}</div>
      ${fapEsc2?`<div class="tcFapHead"><div><b>${escHtml(fapEsc2.competicao||"Competição FAP")}</b>
        <span>${escHtml(fapSeason||seasonLabel)} · plantel FAP ${fapTeam2&&fapTeam2.plantel?fapTeam2.plantel.length:0} atleta(s)</span></div>
        ${clas?`<div class="tcFapStats">
          <span><b>${escHtml(clas.pontos)}</b><small>pts</small></span>
          <span><b>${escHtml(clas.jogos??"—")}</b><small>jogos</small></span>
          <span><b>${escHtml(clas.golosMarcados??"—")}-${escHtml(clas.golosSofridos??"—")}</b><small>golos</small></span>
        </div>`:'<span class="tcFapMissing">Sem classificação recolhida</span>'}</div>
      <h4 class="tcSubTitle">Resultados/calendário FAP</h4>
      ${fapGames.length?`<div class="tcFapGames">${fapGames.map(j=>`<article class="tcFapGame">
        <span class="tcFapDate">${escHtml(j.data||"")} ${escHtml(j.hora||"")}<small>${escHtml(j.jornada||"")}</small></span>
        <span class="tcFapTeams"><b>${escHtml(j.casa)}</b><small>x</small><b>${escHtml(j.fora)}</b>
        ${j.recinto?`<small>${escHtml(j.recinto)}</small>`:""}</span>
        <strong>${escHtml(j.resultado||((j.golosCasa??"")!==""||(j.golosFora??"")!==""?(j.golosCasa??"")+"–"+(j.golosFora??""):"por jogar"))}</strong>
      </article>`).join("")}</div>`:'<p class="hint">Sem jogos FAP recolhidos para esta equipa.</p>'}`
      :`<p class="hint">Sem dados FAP recolhidos para ${escHtml(escalao)} · ${escHtml(seasonLabel)}${fapSeason&&season&&fapSeason!==season?" (coleccao guardada é de "+escHtml(fapSeason)+" e não é apresentada como desta época)":""}. Não se usa FAP de outro escalão/época.</p>`}
    </section>
    <section class="teamCollectiveSection tcVisualSection teamRosterSection" data-roster-edit="off">
      <div class="tcSectionHead"><div><span class="tcEyebrow">App + FAP, sem duplicar</span>
      <h3>Plantel único</h3></div>
      <span class="tcSectionTotal"><b>${roster.length}</b><small>atletas</small></span></div>
      <div class="teamRosterTools">
        <p class="hint tcNote">Toca num card para o perfil individual. Editar/remover ligação só aparece em modo editar; outra equipa/escalão da mesma atleta fica.</p>
        <button type="button" class="hm-btn" id="teamRosterEditToggle" aria-pressed="false">Editar plantel</button>
      </div>
      <div class="tcDepthGrid">${["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(pos=>{
        const n=roster.filter(i=>HandballIdentity.effectivePosition(i.a,{posicaoFap:i.posicaoFap}).posicao===pos).length;
        return `<span class="${n?"":"tcDepthEmpty"}"><b>${n}</b><small>${escHtml(pos)}</small></span>`;}).join("")}
        <span class="tcDepthEmpty"><b>${roster.filter(i=>!HandballIdentity.effectivePosition(i.a,{posicaoFap:i.posicaoFap}).posicao).length}</b><small>Sem posição</small></span>
      </div>
    ${roster.length?`<div class="rosterGrid teamRosterGrid">${roster.map(i=>{
      const clickable=i.a.cipa&&ctx.store.atletas[i.a.cipa];
      const pos=HandballIdentity.positionLabel(i.a,{posicaoFap:i.posicaoFap});
      const [firstName,lastName]=rosterNameParts(i.a.nomeCurto);
      const photo=fotoHtml(i.a.cipa,i.a.nomeCurto,false,escalao,i.fotoUrl);
      const others=otherEscaloes(i);
      const availability=availabilityLabel(i.a.cipa);
      return `<article class="hm-card rosterCard rosterVisualCard">
        <div class="rosterVisualMain${clickable?" nomeClicavel":""}"${clickable?` data-action="perfil-jogadora" data-cipa="${escHtml(i.a.cipa)}" data-team="${escHtml(teamName)}" data-season="${escHtml(season||fapSeason||"")}" data-escalao="${escHtml(escalao)}" role="button" tabindex="0" aria-label="Abrir perfil individual de ${escHtml(i.a.nomeCurto)}"`:""}>
          <div class="rosterPhotoWrap">
            <span class="rosterNumberBadge">${escHtml(i.numero??"—")}</span>
            ${photo||`<div class="rosterSilhouette" aria-hidden="true"><span>${escHtml(rosterInitials(i.a.nomeCurto))}</span></div>`}
          </div>
          <div class="rosterVisualBody">
            ${firstName?`<span class="rosterFirstName">${escHtml(firstName)} </span>`:""}<strong class="rosterLastName">${escHtml(lastName)}</strong>
            <span class="rosterPosition">${escHtml(pos)}</span>
            <span class="rosterBadges">
              <span class="rosterAvailability rosterAvailability-${escHtml(availability.toLowerCase().replace(/\s+/g,"-"))}">${escHtml(availability)}</span>
              ${others.map(x=>`<span class="rosterOtherEscalao">também ${escHtml(x)}</span>`).join("")}
              ${i.origens.size?`<span>${escHtml([...i.origens].join(" + "))}</span>`:""}
            </span>
          </div>
        </div>
        <div class="rosterEditActions" hidden>
          <button type="button" class="hm-btn" data-action="base-dados" data-type="athletes" data-id="${escHtml(i.a.cipa||"")}" ${i.a.cipa?"":"disabled"}>Editar</button>
          <button type="button" class="hm-btn rosterRemoveLink" data-roster-remove="${escHtml(i.a.cipa||"")}" data-roster-name="${escHtml(i.a.nomeCurto)}" ${i.a.cipa?"":"disabled"}>Remover ligação</button>
        </div>
      </article>`;}).join("")}</div>`
      :'<p class="hint">Plantel por carregar na base.</p>'}</section>
    <section class="teamCollectiveSection tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Dados obtidos</span>
      <h3>Jogos registados</h3></div>
      <span class="tcSectionTotal"><b>${games.length}</b><small>jogos</small></span></div>
      ${games.length?`<div class="tcGamesGrid">${games.map(g=>`<article class="hm-card tcGameCard nomeClicavel"
        data-action="abrir-jogo" data-id="${escHtml(g.id)}" role="button" tabindex="0"
        title="Abrir ${escHtml(g.teamName)} x ${escHtml(g.oppName)}">
        <span class="tcGameMeta">${escHtml(g.date)} · ${escHtml(g.jornada||"")}</span>
        <span class="tcGameTeams"><b>${escHtml(g.teamName)}</b><strong>${scoreOf(g).join("–")}</strong><b>${escHtml(g.oppName)}</b></span>
        <span class="tcGameEvents">${g.events.length} eventos <i>›</i></span>
      </article>`).join("")}</div>`:'<p class="hint">Sem jogos.</p>'}
    </section>
  </div>`;
  const trb=$("teamReportBtn"); if(trb)trb.onclick=()=>abrirRelatorios("",teamName,escalao,season);
  const rosterSection=document.querySelector("#perfilOverlay .teamRosterSection");
  const rosterToggle=$("teamRosterEditToggle");
  if(rosterToggle&&rosterSection)rosterToggle.onclick=()=>{
    const editing=rosterSection.dataset.rosterEdit!=="on";
    rosterSection.dataset.rosterEdit=editing?"on":"off";
    rosterToggle.setAttribute("aria-pressed",editing?"true":"false");
    rosterToggle.textContent=editing?"Terminar edição":"Editar plantel";
    rosterSection.querySelectorAll(".rosterEditActions")
      .forEach(actions=>{actions.hidden=!editing;});
  };
  document.querySelectorAll("#perfilOverlay [data-roster-remove]").forEach(btn=>{
    btn.onclick=async()=>{
      const athleteId=btn.dataset.rosterRemove;
      if(!athleteId)return;
      if(!await confirmarNaApp(`Remover ${btn.dataset.rosterName} só desta equipa/época? A atleta e outras ligações/escalões ficam.`,"Remover ligação"))return;
      try{
        const pending=ensureLazy(["baseDados"]);if(pending)await pending;
        const {HandballDatabase}=await import("./44-base-dados.mjs?v=v8.160.0");
        const athlete=ctx.store.atletas[athleteId];
        if(!athlete)throw new Error("Atleta já não existe na base.");
        const remaining=(ctx.store.organizacao?.memberships||[])
          .filter(m=>String(m.cipa)===String(athleteId)&&
            !(m.teamEntityId===teamEnt.teamEntityId&&(!season||m.season===season)))
          .map(m=>({teamEntityId:m.teamEntityId,season:m.season,
            numero:m.numero,posicao:m.posicao}));
        ctx.mutateStore(ctx.domainActions.DATABASE_UPDATED,store=>{
          HandballDatabase.setAthleteMemberships(store,
            {...store.atletas[athleteId],id:athleteId},remaining);
          HandballOrganization.applyOrganization(store);
        },{snapshotKeys:["organizacao","atletas","equipas"]});
        save({touchGame:false});
        mostrarMensagem("Ligação removida só desta equipa/época. Outras ligações ficam.");
        abrirPerfilEquipa(teamName,season,escalao,competition);
      }catch(e){mostrarMensagem("Não removeu ligação: "+(e.message||e));}
    };});
  // Atalho Gestão: alvo exacto em hmGestaoOpen antes de fechar/lazy/setTab.
  document.querySelectorAll("#perfilOverlay [data-gestao-open-tab]").forEach(btn=>{
    btn.onclick=async()=>{
      const target={tab:btn.dataset.gestaoOpenTab||"agenda",record:"",
        occurrence:"",team:btn.dataset.gestaoOpenTeam||teamName,
        escalao:btn.dataset.gestaoOpenEscalao||escalao,
        season:btn.dataset.gestaoOpenSeason||season||"",
        teamEntityId:btn.dataset.gestaoOpenTeamEntity||teamEnt.teamEntityId||"",
        source:"perfil-equipa"};
      try{sessionStorage.setItem("hmGestaoOpen",JSON.stringify(target));}catch{}
      fecharPerfil();
      try{const pending=ensureLazy(["gestao"]);if(pending)await pending;
        callModule("setTab","gestao");
        document.querySelector(`[data-gestao-tab="${target.tab}"]`)?.click();
      }catch(e){mostrarMensagem("Gestão não abriu: "+(e.message||e));}
    };});
  abrirOverlayPerfil();renderTeamMaps();
}
export const api = registerModule("04c-perfil-equipa.mjs", { abrirPerfilEquipa }, "equipas");
