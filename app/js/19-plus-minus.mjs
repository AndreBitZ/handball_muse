// handball_muse modulo 19-plus-minus.mjs
// Plus/Minus colectivo (sete exacto) e individual. O historico de sete
// em campo nasce em lineupStints; jogos antigos sem esse historico ficam
// assinalados como sem cobertura, nunca reconstruidos por adivinhacao.
import { semAcentos, xgOf } from "./01-utils-xg.mjs?v=v8.41.0";

const TEAMS=["MinhaEquipa","Adversário"];
const SHOTS=["Golo","Defesa","Fora / Poste"];
const MIN_RANK_SEC=180;
const clampSec=v=>Math.max(0,Math.min(3600,Math.round(Number(v)||0)));
const courtKey=pl=>String(pl&&pl[2]||pl&&pl[1]||"");
const shortName=n=>{const w=semAcentos(String(n||"")).split(/\s+/).filter(Boolean);
  return w.length>1?w[0]+" "+w[w.length-1]:(w[0]||"");};
const sameSet=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sortedKeys=a=>[...new Set((Array.isArray(a)?a:[]).map(String).filter(Boolean))].sort();
const isAnnulled=e=>!!e&&(e.anulado||String(e.resultado||"").includes("anulado"));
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
    possessionsFor:0,possessionsAgainst:0,possessionDiff:0,
    goalsForPer60:null,goalsAgainstPer60:null,plusMinusPer60:null,
    xgForPer60:null,xgAgainstPer60:null,xgPlusMinusPer60:null,
    possessionsForPer60:null,possessionsAgainstPer60:null};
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
  return o;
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
  const coverage={available:stints.length>0,partial,startSec:coverageStart,
    stints:stints.length,exactSevenStints:stints.filter(s=>s.jogadoras.length===7).length,
    minRankMinutes:MIN_RANK_SEC/60,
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

  const comboFor=(team,players)=>{
    if(!players||players.length!==7)return null;
    return collective[team].combos.find(c=>c.key===sortedKeys(players).join("|"))||null;
  };
  const playersForEvent=(team,e)=>{
    const snap=e&&e.lineups&&Array.isArray(e.lineups[team])?sortedKeys(e.lineups[team])
      .filter(k=>idx[team].has(k)):null;
    if(snap&&snap.length)return snap;
    const stint=stintAt(stints,team,e&&e.t);
    return stint?stint.jogadoras:[];
  };

  events.filter(e=>SHOTS.includes(e.resultado)).forEach(e=>{
    const xg=xgOf(e)||0;
    TEAMS.forEach(team=>{
      const players=playersForEvent(team,e);
      const own=e.equipa===team;
      const combo=comboFor(team,players);
      if(combo){
        if(own){combo.shotsFor++;combo.xgFor+=xg;if(e.resultado==="Golo")combo.goalsFor++;}
        else{combo.shotsAgainst++;combo.xgAgainst+=xg;if(e.resultado==="Golo")combo.goalsAgainst++;}
      }
      players.forEach(k=>{
        const row=indByKey[team+"|"+k];if(!row)return;
        if(own){row.shotsFor++;row.xgFor+=xg;if(e.resultado==="Golo")row.goalsFor++;}
        else{row.shotsAgainst++;row.xgAgainst+=xg;if(e.resultado==="Golo")row.goalsAgainst++;}
        const sit=e.situacao||"Situação desconhecida";
        const sr=row.situations[sit]=row.situations[sit]||{situacao:sit,goalsFor:0,goalsAgainst:0,
          plusMinus:0,xgFor:0,xgAgainst:0,xgPlusMinus:0,shotsFor:0,shotsAgainst:0};
        if(own){sr.shotsFor++;sr.xgFor+=xg;if(e.resultado==="Golo")sr.goalsFor++;}
        else{sr.shotsAgainst++;sr.xgAgainst+=xg;if(e.resultado==="Golo")sr.goalsAgainst++;}
        sr.plusMinus=sr.goalsFor-sr.goalsAgainst;
        sr.xgPlusMinus=sr.xgFor-sr.xgAgainst;
      });
    });
  });

  possessions.filter(p=>p&&TEAMS.includes(p.equipa)&&hasTime({t:p.inicio})).forEach(p=>{
    TEAMS.forEach(team=>{
      const stint=stintAt(stints,team,p.inicio);
      const players=stint?stint.jogadoras:[];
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
      row.sampleOk=row.seconds>=MIN_RANK_SEC;
      row.sampleLabel=row.sampleOk?"amostra mínima":"amostra pequena — ruído";
    });
    collective[team].combos.sort((a,b)=>
      (b.plusMinusPer60??-999)-(a.plusMinusPer60??-999)||b.seconds-a.seconds);
    const eligible=collective[team].combos.filter(c=>c.sampleOk);
    const pool=eligible.length?eligible:collective[team].combos;
    const pick=(sortFn)=>pool.length?[...pool].sort(sortFn)[0]:null;
    collective[team].highlights={
      mostScored:pick((a,b)=>b.goalsFor-a.goalsFor||(b.goalsForPer60||0)-(a.goalsForPer60||0)||b.seconds-a.seconds),
      leastScored:pick((a,b)=>a.goalsFor-b.goalsFor||(a.goalsForPer60||0)-(b.goalsForPer60||0)||b.seconds-a.seconds),
      leastConceded:pick((a,b)=>a.goalsAgainst-b.goalsAgainst||(a.goalsAgainstPer60||0)-(b.goalsAgainstPer60||0)||b.seconds-a.seconds),
      mostConceded:pick((a,b)=>b.goalsAgainst-a.goalsAgainst||(b.goalsAgainstPer60||0)-(a.goalsAgainstPer60||0)||b.seconds-a.seconds),
      eligible:eligible.length,provisional:!eligible.length&&pool.length>0
    };
    individual[team].forEach(row=>finishLine(row));
    individual[team].sort((a,b)=>(b.plusMinusPer60??-999)-(a.plusMinusPer60??-999)||
      b.plusMinus-a.plusMinus||b.seconds-a.seconds);
  });

  return {coverage,collective,individual,nowSec:now,minRankSec:MIN_RANK_SEC};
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
    "Amostra mínima para destaques do sete: "+st.coverage.minRankMinutes+" minutos; abaixo disso é ruído. Plus/Minus não prova causalidade: depende de colegas, adversário, GR, minutos e situação numérica."];
  TEAMS.forEach(team=>{
    const h=st.collective[team].highlights;
    const fmt=(label,c,metric)=>c?label+": "+c.players.map(p=>p.numero+" "+p.nome).join(", ")+
      " · "+Math.floor(c.minutes)+"' · "+metric(c):label+": sem sete exacto registado";
    lines.push(names[team]+" — "+fmt("marcou mais",h.mostScored,c=>c.goalsFor+" golos marcados")+
      "; "+fmt("marcou menos",h.leastScored,c=>c.goalsFor+" golos marcados")+
      "; "+fmt("sofreu menos",h.leastConceded,c=>c.goalsAgainst+" golos sofridos")+
      "; "+fmt("sofreu mais",h.mostConceded,c=>c.goalsAgainst+" golos sofridos")+".");
    const top=st.individual[team].filter(r=>r.seconds>0).slice(0,3);
    if(top.length)lines.push(names[team]+" individual: "+top.map(r=>
      r.numero+" "+r.nome+" "+signed(r.plusMinus)+" ("+signed(r.plusMinusPer60,1)+"/60, xG "+signed(r.xgPlusMinus,2)+", "+Math.floor(r.minutes)+"')").join("; ")+".");
  });
  return lines.join("\n");
}
export const HandballPlusMinus=Object.freeze({
  TEAMS:Object.freeze(TEAMS.slice()),MIN_RANK_SEC,courtKey,shortName,
  sanitizeStints,syncLineupStints,closeLineupStints,lineupSnapshot,
  plusMinusStats,plusMinusText,signed
});
export { syncLineupStints,closeLineupStints,lineupSnapshot,plusMinusStats,plusMinusText };
