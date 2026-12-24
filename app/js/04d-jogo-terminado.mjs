// handball_muse dominio equipas: 04d-jogo-terminado.mjs (etapa 4, extraido de 04-jogos-equipas-perfis.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.113.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.113.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, RATING_FORMULA_PT, officialCollectionSeason, officialEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf, isAnnulledEvent, isLossEventForTeam, SAMPLE_RULES, compareRatingRows, compareGoalkeeperRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.113.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.113.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.113.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.113.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.113.0";
const possessionHtml = HandballPossessions.html;
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const abrirRelatorios = (...args) => callModule("abrirRelatorios", ...args);
const activeExclusions = (...args) => callModule("activeExclusions", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const bindVideoSection = (...args) => callModule("bindVideoSection", ...args);
const fase4MapasHtml = () => ctx.fase4MapasHtml ? ctx.fase4MapasHtml() : "";
const bindFase4 = g => { if(ctx.bindFase4) ctx.bindFase4(g); };
const fase5Html = g => ctx.fase5Html ? ctx.fase5Html(g) : "";
const bindFase5 = g => { if(ctx.bindFase5) ctx.bindFase5(g); };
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
import { fotoHtml } from "./04a-jogos.mjs?v=v8.113.0";
import { abrirOverlayPerfil } from "./04b-perfil-atleta.mjs?v=v8.113.0";
// __HM_BODY__
export function ratingOf(pts){return Math.max(4,Math.min(10,6.5+(pts-100)/18));} // legado: converter indice, nao e o rating ajustado
export function ratingHtml(rating,known=true){if(known===false||rating==null)return `<span style="background:#64748b;color:#fff;font-weight:900;border-radius:8px;padding:3px 8px">— sem minutos</span>`;
  const r=Number.isFinite(Number(rating))?Number(rating):6.5;const col=r>=8?"#15803d":r>=7?"#4d7c0f":r>=6?"#92400e":"#b91c1c";
  return `<span style="background:${col};color:#fff;font-weight:900;border-radius:8px;padding:3px 8px">${r.toFixed(1).replace(".",",")}</span>`;}
export function vsBarHtml(label,a,b){
  const total=a+b||1,pa=Math.round(100*a/total);
  const fmt=v=>Number.isInteger(v)?v:fmtPt(v);
  return `<div class="vsBar"><div class="labels"><span>${fmt(a)}</span><span>${escHtml(label)}</span><span>${fmt(b)}</span></div>
  <div class="vsTrack"><div class="vsL" style="width:${pa}%">${pa}%</div><div class="vsA" style="width:${100-pa}%">${100-pa}%</div></div></div>`;
}

export function finishedMinutesLabel(pl,hasMinutesData){
  if(!hasMinutesData)return "sem registo";
  const sec=Math.max(0,Math.round((pl.minutes||0)*60));
  return Math.floor(sec/60)+"'"+String(sec%60).padStart(2,"0");
}
export function finishedIndividualHtml(g,agg,pmByPlayer){
  const rowsByKey=new Map();
  Object.values(agg.players||{}).forEach(pl=>{
    rowsByKey.set((pl.cipa?"cipa:"+pl.cipa:"nome:"+pl.team+"|"+pl.numero+"|"+pl.name),{...pl});
  });
  [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([side,teamName])=>{
    (g.rosters&&g.rosters[side]||[]).forEach(pl=>{
      const cipa=pl[2]?String(pl[2]):"";
      const key=cipa?"cipa:"+cipa:"nome:"+teamName+"|"+pl[0]+"|"+semAcentos(pl[1]);
      const existing=[...rowsByKey.values()].find(x=>x.team===teamName&&
        ((cipa&&String(x.cipa||"")===cipa)||(Number(x.numero)===Number(pl[0])&&
          semAcentos(x.name||"")===semAcentos(pl[1]))));
      if(existing){
        if(!existing.cipa&&cipa)existing.cipa=cipa;
        if(existing.numero==null)existing.numero=pl[0];
        return;
      }
      rowsByKey.set(key,{key,cipa,name:semAcentos(pl[1]),team:teamName,numero:pl[0],
        events:0,goals:0,shots:0,xg:0,perdas:0,faltas:0,sete:0,excl:0,
        blocosFeitos:0,blocosSofridos:0,roubosFeitos:0,roubosSofridos:0,
        minutes:0,minutesSec:0,rating:6.5,ptsAbsolute:100,deltaPer60:null,
        confidence:0,confidencePct:0,confidenceLabel:"sem amostra",
        exposureEstimated:false,ratingKnown:false,xgShots:0,goalsPer60:null,shotsPer60:null,xgPer60:null,perdasPer60:null});
    });
  });
  const rows=[...rowsByKey.values()].sort(compareRatingRows);
  const hasMinutesData=rows.some(pl=>(pl.minutes||0)>0)||
    ["MinhaEquipa","Adversário"].some(side=>
      Object.values((g.minutesByCourt||{})[side]||{}).some(v=>Number(v)>0))||
    Object.values(g.minutesByCipa||{}).some(v=>Number(v)>0);
  const totalMinutes=rows.reduce((n,pl)=>n+(pl.minutes||0),0);
  const withMinutes=rows.filter(pl=>(pl.minutes||0)>0);
  const topRating=rows[0]||null;
  const topMinutes=[...rows].sort((a,b)=>(b.minutes||0)-(a.minutes||0))[0]||null;
  const pmOf=pl=>{
    const side=pl.team===g.teamName?"MinhaEquipa":"Adversário";
    return pmByPlayer[side+"|"+pl.cipa]||
      pmByPlayer[side+"|"+pl.numero+" "+pl.name]||null;
  };
  const rate=(v,d=1)=>v==null||!isFinite(Number(v))?"—":fmtPt(Number(v),d);
  const hero=`<section class="finishedIndividualHero">
    <div><span class="screenEyebrow">Estatística individual</span>
      <h3>Quem jogou, quanto jogou e com que impacto?</h3>
      <p>${hasMinutesData
        ?"Minutos jogados em destaque em cada cartão; taxas por 60, rating ajustado e confiança usam esse tempo em campo."
        :"Este jogo antigo não tem minutos registados. Os minutos aparecem como <b>sem registo</b>, nunca inventados; rating fica neutro 6,5 e confiança 0%; só os pontos absolutos contam o volume."}</p></div>
    <div class="finishedIndividualHeroStats">
      <span><b>${rows.length}</b><small>atletas</small></span>
      <span><b>${hasMinutesData?Math.round(totalMinutes)+" min":"sem registo"}</b><small>minutos-jogadora somados</small></span>
      <span><b>${topMinutes&&hasMinutesData?escHtml(topMinutes.numero+" "+topMinutes.name):"—"}</b><small>mais minutos${topMinutes&&hasMinutesData?" · "+finishedMinutesLabel(topMinutes,true):""}</small></span>
      <span><b>${topRating&&topRating.ratingKnown!==false&&(topRating.minutes||0)>0?fmtPt(topRating.rating||6.5,1):"—"}</b><small>${topRating&&topRating.ratingKnown!==false&&(topRating.minutes||0)>0?"melhor rating com minutos · "+escHtml(topRating.numero+" "+topRating.name):"sem rating com minutos"}</small></span>
    </div></section>`;
  if(!rows.length)return {html:hero+'<div class="liveEmptyVisual"><b>Sem estatística individual</b><span>Sem plantel, minutos nem eventos de jogadora neste jogo.</span></div>',
    rows,hasMinutesData,pmOf};
  const cards=rows.map((pl,i)=>{
    const side=pl.team===g.teamName?"MinhaEquipa":"Adversário";
    const tone=side==="MinhaEquipa"?"home":"away";
    const eff=pl.shots?Math.round(100*pl.goals/pl.shots):null;
    const pm=pmOf(pl);
    const pos=HandballIdentity.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa]);
    const clickable=!!(pl.cipa&&ctx.store.atletas&&ctx.store.atletas[pl.cipa]);
    const initials=semAcentos(pl.name||"").split(/\s+/).filter(Boolean)
      .slice(0,2).map(x=>x[0]).join("")||"?";
    const photo=fotoHtml(pl.cipa,pl.name,false,g.escalao);
    return `<article class="hm-card finishedPlayerCard ${tone} ${clickable?" nomeClicavel":""}" data-finished-player data-team="${escHtml(pl.team)}"
      ${clickable?`data-action="perfil-jogadora" data-cipa="${escHtml(pl.cipa)}" data-escalao="${escHtml(g.escalao)}" role="button" tabindex="0" title="Abrir perfil individual de ${escHtml(pl.name)}"`:""}>
      <div class="finishedPlayerTop">
        <span class="finishedPlayerPhoto">${photo||`<i>${escHtml(initials)}</i>`}</span>
        <div class="finishedPlayerIdentity"><span class="liveRank">${i+1}</span>
          <b>${escHtml(pl.numero??"—")} ${escHtml(pl.name)}</b>
          <small>${escHtml(pl.team)}${pos?" · "+escHtml(pos):""}</small></div>
        <span class="liveRatingBadge">${fmtPt(pl.rating||6.5,1)}<small>rating</small></span>
      </div>
      <div class="finishedMinutesBand">
        <span><b>${escHtml(finishedMinutesLabel(pl,hasMinutesData))}</b><small>minutos jogados</small></span>
        <span><b>${pl.confidencePct||0}%</b><small>confiança · ${escHtml(pl.confidenceLabel||"sem amostra")}${pl.ratingKnown===false?" · sem minutos":""}</small></span>
        <span><b>${rate(pl.deltaPer60)}</b><small>contribuição / 60</small></span>
      </div>
      <div class="liveMiniTrack ${tone} finishedConfidenceTrack"><i style="width:${Math.max(0,Math.min(100,pl.confidencePct||0))}%"></i></div>
      <div class="livePlayerStatKpis finishedPlayerKpis">
        <span><strong>${pl.goals||0}/${pl.shots||0}</strong><small>golos / remates</small></span>
        <span><strong>${eff==null?"—":eff+"%"}</strong><small>eficácia</small></span>
        <span><strong>${fmtPt(pl.xg||0,2)}</strong><small>xG (n=${pl.xgShots||0} com xG)</small></span>
        <span><strong>${pl.perdas||0}</strong><small>perdas</small></span>
      </div>
      <div class="finishedRateGrid">
        <span><b>${rate(pl.goalsPer60,2)}</b><small>golos / 60</small></span>
        <span><b>${rate(pl.shotsPer60,1)}</b><small>remates / 60</small></span>
        <span><b>${rate(pl.xgPer60,2)}</b><small>xG / 60</small></span>
        <span><b>${rate(pl.perdasPer60,1)}</b><small>perdas / 60</small></span>
      </div>
      <p class="livePlayerStatMeta">${pl.events||0} eventos · blocos ${pl.blocosFeitos||0} feitos/${pl.blocosSofridos||0} sofridos ·
        roubos ${pl.roubosFeitos||0} feitos/${pl.roubosSofridos||0} sofridos · ${pl.faltas||0} faltas sofridas ·
        ${pl.sete||0} 7m ganhos · ${pl.excl||0} exclusões/desqualificações · ${fmtPt(pl.ptsAbsolute||100,1)} pontos absolutos</p>
      <p class="finishedPmLine">${pm&&pm.seconds
        ?`<b>Plus/Minus ${escHtml(HandballPlusMinus.signed(pm.plusMinus))}</b> (${escHtml(HandballPlusMinus.signed(pm.plusMinusPer60,1))}/60) · xG Plus/Minus ${escHtml(HandballPlusMinus.signed(pm.xgPlusMinus,2))} · ${Math.floor(pm.seconds/60)}'${String(Math.round(pm.seconds%60)).padStart(2,"0")} medidos`
        :"<b>Plus/Minus sem cobertura</b> — sem histórico de sete para esta atleta neste jogo."}</p>
    </article>`;
  }).join("");
  const goalkeepers=Object.values(agg.goalkeepers||{}).sort((a,b)=>
    compareGoalkeeperRows(a,b));
  const grHtml=goalkeepers.length?`<section class="finishedGrSection">
    <div class="tcSectionHead"><div><span class="tcEyebrow">Guarda-redes</span>
    <h3>GR — minutos, defesas e rating próprio</h3></div>
    <span class="tcSectionTotal"><b>${goalkeepers.length}</b><small>GR</small></span></div>
    <div class="finishedGrGrid">${goalkeepers.map(gr=>{
      const tone=gr.team===g.teamName?"home":"away";
      const eff=gr.faced?Math.round(100*gr.saves/gr.faced):null;
      return `<article class="hm-card finishedGrCard ${tone}" data-finished-player data-team="${escHtml(gr.team)}">
        <div class="finishedPlayerTop"><div class="finishedPlayerIdentity">
          <b>${escHtml(gr.numero!=null?gr.numero+" ":"")}${escHtml(gr.name)}</b>
          <small>${escHtml(gr.team)} · GR</small></div>
          <span class="liveRatingBadge">${fmtPt(gr.rating||6.5,1)}<small>rating GR</small></span></div>
        <div class="finishedMinutesBand">
          <span><b>${escHtml(finishedMinutesLabel(gr,hasMinutesData))}</b><small>minutos jogados</small></span>
          <span><b>${gr.confidencePct||0}%</b><small>confiança · ${escHtml(gr.confidenceLabel||"sem amostra")}</small></span>
          <span><b>${rate(gr.deltaPer60)}</b><small>contribuição / 60</small></span></div>
        <div class="livePlayerStatKpis finishedPlayerKpis">
          <span><strong>${gr.faced||0}</strong><small>enfrentados</small></span>
          <span><strong>${gr.saves||0}</strong><small>defesas</small></span>
          <span><strong>${gr.conceded||0}</strong><small>golos sofridos</small></span>
          <span><strong>${eff==null?"—":eff+"%"}</strong><small>eficácia</small></span></div>
        <p class="livePlayerStatMeta">xG enfrentado ${fmtPt(gr.xgFaced||0,2)} (n=${gr.xgShots||0} com xG) ·
          ${fmtPt(gr.ptsAbsolute||100,1)} pontos GR absolutos · defesas/60 ${rate(gr.savesPer60,1)} ·
          enfrentados/60 ${rate(gr.facedPer60,1)}</p></article>`;
    }).join("")}</div></section>`:"";
  return {html:hero+`<div class="livePlayerStatGrid finishedPlayerGrid">${cards}</div>`+grHtml,
    rows,hasMinutesData,pmOf};
}
export function abrirJogo(id,backCipa,initialTab){
  const g=ctx.store.games.find(x=>x.id===id); if(!g)return;
  if(g.teste||!g.finished){
    mostrarMensagem(g.teste?"Jogo TESTE não entra na leitura de jogo terminado nem nas estatísticas.":"Este jogo ainda não está terminado; retoma-o em Ao vivo. A leitura de terminado só abre depois do fim do jogo.");
    return;
  }
  const agg=aggregateEvents([g]);
  const pm=HandballPlusMinus.plusMinusStats(g,{nowSec:3600,possessions:HandballPossessions.stats(g).possessions});
  const pmByPlayer={};["MinhaEquipa","Adversário"].forEach(team=>pm.individual[team].forEach(r=>{pmByPlayer[team+"|"+r.numero+" "+r.nome]=r;if(r.cipa)pmByPlayer[team+"|"+r.cipa]=r;}));
  const pmRatings={};
  Object.values(agg.players||{}).forEach(pl=>{
    const side=pl.team===g.teamName?"MinhaEquipa":"Adversário";
    const value={rating:pl.rating,confidencePct:pl.confidencePct,
      pointsAbsolute:pl.ptsAbsolute,contributionPer60:pl.deltaPer60};
    pmRatings[side+"|"+pl.numero+" "+pl.name]=value;
    if(pl.cipa)pmRatings[side+"|"+pl.cipa]=value;
  });
  const finishedIndividual=finishedIndividualHtml(g,agg,pmByPlayer);
  const rows=Object.values(agg.teams).map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td>
    <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2).replace(".",",")} (n=${t.xgShots} com xG)</td>
    <td>${t.perdas+t.roubos}</td><td>${t.blocosFeitos||0}/${t.blocosSofridos||0}</td><td>${t.roubosFeitos||0}/${t.roubosSofridos||0}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td>
    <td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
  const players=finishedIndividual.rows.map(pl=>
    `<tr data-team="${escHtml(pl.team)}"><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(pl.cipa)}" data-escalao="${escHtml(g.escalao)}">${fotoHtml(pl.cipa,pl.name,false,g.escalao)}${escHtml(pl.team)} · ${escHtml(pl.numero)} ${escHtml(pl.name)}</span></td>
     <td>${escHtml(HandballIdentity.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa]))}</td><td>${ratingHtml(pl.rating,pl.ratingKnown)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2).replace(".",",")} (n=${pl.xgShots} com xG)</td><td>${pl.perdas}</td><td>${pl.blocosFeitos||0}/${pl.blocosSofridos||0}</td><td>${pl.roubosFeitos||0}/${pl.roubosSofridos||0}</td><td><b>${escHtml(finishedMinutesLabel(pl,finishedIndividual.hasMinutesData))}</b></td><td>${pl.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${pl.deltaPer60==null?"—":pl.deltaPer60.toFixed(1).replace(".",",")}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.plusMinus)+" ("+HandballPlusMinus.signed(r.plusMinusPer60,1)+"/60)":"—";})()}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.xgPlusMinus,2):"—";})()}</td><td>${pl.confidencePct}%</td></tr>`).join("");
  const timeline=[...g.events].map((e,i)=>({e,i})).sort((a,b)=>(a.e.parte||1)-(b.e.parte||1)||a.e.t-b.e.t).map(({e,i})=>
    `<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${escHtml(e.numero??"")} ${escHtml(e.jogadora??"")} · <b>${escHtml(resultLabel(e.resultado))}</b>${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${e.zonaBaliza?" · baliza "+escHtml(e.zonaBaliza):""}${e.jogada?" · jogada "+escHtml(e.jogada):""}${e.situacao?" · "+escHtml(e.situacao):""}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""}${videoLinkHtml(g,e)}</span><button class="hm-btn hm-chip" data-finished-edit="${i}">Editar</button></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="hm-card perfilCard">
    ${backCipa?`<p><button class="hm-btn" data-action="perfil-jogadora" data-cipa="${escHtml(backCipa)}" style="font-weight:800">← Retroceder para a jogadora</button></p>`:""}
    <div class="perfilTopo"><div style="flex:1"><span class="screenEyebrow" style="color:var(--hm-muted)">Jogo terminado</span><h2 id="perfilTitulo" style="margin:0">Porque acabou assim?</h2></div>
    <button class="hm-btn" data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <div class="gameScoreHero"><div class="teams">${escHtml(g.teamName)} <span class="hint">x</span> ${escHtml(g.oppName)}</div>
    <div class="scoreBig"><span style="color:var(--lus)">${scoreOf(g)[0]}</span>–<span style="color:var(--adv)">${scoreOf(g)[1]}</span></div>
    <div class="metaChips"><span>${escHtml(g.date)}</span><span>${escHtml(g.jornada||"sem jornada")}</span><span>${escHtml(g.escalao)}</span><span>${escHtml(g.competition)}</span><span>${g.events.length} eventos</span></div></div>
    <p class="row"><button class="hm-btn" id="gameReportBtn" style="flex:1;padding:14px;font-weight:800">Relatório deste jogo</button></p>
    <div class="hm-tabs hm-tabs-inner" role="tablist" aria-label="Secções do jogo">
      <button class="hm-btn hm-tab hm-btn-primary" data-game-tab="resumo">Resumo</button>
      <button class="hm-btn hm-tab" data-game-tab="jogadoras">Jogadoras</button>
      <button class="hm-btn hm-tab" data-game-tab="mapas">Mapas</button>
      <button class="hm-btn hm-tab" data-game-tab="plusminus">Plus / Minus</button>
      <button class="hm-btn hm-tab" data-game-tab="eventos">Eventos</button>
      <button class="hm-btn hm-tab" data-game-tab="video">Vídeo</button>
      <button class="hm-btn hm-tab" data-game-tab="fap">FAP</button>
    </div>
    <section data-game-section="resumo"><h3>Confronto visual</h3>
    ${(()=>{const ts=Object.values(agg.teams);const A=ts[0]||{},B=ts[1]||{};
      const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
      const shotMapHtml=(teamKey,teamName)=>{
        const zc=z=>g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===teamKey&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        const zg=z=>g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===teamKey&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        return `<div><h3>Mapa de remates ${escHtml(teamName)} (golos/remates)</h3><p class="hint">Cor encolhida pela amostra: cor pálida = amostra pequena; valor é golos/remates bruto.</p>${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=zc(z),gl=zg(z);const style=zoneRateStyle(gl,n);
          return [z,{value:gl+"/"+n,bg:style.bg,title:z+": "+gl+" golos em "+n+" remates · "+style.sample+" · cor encolhida pela amostra"}];})))}</div>`;};
      const goalHeatHtml=(teamKey,teamName)=>{
        const oppKey=teamKey==="MinhaEquipa"?"Adversário":"MinhaEquipa";
        const faced=g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa===oppKey&&["Golo","Defesa"].includes(e.resultado));
        const withZone=faced.filter(e=>e.zonaBaliza);
        const gz=["Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir","Baixo Esq","Baixo Centro","Baixo Dir"];
        return `<div><h3>Baliza ${escHtml(teamName)} — golos sofridos / defesas por zona</h3>
          ${withZone.length?HandballCourt.goalSvg(Object.fromEntries(gz.map(z=>{const gl=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Golo").length;
            const df=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Defesa").length;
            const style=zoneRateStyle(df,gl+df,{priorRate:0.35});
            return [z,{value:gl+"/"+df,bg:style.bg,title:z+": "+gl+" golos sofridos / "+df+" defesas · "+style.sample+" · cor encolhida pela amostra"}];})))
          :'<p class="hint">Sem zona da baliza registada neste jogo.</p>'}
          <p class="hint">Zona da baliza em ${withZone.length} de ${faced.length} remates enquadrados sofridos${faced.length-withZone.length?" · "+(faced.length-withZone.length)+" sem zona registada (dados antigos ou saltado, não inventado)":""}.</p></div>`;};
      const playSummaryHtml=()=>{
        const rows={};
        g.events.filter(e=>!isAnnulledEvent(e)&&e.jogada).forEach(e=>{rows[e.jogada]=rows[e.jogada]||{ev:0,g:0,rem:0,perd:0};
          rows[e.jogada].ev++; if(e.resultado==="Golo")rows[e.jogada].g++;
          if(SHOT_RESULTS.includes(e.resultado))rows[e.jogada].rem++;
          if(["Perda Bola","Falha Técnica"].includes(e.resultado)||pairInfo(e)?.kind==="roubo")rows[e.jogada].perd++;});
        const ks=Object.keys(rows);
        return ks.length?`<h3>Jogadas ofensivas registadas</h3>${ks.map(k=>`<div class="gameRow"><span><b>${escHtml(k)}</b></span><span>${rows[k].g} golos · ${rows[k].rem} remates · ${rows[k].perd} perdas · ${rows[k].ev} eventos</span></div>`).join("")}`:"";};
      const blocks=Array.from({length:12},(_,i)=>{const lo=i*300,hi=lo+300;
        return [g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="MinhaEquipa"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length,
                g.events.filter(e=>!isAnnulledEvent(e)&&e.equipa==="Adversário"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length];});
      const maxB=Math.max(1,...blocks.flat());
      return vsBarHtml("Golos",A.goals||0,B.goals||0)+vsBarHtml("Remates",A.shots||0,B.shots||0)
        +vsBarHtml("xG",A.xg||0,B.xg||0)
        +vsBarHtml("Perdas (menos é melhor)",A.perdas+A.roubos||0,B.perdas+B.roubos||0)
        +`</section><section data-game-section="mapas" hidden><h3>Golos por bloco de 5 minutos</h3><div class="blocksChart">${blocks.map((bl,i)=>`<div class="blockCol"><span class="hint">${bl[0]}-${bl[1]}</span><div class="blockBarL" style="height:${Math.round(70*bl[0]/maxB)}px"></div><div class="blockBarA" style="height:${Math.round(70*bl[1]/maxB)}px"></div><span class="hint">${i*5}'</span></div>`).join("")}</div>`
        +(()=>{let gd=0,xd=0;const pts=blocks.map((bl,i)=>{gd+=bl[0]-bl[1];
        const lo=i*300,hi=lo+300;
        xd+=g.events.filter(e=>!isAnnulledEvent(e)&&e.t>=lo&&e.t<hi&&SHOT_RESULTS.includes(e.resultado))
          .reduce((n,e)=>n+(e.equipa==="MinhaEquipa"?1:-1)*(xgOf(e)||0),0);
        return {gd,xd};});
      const max=Math.max(3,...pts.map(x=>Math.abs(x.gd)),...pts.map(x=>Math.abs(x.xd)));
      const X=i=>30+i*(540/11),Y=v=>80-(v/max)*65;
      const line=key=>pts.map((x,i)=>`${X(i)},${Y(x[key])}`).join(" ");
      return `<h3>Momentum — diferença de golos e xG acumulado</h3>
      <svg viewBox="0 0 600 170" style="background:var(--card);border:1px solid var(--border);border-radius:12px">
      <line x1="30" y1="80" x2="570" y2="80" stroke="var(--border)" stroke-width="2"/>
      <line x1="300" y1="10" x2="300" y2="150" stroke="var(--border)" stroke-dasharray="4"/>
      <polyline points="${line("gd")}" fill="none" stroke="var(--lus)" stroke-width="4"/>
      <polyline points="${line("xd")}" fill="none" stroke="var(--hm-violet)" stroke-width="3" stroke-dasharray="7 4"/>
      ${pts.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x.gd)}" r="5" fill="var(--lus)"><title>${i*5}' dif. golos ${x.gd}</title></circle>`).join("")}
      <text x="34" y="164" fill="var(--muted)" font-size="13">0'</text>
      <text x="288" y="164" fill="var(--muted)" font-size="13">intervalo</text>
      <text x="545" y="164" fill="var(--muted)" font-size="13">60'</text></svg>
      <p class="hint"><span style="color:var(--lus);font-weight:900">—</span> diferença de golos · <span style="color:var(--hm-violet);font-weight:900">- -</span> diferença de xG acumulado. Acima da linha, ${escHtml(g.teamName)} por cima.</p>`;})()
      +`<div class="mapsGrid">${shotMapHtml("MinhaEquipa",g.teamName)}${shotMapHtml("Adversário",g.oppName)}</div>`
      +`<div class="mapsGrid">${goalHeatHtml("MinhaEquipa",g.teamName)}${goalHeatHtml("Adversário",g.oppName)}</div>`
      +playSummaryHtml()+fase4MapasHtml()+fase5Html(g);
    })()}</section>
    <section data-game-section="resumo"><details class="detailBox"><summary>Confronto — tabela completa</summary><div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>Bloco F/S</th><th>Roubo F/S</th><th>7m</th><th>Excl.</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div></details>
    ${possessionHtml(g)}</section>
    <section data-game-section="plusminus" hidden><div id="finishedPlusMinus"></div></section>
    <section data-game-section="jogadoras" hidden>
    <div class="row" style="margin:8px 0">
      <button class="hm-btn hm-tab hm-btn-primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button class="hm-btn hm-tab" data-player-tab="${escHtml(g.teamName)}" style="flex:1;padding:12px">${escHtml(g.teamName)}</button>
      <button class="hm-btn hm-tab" data-player-tab="${escHtml(g.oppName)}" style="flex:1;padding:12px">${escHtml(g.oppName)}</button>
    </div>
    ${finishedIndividual.html}
    <details class="detailBox"><summary>Como é calculado o rating</summary><p class="hint">${escHtml(RATING_FORMULA_PT)}</p></details>
    <details class="detailBox"><summary>Tabela completa das jogadoras</summary><div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Posição</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Minutos jogados</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Plus/Minus</th><th>xG Plus/Minus</th><th>Confiança</th></tr>${players}</table></div></details></section>
    <section data-game-section="eventos" hidden><h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}${sessionSectionHtml(g)}</section>
    <section data-game-section="video" hidden>${ctx.lazyLoaded&&ctx.lazyLoaded.posjogo
      ? videoSectionHtml(g)+defensiveReviewHtml(g)
      : '<div class="detailBox"><h3>Vídeo pós-jogo</h3><p class="hint">Os módulos de cortes, revisão, exportação e análise só carregam ao abrir esta aba, para não pesar o arranque e o registo ao vivo no iPad.</p><p id="posjogoLazyStatus" class="hint">A carregar quando abrires Vídeo…</p></div>'}</section>
    <section data-game-section="fap" hidden>${reconciliationHtml(g)}${officialHistoricoHtml(g.teamName,g.escalao,g.season)}${officialHistoricoHtml(g.oppName,g.escalao,g.season)}</section>
  </div>`;
  abrirOverlayPerfil();
  const grb=$("gameReportBtn"); if(grb)grb.onclick=()=>abrirRelatorios(g.id,g.oppName,g.escalao,g.season);
  bindFase4(g); bindFase5(g);
  document.querySelectorAll("[data-finished-edit]").forEach(btn=>btn.onclick=()=>{
    const sec=document.querySelector('[data-game-section="eventos"]');
    callModule("openEventEditor",+btn.dataset.finishedEdit,{game:g,container:sec,
      onDone:()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="eventos"]');if(b)b.click();}});});
  const rerenderVideo=()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="video"]');if(b)b.click();};
  if(ctx.lazyLoaded&&ctx.lazyLoaded.posjogo){
    bindVideoSection(g,rerenderVideo);
    bindDefensiveReview(g,rerenderVideo);
  }
  bindReconciliation(g,()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="fap"]');if(b)b.click();});
  let finishedPmTab="coletivo";
  const renderFinishedPm=()=>{
    const box=document.getElementById("finishedPlusMinus"); if(!box)return;
    box.innerHTML=plusMinusHtml(g,{tab:finishedPmTab,homeLabel:g.teamName,
      awayLabel:g.oppName,nowSec:3600,ratings:pmRatings});
    box.querySelectorAll("[data-pm-tab]").forEach(b=>b.onclick=()=>{
      finishedPmTab=b.dataset.pmTab;renderFinishedPm();});
  };
  renderFinishedPm();
  document.querySelectorAll("[data-game-tab]").forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll("[data-game-tab]").forEach(b=>b.classList.toggle("hm-btn-primary",b===btn));
    document.querySelectorAll("[data-game-section]").forEach(sec=>sec.hidden=sec.dataset.gameSection!==btn.dataset.gameTab);
    if(btn.dataset.gameTab!=="video"||(ctx.lazyLoaded&&ctx.lazyLoaded.posjogo))return;
    const sec=document.querySelector('[data-game-section="video"]');
    const status=document.getElementById("posjogoLazyStatus");
    if(status)status.textContent="A carregar módulos pós-jogo…";
    const pending=ensureLazy(["posjogo"]);
    const done=()=>{
      if(!sec||!document.body.contains(sec))return;
      sec.innerHTML=videoSectionHtml(g)+defensiveReviewHtml(g);
      bindVideoSection(g,rerenderVideo);
      bindDefensiveReview(g,rerenderVideo);
    };
    if(pending)pending.then(done).catch(err=>{
      if(status)status.innerHTML='Não foi possível carregar o pós-jogo (sem ligação ou cache incompleta). Nada foi apagado. <button class="hm-btn" type="button" id="posjogoLazyRetry">Tentar outra vez</button>';
      const retry=document.getElementById("posjogoLazyRetry");
      if(retry)retry.onclick=()=>btn.click();
    }); else done();
  });
  document.querySelectorAll("[data-player-tab]").forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll("[data-player-tab]").forEach(b=>b.classList.toggle("hm-btn-primary",b===btn));
    document.querySelectorAll("#gamePlayersTable tr[data-team], [data-finished-player]").forEach(tr=>{
      tr.style.display=(btn.dataset.playerTab==="geral"||tr.dataset.team===btn.dataset.playerTab)?"":"none";});
  });
  if(initialTab){const b=document.querySelector(`[data-game-tab="${initialTab}"]`);if(b)b.click();}
}
export const api = registerModule("04d-jogo-terminado.mjs", { ratingOf, ratingHtml, vsBarHtml, abrirJogo }, "equipas");
