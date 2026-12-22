// Etapa 8: leitura de decisao. Modulo puro: alertas simetricos, alvos
// pre-jogo e relatorio texto completo. Sem dados embebidos; nomes vem do jogo.
import { SHOT_RESULTS, SITUACOES, escHtml, pairInfo, xgOf, isAnnulledEvent, isLossEventForTeam } from "./01-utils-xg.mjs?v=v8.74.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.74.0";
const TEAMS=["MinhaEquipa","Adversário"], LOSSES=["Perda Bola","Falha Técnica","Roubo Sofrido"];
const nameOf=(g,k)=>k==="MinhaEquipa"?(g.teamName||"A minha equipa"):(g.oppName||"Adversário");
const other=k=>k==="MinhaEquipa"?"Adversário":"MinhaEquipa";
const pct=(a,b)=>b?Math.round(100*a/b):0, f2=x=>Number(x||0).toFixed(2).replace(".",",");
function stats(g,k){
 const all=(g.events||[]).filter(e=>!isAnnulledEvent(e));
 const ev=all.filter(e=>e.equipa===k), shots=ev.filter(e=>SHOT_RESULTS.includes(e.resultado));
 const lossesList=all.filter(e=>isLossEventForTeam(e,k));
 const goals=shots.filter(e=>e.resultado==="Golo").length;
 const scorers={}; ev.filter(e=>e.resultado==="Golo"&&e.jogadora).forEach(e=>{const key=(e.numero??"")+" "+e.jogadora;scorers[key]=(scorers[key]||0)+1;});
 const ranked=Object.entries(scorers).sort((a,b)=>b[1]-a[1]);
 const faced=all.filter(e=>e.equipa!==k&&["Golo","Defesa"].includes(e.resultado));
 const saves=faced.filter(e=>e.resultado==="Defesa").length, conceded=faced.filter(e=>e.resultado==="Golo").length;
 const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
 const xgShots=shots.filter(e=>xgOf(e)!=null).length;
 const grXgShots=faced.filter(e=>xgOf(e)!=null).length;
 const concededKnownXg=faced.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length;
 const part=g.part||1;
 return {goals,shots:shots.length,xgShots,xgUnknown:shots.length-xgShots,eff:shots.length?goals/shots.length:0,xg:shots.reduce((a,e)=>a+(xgOf(e)||0),0),
  losses:lossesList.length,
  lossesPart:lossesList.filter(e=>(e.parte||1)===part).length,
  excl:ev.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length,
  seteWon:ev.filter(e=>e.resultado==="7m").length,
  seteConc:all.filter(e=>e.equipa!==k&&e.resultado==="7m").length,
  timeouts:ev.filter(e=>e.resultado==="Time-out").length,
  timeoutsPart:ev.filter(e=>e.resultado==="Time-out"&&(e.parte||1)===part).length,
  top1:ranked[0]||null,top2:ranked.slice(0,2).reduce((a,x)=>a+x[1],0),
  trio:ranked.slice(0,3).reduce((a,x)=>a+x[1],0),ranked,
  blocosFeitos:all.filter(e=>pairInfo(e)?.kind==="bloco"&&pairInfo(e).maker.equipa===k).length,
  blocosSofridos:all.filter(e=>pairInfo(e)?.kind==="bloco"&&pairInfo(e).victim.equipa===k).length,
  roubosFeitos:all.filter(e=>pairInfo(e)?.kind==="roubo"&&pairInfo(e).maker.equipa===k).length,
  roubosSofridos:all.filter(e=>pairInfo(e)?.kind==="roubo"&&pairInfo(e).victim.equipa===k).length,
  gr:{faced:faced.length,saves,conceded,eff:faced.length?saves/faced.length:0,
      pontos:grXgShots?100+10*(xgFaced-concededKnownXg):null,xgFaced,xgShots:grXgShots,concededKnownXg}};
}
function activeExclusions(g){
 const now=Math.max(0,...(g.events||[]).map(e=>e.t||0));
 return Object.fromEntries(TEAMS.map(k=>[k,(g.events||[]).filter(e=>!isAnnulledEvent(e)&&e.equipa===k&&e.resultado==="Exclusão 2'"&&(e.parte||1)===(g.part||1)&&now-(e.t||0)<120).length]));
}
export function decisionAlerts(g){
 g=g||{}; const S=Object.fromEntries(TEAMS.map(k=>[k,stats(g,k)]));
 const poss=HandballPossessions.stats(g), active=activeExclusions(g), out=[];
 const add=(sev,kind,text)=>out.push({sev,kind,text});
 TEAMS.forEach(k=>{const o=other(k),s=S[k],r=S[o],n=nameOf(g,k),rn=nameOf(g,o),mine=k==="MinhaEquipa";
  if(s.goals>=8&&s.trio/s.goals>=0.6)add(mine?2:3,mine?"forca":"ameaca",
   `${mine?"Força":"Ameaça"} ${n}: trio com ${s.trio}/${s.goals} golos (${pct(s.trio,s.goals)}%, n=${s.goals}). ${mine?"Manter referências; preparar alternativa se ajustarem.":"Ajustar marcações nas referências."}`);
  if(s.lossesPart>=8)add(mine?3:2,mine?"ameaca":"oportunidade",
   `${mine?"Risco":"Oportunidade"} perdas ${n}: ${s.lossesPart} nesta parte (limiar 8). ${mine?"Proteger a bola e simplificar saída.":"Pressionar a saída e atacar transição."}`);
  if(s.excl>=3)add(mine?3:2,mine?"ameaca":"oportunidade",`Disciplina ${n}: ${s.excl} exclusões/desqualificações. ${mine?"Defender sem contacto desnecessário.":"Atacar contacto e 7m com critério."}`);
  if(s.seteConc>=4)add(mine?2:1,mine?"ameaca":"oportunidade",`7m concedidos por ${n}: ${s.seteConc} (limiar 4).`);
  if(s.shots>=12&&s.eff<=0.45)add(mine?2:2,mine?"ameaca":"oportunidade",`Eficácia ${n}: ${s.goals}/${s.shots} (${pct(s.goals,s.shots)}%, n=${s.shots}). ${mine?"Melhorar selecção/zona do remate.":"Manter remates contestados; não oferecer CA/7m."}`);
  if(s.shots>=12&&s.eff>=0.68)add(mine?1:3,mine?"forca":"ameaca",`Eficácia alta ${n}: ${s.goals}/${s.shots} (${pct(s.goals,s.shots)}%, n=${s.shots}). ${mine?"Repetir o que cria estes remates.":"Mudar sistema/ajuda antes de insistir."}`);
  if(s.gr.faced>=10&&s.gr.pontos<92)add(mine?2:2,mine?"ameaca":"oportunidade",`GR ${n} fraca até aqui: Pontos GR ${f2(s.gr.pontos)}, ${s.gr.saves}/${s.gr.faced} defesas (n=${s.gr.faced}). ${mine?"Proteger GR com bloco/ajuda ou trocar.":"Insistir nas zonas que já entraram."}`);
  if(s.gr.faced>=10&&s.gr.pontos>=108)add(mine?1:3,mine?"forca":"ameaca",`GR ${n} forte: Pontos GR ${f2(s.gr.pontos)}, ${s.gr.saves}/${s.gr.faced} defesas (n=${s.gr.faced}). ${mine?"Manter desenho defensivo.":"Mudar zona/ritmo do remate, evitar repetição."}`);
  const used=s.timeouts,left=Math.max(0,3-used);
  if(used>=2)add(left===0?3:2,"timeout",`Time-outs ${n}: ${used} usados, ${left} restantes no total registado${s.timeoutsPart>=2?" e 2 nesta parte":""}. Confirmar com mesa se algum não foi registado.`);
  const byPlayer={};(g.events||[]).filter(e=>!isAnnulledEvent(e)&&e.equipa===k&&e.resultado==="Exclusão 2'"&&e.jogadora)
   .forEach(e=>{const key=(e.numero??"")+" "+e.jogadora;byPlayer[key]=(byPlayer[key]||0)+1;});
  Object.entries(byPlayer).filter(([,v])=>v>=2).forEach(([player,v])=>add(mine?3:2,mine?"ameaca":"oportunidade",
   `${player} (${n}) com ${v} exclusões: próxima pode desqualificar. ${mine?"Proteger/trocar na defesa.":"Atacar o seu lado com critério."}`));
  if(active[k]>active[o])add(mine?3:2,mine?"inferioridade":"superioridade",
   `${mine?"Inferioridade nossa":"Superioridade nossa"} actual: ${n} com ${active[k]} exclusão(ões) activa(s) contra ${active[o]} de ${rn}. ${mine?"Alongar posse e proteger centro.":"Acelerar, fixar e procurar pivot/ponta livre."}`);
 });
 const L=S.MinhaEquipa,A=S["Adversário"];
 if(L.shots+A.shots>=20&&Math.abs(L.xg-A.xg)>=1.5){
  const mineAhead=L.xg>A.xg;
  add(2,mineAhead?"oportunidade":"ameaca",mineAhead?
   `Estrutura a favor: xG total ${f2(L.xg)} (n=${L.xgShots} com xG) contra ${f2(A.xg)} (n=${A.xgShots} com xG). Não desmontar o plano por finalização.`
   :`Estrutura contra: xG total ${f2(L.xg)} (n=${L.xgShots} com xG) contra ${f2(A.xg)} (n=${A.xgShots} com xG). Mudar sistema/criação, não só finalização.`);
 }
 const pL=poss.MinhaEquipa,pA=poss["Adversário"];
 if(pL.posses>=10&&pA.posses>=10&&Math.abs(pL.golosPorPosse-pA.golosPorPosse)>=0.18){
  const mineAhead=pL.golosPorPosse>pA.golosPorPosse;
  add(2,"posses",`Eficiência por posse ${mineAhead?"a favor":"contra"}: ${f2(pL.golosPorPosse)} golos/posse em ${pL.posses} contra ${f2(pA.golosPorPosse)} em ${pA.posses}.`);
 }
 const elapsed=Math.max(0,...(g.events||[]).map(e=>e.t||0));
 if(elapsed>=600){
  const pace=(pL.paceSimples+pA.paceSimples)/(elapsed/600),recent=(g.events||[]).filter(e=>!isAnnulledEvent(e)&&(e.t||0)>=elapsed-600&&
   (SHOT_RESULTS.includes(e.resultado)||["Perda Bola","Falha Técnica"].includes(e.resultado)||pairInfo(e))).length;
  if(recent>=pace*1.35&&recent>=18)add(1,"ritmo",`Ritmo a subir: ${recent} acções PACE simples nos últimos 10 min contra média de ${f2(pace)}/10 min. Decidir se interessa acelerar ou travar.`);
  if(recent<=pace*0.65&&pace>=12)add(1,"ritmo",`Ritmo a cair: ${recent} acções PACE simples nos últimos 10 min contra média de ${f2(pace)}/10 min.`);
 }
 return out.sort((a,b)=>b.sev-a.sev).slice(0,8);
}
export const TARGET_DEFS=Object.freeze([
 {key:"goalsAgainst",label:"Sofrer no máximo",unit:"golos",op:"<="},
 {key:"goalsFor",label:"Marcar pelo menos",unit:"golos",op:">="},
 {key:"oppTrio",label:"Trio adversário no máximo",unit:"golos",op:"<="},
 {key:"oppTop2",label:"Dupla adversária no máximo",unit:"golos",op:"<="},
 {key:"lossesFor",label:"Perdas nossas no máximo",unit:"perdas",op:"<="},
 {key:"effFor",label:"Eficácia nossa pelo menos",unit:"%",op:">="},
 {key:"possEffFor",label:"Golos/posse nossos pelo menos",unit:"/posse",op:">="},
 {key:"possEffAgainst",label:"Golos/posse adversário no máximo",unit:"/posse",op:"<="}]);
