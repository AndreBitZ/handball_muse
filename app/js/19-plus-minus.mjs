// handball_muse modulo 19-plus-minus.mjs
// Plus/Minus colectivo (sete exacto) e individual. O historico de sete
// em campo nasce em lineupStints; jogos antigos sem esse historico ficam
// assinalados como sem cobertura, nunca reconstruidos por adivinhacao.
import { semAcentos, xgOf, isAnnulledEvent } from "./01a-nucleo-estatistico.mjs?v=v8.106.0";

const TEAMS=["MinhaEquipa","Adversário"];
const SHOTS=["Golo","Defesa","Fora / Poste"];
const MIN_RANK_SEC=300;
const MIN_RANK_POSSESSIONS=10;
const clampSec=v=>Math.max(0,Math.min(3600,Math.round(Number(v)||0)));
const courtKey=pl=>String(pl&&pl[2]||pl&&pl[1]||"");
const shortName=n=>{const w=semAcentos(String(n||"")).split(/\s+/).filter(Boolean);
  return w.length>1?w[0]+" "+w[w.length-1]:(w[0]||"");};
const sameSet=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sortedKeys=a=>[...new Set((Array.isArray(a)?a:[]).map(String).filter(Boolean))].sort();
const isAnnulled=isAnnulledEvent;
const hasTime=e=>e&&e.t!=null&&isFinite(Number(e.t));

