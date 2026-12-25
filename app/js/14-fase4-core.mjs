// handball_muse 14-fase4-core.mjs - Fase 4 (desempenho e leitura), nucleo puro.
// Agregados em cache local, mapas temporais, replay por eventos e playlists.
// Sem dados embebidos, sem Drive: a cache e derivada e nunca e verdade.
import { APP_VERSION } from "./00b-versao.mjs?v=v8.124.0";
import { SHOT_RESULTS, xgOf, zoneOfEvent, ratingOfPoints, ratingBreakdown, goalkeeperRatingBreakdown, pairInfo, pairPoints, pointsOf, isAnnulledEvent, isLossEventForTeam, paceTeamOfEvent, isPaceCompleteEvent, semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.124.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.124.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.124.0";

const PERDAS = ["Perda Bola", "Falha Técnica", "Roubo Sofrido"];
export const ZONE_LABELS = ["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
export const zoneOf = zoneOfEvent;
// pointsOf importado do nucleo puro 01a: sem espelho local.
export { pointsOf };
// Hash FNV-1a dos campos que afectam agregados: muda evento, muda hash,
// cache invalida. Nao e seguranca, e deteccao de mudanca.
export function hashGame(g) {
  let h = 0x811c9dc5;
  const mix = s => { s = String(s ?? ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= 0x2f; h = Math.imul(h, 0x01000193); };
  mix(g && g.id); mix(g && g.teamName); mix(g && g.oppName); mix(g && g.clubId); mix(g && g.teamEntityId); mix(g && g.oppClubId); mix(g && g.oppTeamEntityId); mix(g && g.season); mix(g && g.escalao);
  mix(g && g.competition); mix(g && g.date); mix(g && g.jornada); mix(g && g.gr); mix(g && g.grAdv);
  mix(g && g.finished ? 1 : 0); mix(g && g.teste ? 1 : 0);
  // Plantéis fazem parte da identidade dos agregados (número/nome/CIPA e
  // GR por plantel): mudar plantel invalida a cache mesmo sem tocar eventos.
  for (const team of ["MinhaEquipa","Adversário"]) {
    mix("plantel:"+team);
    for (const pl of ((g && g.rosters && g.rosters[team]) || [])) {
      if (Array.isArray(pl)) pl.forEach(mix);
      else { mix(pl && pl.numero); mix(pl && pl.nome); mix(pl && pl.cipa); mix(pl && pl.posicao); }
    }
  }
  for (const e of (g && g.events) || []) {
    mix(e.id); mix(e.t); mix(e.parte); mix(e.equipa); mix(e.numero); mix(e.jogadora); mix(e.cipa);
    mix(e.resultado); mix(e.tipo); mix(e.zona); mix(e.situacao); mix(e.sistemaDefensivo);
    mix(e.gr); mix(e.grAdv); mix(e.contraparteEquipa); mix(e.contraparteNumero); mix(e.contraparteJogadora); mix(e.contraparteCipa); mix(e.contrapartePapel); mix(e.zonaBaliza); mix(e.jogada); mix(e.anulado?1:0); mix(e.reconciliacao);
  }
  for (const [k,v] of Object.entries((g && g.minutesByCipa) || {})) { mix(k); mix(v); }
  for (const team of ["MinhaEquipa","Adversário"]) {
    mix(team);
    for (const k of ((g && g.onCourtByTeam && g.onCourtByTeam[team]) || [])) mix(k);
    for (const st of ((g && g.lineupStints) || [])) if(st.equipa===team){mix(st.inicio);mix(st.fim);mix((st.jogadoras||[]).join(","));}
    for (const [k,v] of Object.entries((g && g.minutesByCourt && g.minutesByCourt[team]) || {})) { mix(k); mix(v); }
  }
  return (h >>> 0).toString(36) + "-" + (((g && g.events) || []).length);
}
export const gamesKey = games => (games || []).map(g => g.id + ":" + hashGame(g)).join("|");

// Agregado serializavel (players.games = array) para cache e worker.
// Nucleo unico: acumulados excluem TESTE e jogos por terminar; um jogo
// isolado pode ser lido ao vivo/terminado com os mesmos totais. A chave
// inclui epoca+escalao+equipa, por isso a mesma CIPA global nunca funde
// rendimento entre equipas/escaloes/epocas; carga fisica soma fora daqui. Aliases nao-enumeraveis (players[cipa],
// teams[nome]) so existem quando sao inequivocos no recorte.
export function aggregateGames(inputGames, options={}) {
  const opts=options||{};
  const raw=(inputGames||[]).filter(Boolean);
  const finishedOnly=opts.finishedOnly!=null?!!opts.finishedOnly:raw.length!==1;
  const norm=v=>semAcentos(String(v||"")).toLowerCase().trim();
  const scopeOf=g=>`${g.season||"epoca-desconhecida"}|${g.escalao||"escalao-desconhecido"}`;
  let excludedTest=0,excludedUnfinished=0,excludedScope=0;
  const games=raw.filter(g=>{
    if(g.teste&&!opts.allowTest){excludedTest++;return false;}
    if(finishedOnly&&!g.finished){excludedUnfinished++;return false;}
    if(opts.escalao&&norm(g.escalao)!==norm(opts.escalao)){excludedScope++;return false;}
    if(opts.season&&String(g.season||"")!==String(opts.season)){excludedScope++;return false;}
    if(opts.competition&&norm(g.competition)!==norm(opts.competition)){excludedScope++;return false;}
    return true;
  });
  const teams = {}, players = {}, goalkeepers = {};
  const blankDim = () => ({ events:0, shots:0, goals:0, saves:0, conceded:0, xg:0, xgN:0, xgUnknown:0, perdas:0, faltas:0, sete:0, excl:0 });
  const addDim = (obj,key,e,extra={}) => {
    const r=obj[key||"Não registado"]=obj[key||"Não registado"]||blankDim();
    if(extra.countEvent!==false)r.events++;
    if(extra.countEvent!==false&&SHOT_RESULTS.includes(e.resultado)){ r.shots++; const x=xgOf(e); if(x!=null){r.xg+=x;r.xgN++;}else r.xgUnknown++;
      if(e.resultado==="Golo")r.goals++; if(e.resultado==="Defesa")r.saves++; }
    if(extra.perda)r.perdas++; if(extra.countEvent!==false&&e.resultado==="Falta Sofrida")r.faltas++;
    if(extra.countEvent!==false&&e.resultado==="7m")r.sete++;
    if(extra.countEvent!==false&&["Exclusão 2'","Desqualificação"].includes(e.resultado))r.excl++;
    r.xgPerShot=r.xgN?r.xg/r.xgN:null;
    return r;
  };
  const dims = () => ({ zones:{}, types:{}, situations:{}, systems:{}, parts:{} });
  const addDims=(d,e,systemKey,extra={})=>{
    addDim(d.zones,zoneOfEvent(e)||"Tipo/zona não registado",e,extra);
    addDim(d.types,!e.tipo?"Tipo não registado":e.tipo.startsWith("CA")?"CA":e.tipo,e,extra);
    addDim(d.situations,e.situacao||"Situação desconhecida",e,extra);
    addDim(d.systems,systemKey||"Sistema não registado",e,extra);
    addDim(d.parts,String(e.parte||(Number(e.t)>=1800?2:1)),e,extra);
  };
  const identityFor=(g,name)=>name===g.teamName
    ? HandballOrganization.teamEntityFor(name,g.escalao,{clubId:g.clubId,clubName:g.clubName,teamEntityId:g.teamEntityId,teamEntityName:g.teamEntityName})
    : HandballOrganization.teamEntityFor(name,g.escalao,{clubId:g.oppClubId,clubName:g.oppClubName,teamEntityId:g.oppTeamEntityId,teamEntityName:g.oppTeamEntityName});
  const blankTeam = (key,name,g) => { const ent=identityFor(g,name);
    return { key, name, clubId:ent.clubId, clubName:ent.clubName,
    teamEntityId:ent.teamEntityId, teamEntityName:ent.teamEntityName,
    season:g.season||"", escalao:g.escalao||"",
    scope:scopeOf(g), competitions:[], games:0, wins:0, draws:0, losses:0, goals:0, conceded:0,
    events:0, shots:0, shotsAgainst:0, saves:0, xg:0, xgAgainst:0, xgShots:0, xgShotsAgainst:0,
    xgUnknown:0, xgAgainstUnknown:0,
    perdas:0, perdaBola:0, falhaTecnica:0, roubos:0, perdasSemRemate:0,
    blocosFeitos:0, blocosSofridos:0, roubosFeitos:0, roubosSofridos:0,
    faltas:0, faltasCometidas:0, seteWon:0, seteConceded:0, seteShots:0, seteGoals:0,
    seteShotsAgainst:0, seteGoalsAgainst:0, excl:0, exclusoes:0, desqualificacoes:0, timeouts:0,
    paceSimples:0, paceCompleto:0, playerMinutesSec:0,
    coverage:{events:0,withPlayer:0,withSituation:0,withTime:0,shots:0,shotsWithXg:0,annulledExcluded:0},
    attack:dims(), defence:dims(),
    possessions:{posses:0,golos:0,xg:0,remates:0,rematesComXg:0,perdas:0,terminais:0,semTempo:0,
      possesComTempo:0,duracao:0,desfechos:{}} }; };
  const teamKey=(g,name)=>scopeOf(g)+"|"+identityFor(g,name).teamEntityId;
  const ensureTeam=(g,name)=>{
    const key=teamKey(g,name), t=teams[key]=teams[key]||blankTeam(key,name,g);
    if(g.competition&&!t.competitions.includes(g.competition))t.competitions.push(g.competition);
    return t;
  };
  const blankPlayer = (key,cipa,name,team,numero,g) => { const ent=identityFor(g,team);
    return { key, cipa:cipa||"", name:name||"", team,
    clubId:ent.clubId, clubName:ent.clubName, teamEntityId:ent.teamEntityId,
    teamEntityName:ent.teamEntityName,
    teams:team?[team]:[], numero:numero??null, season:g.season||"", escalao:g.escalao||"", scope:scopeOf(g),
    games:[], eventGames:[], minuteGames:[], events:0, goals:0, shots:0, savesAgainst:0, foraPoste:0, xg:0, xgShots:0, xgUnknown:0,
    perdas:0, perdasSemRemate:0, perdaBola:0, falhaTecnica:0, faltas:0, sete:0, seteShots:0, seteGoals:0,
    excl:0, exclusoes:0, desqualificacoes:0, blocosFeitos:0, blocosSofridos:0,
    roubosFeitos:0, roubosSofridos:0, pts:100, ptsDelta:0, minutesSec:0, ...dims() }; };
  const ensurePlayer=(key,cipa,name,team,numero,game)=>{
    const p=players[key]=players[key]||blankPlayer(key,cipa,name,team,numero,game);
    if(game&&game.id&&!p.games.includes(game.id))p.games.push(game.id);
    if(name)p.name=name; if(team&&!p.teams.includes(team))p.teams.push(team);
    if(team&&p.teams.length===1)p.team=team;
    if(numero!=null)p.numero=numero; if(cipa)p.cipa=String(cipa);
    return p;
  };
  const playerKey=(g,cipa,name,team,numero)=>scopeOf(g)+"|"+identityFor(g,team).teamEntityId+"|"+(cipa?String(cipa):numero+"|"+name);
  for (const g of games) {
    const sides = [["MinhaEquipa", g.teamName], ["Adversário", g.oppName]];
    const score = { MinhaEquipa:0, "Adversário":0 };
    for (const e of g.events || []) if (!isAnnulledEvent(e) && e.resultado === "Golo" && score[e.equipa]!=null) score[e.equipa]++;
    for (const [side,name] of sides) {
      const t=ensureTeam(g,name); t.games++;
      const other=side==="MinhaEquipa"?"Adversário":"MinhaEquipa";
      if(score[side]>score[other])t.wins++; else if(score[side]<score[other])t.losses++; else t.draws++;
      t.goals+=score[side]; t.conceded+=score[other];
      t.coverage.annulledExcluded+=(g.events||[]).filter(e=>e.equipa===side&&isAnnulledEvent(e)).length;
      try{
        const st=HandballPossessions.stats(g)[side], po=t.possessions;
        ["posses","golos","xg","remates","rematesComXg","perdas"].forEach(k=>po[k]+=st[k]||0);
        po.terminais+=st.possesTerminais||0; po.semTempo+=st.possesSemTempo||0;
        po.possesComTempo+=st.possesComTempo||0; po.duracao+=st.duracao||0;
        Object.entries(st.desfechos||{}).forEach(([k,v])=>po.desfechos[k]=(po.desfechos[k]||0)+v);
      }catch(e){/* posses derivadas nunca bloqueiam o agregado */}
    }
    const exclByPlayer={};
    for (const e of g.events || []) {
      if(isAnnulledEvent(e))continue;
      const teamName=e.equipa==="MinhaEquipa"?g.teamName:g.oppName;
      const oppName=e.equipa==="MinhaEquipa"?g.oppName:g.teamName;
      const t=ensureTeam(g,teamName), ot=ensureTeam(g,oppName);
      const pair=pairInfo(e);
      const isLoss=isLossEventForTeam(e,e.equipa);
      t.events++; t.coverage.events++;
      if(e.jogadora||e.numero!=null||e.cipa)t.coverage.withPlayer++;
      if(e.situacao)t.coverage.withSituation++;
      if(e.t!=null&&isFinite(Number(e.t)))t.coverage.withTime++;
      if(SHOT_RESULTS.includes(e.resultado)){
        const x=xgOf(e); t.shots++; t.coverage.shots++;
        if(x!=null){t.xg+=x;t.xgShots++;t.coverage.shotsWithXg++;}else t.xgUnknown++;
        ot.shotsAgainst++;
        if(x!=null){ot.xgAgainst+=x;ot.xgShotsAgainst++;}else ot.xgAgainstUnknown++;
        if(e.resultado==="Defesa")ot.saves++;
        if(e.tipo==="7m"){t.seteShots++; if(e.resultado==="Golo")t.seteGoals++;
          ot.seteShotsAgainst++; if(e.resultado==="Golo")ot.seteGoalsAgainst++;}
      }
      if(e.resultado==="Perda Bola"){t.perdas++;t.perdaBola++;}
      if(e.resultado==="Falha Técnica"){t.perdas++;t.falhaTecnica++;}
      if(pair){
        const makerTeam=ensureTeam(g,pair.makerTeam==="MinhaEquipa"?g.teamName:g.oppName);
        const victimTeam=ensureTeam(g,pair.victimTeam==="MinhaEquipa"?g.teamName:g.oppName);
        if(pair.kind==="bloco"){makerTeam.blocosFeitos++;victimTeam.blocosSofridos++;}
        else{makerTeam.roubosFeitos++;victimTeam.roubosSofridos++;victimTeam.roubos++;}
        victimTeam.paceSimples++;
        if(pair.kind==="roubo"&&pair.victimTeam!==e.equipa)
          addDims(victimTeam.attack,e,e.sistemaDefensivo,{perda:true,countEvent:false});
      }
      if(e.resultado==="Falta Sofrida"){t.faltas++; ot.faltasCometidas++;}
      if(e.resultado==="7m"){t.seteWon++; ot.seteConceded++;}
      if(e.resultado==="Exclusão 2'"){t.excl++;t.exclusoes++;}
      if(e.resultado==="Desqualificação"){t.excl++;t.desqualificacoes++;}
      if(e.resultado==="Time-out")t.timeouts++;
      if(!pair&&(SHOT_RESULTS.includes(e.resultado)||["Perda Bola","Falha Técnica"].includes(e.resultado)))t.paceSimples++;
      if(isPaceCompleteEvent(e)){
        const paceSide=paceTeamOfEvent(e);
        ensureTeam(g,paceSide==="MinhaEquipa"?g.teamName:g.oppName).paceCompleto++;
      }
      addDims(t.attack,e,e.sistemaDefensivo,{perda:isLoss});
      addDims(ot.defence,e,e.sistemaDefensivo,{perda:false});
      if(e.jogadora){
        const key=playerKey(g,e.cipa,e.jogadora,teamName,e.numero);
        const p=ensurePlayer(key,e.cipa,e.jogadora,teamName,e.numero,g);
        if(g.id&&!p.eventGames.includes(g.id))p.eventGames.push(g.id);
        const exclKey=g.id+"|"+key; exclByPlayer[exclKey]=exclByPlayer[exclKey]||0;
        p.ptsDelta+=pointsOf(e,exclByPlayer[exclKey]);
        if(e.resultado==="Exclusão 2'"){exclByPlayer[exclKey]++;p.excl++;p.exclusoes++;}
        if(e.resultado==="Desqualificação"){p.excl++;p.desqualificacoes++;}
        if(e.resultado!=="Time-out")p.events++;
        if(SHOT_RESULTS.includes(e.resultado)){p.shots++;const x=xgOf(e);
          if(x!=null){p.xg+=x;p.xgShots++;}else p.xgUnknown++;
          if(e.resultado==="Golo")p.goals++; if(e.resultado==="Defesa")p.savesAgainst++;
          if(e.resultado==="Fora / Poste")p.foraPoste++;
          if(e.tipo==="7m"){p.seteShots++;if(e.resultado==="Golo")p.seteGoals++;}}
        if(isLossEventForTeam(e,e.equipa))p.perdas++;
        if(e.resultado==="Perda Bola")p.perdaBola++;
        if(e.resultado==="Falha Técnica")p.falhaTecnica++;
        if(e.resultado==="Falta Sofrida")p.faltas++;
        if(e.resultado==="7m")p.sete++;
        if(pair){
          if(pair.kind==="bloco")p[pair.primaryRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
          else p[pair.primaryRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
        }
        addDims(p,e,e.sistemaDefensivo,{perda:isLoss});
      }
      if(pair&&pair.counterpart.identified){
        const c=pair.counterpart, cTeamName=c.equipa==="MinhaEquipa"?g.teamName:g.oppName;
        const cKey=playerKey(g,c.cipa,c.jogadora,cTeamName,c.numero);
        const cp=ensurePlayer(cKey,c.cipa,c.jogadora,cTeamName,c.numero,g);
        if(g.id&&!cp.eventGames.includes(g.id))cp.eventGames.push(g.id);
        cp.events++; cp.ptsDelta+=pairPoints(pair.kind,pair.counterpartRole);
        if(pair.kind==="bloco")cp[pair.counterpartRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
        else{cp[pair.counterpartRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
          if(pair.counterpartRole==="sofreu")cp.perdas++;}
        addDims(cp,e,e.sistemaDefensivo,{perda:pair.kind==="roubo"&&pair.counterpartRole==="sofreu"});
      }
      if(["Golo","Defesa"].includes(e.resultado)){
        const grSide=e.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
        const grRaw=e.equipa==="MinhaEquipa"?e.grAdv:e.gr;
        const grTeam=e.equipa==="MinhaEquipa"?g.oppName:g.teamName;
        const roster=(g.rosters&&g.rosters[grSide])||[];
        const rawNorm=semAcentos(String(grRaw||"")).toLowerCase().trim();
        const rp=grRaw?roster.find(pl=>{
          const name=semAcentos(pl[1]||"").toLowerCase().trim();
          return rawNorm===name||rawNorm===semAcentos(pl[0]+" "+pl[1]).toLowerCase().trim()||
            (pl[2]&&String(grRaw)===String(pl[2]));
        }):null;
        const grName=rp?semAcentos(rp[1]):(grRaw?String(grRaw).replace(/^\d+\s+/,""):"GR não identificada");
        const identity=rp&&rp[2]?String(rp[2]):grRaw?semAcentos(String(grRaw)).toLowerCase():"nao-identificada";
        const grEnt=identityFor(g,grTeam); const key=scopeOf(g)+"|"+grEnt.teamEntityId+"|"+identity;
        const gr=goalkeepers[key]=goalkeepers[key]||{key,name:grName,team:grTeam,
          clubId:grEnt.clubId,clubName:grEnt.clubName,teamEntityId:grEnt.teamEntityId,
          teamEntityName:grEnt.teamEntityName,
          cipa:rp&&rp[2]?String(rp[2]):"",numero:rp?rp[0]:null,identified:!!grRaw,
          season:g.season||"",escalao:g.escalao||"",scope:scopeOf(g),
          games:[],faced:0,saves:0,conceded:0,concededKnownXg:0,
          xgFaced:0,xgShots:0,xgUnknown:0,minutesSec:0,...dims()};
        if(!gr.games.includes(g.id))gr.games.push(g.id);
        gr.faced++; const x=xgOf(e);
        if(x!=null){gr.xgFaced+=x;gr.xgShots++;if(e.resultado==="Golo")gr.concededKnownXg++;}
        else gr.xgUnknown++;
        if(e.resultado==="Defesa")gr.saves++;else gr.conceded++;
        addDims(gr,e,e.sistemaDefensivo,{});
      }
    }
    // Minutos: criar tambem quem so esteve em campo (sem evento), nas
    // duas equipas. minutesByCourt manda; legado so como fallback.
    const addMinutes=(side,teamName,key,sec)=>{
      sec=Math.max(0,Number(sec)||0); if(!sec)return;
      const roster=(g.rosters&&g.rosters[side])||[];
      const rp=roster.find(pl=>String(pl[2]||pl[1])===String(key)||String(pl[1])===String(key)||
        String(pl[0]+" "+pl[1])===String(key));
      let p=Object.values(players).find(x=>x.scope===scopeOf(g)&&
        x.teamEntityId===identityFor(g,teamName).teamEntityId&&
        ((rp&&rp[2]&&x.cipa===String(rp[2]))||x.cipa===String(key)||x.name===key||
          (rp&&x.numero===rp[0]&&x.name===rp[1])));
      if(!p&&rp)p=ensurePlayer(playerKey(g,rp[2],rp[1],teamName,rp[0]),rp[2],rp[1],teamName,rp[0],g);
      if(!p)return;
      if(!p.games.includes(g.id))p.games.push(g.id);
      if(g.id&&!p.minuteGames.includes(g.id))p.minuteGames.push(g.id);
      p.minutesSec+=sec;
      ensureTeam(g,teamName).playerMinutesSec+=sec;
    };
    if(g.minutesByCourt&&typeof g.minutesByCourt==="object"&&
       sides.some(([side])=>Object.keys(g.minutesByCourt[side]||{}).length)){
      for(const [side,teamName] of sides)
        for(const [key,sec] of Object.entries(g.minutesByCourt[side]||{}))addMinutes(side,teamName,key,sec);
    }else{
      for(const [key,sec] of Object.entries(g.minutesByCipa||{})){
        const side=(g.rosters&&g.rosters["Adversário"]||[]).some(pl=>String(pl[2]||pl[1])===String(key))
          ?"Adversário":"MinhaEquipa";
        addMinutes(side,side==="MinhaEquipa"?g.teamName:g.oppName,key,sec);
      }
    }
  }
  for(const p of Object.values(players)){
    p.gamesCount=p.games.length;
    p.gamesWithEvents=(p.eventGames||[]).length;
    p.gamesWithMinutes=(p.minuteGames||[]).filter(id=>(p.eventGames||[]).includes(id)).length;
    p.minutesCoverage=p.gamesWithEvents?p.gamesWithMinutes/p.gamesWithEvents:1;
    p.minutes=p.minutesSec/60;
    p.perdasSemRemate=p.perdas;
    const rb=ratingBreakdown({delta:p.ptsDelta,minutes:p.minutes,events:p.events,games:p.gamesCount});
    Object.assign(p,rb);
    p.ratingPartial=p.minutes>0&&p.minutesCoverage<1;
    p.pts=p.pointsPerGame; p.ptsPerGame=p.pointsPerGame;
    p.ptsAbsolute=rb.absolutePoints;
    p.ratingPer10=p.minutes>=5?p.rating:null;
    p.xgPerShot=p.xgShots?p.xg/p.xgShots:null;
    p.efficacy=p.shots?p.goals/p.shots:null;
    const per60=v=>p.minutes?v*60/p.minutes:null;
    p.goalsPer60=per60(p.goals); p.shotsPer60=per60(p.shots); p.xgPer60=per60(p.xg);
    p.perdasPer60=per60(p.perdas); p.eventsPer60=per60(p.events);
    p.blocosFeitosPer60=per60(p.blocosFeitos); p.roubosFeitosPer60=per60(p.roubosFeitos);
  }
  for(const gr of Object.values(goalkeepers)){
    const match=Object.values(players).find(p=>p.scope===gr.scope&&
      p.teamEntityId===gr.teamEntityId&&
      ((gr.cipa&&p.cipa===gr.cipa)||gr.name===p.name||gr.name===p.numero+" "+p.name));
    if(match){gr.minutesSec=match.minutesSec;if(!gr.cipa)gr.cipa=match.cipa;if(gr.numero==null)gr.numero=match.numero;
      gr.gamesWithEvents=gr.games.length;
      gr.gamesWithMinutes=(match.minuteGames||[]).filter(id=>gr.games.includes(id)).length;
      gr.minutesCoverage=gr.gamesWithEvents?gr.gamesWithMinutes/gr.gamesWithEvents:1;}
    gr.gamesCount=gr.games.length; gr.minutes=gr.minutesSec/60;
    const rb=goalkeeperRatingBreakdown({xgFaced:gr.xgFaced,conceded:gr.conceded,
      concededKnownXg:gr.concededKnownXg,xgShots:gr.xgShots,
      faced:gr.faced,minutes:gr.minutes,games:gr.gamesCount});
    Object.assign(gr,rb);
    gr.ratingPartial=gr.minutes>0&&(gr.minutesCoverage??1)<1;
    gr.efficacy=gr.faced?gr.saves/gr.faced:null;
    gr.savesPer60=gr.minutes?gr.saves*60/gr.minutes:null;
    gr.facedPer60=gr.minutes?gr.faced*60/gr.minutes:null;
  }
  for(const t of Object.values(teams)){
    t.perdasSemRemate=t.perdas+t.roubos;
    t.xgPerShot=t.xgShots?t.xg/t.xgShots:null;
    t.xgAgainstPerShot=t.xgShotsAgainst?t.xgAgainst/t.xgShotsAgainst:null;
    t.efficacy=t.shots?t.goals/t.shots:null;
    t.efficacyAgainst=t.shotsAgainst?t.conceded/t.shotsAgainst:null;
    t.gkEfficacy=(t.saves+t.conceded)?t.saves/(t.saves+t.conceded):null;
    const po=t.possessions;
    po.golosPorPosse=po.posses?po.golos/po.posses:null;
    po.xgPorPosse=po.posses?po.xg/po.posses:null;
    po.rematesPorPosse=po.posses?po.remates/po.posses:null;
    po.perdasPorPosse=po.posses?po.perdas/po.posses:null;
    po.duracaoMedia=po.possesComTempo?po.duracao/po.possesComTempo:null;
    t.perGame={}; ["goals","conceded","shots","shotsAgainst","xg","xgAgainst","perdasSemRemate",
      "blocosFeitos","blocosSofridos","roubosFeitos","roubosSofridos","faltas","faltasCometidas",
      "seteWon","seteConceded","excl","paceSimples","paceCompleto"].forEach(k=>{
        t.perGame[k]=t.games?t[k]/t.games:null;});
    t.perGame.posses=t.games?po.posses/t.games:null;
  }
  const alias=(obj,aliasKey,value)=>{
    if(!aliasKey||Object.prototype.hasOwnProperty.call(obj,aliasKey))return;
    Object.defineProperty(obj,aliasKey,{value,enumerable:false,configurable:true});
  };
  const teamNames={}; Object.values(teams).forEach(t=>teamNames[t.name]=(teamNames[t.name]||0)+1);
  Object.values(teams).forEach(t=>{if(teamNames[t.name]===1)alias(teams,t.name,t);});
  const cipaCounts={}; Object.values(players).forEach(p=>{if(p.cipa)cipaCounts[p.cipa]=(cipaCounts[p.cipa]||0)+1;});
  Object.values(players).forEach(p=>{if(p.cipa&&cipaCounts[p.cipa]===1)alias(players,p.cipa,p);});
  const scope={gamesIncluded:games.length,excludedTest,excludedUnfinished,excludedScope,
    finishedOnly,escaloes:[...new Set(games.map(g=>g.escalao||""))],
    seasons:[...new Set(games.map(g=>g.season||""))],
    competitions:[...new Set(games.map(g=>g.competition||""))],
    mixedEscalao:new Set(games.map(g=>g.escalao||"")).size>1,
    mixedSeason:new Set(games.map(g=>g.season||"")).size>1};
  return { teams, players, goalkeepers, scope };
}

// Cache derivada: memoria + storage local opcional. Nunca entra no store
// nem sincroniza para a Drive; apagar a cache nao perde dados nenhuns.
export function createAggregateCache(storage, maxEntries) {
  const KEY = "muse_andebol_agg_cache_v7_"+APP_VERSION; // versão na chave: fórmula nova nunca serve cache velha
  let mem = {};
  try { if (storage) mem = JSON.parse(storage.getItem(KEY) || "{}") || {}; } catch (e) { mem = {}; }
  const persist = () => { try { if (storage) storage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* cache cheia: segue em memoria */ } };
  return {
    get(games, options={}) {
      const key = gamesKey(games)+"|"+JSON.stringify(options||{});
      const hit = mem[key];
      if (hit && hit.agg) { hit.at = Date.now(); return { agg: hit.agg, cached: true, key }; }
      const agg = aggregateGames(games, options);
      mem[key] = { agg, at: Date.now() };
      const keys = Object.keys(mem);
      if (keys.length > (maxEntries || 24))
        keys.sort((a, b) => (mem[a].at || 0) - (mem[b].at || 0)).slice(0, keys.length - (maxEntries || 24)).forEach(k => delete mem[k]);
      persist();
      return { agg, cached: false, key };
    },
    clear() { mem = {}; try { if (storage) storage.removeItem(KEY); } catch (e) {} },
    size() { return Object.keys(mem).length; }
  };
}

// Mapas temporais: dimensao bloco|parte|sistema|situacao|tipo. Cada grupo
// traz as duas equipas e o n (remates) visivel; zona sem remates = 0/0.
const DIMENSIONS = {
  bloco: e => { if(e.t==null)return ["sem-tempo","Sem tempo registado"]; const b = Math.min(11, Math.floor((e.t || 0) / 300)); return [String(b), (b * 5) + "-" + (b * 5 + 5) + "'"]; },
  parte: e => e.parte==null?["sem-parte","Parte desconhecida"]:[String(e.parte), e.parte + ".ª parte"],
  sistema: e => e.sistemaDefensivo ? [e.sistemaDefensivo, "Contra " + e.sistemaDefensivo] : ["sem-sistema","Sistema não registado"],
  situacao: e => e.situacao ? [e.situacao, e.situacao] : ["sem-situacao","Situação desconhecida"],
  tipo: e => e.tipo ? [(e.tipo.startsWith("CA")?"CA":e.tipo), (e.tipo.startsWith("CA")?"CA (1ª/2ª/3ª)":e.tipo)] : ["sem-tipo","Tipo não registado"]
};
export const TEMPORAL_DIMENSIONS = Object.freeze(Object.keys(DIMENSIONS));
export function temporalMaps(g, dimension) {
  const fn = DIMENSIONS[dimension] || DIMENSIONS.bloco;
  const groups = new Map();
  const blank = () => ({ shots: 0, goals: 0, xg: 0, xgShots: 0, xgUnknown: 0, perdas: 0, events: 0, zones: {} });
  for (const e of (g && g.events) || []) {
    if (isAnnulledEvent(e)) continue;
    const d = fn(e); if (!d) continue;
    if (!groups.has(d[0])) groups.set(d[0], { key: d[0], label: d[1], n: 0,
      MinhaEquipa: blank(), "Adversário": blank() });
    const gr = groups.get(d[0]), side = gr[e.equipa]; if (!side) continue;
    side.events++;
    if (isLossEventForTeam(e,"MinhaEquipa")) gr.MinhaEquipa.perdas++;
    if (isLossEventForTeam(e,"Adversário")) gr["Adversário"].perdas++;
    if (SHOT_RESULTS.includes(e.resultado)) {
      side.shots++; gr.n++; const x=xgOf(e);
      if(x!=null){side.xg+=x;side.xgShots++;}else side.xgUnknown++;
      if (e.resultado === "Golo") side.goals++;
      const z = zoneOf(e);
      if (z) { const zz = side.zones[z] = side.zones[z] || { shots: 0, goals: 0 };
        zz.shots++; if (e.resultado === "Golo") zz.goals++; }
    }
  }
  const order = dimension === "bloco" || dimension === "parte"
    ? (a, b) => Number(a.key) - Number(b.key) : (a, b) => b.n - a.n;
  return [...groups.values()].sort(order);
}

// Subfiltros dos mapas temporais (v8.15.0): opcoes de valor por dimensao
// para mostrar UMA fatia de cada vez, sem scroll por todas. Bloco traz os
// 12 blocos 0-5..55-60 e Parte as duas partes, mesmo vazios (n=0 honesto);
// sistema/situacao/tipo so valores presentes. "Todos" soma as fatias.
// Calculo intacto: so organiza os grupos ja calculados por temporalMaps.
const SITUACAO_ORDER = ["Igualdade", "Superioridade", "Inferioridade", "7x6"];
export function temporalFilterOptions(groups, dimension) {
  groups = groups || [];
  const blankSide = () => ({ shots: 0, goals: 0, xg: 0, xgShots: 0, xgUnknown: 0, perdas: 0, events: 0, zones: {} });
  const blankGroup = (key, label) => ({ key, label, n: 0, MinhaEquipa: blankSide(), "Adversário": blankSide() });
  let slices;
  if (dimension === "bloco") {
    const byKey = new Map(groups.map(g => [g.key, g]));
    slices = Array.from({ length: 12 }, (_, b) =>
      byKey.get(String(b)) || blankGroup(String(b), (b * 5) + "-" + (b * 5 + 5) + "'"));
  } else if (dimension === "parte") {
    const byKey = new Map(groups.map(g => [g.key, g]));
    slices = [1, 2].map(p => byKey.get(String(p)) || blankGroup(String(p), p + ".ª parte"));
  } else if (dimension === "situacao") {
    slices = [...groups].sort((a, b) => {
      const ia = SITUACAO_ORDER.indexOf(a.key), ib = SITUACAO_ORDER.indexOf(b.key);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.n - a.n;
    });
  } else slices = [...groups];
  const todos = blankGroup("__todos", "Todos");
  for (const gr of slices) {
    todos.n += gr.n || 0;
    for (const side of ["MinhaEquipa", "Adversário"]) {
      const t = todos[side], s = gr[side] || blankSide();
      t.shots += s.shots || 0; t.goals += s.goals || 0; t.xg += s.xg || 0; t.xgShots += s.xgShots || 0; t.xgUnknown += s.xgUnknown || 0;
      t.perdas += s.perdas || 0; t.events += s.events || 0;
      for (const [z, zz] of Object.entries(s.zones || {})) {
        const tz = t.zones[z] = t.zones[z] || { shots: 0, goals: 0 };
        tz.shots += zz.shots || 0; tz.goals += zz.goals || 0;
      }
    }
  }
  return [todos, ...slices];
}
// Valor seleccionado: mantem se ainda valido, senao primeira fatia
// (nunca "Todos" por defeito: o filtro nasce numa fatia concreta).
export function pickTemporalOption(options, selectedKey) {
  options = options || [];
  return options.find(o => o.key === selectedKey)
    || options.find(o => o.key !== "__todos") || options[0] || null;
}

// Replay por eventos: um frame por evento, marcador e xG acumulado das
// duas equipas, momentum = diferenca de golos/xG ate esse evento.
export function replayFrames(g) {
  const evs = [...((g && g.events) || [])].filter(e=>!isAnnulledEvent(e)).sort((a, b) =>
    (Number(a.t==null)-Number(b.t==null)) || (a.parte || 1) - (b.parte || 1) || (a.t || 0) - (b.t || 0));
  let a = 0, b = 0, xa = 0, xb = 0;
  return evs.map((e, i) => {
    if (e.resultado === "Golo") { if (e.equipa === "MinhaEquipa") a++; else b++; }
    const xg = xgOf(e);
    if (xg != null) { if (e.equipa === "MinhaEquipa") xa += xg; else xb += xg; }
    return { i, id: e.id || "", t: e.t || 0, parte: e.parte || 1, equipa: e.equipa,
      numero: e.numero ?? "", jogadora: e.jogadora || "", resultado: e.resultado,
      tipo: e.tipo || "", zona: e.zona || "", zone: zoneOf(e), situacao: e.situacao || "",
      xg, score: [a, b], xgTotal: [xa, xb], goalDiff: a - b, xgDiff: xa - xb };
  });
}

// Playlists de clips pos-jogo por tema, das duas equipas. Devolve indices
// dos eventos ordenados; o link de video constroi-se na UI com o offset.
export function playlists(g) {
  const evs = [...((g && g.events) || [])].filter(e=>e.t!=null&&!isAnnulledEvent(e))
    .sort((x, y) => (x.parte || 1) - (y.parte || 1) || (x.t || 0) - (y.t || 0));
  /** @type {any[]} */ const themes = [
    ["golos-pivot-sofridos", "Golos de pivot sofridos", e => e.equipa === "Adversário" && e.resultado === "Golo" && e.tipo === "Pivot"],
    ["golos-pivot-marcados", "Golos de pivot marcados", e => e.equipa === "MinhaEquipa" && e.resultado === "Golo" && e.tipo === "Pivot"],
    ["perdas-superioridade", "Perdas em superioridade", e => isLossEventForTeam(e,"MinhaEquipa") && e.situacao === "Superioridade"],
    ["perdas-adversario", "Perdas do adversário", e => isLossEventForTeam(e,"Adversário")],
    ["remates-9m-sofridos", "Remates de 9m sofridos", e => e.equipa === "Adversário" && SHOT_RESULTS.includes(e.resultado) && e.tipo === "9m"],
    ["contra-ataques", "Contra-ataques das duas equipas", e => (e.tipo || "").startsWith("CA") && SHOT_RESULTS.includes(e.resultado)],
    ["sete-metros", "7 metros das duas equipas", e => e.tipo === "7m" && SHOT_RESULTS.includes(e.resultado)],
    ["defesas-gr", "Defesas das guarda-redes", e => e.resultado === "Defesa"],
    ["exclusoes", "Exclusões e desqualificações", e => ["Exclusão 2'", "Desqualificação"].includes(e.resultado)],
    ["golos-sofridos", "Golos sofridos", e => e.equipa === "Adversário" && e.resultado === "Golo"],
    ["golos-marcados", "Golos marcados", e => e.equipa === "MinhaEquipa" && e.resultado === "Golo"]
  ];
  return themes.map(([id, label, pred]) => ({ id, label,
    events: evs.filter(pred).map(e => ({ id: e.id || "", t: e.t || 0, parte: e.parte || 1,
      equipa: e.equipa, numero: e.numero ?? "", jogadora: e.jogadora || "",
      resultado: e.resultado, tipo: e.tipo || "", zona: e.zona || "" })) }))
    .filter(p => p.events.length);
}

// Pacote pesado para worker/fallback: tudo o que a pagina do jogo le.
export function computeGameReading(g) {
  return { hash: hashGame(g), aggregate: aggregateGames([g]),
    temporal: Object.fromEntries(TEMPORAL_DIMENSIONS.map(d => [d, temporalMaps(g, d)])),
    replay: replayFrames(g), playlists: playlists(g) };
}
export const HandballFase4 = Object.freeze({ hashGame, gamesKey, aggregateGames,
  createAggregateCache, temporalMaps, temporalFilterOptions, pickTemporalOption,
  TEMPORAL_DIMENSIONS, replayFrames, playlists,
  computeGameReading, zoneOf, ZONE_LABELS, pointsOf });