export function targetProgress(g){
 const L=stats(g,"MinhaEquipa"),A=stats(g,"Adversário"),p=HandballPossessions.stats(g);
 const values={goalsAgainst:A.goals,goalsFor:L.goals,oppTrio:A.trio,oppTop2:A.top2,lossesFor:L.losses,
  effFor:Math.round(100*L.eff),possEffFor:+p.MinhaEquipa.golosPorPosse.toFixed(2),
  possEffAgainst:+p["Adversário"].golosPorPosse.toFixed(2)};
 return TARGET_DEFS.filter(d=>g.targets&&Number.isFinite(Number(g.targets[d.key]))&&g.targets[d.key]!=="")
  .map(d=>{const target=Number(g.targets[d.key]),value=values[d.key];
   const ok=d.op==="<="?value<=target:value>=target;
   const ratio=target?Math.max(0,Math.min(1,d.op==="<="?value/target:value/target)):0;
   return {...d,target,value,ok,ratio,status:ok?(d.op==="<="&&value===target?"no limite":"dentro"):"fora"};});
}
function grIndividualText(g){
 const rows=[];
 TEAMS.forEach(k=>{const field=k==="MinhaEquipa"?"gr":"grAdv";
  [...new Set((g.events||[]).filter(e=>!isAnnulledEvent(e)).map(e=>e[field]).filter(Boolean))].forEach(gr=>{
   const faced=g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==k&&e[field]===gr&&["Golo","Defesa"].includes(e.resultado));
   if(!faced.length)return;const saves=faced.filter(e=>e.resultado==="Defesa").length;
   const conceded=faced.filter(e=>e.resultado==="Golo").length;
   const xg=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
   const xgShots=faced.filter(e=>xgOf(e)!=null).length;
   const concededKnown=faced.filter(e=>e.resultado==="Golo"&&xgOf(e)!=null).length;
   rows.push(`- ${nameOf(g,k)} · ${gr}: ${saves}/${faced.length} defesas (${pct(saves,faced.length)}%), Pontos GR ${xgShots?f2(100+10*(xg-concededKnown)):"— sem xG"}, xG sofrido total ${f2(xg)} (n=${xgShots} com xG; ${conceded} sofridos em ${faced.length} enfrentados).`);});});
 return rows.length?rows:["- Sem GR individual identificada nos eventos; não inventado."];
}
function criticalMoments(g){
 const ev=[...(g.events||[])].filter(e=>!isAnnulledEvent(e)).sort((a,b)=>(a.parte||1)-(b.parte||1)||a.t-b.t);
 let gl=0,ga=0,leadChanges=0,lastLeader=0,best={team:null,n:0},runTeam=null,run=0;
 ev.filter(e=>e.resultado==="Golo").forEach(e=>{if(e.equipa==="MinhaEquipa")gl++;else ga++;
  const leader=Math.sign(gl-ga);if(leader&&lastLeader&&leader!==lastLeader)leadChanges++;if(leader)lastLeader=leader;
  if(runTeam===e.equipa)run++;else{runTeam=e.equipa;run=1;}if(run>best.n)best={team:e.equipa,n:run};});
 const blocks=Array.from({length:12},(_,i)=>{const lo=i*300,hi=lo+300;
  return [ev.filter(e=>e.resultado==="Golo"&&e.equipa==="MinhaEquipa"&&e.t>=lo&&e.t<hi).length,
          ev.filter(e=>e.resultado==="Golo"&&e.equipa==="Adversário"&&e.t>=lo&&e.t<hi).length];});
 const worst=blocks.map((b,i)=>({i,d:b[0]-b[1],b})).sort((a,b)=>a.d-b.d)[0];
 const bestBlock=blocks.map((b,i)=>({i,d:b[0]-b[1],b})).sort((a,b)=>b.d-a.d)[0];
 return {leadChanges,bestRun:best,blocks,worst,bestBlock,
  half:[ev.filter(e=>e.resultado==="Golo"&&e.equipa==="MinhaEquipa"&&(e.parte||1)===1).length,
        ev.filter(e=>e.resultado==="Golo"&&e.equipa==="Adversário"&&(e.parte||1)===1).length]};
}
export function gameReportText(g,agg,fapLines=[]){
 const L=stats(g,"MinhaEquipa"),A=stats(g,"Adversário"),p=HandballPossessions.stats(g),m=criticalMoments(g);
 const diff=L.goals-A.goals,xgAhead=L.xg>=A.xg;
 const conclusion=diff>0?(xgAhead?"Vitória sustentada pela criação: resultado e xG apontam no mesmo sentido.":
   "Vitória frágil: ganhou no marcador, perdeu na criação xG; finalização/GR decidiram mais que estrutura.")
  :diff<0?(xgAhead?"Derrota contra a criação: criou xG suficiente e perdeu na finalização/GR ou nos momentos críticos.":
   "Derrota estrutural: marcador e xG contra; não foi só azar de finalização.")
  :(xgAhead?"Empate com criação a favor: faltou transformar vantagem estrutural em marcador.":
   "Empate com criação contra: ponto ganho face ao xG criado/concedido.");
 const lines=[`FICHA DE JOGO — ${nameOf(g,"MinhaEquipa")} ${L.goals}-${A.goals} ${nameOf(g,"Adversário")}`,
  `${g.date||""} · ${g.jornada||""} · ${g.escalao||""} · ${g.competition||""}`,"",
  "CONCLUSÃO FRIA",conclusion,
  `Intervalo ${m.half[0]}-${m.half[1]}; segunda parte ${L.goals-m.half[0]}-${A.goals-m.half[1]}. Mudanças de liderança: ${m.leadChanges}. Maior série: ${m.bestRun.n} golos de ${m.bestRun.team?nameOf(g,m.bestRun.team):"—"}.`,
  `Melhor bloco: ${m.bestBlock.i*5}-${m.bestBlock.i*5+5} (${m.bestBlock.b[0]}-${m.bestBlock.b[1]}). Pior bloco: ${m.worst.i*5}-${m.worst.i*5+5} (${m.worst.b[0]}-${m.worst.b[1]}).`,"",
  "DADOS OBTIDOS (APP) — CONFRONTO"];
 TEAMS.forEach(k=>{const s=k==="MinhaEquipa"?L:A,o=p[k];
  lines.push(`${nameOf(g,k)}: ${s.goals} golos, ${s.shots} remates (${pct(s.goals,s.shots)}%), xG total ${f2(s.xg)} (n=${s.xgShots} com xG), ${s.losses} perdas sem remate, trio ${s.trio}/${s.goals} golos, ${s.excl} exclusões/desqualificações, 7m ganhos ${s.seteWon}, 7m concedidos ${s.seteConc}, time-outs registados ${s.timeouts}.`);
  lines.push(`  Posses: ${o.posses}, ${f2(o.golosPorPosse)} golos/posse, xG/posse ${f2(o.xgPorPosse)} (n=${o.rematesComXg}), ${f2(o.rematesPorPosse)} remates/posse, ${f2(o.perdasPorPosse)} perdas/posse, PACE simples ${o.paceSimples}, PACE completo ${o.paceCompleto}.`);});
 lines.push(HandballPossessions.coverageText(p.coverage),p.reconciliacao,"","SITUAÇÃO NUMÉRICA (golos/remates)");
 SITUACOES.forEach(sit=>{const cell=k=>{const sh=g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===k&&e.situacao===sit&&SHOT_RESULTS.includes(e.resultado));
   return `${sh.filter(e=>e.resultado==="Golo").length}/${sh.length}`;};
  lines.push(`- ${sit}: ${nameOf(g,"MinhaEquipa")} ${cell("MinhaEquipa")} · ${nameOf(g,"Adversário")} ${cell("Adversário")}`);});
 lines.push("","BLOCOS DE 5 MINUTOS (golos)");
 m.blocks.forEach((b,i)=>lines.push(`- ${i*5}-${i*5+5}: ${b[0]}-${b[1]}`));
 lines.push("","GUARDA-REDES INDIVIDUAL",...grIndividualText(g));
 const targets=targetProgress(g);
 lines.push("","ALVOS PRÉ-JOGO",...(targets.length?targets.map(t=>
  `- ${t.label} ${t.target}${t.unit}: ${t.value}${t.unit} — ${t.ok?"cumprido":"não cumprido"} (${t.status}).`):
  ["- Sem alvos definidos para este jogo."]));
 if(agg&&agg.players){lines.push("","JOGADORAS (dados obtidos)");
  Object.values(agg.players).sort((a,b)=>b.rating-a.rating||b.confidence-a.confidence).forEach(pl=>lines.push(
   `- ${pl.team} ${pl.numero} ${pl.name}: ${pl.goals}G/${pl.shots} rem., xG total ${f2(pl.xg)} (n=${pl.xgShots} com xG), ${pl.perdas} perdas sem remate, ${f2(pl.ptsAbsolute)} pontos absolutos, rating ${pl.ratingKnown?f2(pl.rating):"6,50 neutro sem minutos"}`));}
 const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
 lines.push("","ZONAS DE REMATE (golos/remates)");
 TEAMS.forEach(k=>lines.push(`${nameOf(g,k)}: `+zones.map(z=>{const match=e=>!isAnnulledEvent(e)&&e.equipa===k&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")));
  return `${z} ${g.events.filter(e=>match(e)&&e.resultado==="Golo").length}/${g.events.filter(e=>match(e)&&SHOT_RESULTS.includes(e.resultado)).length}`;}).join(" · ")));
 lines.push("","DADOS FAP (OFICIAL) — SEPARADOS",
  ...(fapLines.length?fapLines:["Sem dados FAP carregados para este jogo/escalão na base. Não misturar com dados obtidos."]));
 return lines.join("\n");
}
export const HandballDecision=Object.freeze({alerts:decisionAlerts,targets:targetProgress,
 targetDefs:TARGET_DEFS,reportText:gameReportText,stats});
