// handball_muse dominio ao-vivo: 06d-live-individual.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.110.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.110.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.110.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.110.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.110.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.110.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.110.0";
const TEAMS_PM=["MinhaEquipa","Adversário"];
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const confrontoTable = (...args) => callModule("confrontoTable", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const isLiveLocked = (...args) => callModule("isLiveLocked", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const partSec = (...args) => callModule("partSec", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const renderCourt = (...args) => callModule("renderCourt", ...args);
const renderGames = (...args) => callModule("renderGames", ...args);
const renderPlayers = (...args) => callModule("renderPlayers", ...args);
const seleccionarGR = (...args) => callModule("seleccionarGR", ...args);
const renderResults = (...args) => callModule("renderResults", ...args);
const renderSystems = (...args) => callModule("renderSystems", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderTimers = (...args) => callModule("renderTimers", ...args);
const save = (...args) => callModule("save", ...args);
const deleteGameWithTombstone = (...args) => callModule("deleteGameWithTombstone", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamStats = (...args) => callModule("teamStats", ...args);
const wizardValido = (...args) => callModule("wizardValido", ...args);
const guidedLiveScroll = (...args) => { try{return callModule("guidedLiveScroll",...args);}catch(e){return false;} };
const cancelarWizard = (...args) => callModule("cancelarWizard", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
const rosterForTeam = (...args) => callModule("rosterForTeam", ...args);
const aplicarEquipasAoJogo = (...args) => callModule("aplicarEquipasAoJogo", ...args);
const criarJogoComEquipas = (...args) => callModule("criarJogoComEquipas", ...args);
const garantirOfficialCompleto = (...args) => callModule("garantirOfficialCompleto", ...args);
const officialCompletoDisponivel = (...args) => callModule("officialCompletoDisponivel", ...args);
const limparWizard = (...args) => callModule("limparWizard", ...args);
// handball_muse modulo 06b-live-leitura.js - Confronto, eficacia, blocos, timeline, alertas e intervalo.

// v8.45.0: leitura visual premium das tres vistas de consulta ao vivo.
import { fmt1, fmt2, liveBarPct, liveCompare, liveExact, liveKpi } from "./06c-live-resumo.mjs?v=v8.110.0";
// __HM_BODY__
export function renderScorers(){
  const scorerList = team => {
    const m = {};
    ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team && e.resultado==="Golo" && e.jogadora)
      .forEach(e => m[e.numero+" "+e.jogadora] = (m[e.numero+" "+e.jogadora]||0)+1);
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  };
  const scorers = team => scorerList(team).map(([n,g])=>`${n}: ${g}`).join(" · ") || "—";
  const disc = team => {
    const evs = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===team);
    const excl = evs.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
    const seteConc = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="7m").length;
    const faltasComet = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="Falta Sofrida").length;
    return {excl, seteConc, faltasComet};
  };
  const dL=disc("MinhaEquipa"), dA=disc("Adversário");
  const teamCard=(team,label,tone)=>{
    const list=scorerList(team),max=Math.max(1,...list.map(x=>x[1]));
    return `<article class="liveScorerTeam ${tone}"><div class="liveSubHead"><h3>${escHtml(label)}</h3><span>${list.reduce((a,x)=>a+x[1],0)} golos</span></div>`+
      (list.length?list.map(([name,g],i)=>`<div class="liveScorerRow"><span class="liveRank">${i+1}</span><div><b>${escHtml(name)}</b><div class="liveMiniTrack ${tone}"><i style="width:${liveBarPct(g,max)}%"></i></div></div><strong>${g}</strong></div>`).join("")
        :'<p class="hint">Sem marcadoras registadas.</p>')+`</article>`;
  };
  const exact=`<p><b>Marcadoras ${escHtml(homeLabel())}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${escHtml(oppLabel())}:</b> ${scorers("Adversário")}</p>` +
    confrontoTable([["Exclusões + desqualificações","excl"],["7m concedidos","seteConc"],["Faltas cometidas","faltasComet"]], dL, dA);
  $("scorers").innerHTML =
    `<div class="liveScorerGrid">${teamCard("MinhaEquipa",homeLabel(),"home")}${teamCard("Adversário",oppLabel(),"away")}</div>
     <div class="liveCompareList">
       ${liveCompare("Exclusões + desqualificações",dL.excl,dA.excl,dL.excl,dA.excl)}
       ${liveCompare("7m concedidos",dL.seteConc,dA.seteConc,dL.seteConc,dA.seteConc)}
       ${liveCompare("Faltas cometidas",dL.faltasComet,dA.faltasComet,dL.faltasComet,dA.faltasComet)}
     </div>`+liveExact("Ver marcadoras e disciplina exactas",exact);
}
export function renderIndex(){
  const idx = {};
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || isAnnulledEvent(ev)) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    idx[key] = idx[key] || {pts:100, excl:0, eventos:0, perdas:0};
    idx[key].pts += pointsOf(ev, idx[key].excl);
    if(ev.resultado==="Exclusão 2'") idx[key].excl++;
    if(ev.resultado!=="Time-out") idx[key].eventos++;
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) idx[key].perdas++;
    const pair=pairInfo(ev);
    if(pair&&pair.counterpart.identified){
      const c=pair.counterpart,ck=c.equipa+"|"+c.numero+" "+c.jogadora;
      idx[ck]=idx[ck]||{pts:100,excl:0,eventos:0,perdas:0};
      idx[ck].pts+=pairPoints(pair.kind,pair.counterpartRole);
      idx[ck].eventos++;
      if(pair.kind==="roubo"&&pair.counterpartRole==="sofreu")idx[ck].perdas++;
    }
  });
  Object.entries(idx).forEach(([k,v])=>{
    const team=k.startsWith("MinhaEquipa")?"MinhaEquipa":"Adversário";
    const nome=k.slice(team.length+1), bare=nome.replace(/^\d+\s+/,"");
    const pl=(ctx.game.rosters[team]||[]).find(x=>x[0]+" "+semAcentos(x[1])===nome);
    const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[team])||{};
    let secs=0; for(const key of [pl&&pl[2],bare,nome].filter(Boolean))
      if(byCourt[key]!=null){secs=Number(byCourt[key])||0;break;}
    v.minutos=secs/60;
    Object.assign(v,ratingBreakdown({delta:v.pts-100,minutes:v.minutos,events:v.eventos,games:1}));
    v.ptsAbsolute=v.absolutePoints;
  });
  const sorted = Object.entries(idx).sort((a,b)=>compareRatingRows(a[1],b[1])).slice(0,5);
  if(!sorted.length){$("indexTable").innerHTML='<div class="liveEmptyVisual"><b>Sem índice ainda</b><span>Sem eventos de jogadora registados.</span></div>';return;}
  const maxDelta=Math.max(1,...sorted.map(([,v])=>Math.abs(v.pts-100)));
  const exact="<table><tr><th>Jogadora</th><th>Rating ajustado</th><th>Min.</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th><th>Perdas</th></tr>" +
    sorted.map(([k,v])=>`<tr><td>${escHtml(k.replace("Adversário",oppLabel()).replace("MinhaEquipa",homeLabel()).replace("|"," · "))}</td>` +
      `<td>${fmt1(v.rating)}</td><td>${Math.floor(v.minutos||0)}'</td><td>${v.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${v.deltaPer60==null?"—":fmt1(v.deltaPer60)}</td><td>${v.confidencePct}% ${escHtml(v.confidenceLabel)}</td><td>${v.perdas}</td></tr>`).join("") +
    "</table>";
  $("indexTable").innerHTML=`<div class="liveIndexList">${sorted.map(([k,v],i)=>{
      const team=k.startsWith("MinhaEquipa")?"home":"away";
      const name=k.replace("Adversário",oppLabel()).replace("MinhaEquipa",homeLabel()).replace("|"," · ");
      const delta=v.pts-100;
      return `<div class="liveIndexRow ${team}"><span class="liveRank">${i+1}</span><div><b>${escHtml(name)}</b><small>${Math.floor(v.minutos||0)} min · ${v.eventos} eventos · ${v.perdas} perdas · contrib./60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}%</small><div class="liveMiniTrack ${team}"><i style="width:${liveBarPct(Math.abs(delta),maxDelta)}%"></i></div></div><strong>${fmt1(v.rating)}</strong></div>`;
    }).join("")}</div>`+liveExact("Ver índice exacto — 5 melhores",exact);
}
ctx.indSel= null;
ctx.indTeamTab="geral";
export function playerStats(){
  const m = {};
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (ctx.game.rosters[team]||[]).forEach(pl=>{
      const key=team+"|"+pl[0]+" "+semAcentos(pl[1]);
      m[key]={equipa:team,numero:pl[0],cipa:pl[2]?String(pl[2]):null,nome:pl[0]+" "+semAcentos(pl[1]),pts:100,excl:0,
        eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,blocosFeitos:0,blocosSofridos:0,roubosFeitos:0,roubosSofridos:0,tipos:{},zonas:{},sits:{}};
    });
  });
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || isAnnulledEvent(ev)) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    const v = m[key] = m[key] || {equipa:ev.equipa, numero:ev.numero, cipa:ev.cipa||null, nome:ev.numero+" "+ev.jogadora, pts:100, excl:0,
      eventos:0, golos:0, remates:0, xg:0, xgShots:0, perdas:0, faltas:0, sete:0, exclN:0, blocosFeitos:0, blocosSofridos:0, roubosFeitos:0, roubosSofridos:0, tipos:{}, zonas:{}, sits:{}};
    v.pts += pointsOf(ev, v.excl);
    if(ev.resultado==="Exclusão 2'"){ v.excl++; v.exclN++; }
    if(ev.resultado==="Desqualificação") v.exclN++;
    if(ev.resultado!=="Time-out") v.eventos++;
    if(SHOT_RESULTS.includes(ev.resultado)){
      v.remates++; if(ev.resultado==="Golo") v.golos++;
      v.xg += xgOf(ev)||0; if(xgOf(ev)!=null)v.xgShots++;
      const t = ev.tipo||"—"; v.tipos[t]=v.tipos[t]||[0,0]; v.tipos[t][1]++;
      if(ev.resultado==="Golo") v.tipos[t][0]++;
      const z = ev.zona||"—"; v.zonas[z]=v.zonas[z]||[0,0]; v.zonas[z][1]++;
      if(ev.resultado==="Golo") v.zonas[z][0]++;
      const si = ev.situacao||"—"; v.sits[si]=v.sits[si]||[0,0]; v.sits[si][1]++;
      if(ev.resultado==="Golo") v.sits[si][0]++;
    }
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) v.perdas++;
    if(ev.resultado==="Falta Sofrida") v.faltas++;
    if(ev.resultado==="7m") v.sete++;
    const pair=pairInfo(ev);
    if(pair){
      if(pair.kind==="bloco")v[pair.primaryRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
      else v[pair.primaryRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
      if(pair.counterpart.identified){
        const c=pair.counterpart,ck=c.equipa+"|"+c.numero+" "+c.jogadora;
        const cv=m[ck]=m[ck]||{equipa:c.equipa,numero:c.numero,cipa:c.cipa||null,nome:c.numero+" "+c.jogadora,pts:100,excl:0,
          eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,blocosFeitos:0,blocosSofridos:0,
          roubosFeitos:0,roubosSofridos:0,tipos:{},zonas:{},sits:{}};
        cv.pts+=pairPoints(pair.kind,pair.counterpartRole);
        cv.eventos++;
        if(pair.kind==="bloco")cv[pair.counterpartRole==="fez"?"blocosFeitos":"blocosSofridos"]++;
        else{cv[pair.counterpartRole==="fez"?"roubosFeitos":"roubosSofridos"]++;
          if(pair.counterpartRole==="sofreu")cv.perdas++;}
      }
    }
  });
  Object.values(m).forEach(v=>{
    const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[v.equipa])||{};
    const keys=[v.cipa,v.nome.replace(/^\d+\s+/,""),v.nome].filter(Boolean);
    let secs=0;
    for(const k of keys){if(byCourt[k]!=null){secs=Number(byCourt[k])||0;break;}}
    if(!secs&&v.equipa==="MinhaEquipa"){
      for(const k of keys){if(ctx.game.minutesByCipa&&ctx.game.minutesByCipa[k]!=null){secs=Number(ctx.game.minutesByCipa[k])||0;break;}}
    }
    v.minutos=secs/60;
    Object.assign(v,ratingBreakdown({delta:v.pts-100,minutes:v.minutos,events:v.eventos,games:1}));
    v.ptsAbsolute=v.absolutePoints;
  });
  return m;
}
export function bindIndividualTabs(){
  document.querySelectorAll("[data-ind-team-tab]").forEach(b=>b.onclick=()=>{
    ctx.indTeamTab=b.dataset.indTeamTab;
    if(ctx.indSel&&ctx.indTeamTab!=="geral"&&!ctx.indSel.startsWith(ctx.indTeamTab+"|"))ctx.indSel=null;
    renderIndividual();
  });
}
export function renderIndividual(){
  const m = playerStats();
  const allRows = Object.entries(m).sort((a,b)=>compareRatingRows(a[1],b[1]));
  if(!["geral","MinhaEquipa","Adversário"].includes(ctx.indTeamTab))ctx.indTeamTab="geral";
  const rows = ctx.indTeamTab==="geral" ? allRows : allRows.filter(([,v])=>v.equipa===ctx.indTeamTab);
  const indTabs=`<div class="hm-tabs liveIndividualTabs" role="tablist" aria-label="Estatística individual por equipa">`+
    [["geral","Geral"],["MinhaEquipa",homeLabel()],["Adversário",oppLabel()]].map(([key,label])=>
      `<button type="button" role="tab" data-ind-team-tab="${escHtml(key)}" aria-selected="${ctx.indTeamTab===key?"true":"false"}" class="hm-btn hm-tab ${ctx.indTeamTab===key?"sel":""}">${escHtml(label)}</button>`).join("")+`</div>`;
  if(!allRows.length){ $("individual").innerHTML=indTabs+'<div class="liveEmptyVisual"><b>Sem jogadoras ainda</b><span>Sem eventos ainda.</span></div>';
    $("individualDetail").innerHTML=""; bindIndividualTabs(); return; }
  if(!rows.length){ $("individual").innerHTML=indTabs+'<div class="liveEmptyVisual"><b>Sem jogadoras nesta equipa</b><span>Sem plantel nem eventos registados.</span></div>';
    $("individualDetail").innerHTML=""; bindIndividualTabs(); return; }
  const exactTable="<table><tr><th>Jogadora</th><th>G</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perd.</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Min.</th><th>Rating ajustado</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th></tr>" +
    rows.map(([k,v])=>`<tr data-ind="${escHtml(k)}" style="cursor:pointer${ctx.indSel===k?";font-weight:700":""}">`+
      `<td>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${escHtml(v.nome)}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2).replace(".",",")} (n=${v.xgShots} com xG)</td>`+
      `<td>${v.perdas}</td><td>${v.blocosFeitos}/${v.blocosSofridos}</td><td>${v.roubosFeitos}/${v.roubosSofridos}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.exclN}</td><td>${Math.floor(v.minutos||0)}'</td><td>${fmt1(v.rating||6.5)}</td>`+
      `<td>${v.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${v.deltaPer60==null?"—":fmt1(v.deltaPer60)}</td><td>${v.confidencePct}% ${escHtml(v.confidenceLabel)}</td></tr>`).join("") +
    "</table>";
  const cards=rows.map(([k,v],i)=>{
    const tone=v.equipa==="MinhaEquipa"?"home":"away";
    const separator=(v.ratingKnown===false||!(v.minutos>0))&&i>0&&(rows[i-1][1].ratingKnown!==false&&rows[i-1][1].minutos>0)
      ?'<p class="hint liveNoMinutesSeparator">Sem minutos — ordenadas por pontos absolutos, sem rating comparável.</p>':"";
    const eff=v.remates?Math.round(100*v.golos/v.remates):0;
    const rating=v.rating||6.5;
    return separator+`<button type="button" class="hm-card hm-btn livePlayerStatCard ${tone} ${ctx.indSel===k?" sel":""}" data-ind="${escHtml(k)}" aria-pressed="${ctx.indSel===k?"true":"false"}">
      <span class="livePlayerStatTop"><span class="liveRank">${i+1}</span><span class="liveRatingBadge">${fmt1(rating)}<small>rating</small></span></span>
      <b>${escHtml(v.nome)}</b><small>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${Math.floor(v.minutos||0)}' em campo</small>
      <span class="livePlayerStatKpis"><span><strong>${v.golos}</strong><small>golos</small></span><span><strong>${v.xgShots}</strong><small>remates</small></span><span><strong>${v.remates?eff+"%":"—"}</strong><small>eficácia</small></span><span><strong>${fmt2(v.xg)}</strong><small>xG (n=${v.xgShots})</small></span></span>
      <span class="liveMiniTrack ${tone}"><i style="width:${v.remates?Math.round(100*(zoneRateStyle(v.golos,v.remates).adjustedRate||0)):0}%"></i></span>
      <span class="livePlayerStatMeta">${v.perdas} perdas · blocos ${v.blocosFeitos} feitos/${v.blocosSofridos} sofridos · roubos ${v.roubosFeitos} feitos/${v.roubosSofridos} sofridos · ${v.faltas} faltas sofridas · ${v.sete} 7m ganhos · ${v.exclN} exclusões · ${fmt1(v.ptsAbsolute)} pontos absolutos · contrib./60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}%</span>
    </button>`;
  }).join("");
  $("individual").innerHTML=indTabs+`<div class="livePlayerStatGrid">${cards}</div>`+
    liveExact("Como é calculado o rating",`<p class="hint">${escHtml(RATING_FORMULA_PT)}</p>`)+
    liveExact("Ver estatística individual exacta",exactTable);
  bindIndividualTabs();
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    ctx.indSel = ctx.indSel===r.dataset.ind ? null : r.dataset.ind; renderIndividual(); });
  if(ctx.indSel && m[ctx.indSel]){
    const v = m[ctx.indSel];
    const tab = (title,obj) => `<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
      Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${escHtml(k)}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
    const visualDim=(title,obj)=>{
      const entries=Object.entries(obj);
      if(!entries.length)return `<div class="hm-card liveDimCard"><b>${escHtml(title)}</b><p class="hint">Sem remates nesta dimensão.</p></div>`;
      return `<div class="hm-card liveDimCard"><div class="liveDimTop"><b>${escHtml(title)}</b><span>${entries.reduce((a,[,[g]])=>a+g,0)}/${entries.reduce((a,[,[,t]])=>a+t,0)}</span></div>`+
        entries.map(([k,[g,t]])=>{const pct=t?Math.round(100*g/t):0;const bar=t?Math.round(100*(zoneRateStyle(g,t).adjustedRate||0)):0;return `<div class="liveDimTeam"><span>${escHtml(k)}</span><b>${g}/${t} · ${pct}%</b></div><div class="liveMiniTrack ${v.equipa==="MinhaEquipa"?"home":"away"}"><i style="width:${bar}%"></i></div>`;}).join("")+`</div>`;
    };
    const exactDetail=`<p style="margin:12px 0 2px"><b>Ficha: ${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${escHtml(v.nome)}</b> — `+
      `${v.golos} golos em ${v.remates} remates, xG total ${v.xg.toFixed(2).replace(".",",")} (n=${v.xgShots} com xG), ${v.perdas} perdas, `+
      `${v.blocosFeitos} blocos feitos, ${v.blocosSofridos} sofridos, ${v.roubosFeitos} roubos feitos, ${v.roubosSofridos} sofridos, ${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.exclN} exclusões, ${Math.floor(v.minutos||0)} minutos, rating ajustado ${fmt1(v.rating||6.5)}, ${v.ptsAbsolute.toFixed(1).replace(".",",")} pontos absolutos, contribuição/60 ${v.deltaPer60==null?"sem minutos":fmt1(v.deltaPer60)}, confiança ${v.confidencePct}% (${v.confidenceLabel}).</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits);
    $("individualDetail").innerHTML=
      `<article class="livePlayerDetail ${v.equipa==="MinhaEquipa"?"home":"away"}">
        <div class="livePlayerDetailHead"><div><small>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())}</small><h3>${escHtml(v.nome)}</h3><p>${Math.floor(v.minutos||0)} minutos · ${fmt1(v.ptsAbsolute)} pontos absolutos · contribuição/60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}% (${escHtml(v.confidenceLabel)}${v.ratingKnown===false?", sem minutos":""})</p></div>
        <div class="liveRatingRing" style="--live-rating:${Math.round((v.rating||6.5)*10)}"><div><b>${fmt1(v.rating||6.5)}</b><span>rating</span></div></div></div>
        <div class="liveKpiGrid">
          ${liveKpi(v.golos+"/"+v.remates,"Golos / remates",(v.remates?Math.round(100*v.golos/v.remates)+"%":"—")+" de eficácia","green")}
          ${liveKpi(fmt2(v.xg),"xG total","n="+v.xgShots+" remates","violet")}
          ${liveKpi(v.perdas,"Perdas",v.faltas+" faltas sofridas","red")}
          ${liveKpi(Math.floor(v.minutos||0)+"'","Minutos",v.sete+" 7m ganhos · "+v.exclN+" exclusões","blue")}
        </div>
        <div class="liveDimGrid">${visualDim("Por tipo de remate",v.tipos)}${visualDim("Por zona",v.zonas)}${visualDim("Por situação numérica",v.sits)}</div>
      </article>`+liveExact("Ver ficha individual exacta",exactDetail);
  } else $("individualDetail").innerHTML = "";
}

export const api = registerModule("06d-live-individual.mjs", { renderScorers, renderIndex, playerStats, renderIndividual }, "ao-vivo");
