// handball_muse dominio ao-vivo: 06d-live-individual.mjs (etapa 4, extraido de 06b-live-leitura.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml, pairInfo, pairLabel, pairPoints, resultLabel, ratingBreakdown, goalkeeperRatingBreakdown, compareRatingRows, zoneRateStyle, isAnnulledEvent, isLossEventForTeam , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
const TEAMS_PM=["MinhaEquipa","Adversário"];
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
import { fmt1, fmt2, liveBarPct, liveCompare, liveExact, liveKpi, grField, grIdentity, grRosterPlayer, grShotEvents, grAggregate } from "./06c-live-resumo.mjs?v=v8.183.0";
// __HM_BODY__
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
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
    const adv = evs.filter(e=>e.resultado==="Advertência").length;
    const seteConc = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="7m").length;
    const faltasComet = ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa!==team && e.resultado==="Falta Sofrida").length;
    return {excl, adv, seteConc, faltasComet};
  };
  const dL=disc("MinhaEquipa"), dA=disc("Adversário");
  const teamCard=(team,label,tone)=>{
    const list=scorerList(team),max=Math.max(1,...list.map(x=>x[1]));
    return `<article class="liveScorerTeam ${tone}"><div class="liveSubHead"><h3>${escHtml(label)}</h3><span>${list.reduce((a,x)=>a+x[1],0)} golos</span></div>`+
      (list.length?list.map(([name,g],i)=>`<div class="liveScorerRow"><span class="liveRank">${i+1}</span><div><b>${escHtml(name)}</b><div class="liveMiniTrack ${tone}"><i style="width:${liveBarPct(g,max)}%"></i></div></div><strong>${g}</strong></div>`).join("")
        :'<p class="hint">Sem marcadoras registadas.</p>')+`</article>`;
  };
  const exact=`<p><b>Marcadoras ${escHtml(homeLabel())}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${escHtml(oppLabel())}:</b> ${scorers("Adversário")}</p>` +
    confrontoTable([["Advertências","adv"],["Exclusões + desqualificações","excl"],["7m concedidos","seteConc"],["Faltas cometidas","faltasComet"]], dL, dA);
  $("scorers").innerHTML =
    `<div class="liveScorerGrid">${teamCard("MinhaEquipa",homeLabel(),"home")}${teamCard("Adversário",oppLabel(),"away")}</div>
     <div class="liveCompareList">
       ${liveCompare("Advertências",dL.adv,dA.adv,dL.adv,dA.adv)}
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
        eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,advN:0,blocosFeitos:0,blocosSofridos:0,roubosFeitos:0,roubosSofridos:0,tipos:{},zonas:{},sits:{}};
    });
  });
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || isAnnulledEvent(ev)) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    const v = m[key] = m[key] || {equipa:ev.equipa, numero:ev.numero, cipa:ev.cipa||null, nome:ev.numero+" "+ev.jogadora, pts:100, excl:0,
      eventos:0, golos:0, remates:0, xg:0, xgShots:0, perdas:0, faltas:0, sete:0, exclN:0, advN:0, blocosFeitos:0, blocosSofridos:0, roubosFeitos:0, roubosSofridos:0, tipos:{}, zonas:{}, sits:{}};
    v.pts += pointsOf(ev, v.excl);
    if(ev.resultado==="Exclusão 2'"){ v.excl++; v.exclN++; }
    if(ev.resultado==="Desqualificação") v.exclN++;
    if(ev.resultado==="Advertência") v.advN++;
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
          eventos:0,golos:0,remates:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,exclN:0,advN:0,blocosFeitos:0,blocosSofridos:0,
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
  if(ctx._indPopup&&(!ctx.game||ctx._indPopup.gameId!==ctx.game.id))closeIndPopup(false);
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
  const exactTable="<table><tr><th>Jogadora</th><th>G</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perd.</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas</th><th>7m</th><th>Adv.</th><th>Excl.</th><th>Min.</th><th>Rating ajustado</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Confiança</th></tr>" +
    rows.map(([k,v])=>`<tr data-ind="${escHtml(k)}" style="cursor:pointer${ctx.indSel===k?";font-weight:700":""}">`+
      `<td>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${escHtml(v.nome)}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2).replace(".",",")} (n=${v.xgShots} com xG)</td>`+
      `<td>${v.perdas}</td><td>${v.blocosFeitos}/${v.blocosSofridos}</td><td>${v.roubosFeitos}/${v.roubosSofridos}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.advN}</td><td>${v.exclN}</td><td>${Math.floor(v.minutos||0)}'</td><td>${fmt1(v.rating||6.5)}</td>`+
      `<td>${v.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${v.deltaPer60==null?"—":fmt1(v.deltaPer60)}</td><td>${v.confidencePct}% ${escHtml(v.confidenceLabel)}</td></tr>`).join("") +
    "</table>";
  const cards=rows.map(([k,v],i)=>{
    const tone=v.equipa==="MinhaEquipa"?"home":"away";
    const separator=(v.ratingKnown===false||!(v.minutos>0))&&i>0&&(rows[i-1][1].ratingKnown!==false&&rows[i-1][1].minutos>0)
      ?'<p class="hint liveNoMinutesSeparator">Sem minutos — ordenadas por pontos absolutos, sem rating comparável.</p>':"";
    const eff=v.remates?Math.round(100*v.golos/v.remates):0;
    const rating=v.rating||6.5;
    return separator+`<button type="button" class="hm-card hm-btn livePlayerStatCard ${tone} ${ctx.indSel===k?" sel":""}" data-ind="${escHtml(k)}" aria-haspopup="dialog" aria-pressed="${ctx.indSel===k?"true":"false"}">
      <span class="livePlayerStatTop"><span class="liveRank">${i+1}</span><span class="liveRatingBadge">${fmt1(rating)}<small>rating</small></span></span>
      <b>${escHtml(v.nome)}</b><small>${escHtml(v.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${Math.floor(v.minutos||0)}' em campo</small>
      <span class="livePlayerStatKpis"><span><strong>${v.golos}</strong><small>golos</small></span><span><strong>${v.xgShots}</strong><small>remates</small></span><span><strong>${v.remates?eff+"%":"—"}</strong><small>eficácia</small></span><span><strong>${fmt2(v.xg)}</strong><small>xG (n=${v.xgShots})</small></span></span>
      <span class="liveMiniTrack ${tone}"><i style="width:${v.remates?Math.round(100*(zoneRateStyle(v.golos,v.remates).adjustedRate||0)):0}%"></i></span>
    </button>`;
  }).join("");
  $("individual").innerHTML=indTabs+`<div class="livePlayerStatGrid">${cards}</div>`+
    liveExact("Ver estatística individual exacta",exactTable);
  bindIndividualTabs();
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    ctx.indSel = r.dataset.ind; openIndPopup(r.dataset.ind, r); });
  $("individualDetail").innerHTML = "";
}
// Popup individual (v8.171.0): clicar no card abre resumo pequeno +
// mapa de zonas de remate + destino na baliza 1-9. Nao duplica o
// perfil completo; GR ganha leitura propria de defesas/enfrentados.
ctx._indPopup=null;
const indParteOf=e=>e.parte||(e.t!=null&&Number(e.t)>=1800?2:e.t!=null?1:null);
function indFilterShots(evs,f){
  return evs.filter(e=>(!f.parte||indParteOf(e)===Number(f.parte))&&
    (!f.situacao||(e.situacao||"")===f.situacao));
}
function indFieldMap(shots,grMode,interactive){
  const zones={};let unknown=0;
  shots.forEach(e=>{const z=HandballCourt.fieldZoneOf(e);
    if(!z){unknown++;return;}
    const r=zones[z]=zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
    r.shots++;if(e.resultado==="Golo")r.goals++;if(e.resultado==="Defesa")r.saves++;
    r.xg+=xgOf(e)||0;if(xgOf(e)!=null)r.xgShots++;});
  const cells=Object.fromEntries(HandballCourt.FIELD_ZONES.map(z=>{
    const r=zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
    const made=grMode?r.saves:r.goals;
    const style=zoneRateStyle(made,r.shots,{priorRate:grMode?0.35:0.5});
    return [z,{value:made+"/"+r.shots,bg:style.bg,
      title:z+": "+(grMode?made+" defesas em "+r.shots+" remates enquadrados enfrentados"
        :r.goals+" golos em "+r.shots+" remates")+" · "+
        (r.shots?Math.round(100*made/r.shots)+"%":"—")+" · "+style.sample+
        " · cor encolhida pela amostra · xG "+fmt2(r.xg)+" (n="+r.xgShots+")"}];
  }));
  return `<div class="hm-map liveMapCourt">${HandballCourt.shotZoneMapSvg(cells,{interactive:!!interactive})}</div>`+
    (unknown?`<p class="hint">Tipo/zona não registado: <b>${unknown}</b> remate(s) fora do mapa de campo.</p>`:"");
}
function indGrOf(v){
  const team=v.equipa,field=grField(team);
  const bare=v.nome.replace(/^\d+\s+/,"");
  const values=[ctx.game[field],...(ctx.game.events||[]).map(e=>e[field])].filter(Boolean);
  const value=values.find(val=>{
    if(v.cipa&&String(val)===String(v.cipa))return true;
    const pl=grRosterPlayer(team,val);
    return !!pl&&String(pl[0])===String(v.numero)&&semAcentos(pl[1])===bare;
  });
  if(value==null)return null;
  const evs=grShotEvents(team,value);
  const current=grIdentity(team,ctx.game[field]||null)===grIdentity(team,value);
  if(!evs.length&&!current)return null;
  return {value,evs,current,agg:grAggregate(evs,team,value)};
}
export function closeIndPopup(restoreFocus=true){
  const st=ctx._indPopup;ctx._indPopup=null;
  const el=document.getElementById("indPopupBackdrop");
  if(el)el.remove();
  if(restoreFocus&&st){
    const card=document.querySelector(`[data-ind="${CSS.escape(st.key)}"]`);
    if(card)card.focus();
  }
}
export function openIndPopup(key,trigger){
  const m=playerStats(),v=m[key];
  if(!v||!ctx.game)return;
  closeIndPopup(false);
  ctx._indPopup={key,gameId:ctx.game.id,parte:"",situacao:""};
  const backdrop=document.createElement("div");
  backdrop.className="possePopupBackdrop";backdrop.id="indPopupBackdrop";
  document.body.appendChild(backdrop);
  renderIndPopup();
  backdrop.onclick=e=>{if(e.target===backdrop)closeIndPopup();};
  backdrop.onkeydown=e=>{
    if(e.key==="Escape"){e.preventDefault();closeIndPopup();return;}
    if(e.key!=="Tab")return;
    const f=[...backdrop.querySelectorAll('button:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')];
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    else if(!backdrop.contains(document.activeElement)){e.preventDefault();first.focus();}
  };
  const close=document.getElementById("indPopupClose");
  if(close)close.focus();
}
function renderIndPopup(focusSel){
  const st=ctx._indPopup,backdrop=document.getElementById("indPopupBackdrop");
  if(!st||!backdrop||!ctx.game||ctx.game.id!==st.gameId){closeIndPopup(false);return;}
  const v=playerStats()[st.key];
  if(!v){closeIndPopup(false);return;}
  const teamLabel=v.equipa==="MinhaEquipa"?homeLabel():oppLabel();
  const bare=v.nome.replace(/^\d+\s+/,"");
  const words=semAcentos(bare).split(/\s+/).filter(Boolean);
  const initials=((words[0]||"?")[0]+(words.length>1?words[words.length-1][0]:"")).toUpperCase();
  const shotsAll=ctx.game.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===v.equipa&&
    e.jogadora&&(e.numero+" "+e.jogadora)===v.nome&&SHOT_RESULTS.includes(e.resultado));
  const shots=indFilterShots(shotsAll,st);
  const gr=indGrOf(v);
  const grShots=gr?indFilterShots(gr.evs,st):[];
  const eff=v.remates?Math.round(100*v.golos/v.remates)+"%":"—";
  const chip=(attr,val,label)=>`<button type="button" class="hm-btn${String(st[attr])===String(val)?" sel":""}"
    data-ind-filter="${attr}" data-ind-value="${escHtml(val)}"
    aria-pressed="${String(st[attr])===String(val)}">${escHtml(label)}</button>`;
  const sits=[...new Set(shotsAll.map(e=>e.situacao).filter(Boolean))];
  const tab=(title,obj)=>`<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
    Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${escHtml(k)}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
  backdrop.innerHTML=`<div class="possePopup indPopup ${v.equipa==="MinhaEquipa"?"home":"away"}"
    role="dialog" aria-modal="true" aria-label="Resumo individual de ${escHtml(v.nome)}">
    <div class="possePopupHead">
      <span class="livePlayerPhoto" aria-hidden="true"><span class="livePlayerInitials">${escHtml(initials)}</span>${fotoHtml(v.cipa||"",bare,false,ctx.game.escalao,"")}</span>
      <div><small>${escHtml(teamLabel)} · nº ${escHtml(v.numero)} · ${Math.floor(v.minutos||0)}' em campo${gr&&gr.current?" · GR em campo":""}</small>
      <h3 style="margin:2px 0">${escHtml(bare)}</h3>
      <p style="margin:0">${fmt1(v.ptsAbsolute)} pontos absolutos · contribuição/60 ${v.deltaPer60==null?"—":fmt1(v.deltaPer60)} · confiança ${v.confidencePct}% (${escHtml(v.confidenceLabel)}${v.ratingKnown===false?", sem minutos":""})</p></div>
      <button type="button" class="hm-btn" id="indPopupClose">Fechar</button>
    </div>
    <div class="liveKpiGrid">
      ${liveKpi(v.golos+"/"+v.remates,"Golos / remates",eff+" de eficácia","green")}
      ${liveKpi(fmt2(v.xg),"xG total","n="+v.xgShots+" remates com xG","violet")}
      ${liveKpi(fmt1(v.rating||6.5),"Rating ajustado","confiança "+v.confidencePct+"%","blue")}
      ${liveKpi(v.perdas,"Perdas",v.faltas+" faltas sofridas · "+v.sete+" 7m ganhos","red")}
    </div>
    <p class="hint">Bloco feito/sofrido ${v.blocosFeitos}/${v.blocosSofridos} · Roubo feito/sofrido ${v.roubosFeitos}/${v.roubosSofridos} · Advertências ${v.advN} · Exclusões/desqualificações ${v.exclN}</p>
    <div class="indPopupFilters" role="group" aria-label="Filtrar mapas por parte e situação">
      <b>Mapas:</b>${chip("parte","","Todas as partes")}${chip("parte","1","1.ª parte")}${chip("parte","2","2.ª parte")}
      ${chip("situacao","","Todas as situações")}${sits.map(s=>chip("situacao",s,s)).join("")}
      <span class="hint">Resumo acima é do jogo todo; filtros só mudam os mapas.</span>
    </div>
    <div class="goalConsultGrid">
      <div class="goalConsultPanel"><h3>Zona de remate — golos/remates</h3>${indFieldMap(shots,false,true)}</div>
      <div class="goalConsultPanel" id="indGoalConsult"></div>
    </div>
    ${gr?`<h3>Guarda-redes — defesas</h3>
    <div class="liveKpiGrid">
      ${liveKpi(gr.agg.saves+"/"+gr.agg.faced,"Defesas / enfrentados",gr.agg.eff+" de eficácia","green")}
      ${liveKpi(gr.agg.conceded,"Golos sofridos","só Golo/Defesa contam","red")}
      ${liveKpi(fmt2(gr.agg.xg),"xG enfrentado","n="+gr.agg.xgShots+" remates com xG","violet")}
      ${liveKpi(fmt1(gr.agg.rating),"Rating GR","confiança "+gr.agg.confidencePct+"% · contrib./60 "+(gr.agg.deltaPer60==null?"—":fmt1(gr.agg.deltaPer60)),"blue")}
    </div>
    <div class="goalConsultGrid">
      <div class="goalConsultPanel"><h3>Zona enfrentada — defesas/enfrentados</h3>${indFieldMap(grShots,true,false)}</div>
      <div class="goalConsultPanel" id="indGrGoalConsult"></div>
    </div>
    <p class="hint">Na baliza enfrentada, G = golos sofridos e D = defesas; poste/fora não entra no denominador da GR.</p>`:""}
    ${liveExact("Ver ficha individual exacta",
      `<p><b>${escHtml(teamLabel)} · ${escHtml(v.nome)}</b> — ${v.golos} golos em ${v.remates} remates, xG total ${fmt2(v.xg)} (n=${v.xgShots} com xG), ${v.perdas} perdas, ${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.advN} advertências, ${v.exclN} exclusões/desqualificações, ${Math.floor(v.minutos||0)} minutos.</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits))}
  </div>`;
  document.getElementById("indPopupClose").onclick=()=>closeIndPopup();
  backdrop.querySelectorAll("[data-ind-filter]").forEach(b=>b.onclick=()=>{
    st[b.dataset.indFilter]=b.dataset.indValue;
    renderIndPopup(`[data-ind-filter="${b.dataset.indFilter}"][data-ind-value="${CSS.escape(b.dataset.indValue)}"]`);
  });
  const hide=["equipa","atleta","gr","situacao"];
  HandballCourt.mountGoalConsult(document.getElementById("indGoalConsult"),
    "ind-"+st.key,shots,{title:"Destino na baliza — "+bare,hideFilters:hide},backdrop);
  if(gr){const grBox=document.getElementById("indGrGoalConsult");
    HandballCourt.mountGoalConsult(grBox,"ind-gr-"+st.key,grShots,
      {title:"Destino enfrentado — "+bare,hideFilters:hide},grBox);}
  if(focusSel){const el=backdrop.querySelector(focusSel);if(el)el.focus();}
}

export const api = registerModule("06d-live-individual.mjs", { renderScorers, renderIndex, playerStats, renderIndividual, openIndPopup, closeIndPopup }, "ao-vivo");