function rosterIndex(game){
  const out={};
  TEAMS.forEach(team=>{
    out[team]=new Map();
    (game&&game.rosters&&game.rosters[team]||[]).forEach(pl=>{
      const key=courtKey(pl); if(!key)return;
      out[team].set(key,{key,team,numero:pl[0],nome:shortName(pl[1]),
        nomeCompleto:semAcentos(pl[1]),cipa:pl[2]?String(pl[2]):null});
    });
  });
  return out;
}
function sanitizeStints(game){
  const idx=rosterIndex(game||{});
  const raw=Array.isArray(game&&game.lineupStints)?game.lineupStints:[];
  return raw.filter(s=>s&&TEAMS.includes(s.equipa)).map(s=>{
    const players=sortedKeys(s.jogadoras).filter(k=>idx[s.equipa].has(k));
    const start=clampSec(s.inicio), end=s.fim==null?null:clampSec(s.fim);
    return {id:String(s.id||""),equipa:s.equipa,jogadoras:players,inicio:start,
      fim:end==null?null:Math.max(start,end),parte:Number(s.parte)||(start>=1800?2:1),
      coberturaParcial:!!s.coberturaParcial};
  }).sort((a,b)=>a.inicio-b.inicio||a.equipa.localeCompare(b.equipa));
}
function currentLineup(game,team){
  const idx=rosterIndex(game||{});
  return sortedKeys(game&&game.onCourtByTeam&&game.onCourtByTeam[team])
    .filter(k=>idx[team].has(k));
}
function syncLineupStints(game,nowSec){
  if(!game)return [];
  const now=clampSec(nowSec);
  let stints=sanitizeStints(game);
  const hadHistory=stints.length>0;
  const partialStart=!hadHistory&&now>0&&((game.events||[]).length>0||
    TEAMS.some(team=>Object.values((game.minutesByCourt||{})[team]||{})
      .some(v=>Number(v)>0)));
  TEAMS.forEach(team=>{
    const current=currentLineup(game,team);
    const open=[...stints].reverse().find(s=>s.equipa===team&&s.fim==null);
    if(game.finished){
      if(open)open.fim=Math.max(open.inicio,now);
      return;
    }
    if(open&&sameSet(open.jogadoras,current))return;
    if(open)open.fim=Math.max(open.inicio,now);
    // Sem ninguem em campo nao nasce um sete ficticio. Se sair a ultima,
    // o intervalo anterior fecha e o proximo abre quando houver seleccao.
    if(current.length){
      stints.push({id:"pm-"+team+"-"+now+"-"+Math.random().toString(36).slice(2,8),
        equipa:team,jogadoras:current,inicio:now,fim:null,
        parte:now>=1800?2:1,coberturaParcial:partialStart});
    }
  });
  stints=stints.filter(s=>s.jogadoras.length);
  game.lineupStints=stints;
  if(partialStart&&game.plusMinusCoverageStart==null)
    game.plusMinusCoverageStart=now;
  return stints;
}
function closeLineupStints(game,nowSec){
  if(!game)return [];
  const now=clampSec(nowSec);
  const stints=sanitizeStints(game);
  stints.forEach(s=>{if(s.fim==null)s.fim=Math.max(s.inicio,now);});
  game.lineupStints=stints;
  return stints;
}
function lineupSnapshot(game){
  return {MinhaEquipa:currentLineup(game,"MinhaEquipa"),
    "Adversário":currentLineup(game,"Adversário")};
}
function stintAt(stints,team,t){
  if(t==null||!isFinite(Number(t)))return null;
  const sec=Number(t);
  const list=stints.filter(s=>s.equipa===team);
  return list.find(s=>sec>=s.inicio&&(s.fim==null||sec<s.fim))||
    [...list].reverse().find(s=>sec===s.fim&&s.fim> s.inicio)||null;
}
function emptyLine(){
  return {seconds:0,minutes:0,goalsFor:0,goalsAgainst:0,plusMinus:0,
    xgFor:0,xgAgainst:0,xgPlusMinus:0,shotsFor:0,shotsAgainst:0,
    xgShotsFor:0,xgShotsAgainst:0,xgUnknownFor:0,xgUnknownAgainst:0,xgCoverage:null,
    possessionsFor:0,possessionsAgainst:0,possessionDiff:0,situations:{},
    goalsForPer60:null,goalsAgainstPer60:null,plusMinusPer60:null,
    xgForPer60:null,xgAgainstPer60:null,xgPlusMinusPer60:null,
    possessionsForPer60:null,possessionsAgainstPer60:null,
    xgForPerPossession:null,xgAgainstPerPossession:null,
    finishingFor:0,finishingAgainst:0,pmConfidencePct:0,
    pmConfidenceLabel:"sem amostra",evidenceScore:0,
    decisionCode:"sem-amostra",decisionLabel:"Sem amostra",
    decisionReason:"Sem minutos de sete registados.",decisionTone:"neutral",
    contextWarning:""};
}
function addSituation(row,e,own,xg,knownXg=true){
  const sit=e.situacao||"Situação desconhecida";
  const sr=row.situations[sit]=row.situations[sit]||{situacao:sit,goalsFor:0,goalsAgainst:0,
    plusMinus:0,xgFor:0,xgAgainst:0,xgPlusMinus:0,shotsFor:0,shotsAgainst:0,
    xgShotsFor:0,xgShotsAgainst:0};
  if(own){sr.shotsFor++;if(knownXg){sr.xgFor+=xg;sr.xgShotsFor++;}if(e.resultado==="Golo")sr.goalsFor++;}
  else{sr.shotsAgainst++;if(knownXg){sr.xgAgainst+=xg;sr.xgShotsAgainst++;}if(e.resultado==="Golo")sr.goalsAgainst++;}
  sr.plusMinus=sr.goalsFor-sr.goalsAgainst;
  sr.xgPlusMinus=sr.xgFor-sr.xgAgainst;
  return sr;
}
function finishLine(o){
  o.minutes=o.seconds/60;
  o.plusMinus=o.goalsFor-o.goalsAgainst;
  o.xgPlusMinus=o.xgFor-o.xgAgainst;
  o.possessionDiff=o.possessionsFor-o.possessionsAgainst;
  const rate=v=>o.seconds>0?v*3600/o.seconds:null;
  o.goalsForPer60=rate(o.goalsFor);o.goalsAgainstPer60=rate(o.goalsAgainst);
  o.plusMinusPer60=rate(o.plusMinus);o.xgForPer60=rate(o.xgFor);
  o.xgAgainstPer60=rate(o.xgAgainst);o.xgPlusMinusPer60=rate(o.xgPlusMinus);
  o.possessionsForPer60=rate(o.possessionsFor);
  o.possessionsAgainstPer60=rate(o.possessionsAgainst);
  o.xgForPerPossession=o.possessionsFor>0?o.xgFor/o.possessionsFor:null;
  o.xgAgainstPerPossession=o.possessionsAgainst>0?o.xgAgainst/o.possessionsAgainst:null;
  const xgShots=(o.xgShotsFor||0)+(o.xgShotsAgainst||0);
  const allShots=(o.shotsFor||0)+(o.shotsAgainst||0);
  o.xgCoverage=allShots?xgShots/allShots:null;
  o.finishingFor=o.goalsFor-o.xgFor;
  o.finishingAgainst=o.goalsAgainst-o.xgAgainst;
  const poss=o.possessionsFor+o.possessionsAgainst;
  const timePart=o.seconds/(o.seconds+600);
  const possPart=poss/(poss+20);
  o.pmConfidencePct=o.seconds>0?Math.round(100*(0.68*timePart+0.32*possPart)):0;
  o.pmConfidenceLabel=o.pmConfidencePct>=65?"boa":o.pmConfidencePct>=45?"média":
    o.pmConfidencePct>=25?"baixa":"muito baixa";
  // Evidência encolhida pela amostra: taxas enormes em poucos minutos
  // não vencem uma vantagem repetida com minutos e posses reais.
  const shrink=o.pmConfidencePct/100;
  o.evidenceScore=((o.plusMinusPer60||0)+(o.xgPlusMinusPer60||0)*4)*shrink;
  const sits=Object.values(o.situations||{});
  const knownShots=sits.filter(x=>x.situacao!=="Situação desconhecida")
    .reduce((a,x)=>a+x.shotsFor+x.shotsAgainst,0);
  const nonEquality=sits.filter(x=>!["Igualdade","Situação desconhecida"].includes(x.situacao))
    .reduce((a,x)=>a+x.shotsFor+x.shotsAgainst,0);
  o.nonEqualityShare=knownShots?nonEquality/knownShots:null;
  o.contextWarning=o.nonEqualityShare!=null&&o.nonEqualityShare>=0.5&&knownShots>=4
    ?"Contexto enviesado: "+Math.round(o.nonEqualityShare*100)+"% dos remates conhecidos foram fora da igualdade."
    :"";
  return o;
}
function classifyCombo(c){
  const poss=c.possessionsFor+c.possessionsAgainst;
  const set=(code,label,reason,tone)=>{c.decisionCode=code;c.decisionLabel=label;
    c.decisionReason=reason;c.decisionTone=tone;return c;};
  if(c.seconds<MIN_RANK_SEC||poss<MIN_RANK_POSSESSIONS)
    return set("amostra-curta","Amostra curta — não decidir",
      "Menos de 5 minutos ou de 10 posses: a taxa pode ser ruído.","warn");
  const repeated=c.stints>=2&&c.seconds>=300;
  if(repeated&&c.plusMinus>0&&c.xgPlusMinus>0.25&&c.plusMinusPer60>0&&c.xgPlusMinusPer60>0)
    return set("vantagem-repetida","Vantagem repetida",
      "Positivo em golos e xG, em mais do que um período. Repetir e vigiar, sem assumir causalidade.","good");
  if(c.plusMinus<0&&c.xgPlusMinus<0&&c.xgForPer60<c.xgAgainstPer60&&
     (c.goalsAgainst>=2||c.xgAgainst>=1.5))
    return set("sofre-sem-criar","Sofre sem criar",
      "Negativo em golos e xG, com criação abaixo do concedido. Prioridade para corrigir rotação, defesa ou saída.","bad");
  if(c.plusMinus>=0&&c.xgPlusMinus<=-0.5)
    return set("resultado-sem-criacao","Resultado sem criação",
      "O marcador protege o sete, mas o xG diz que foi dominado. Finalização/GR podem estar a esconder o problema.","warn");
  if(c.xgPlusMinus>=0.5&&c.plusMinus<=0)
    return set("cria-sem-retorno","Cria sem retorno",
      "Cria vantagem esperada mas não a converte em marcador. Rever finalização, GR adversária e perdas no fim da posse.","warn");
  if(c.plusMinus>0&&c.xgPlusMinus>0)
    return set("vantagem-a-confirmar","Vantagem a confirmar",
      "Positivo em golos e xG, mas ainda sem repetição suficiente para fechar a leitura.","good");
  if(c.plusMinus<0&&c.xgPlusMinus<0)
    return set("negativo","Sete negativo",
      "Negativo em golos e xG. Não é só azar de finalização.","bad");
  return set("equilibrado","Equilibrado",
    "Golos e xG não apontam uma vantagem clara.","neutral");
}
function classifyIndividual(r){
  const poss=r.possessionsFor+r.possessionsAgainst;
  const set=(code,label,reason,tone)=>{r.decisionCode=code;r.decisionLabel=label;
    r.decisionReason=reason;r.decisionTone=tone;return r;};
  if(r.seconds<MIN_RANK_SEC||poss<MIN_RANK_POSSESSIONS||r.pmConfidencePct<25)
    return set("amostra-curta","Amostra curta — não decidir",
      "Poucos minutos/posses: Plus/Minus ainda é ruído.","warn");
  const collectiveGood=r.plusMinusPer60>0&&r.xgPlusMinusPer60>0;
  const collectiveBad=r.plusMinusPer60<0&&r.xgPlusMinusPer60<0;
  const individualGood=r.rating!=null&&r.rating>=6.8&&
    (r.contributionPer60==null||r.contributionPer60>0);
  const individualBad=r.rating!=null&&r.rating<6.2&&
    (r.contributionPer60==null||r.contributionPer60<0);
  if(collectiveGood&&individualGood)
    return set("confirma-positivo","Impacto confirma o individual",
      "Equipa ganha golos/xG com ela e o rating individual também é positivo.","good");
  if(collectiveBad&&individualBad)
    return set("confirma-negativo","Impacto confirma o alerta",
      "Equipa perde golos/xG com ela e o rating individual também é negativo.","bad");
  if(collectiveGood&&individualBad)
    return set("coletivo-acima-individual","Coletivo acima do individual",
      "O sete rende, mas a produção individual não acompanha: colegas, GR ou contexto podem estar a carregar o número.","warn");
  if(collectiveBad&&individualGood)
    return set("individual-acima-coletivo","Produz, mas o sete sofre",
      "Rating positivo com Plus/Minus/xG negativos: não culpar a atleta sem olhar colegas, adversário e situação.","warn");
  if(r.plusMinus>=0&&r.xgPlusMinus<=-0.5)
    return set("resultado-sem-criacao","Resultado sem criação",
      "Marcador favorável contra xG desfavorável: leitura frágil.","warn");
  if(r.xgPlusMinus>=0.5&&r.plusMinus<=0)
    return set("cria-sem-retorno","Cria sem retorno",
      "xG favorável sem vantagem no marcador: finalização/GR/contexto a separar.","warn");
  if(collectiveGood)
    return set("positivo","Impacto positivo",
      "Golos e xG positivos em campo; confirmar com rating e situação.","good");
  if(collectiveBad)
    return set("negativo","Impacto negativo",
      "Golos e xG negativos em campo; confirmar com rating e situação.","bad");
  return set("equilibrado","Equilibrado",
    "Sem sinal colectivo claro; o rating decide a pergunta seguinte.","neutral");
}
function plusMinusStats(game,options){
  const g=game||{},opts=options||{};
  const now=clampSec(opts.nowSec!=null?opts.nowSec:
    (g.finished?3600:((Number(g.part)||1)-1)*1800+(Number(g.clockElapsed)||0)));
  const stints=sanitizeStints(g);
  const idx=rosterIndex(g);
  const events=(g.events||[]).filter(e=>e&&TEAMS.includes(e.equipa)&&!isAnnulled(e));
  const possessions=Array.isArray(opts.possessions)?opts.possessions:[];
  const coverageStart=g.plusMinusCoverageStart!=null?clampSec(g.plusMinusCoverageStart):
    (stints.length?Math.min(...stints.map(s=>s.inicio)):null);
  const partial=coverageStart!=null&&coverageStart>0;
  const coverageTeams={};
  TEAMS.forEach(team=>{
    const intervals=stints.filter(s=>s.equipa===team).map(s=>({
      start:Math.max(coverageStart||0,s.inicio),end:Math.min(now,s.fim==null?now:s.fim),
      exact:s.jogadoras.length===7})).filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start);
    let exactSeconds=0,nonExactSeconds=0,coveredSeconds=0;
    /** @type {any} */ let curStart=null;
    /** @type {any} */ let curEnd=null;
    intervals.forEach(x=>{if(x.exact)exactSeconds+=x.end-x.start;else nonExactSeconds+=x.end-x.start;
      if(curStart==null){curStart=x.start;curEnd=x.end;}
      else if(x.start<=curEnd)curEnd=Math.max(curEnd,x.end);
      else{coveredSeconds+=curEnd-curStart;curStart=x.start;curEnd=x.end;}});
    if(curStart!=null)coveredSeconds+=curEnd-curStart;
    const windowSeconds=coverageStart==null?0:Math.max(0,now-coverageStart);
    coverageTeams[team]={windowSeconds,coveredSeconds,exactSevenSeconds:exactSeconds,
      nonExactSeconds,gapSeconds:Math.max(0,windowSeconds-coveredSeconds),
      exactSevenPct:windowSeconds?exactSeconds/windowSeconds:null,
      shots:0,shotsAttributedExact:0,shotsSnapshot:0,shotsStint:0,
      shotsConflict:0,shotsUnattributed:0,possessions:0,
      possessionsAttributedExact:0,possessionsUnattributed:0};
  });
  const coverage={available:stints.length>0,partial,startSec:coverageStart,
    stints:stints.length,exactSevenStints:stints.filter(s=>s.jogadoras.length===7).length,
    teams:coverageTeams,
    minRankMinutes:MIN_RANK_SEC/60,minRankPossessions:MIN_RANK_POSSESSIONS,
    note:!stints.length?"Sem histórico de sete em campo neste jogo: Plus/Minus não é inventado a partir do plantel actual."
      :partial?"Cobertura parcial: o histórico de sete em campo começa aos "+Math.floor(coverageStart/60)+"'"+String(coverageStart%60).padStart(2,"0")+". O período anterior não entra."
      :"Histórico de sete em campo desde o início do registo."};

  const collective={};
  TEAMS.forEach(team=>{
    const combos=new Map();
    stints.filter(s=>s.equipa===team&&s.jogadoras.length===7).forEach(s=>{
      const key=s.jogadoras.join("|");
      const row=combos.get(key)||{key,equipa:team,jogadoras:[...s.jogadoras],
        players:s.jogadoras.map(k=>idx[team].get(k)||{key:k,numero:"",nome:k}),
        stints:0,...emptyLine()};
      row.stints++;
      row.seconds+=Math.max(0,(s.fim==null?now:s.fim)-s.inicio);
      combos.set(key,row);
    });
    collective[team]={combos:[...combos.values()],highlights:{}};
  });

  const individual={};
  TEAMS.forEach(team=>{
    individual[team]=[...idx[team].values()].map(pl=>({
      ...pl,...emptyLine(),situations:{},rating:null,confidencePct:null,
      pointsAbsolute:null,contributionPer60:null}));
  });
  const indByKey={};
  TEAMS.forEach(team=>individual[team].forEach(row=>{indByKey[team+"|"+row.key]=row;}));

  stints.forEach(s=>{
    const dur=Math.max(0,(s.fim==null?now:s.fim)-s.inicio);
    s.jogadoras.forEach(k=>{const row=indByKey[s.equipa+"|"+k];if(row)row.seconds+=dur;});
  });

  const comboFor=(team,players,createSnapshot=false)=>{
    if(!players||players.length!==7)return null;
    const key=sortedKeys(players).join("|");
    let combo=collective[team].combos.find(c=>c.key===key)||null;
    if(!combo&&createSnapshot){
      combo={key,equipa:team,jogadoras:sortedKeys(players),
        players:sortedKeys(players).map(k=>idx[team].get(k)||{key:k,numero:"",nome:k}),
        stints:0,snapshotOnly:true,...emptyLine()};
      collective[team].combos.push(combo);
    }
    return combo;
  };
  const playersForEvent=(team,e)=>{
    const snap=e&&e.lineups&&Array.isArray(e.lineups[team])?sortedKeys(e.lineups[team])
      .filter(k=>idx[team].has(k)):null;
    const stint=stintAt(stints,team,e&&e.t);
    const stintPlayers=stint?stint.jogadoras:[];
    if(snap&&snap.length)return {players:snap,source:"snapshot",
      conflict:stintPlayers.length>0&&!sameSet(snap,stintPlayers)};
    return {players:stintPlayers,source:stintPlayers.length?"stint":"none",conflict:false};
  };

  events.filter(e=>SHOTS.includes(e.resultado)).forEach(e=>{
    const rawXg=xgOf(e), knownXg=rawXg!=null, xg=rawXg||0;
    TEAMS.forEach(team=>{
      const attribution=playersForEvent(team,e),players=attribution.players;
      const cov=coverageTeams[team];cov.shots++;
      if(players.length===7)cov.shotsAttributedExact++;else cov.shotsUnattributed++;
      if(attribution.source==="snapshot")cov.shotsSnapshot++;
      if(attribution.source==="stint")cov.shotsStint++;
      if(attribution.conflict)cov.shotsConflict++;
      const own=e.equipa===team;
      const combo=comboFor(team,players,attribution.source==="snapshot");
      if(combo){
        if(own){combo.shotsFor++;if(knownXg){combo.xgFor+=xg;combo.xgShotsFor++;}else combo.xgUnknownFor++;if(e.resultado==="Golo")combo.goalsFor++;}
        else{combo.shotsAgainst++;if(knownXg){combo.xgAgainst+=xg;combo.xgShotsAgainst++;}else combo.xgUnknownAgainst++;if(e.resultado==="Golo")combo.goalsAgainst++;}
        addSituation(combo,e,own,xg,knownXg);
      }
      players.forEach(k=>{
        const row=indByKey[team+"|"+k];if(!row)return;
        if(own){row.shotsFor++;if(knownXg){row.xgFor+=xg;row.xgShotsFor++;}else row.xgUnknownFor++;if(e.resultado==="Golo")row.goalsFor++;}
        else{row.shotsAgainst++;if(knownXg){row.xgAgainst+=xg;row.xgShotsAgainst++;}else row.xgUnknownAgainst++;if(e.resultado==="Golo")row.goalsAgainst++;}
        addSituation(row,e,own,xg,knownXg);
      });
    });
  });

  possessions.filter(p=>p&&TEAMS.includes(p.equipa)&&hasTime({t:p.inicio})).forEach(p=>{
    TEAMS.forEach(team=>{
      const stint=stintAt(stints,team,p.inicio);
      const players=stint?stint.jogadoras:[];
      const cov=coverageTeams[team];cov.possessions++;
      if(players.length===7)cov.possessionsAttributedExact++;else cov.possessionsUnattributed++;
      const own=p.equipa===team;
      const combo=comboFor(team,players);
      if(combo){if(own)combo.possessionsFor++;else combo.possessionsAgainst++;}
      players.forEach(k=>{const row=indByKey[team+"|"+k];if(!row)return;
        if(own)row.possessionsFor++;else row.possessionsAgainst++;});
    });
  });

  TEAMS.forEach(team=>{
    collective[team].combos.forEach(row=>{
      finishLine(row);
      row.sampleOk=row.seconds>=MIN_RANK_SEC&&(row.possessionsFor+row.possessionsAgainst)>=MIN_RANK_POSSESSIONS;
      row.sampleLabel=row.sampleOk?"amostra mínima (5 min + 10 posses)":"amostra pequena — ruído";
    });
    collective[team].combos.sort((a,b)=>Number(b.sampleOk)-Number(a.sampleOk)||
      b.evidenceScore-a.evidenceScore||b.seconds-a.seconds);
    const eligible=collective[team].combos.filter(c=>c.sampleOk);
    const pool=eligible.length?eligible:collective[team].combos;
    const pick=(sortFn)=>pool.length?[...pool].sort(sortFn)[0]:null;
    const rate=(c,k)=>c[k]==null?-999:c[k];
    collective[team].highlights={
      mostScored:pick((a,b)=>rate(b,"goalsForPer60")-rate(a,"goalsForPer60")||b.goalsFor-a.goalsFor||b.seconds-a.seconds),
      leastScored:pick((a,b)=>rate(a,"goalsForPer60")-rate(b,"goalsForPer60")||a.goalsFor-b.goalsFor||b.seconds-a.seconds),
      leastConceded:pick((a,b)=>rate(a,"goalsAgainstPer60")-rate(b,"goalsAgainstPer60")||a.goalsAgainst-b.goalsAgainst||b.seconds-a.seconds),
      mostConceded:pick((a,b)=>rate(b,"goalsAgainstPer60")-rate(a,"goalsAgainstPer60")||b.goalsAgainst-a.goalsAgainst||b.seconds-a.seconds),
      eligible:eligible.length,provisional:!eligible.length&&pool.length>0
    };
    collective[team].combos.forEach(classifyCombo);
    const byCode=code=>collective[team].combos.filter(c=>c.decisionCode===code)
      .sort((a,b)=>b.evidenceScore-a.evidenceScore||b.seconds-a.seconds);
    collective[team].decision={
      repeatedAdvantage:byCode("vantagem-repetida"),
      advantageToConfirm:byCode("vantagem-a-confirmar"),
      suffersWithoutCreating:byCode("sofre-sem-criar")
        .sort((a,b)=>a.evidenceScore-b.evidenceScore||b.seconds-a.seconds),
      createsWithoutReturn:byCode("cria-sem-retorno"),
      resultWithoutCreation:byCode("resultado-sem-criacao"),
      negative:byCode("negativo")
        .sort((a,b)=>a.evidenceScore-b.evidenceScore||b.seconds-a.seconds)
    };
    individual[team].forEach(row=>{
      finishLine(row);
      const supplied=opts.ratings&&(opts.ratings[team+"|"+row.key]||
        (opts.ratings[team]&&opts.ratings[team][row.key]));
      if(supplied){
        row.rating=supplied.rating!=null?supplied.rating:row.rating;
        row.confidencePct=supplied.confidencePct!=null?supplied.confidencePct:row.confidencePct;
        row.pointsAbsolute=supplied.pointsAbsolute!=null?supplied.pointsAbsolute:
          supplied.ptsAbsolute!=null?supplied.ptsAbsolute:row.pointsAbsolute;
        row.contributionPer60=supplied.contributionPer60!=null?supplied.contributionPer60:
          supplied.deltaPer60!=null?supplied.deltaPer60:row.contributionPer60;
      }
      row.sampleOk=row.seconds>=MIN_RANK_SEC&&(row.possessionsFor+row.possessionsAgainst)>=MIN_RANK_POSSESSIONS;
      row.sampleLabel=row.sampleOk?"amostra mínima (5 min + 10 posses)":"amostra pequena — ruído";
      classifyIndividual(row);
    });
    individual[team].sort((a,b)=>Number(b.sampleOk)-Number(a.sampleOk)||
      b.evidenceScore-a.evidenceScore||b.plusMinus-a.plusMinus||b.seconds-a.seconds);
  });
  const decision={collective:{},individual:{}};
  TEAMS.forEach(team=>{
    decision.collective[team]=collective[team].decision;
    const rows=individual[team].filter(r=>r.seconds>0);
    const byCode=codes=>rows.filter(r=>codes.includes(r.decisionCode))
      .sort((a,b)=>Math.abs(b.evidenceScore)-Math.abs(a.evidenceScore)||b.seconds-a.seconds);
    decision.individual[team]={
      confirms:byCode(["confirma-positivo","confirma-negativo"]),
      contradicts:byCode(["coletivo-acima-individual","individual-acima-coletivo",
        "resultado-sem-criacao","cria-sem-retorno"]),
      positive:byCode(["confirma-positivo","positivo"]),
      negative:byCode(["confirma-negativo","negativo"])
    };
  });

  return {coverage,collective,individual,decision,nowSec:now,minRankSec:MIN_RANK_SEC,minRankPossessions:MIN_RANK_POSSESSIONS};
}
function signed(v,digits){
  if(v==null||!isFinite(Number(v)))return "—";
  const n=Number(v),s=Math.abs(n).toFixed(digits||0).replace(".",",");
  return (n>0?"+":n<0?"−":"")+s;
}
function plusMinusText(game,options){
  const st=plusMinusStats(game,options||{});
  if(!st.coverage.available)return "Plus/Minus: "+st.coverage.note;
  const names={MinhaEquipa:(game&&game.teamName)||"A minha equipa",
    "Adversário":(game&&game.oppName)||"Adversário"};
  const lines=["Plus/Minus — "+st.coverage.note,
    "Amostra mínima para destaques do sete: "+st.coverage.minRankMinutes+" minutos e "+st.coverage.minRankPossessions+" posses; abaixo disso é ruído e qualquer destaque é provisório. xG Plus/Minus soma só remates com xG conhecido. Plus/Minus não prova causalidade: depende de colegas, adversário, GR, minutos e situação numérica."];
  TEAMS.forEach(team=>{
    const h=st.collective[team].highlights;
    const fmt=(label,c,metric)=>c?label+": "+c.players.map(p=>p.numero+" "+p.nome).join(", ")+
      " · "+Math.floor(c.minutes)+"' · "+metric(c):label+": sem sete exacto registado";
    lines.push(names[team]+" — "+fmt("marcou mais",h.mostScored,c=>c.goalsFor+" golos marcados")+
      "; "+fmt("marcou menos",h.leastScored,c=>c.goalsFor+" golos marcados")+
      "; "+fmt("sofreu menos",h.leastConceded,c=>c.goalsAgainst+" golos sofridos")+
      "; "+fmt("sofreu mais",h.mostConceded,c=>c.goalsAgainst+" golos sofridos")+".");
    const dec=st.decision.collective[team];
    const comboNames=c=>c.players.map(p=>p.numero+" "+p.nome).join(", ");
    if(dec.repeatedAdvantage.length)lines.push(names[team]+" decisão — vantagem repetida: "+
      dec.repeatedAdvantage.map(c=>comboNames(c)+" ("+signed(c.plusMinus)+", xG "+signed(c.xgPlusMinus,2)+
      ", "+Math.floor(c.minutes)+"', confiança "+c.pmConfidencePct+"%)").join("; ")+".");
    if(dec.suffersWithoutCreating.length)lines.push(names[team]+" decisão — sofre sem criar: "+
      dec.suffersWithoutCreating.map(c=>comboNames(c)+" ("+signed(c.plusMinus)+", xG "+signed(c.xgPlusMinus,2)+
      ", "+Math.floor(c.minutes)+"', confiança "+c.pmConfidencePct+"%)").join("; ")+".");
    const top=st.individual[team].filter(r=>r.seconds>0).slice(0,3);
    if(top.length)lines.push(names[team]+" individual: "+top.map(r=>
      r.numero+" "+r.nome+" "+signed(r.plusMinus)+" ("+signed(r.plusMinusPer60,1)+"/60, xG "+signed(r.xgPlusMinus,2)+", "+Math.floor(r.minutes)+"')").join("; ")+".");
  });
  return lines.join("\n");
}
export const HandballPlusMinus=Object.freeze({
  TEAMS:Object.freeze(TEAMS.slice()),MIN_RANK_SEC,MIN_RANK_POSSESSIONS,courtKey,shortName,
  sanitizeStints,syncLineupStints,closeLineupStints,lineupSnapshot,
  plusMinusStats,plusMinusText,signed,classifyCombo,classifyIndividual
});
export { syncLineupStints,closeLineupStints,lineupSnapshot,plusMinusStats,plusMinusText };
