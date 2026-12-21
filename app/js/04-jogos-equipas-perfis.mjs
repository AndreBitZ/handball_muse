// handball_muse modulo 04-jogos-equipas-perfis.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ensureLazy } from "./contexto.mjs?v=v8.68.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, RATING_FORMULA_PT, fapCollectionSeason, fapEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.68.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.68.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.68.0";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.68.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.68.0";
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
const fapData = (...args) => callModule("fapData", ...args);
const fapHistoricoHtml = (...args) => callModule("fapHistoricoHtml", ...args);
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
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function renderGames(){
  $("partLabel").textContent = ctx.game.finished ? "Fim do jogo" : (ctx.game.part===1 ? "1.ª parte" : "2.ª parte");
  $("clockBtn").textContent = ctx.game.clockStart ? "Pausar" :
    (ctx.game.clockElapsed>0 ? "Retomar" : (ctx.game.part===2 ? "Iniciar 2.ª parte" : "Iniciar"));
  $("gameSel").innerHTML = ctx.store.games.map(g =>
    `<option value="${escHtml(g.id)}" ${g.id===ctx.game.id?"selected":""}>${escHtml(g.date)} · ${escHtml(g.name)}</option>`).join("");
  classifyGame(ctx.game);
  const issues=validateGame(ctx.game);
  $("gameInfo").textContent = `${ctx.game.season} · ${ctx.game.escalao} · ${ctx.game.teamName} · ${ctx.game.competition}${ctx.game.jornada?" · "+ctx.game.jornada:""} · ${ctx.game.events.length} eventos`+
    (issues.length ? ` · ⚠ validar: ${issues.slice(0,3).join("; ")}${issues.length>3?" (+"+(issues.length-3)+")":""}` : " · ✓ classificação e CIPA validados");
  $("preGame").innerHTML = ctx.game.events.length ? "" :
    `<p class="hint"><b>Antes do apito:</b> 1) confirmar plantéis e números do ${escHtml(oppLabel())} no boletim, ` +
    `2) escolher as GR em campo das duas equipas, 3) confirmar os sistemas defensivos das duas equipas, ` +
    `4) iPad carregado e app aberta, 5) carregar <b>Iniciar</b> no apito inicial.</p>`;
  $("season").value = ctx.game.season; $("escalao").value = ctx.game.escalao;
  $("teamName").value = ctx.game.teamName; $("competition").value = ctx.game.competition;
  $("jornada").value = ctx.game.jornada; $("gameDate").value = ctx.game.date; $("fpaGame").value = ctx.game.fpaGame;
  $("oppName").value = ctx.game.oppName;
  $("homeName").value = ctx.game.homeName || "MinhaEquipa";
  $("rosterLus").value = ctx.game.rosters.MinhaEquipa.map(p=>p[0]+" "+p[1]).join("\n");
  $("rosterAdv").value = ctx.game.rosters["Adversário"].map(p=>p[0]+" "+p[1]).join("\n");
}
function renderTimers(){
  const act = activeExclusions();
  $("timers").innerHTML = act.map(e =>
    `<span class="timer ${e.equipa==="MinhaEquipa"?"lus":"adv"} ${e.resta<10?"done":""}">` +
    `${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} nº${e.numero} — ${fmtClock(Math.max(0,e.resta))}</span>`).join("");
}
const nomeCurto = n => { const w=semAcentos(n).split(" ");
  return w.length>1 ? w[0]+" "+w[w.length-1] : w[0]; };
function fotoHtml(cipa,name,grande,escalao,fallbackUrl){
  const a=cipa&&ctx.store.atletas?ctx.store.atletas[cipa]:null;
  if((cipa&&(ctx.store.deletedAtletas||{})[cipa])||(!a&&!fallbackUrl))return "";
  // Etapa 6: foto jovem desligada por defeito; sem escalao conhecido,
  // atleta so jovem tambem fica sem foto ate ligarem em Definicoes.
  const youth=escalao?isYouthEscalao(escalao):
    !!a&&(a.inscricoes||[]).length>0&&(a.inscricoes||[]).every(i=>isYouthEscalao(i.escalao));
  if(youth&&ctx.store.photosYouth!==true){
    // Jovens desligadas: nao mostrar e retirar da cache local do browser.
    schedulePhotoCacheClear((a&&a.fotoUrl)||fallbackUrl); return ""; }
  if(!youth&&ctx.store.photosSenior===false)return "";
  const url=safeImageUrl((a&&a.fotoUrl)||fallbackUrl);
  if(url)prunePhotoCache().catch(()=>{});
  if(url)return `<img class="foto${grande?" fotoGrande":""}" src="${escHtml(url)}" alt="" loading="lazy" decoding="async" width="${grande?56:52}" height="${grande?56:52}" referrerpolicy="no-referrer" data-img-fallback>`;
  return "";
}
function fecharPerfil(){$("perfilOverlay").hidden=true;$("perfilOverlay").innerHTML="";}
function minutosAtletaJogo(g,cipa,nome){
  if(g&&g.minutesByCourt&&typeof g.minutesByCourt==="object"){
    let total=0,found=false;
    ["MinhaEquipa","Adversário"].forEach(team=>{
      const m=g.minutesByCourt[team]||{};
      const v=m[cipa]!==undefined?m[cipa]:m[nome];
      if(v!==undefined){found=true;total+=Number(v)||0;}
    });
    if(found)return total;
  }
  return Number((g&&g.minutesByCipa||{})[cipa]||(g&&g.minutesByCipa||{})[nome]||0);
}
function abrirPerfilJogadora(cipa,backTeam,selectedEsc){
  const a=ctx.store.atletas&&ctx.store.atletas[cipa]; if(!a)return;
  const insc=a.inscricoes||[];
  const escSet=[...new Set(insc.map(i=>i.escalao)
    .concat(ctx.store.games.filter(g=>g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa)).map(g=>g.escalao)))];
  // Etapa 3: KPIs/objectivos/forma/zonas so do escalao seleccionado.
  const escSel=escSet.includes(selectedEsc)?selectedEsc:
    (backTeam&&escSet.includes(backTeam.escalao)?backTeam.escalao:escSet[0]||"");
  // Epoca certa do perfil: a da equipa de onde se veio, senao a inscricao
  // mais recente neste escalao, senao o jogo mais recente, senao a actual.
  // KPIs/objectivo/FAP sao desta epoca, nunca soma de todas as epocas.
  const inscEsc=insc.filter(i=>i.escalao===escSel)
    .sort((x,y)=>String(y.epoca||"").localeCompare(String(x.epoca||"")));
  const seasonSel=(backTeam&&backTeam.escalao===escSel&&backTeam.season)||
    (inscEsc[0]&&inscEsc[0].epoca)||
    ctx.store.games.filter(g=>g.escalao===escSel&&g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa))
      .map(g=>g.season).filter(Boolean).sort().pop()||seasonOf();
  const inscSel=inscEsc.find(i=>i.epoca===seasonSel&&
      (!backTeam||!backTeam.team||HandballIdentity.sameTeamIdentity(i.equipa,backTeam.team)))||
    inscEsc.find(i=>i.epoca===seasonSel)||inscEsc[0]||null;
  // Objectivo por epoca+escalao. O campo antigo sem epoca so vale na
  // epoca corrente (onde foi criado); nao e apresentado como de outra.
  const objKey=seasonSel+"|"+escSel;
  const objStored=(a.objectivos&&a.objectivos[objKey])||null;
  const objLegacy=seasonSel===seasonOf()
    ? {golos:a.objectivoGolos||null,rating:a.objectivoRating||null} : {golos:null,rating:null};
  const objectivo={golos:(objStored&&objStored.golos)??objLegacy.golos,
    rating:(objStored&&objStored.rating)??objLegacy.rating};
  const saveObjectivo=(field,value)=>{
    a.objectivos=a.objectivos||{};
    a.objectivos[objKey]=Object.assign({},a.objectivos[objKey]||objectivo,{[field]:value});
    if(seasonSel===seasonOf()){ delete a.objectivoGolos; delete a.objectivoRating; }
    a.updatedAt=new Date().toISOString(); save();
    abrirPerfilJogadora(cipa,backTeam,escSel);
  };
  const sections=escSet.map(esc=>{
    const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===esc&&g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa));
    const agg=aggregateEvents(games); const p=agg.players[cipa];
    const hist=games.sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(g=>{
      const ev=g.events.filter(e=>e.cipa===cipa);
      const golos=ev.filter(e=>e.resultado==="Golo").length;
      const rem=ev.filter(e=>SHOT_RESULTS.includes(e.resultado)).length;
      const mins=Math.floor(minutosAtletaJogo(g,cipa,a.nomeCurto)/60);
      return `<div class="gameRow nomeClicavel" data-action="abrir-jogo" data-id="${escHtml(g.id)}" data-back="${escHtml(cipa)}"><span>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</span><span><b>${golos} G</b> · ${rem} rem.${mins?" · "+mins+"'":""} ›</span></div>`;
    }).join("");
    return (typeof ctx.trainingHistoryHtml==="function"?trainingHistoryHtml(cipa,a.nomeCurto,esc):"")+
      `<h3>${escHtml(esc)} — acumulado (todas as épocas)</h3>`+(p?`<details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table>
      <tr><th>Jogos</th><th>Golos</th><th>Remates</th><th>Efic.</th><th>xG/rem.</th><th>Perdas</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas sofr.</th><th>7m ganhos</th><th>Excl.</th><th>Rating</th></tr>
      <tr><td>${p.games.size}</td><td>${p.goals}</td><td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
      <td>${p.shots?(p.xg/p.shots).toFixed(3).replace(".",","):"—"}</td><td>${p.perdas}</td><td>${p.blocosFeitos||0}/${p.blocosSofridos||0}</td><td>${p.roubosFeitos||0}/${p.roubosSofridos||0}</td><td>${p.faltas}</td><td>${p.sete}</td><td>${p.excl}</td><td>${ratingHtml(p.rating)}</td></tr></table></div></details>
      <h3>Histórico de jogos</h3>${hist||'<p class="hint">Sem jogos registados.</p>'}`:'<p class="hint">Sem eventos registados neste escalão.</p>');
  }).join("");
  const equipasHist=[...new Map(insc.map(i=>[i.epoca+"|"+i.escalao+"|"+i.equipa,i])).values()]
    .sort((x,y)=>String(y.epoca).localeCompare(String(x.epoca)))
    .map(i=>`<div class="gameRow"><span><b>${escHtml(i.equipa)}</b></span><span class="hint">${escHtml(i.escalao)} · ${escHtml(i.epoca)} · nº ${escHtml(i.numero)}</span></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    ${backTeam?`<p><button data-action="perfil-equipa" data-team="${escHtml(backTeam.team)}" data-season="${escHtml(backTeam.season)}" data-escalao="${escHtml(backTeam.escalao)}" style="font-weight:800">← Retroceder para a equipa</button></p>`:""}
    <div class="perfilTopo">${fotoHtml(cipa,a.nomeCurto,true,escSel)||`<div class="perfilFoto" style="display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800">${escHtml(a.nomeCurto.split(" ").map(w=>w[0]).join(""))}</div>`}
      <div style="flex:1"><h2 style="margin:0">${escHtml(a.nomeCurto)}</h2>
      <p class="hint">${insc.map(i=>escHtml(i.equipa)+" · "+escHtml(i.escalao)+" · nº "+escHtml(i.numero)+" · "+escHtml(i.epoca)).join("<br>")}
      ${a.anoNascimento?"<br>Ano de nascimento: "+escHtml(a.anoNascimento):""}</p>
      <label>Posição principal <select id="perfilPosicao" style="font-size:16px;padding:8px">
      ${(()=>{const ef=ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(a,ctx.store.posicoesZerozero,cipa,escSel,{nome:a.nomeCurto,numero:inscSel&&inscSel.numero,equipa:inscSel&&inscSel.equipa}):{posicao:a.posicao||""};return ["","GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(x=>`<option ${ef.posicao===x?"selected":""}>${x}</option>`).join("");})()}
      </select></label>${(()=>{const ef=ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(a,ctx.store.posicoesZerozero,cipa,escSel,{nome:a.nomeCurto,numero:inscSel&&inscSel.numero,equipa:inscSel&&inscSel.equipa}):null;return ef&&ef.origem==="zerozero"?'<p class="hint">Posição sugerida zerozero (fonte externa, não oficial): '+escHtml(ef.sugestao.posicaoZerozero||ef.posicao)+' · recolhida '+escHtml(String(ef.sugestao.recolhidoEm||ctx.store.posicoesZerozero.actualizado||"").slice(0,10))+'. Editar acima passa a manual e nunca é sobrescrito.</p>':ef&&ef.sugestao?'<p class="hint">Sugestão zerozero sem lado definido: '+escHtml(ef.sugestao.posicaoZerozero||"")+' (não preenche posição principal).</p>':"";})()}
      <div style="margin-top:10px"><label>Objectivo golos ${escHtml(seasonSel)} <input id="perfilObjGolos" type="number" min="0" value="${escHtml(objectivo.golos||"")}" style="width:80px;font-size:16px;padding:8px"></label>
      <label>Objectivo rating ${escHtml(seasonSel)} <input id="perfilObjRating" type="number" min="4" max="10" step="0.1" value="${escHtml(objectivo.rating||"")}" style="width:80px;font-size:16px;padding:8px"></label></div></div>
      <button data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <p class="row"><button id="athleteReportBtn" style="flex:1;padding:14px;font-weight:800">Relatórios</button>
    <button id="athleteDeleteBtn" style="flex:1;padding:14px;font-weight:800;color:var(--adv)">Apagar atleta</button></p>
    <details class="detailBox"><summary>Apagar atleta — o que acontece</summary><p class="hint">Apagar atleta remove identidade, foto e objectivos e limpa nome/CIPA de eventos, plantéis e treinos. Resultados e totais de equipa ficam. Tombstone sincroniza para não regressar; backups antigos e fonte oficial FAP fora da app não são apagados por este botão.</p></details>
    ${escSet.length>1?`<div class="row" style="margin:8px 0">${escSet.map(esc=>`<button data-perfil-esc="${escHtml(esc)}" class="${esc===escSel?"primary":""}" style="flex:1;padding:12px">${escHtml(esc)}</button>`).join("")}</div>`:""}
    <p class="hint">KPIs, objectivos, forma e zonas: <b>${escHtml(escSel||"sem escalão")} · ${escHtml(seasonSel)}</b> (histórico abaixo separado por escalão, todas as épocas).</p>
    ${(()=>{const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===escSel&&g.season===seasonSel&&(g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa)||minutosAtletaJogo(g,cipa,a.nomeCurto)>0));
      const agg=aggregateEvents(games);const pl=agg.players[cipa];if(!pl)return "";
      const eff=pl.shots?Math.round(100*pl.goals/pl.shots):0;
      const form=games.sort((x,y)=>String(x.date).localeCompare(String(y.date))).slice(-5).map(g=>{
        const ev=g.events.filter(e=>e.cipa===cipa);const gl=ev.filter(e=>e.resultado==="Golo").length;
        const col=gl>=5?"#15803d":gl>=3?"#65a30d":gl>=1?"#f59e0b":"#b91c1c";
        return `<div class="formDot" style="background:${col}" title="${escHtml(g.date)}">${gl}</div>`;}).join("");
      const zones=["Ponta Esq","Penetração Centro","Ponta Dir","Pivot Centro","6m Centro","9m Centro","CA","7m","BA"];
      const zc=z=>games.flatMap(g=>g.events).filter(e=>e.cipa===cipa&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
      const zg=z=>games.flatMap(g=>g.events).filter(e=>e.cipa===cipa&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
      return `<div class="kpiGrid">
        <div class="kpi" style="background:var(--lus)"><b>${pl.goals}</b><span>Golos</span></div>
        <div class="kpi" style="background:#15803d"><b>${eff}%</b><span>Eficácia</span></div>
        <div class="kpi" style="background:#7c3aed"><b>${pl.shots?(pl.xg/pl.shots).toFixed(2).replace(".",","):"—"}</b><span>xG/remate</span></div>
        <div class="kpi" style="background:#b45309"><b>${pl.rating.toFixed(1).replace(".",",")}</b><span>Rating ajustado</span></div>
        <div class="kpi" style="background:var(--adv)"><b>${pl.perdas}</b><span>Perdas</span></div>
        <div class="kpi" style="background:#0f766e"><b>${pl.blocosFeitos||0}/${pl.blocosSofridos||0}</b><span>Blocos feitos/sofridos</span></div>
        <div class="kpi" style="background:#0369a1"><b>${pl.roubosFeitos||0}/${pl.roubosSofridos||0}</b><span>Roubos feitos/sofridos</span></div>
      </div>
      ${objectivo.golos?`<p class="hint">Objectivo golos ${escHtml(seasonSel)}: ${pl.goals}/${escHtml(objectivo.golos)}</p><div style="background:var(--border);border-radius:999px;height:18px;overflow:hidden"><div style="width:${Math.min(100,Math.round(100*pl.goals/objectivo.golos))}%;height:100%;background:#15803d"></div></div>`:""}
      ${objectivo.rating?`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: ${pl.rating.toFixed(1).replace(".",",")} / ${escHtml(String(objectivo.rating).replace(".",","))}</p><div style="background:var(--border);border-radius:999px;height:18px;overflow:hidden"><div style="width:${Math.min(100,Math.round(100*pl.rating/objectivo.rating))}%;height:100%;background:#b45309"></div></div>`:""}
      <p class="hint">Pontos absolutos ${fmtPt(pl.ptsAbsolute,1)} · contribuição/60 ${pl.deltaPer60==null?"— sem minutos":fmtPt(pl.deltaPer60,1)} · confiança ${pl.confidencePct}% (${escHtml(pl.confidenceLabel)}${pl.exposureEstimated?", exposição estimada por eventos":""}) · ${Math.round(pl.minutes)} min · ${pl.gamesCount} jogo(s)</p>
      ${(()=>{let sec=0,gf=0,ga=0,xgf=0,xga=0,covered=0;games.forEach(g=>{const pm=HandballPlusMinus.plusMinusStats(g,{nowSec:3600,possessions:HandballPossessions.stats(g).possessions});if(!pm.coverage.available)return;covered++;["MinhaEquipa","Adversário"].forEach(team=>{const r=pm.individual[team].find(x=>x.cipa===cipa||x.key===cipa);if(r){sec+=r.seconds;gf+=r.goalsFor;ga+=r.goalsAgainst;xgf+=r.xgFor;xga+=r.xgAgainst;}});});
        return covered?`<p class="hint"><b>Plus/Minus</b> ${HandballPlusMinus.signed(gf-ga)} (${gf}–${ga} golos com ela em campo) · xG Plus/Minus ${HandballPlusMinus.signed(xgf-xga,2)} · ${sec?HandballPlusMinus.signed((gf-ga)*3600/sec,1):"—"}/60 · ${Math.floor(sec/60)} min medidos em ${covered} jogo(s) com histórico de sete.</p>`
        :'<p class="hint"><b>Plus/Minus:</b> sem histórico de sete em campo nestes jogos; não inventado.</p>';})()}
      <details class="detailBox"><summary>Como é calculado o rating</summary><p class="hint">${escHtml(RATING_FORMULA_PT)}</p></details>
      <p class="hint">Minutos registados: ${Math.floor(games.reduce((n,g)=>n+minutosAtletaJogo(g,cipa,a.nomeCurto),0)/60)}' ${games.some(g=>minutosAtletaJogo(g,cipa,a.nomeCurto)>0)?"":"(sem registo de minutos ainda)"}</p>
      <p class="hint">Forma recente (golos por jogo)</p><div class="formDots">${form}</div>
      ${vsBarHtml("Golos / Remates",pl.goals,Math.max(0,pl.shots-pl.goals))}
      ${vsBarHtml("xG / Perdas",Math.round(pl.xg*10)/10,pl.perdas)}
      <p class="hint">Rating por jogo</p><div class="formDots">${games.sort((x,y)=>String(x.date).localeCompare(String(y.date))).map(g=>{
        const ga=aggregateEvents([g]);const gp=ga.players[cipa];const r=gp?gp.rating:6.5;
        const col=r>=8?"#15803d":r>=7?"#65a30d":r>=6?"#f59e0b":"#b91c1c";
        return `<div class="formDot" style="background:${col};width:auto;padding:0 10px" title="${escHtml(g.date)} ${escHtml(g.oppName)}">${r.toFixed(1).replace(".",",")}</div>`;}).join("")}</div>
      <p class="hint">Onde remata e marca (golos/remates)</p>
      <div class="athleteZoneMap">${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=zc(z),gl=zg(z);const e2=n?gl/n:0;
        return [z,{value:gl+"/"+n,bg:n?`hsl(${Math.round(e2*120)} 70% 72%)`:"var(--border)",title:z+": "+gl+" golos em "+n+" remates"}];})))}</div>`;
    })()}
    <div class="row" style="margin:12px 0">
      <button id="perfilTabJogos" class="primary" style="flex:1;padding:14px">Histórico de jogos</button>
      <button id="perfilTabEquipas" style="flex:1;padding:14px">Histórico de equipas</button>
    </div>
    <div id="perfilHistJogos">${sections}</div>
    <h3>Dados FAP (oficial) — ${escHtml(escSel)} · ${escHtml(seasonSel)}</h3><p class="hint">${(()=>{const key=fapEscalaoKey(escSel);
      const escF=key&&fapData().escaloes?fapData().escaloes[key]:null;
      const fapSeason=escF?fapCollectionSeason(fapData(),escF):"";
      if(!escF||fapSeason!==seasonSel)
        return "Sem dados FAP recolhidos para "+escHtml(seasonSel)+
          (fapSeason?" (a coleccao FAP guardada e de "+escHtml(fapSeason)+", nao e apresentada como desta epoca). ":". ");
      const pl=(escF.equipas||[]).flatMap(t=>(t.plantel||[]).map(x=>({...x,equipa:t.nome}))).find(x=>String(x.cipa)===String(cipa));
      return pl?`Golos oficiais FAP em ${escHtml(seasonSel)}: <b>${escHtml(pl.golosFAP??0)}</b> (${escHtml(pl.equipa)} nº ${escHtml(pl.numero)}). `:
        "Sem registo FAP desta atleta neste escalão/época. ";})()}Os números acima são dados obtidos na app, só de ${escHtml(escSel)} · ${escHtml(seasonSel)}.</p>
    <div id="perfilHistEquipas" hidden><h3>Equipas onde jogou</h3>${equipasHist||'<p class="hint">Sem inscrições registadas.</p>'}</div>
  </div>`;
  const arb=$("athleteReportBtn"); if(arb)arb.onclick=()=>abrirRelatorios("",(inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"",escSel,(inscSel&&inscSel.epoca)||seasonSel);
  const adb=$("athleteDeleteBtn"); if(adb)adb.onclick=async()=>{
    if(!await confirmarNaApp("Apagar esta atleta da app?\n\nRemove identidade, foto e objectivos e limpa nome/CIPA de eventos, planteis e treinos. Resultados e totais de equipa ficam."))return;
    if(!await confirmarNaApp("Confirmar outra vez: apagar atleta com tombstone sincronizado?"))return;
    const fotoApagar=a.fotoUrl;
    deleteAthleteWithTombstone(cipa);
    clearPhotoCacheUrls([fotoApagar]).catch(()=>{});
    fecharPerfil(); mostrarMensagem("Atleta apagada. Sincroniza com a Drive para propagar o tombstone."); };
  const posSel=$("perfilPosicao"); if(posSel)posSel.onchange=()=>{a.posicao=posSel.value;a.posicaoOrigem="manual";a.posicaoEditadaEm=new Date().toISOString();a.updatedAt=a.posicaoEditadaEm;save();};
  const og=$("perfilObjGolos"),or=$("perfilObjRating");
  if(og)og.onchange=()=>saveObjectivo("golos",Number(og.value)||null);
  if(or)or.onchange=()=>saveObjectivo("rating",Number(or.value)||null);
  document.querySelectorAll("[data-perfil-esc]").forEach(btn=>btn.onclick=()=>abrirPerfilJogadora(cipa,backTeam,btn.dataset.perfilEsc));
  const tabJogos=$("perfilTabJogos"),tabEquipas=$("perfilTabEquipas");
  tabJogos.onclick=()=>{$("perfilHistJogos").hidden=false;$("perfilHistEquipas").hidden=true;tabJogos.classList.add("primary");tabEquipas.classList.remove("primary");};
  tabEquipas.onclick=()=>{$("perfilHistJogos").hidden=true;$("perfilHistEquipas").hidden=false;tabEquipas.classList.add("primary");tabJogos.classList.remove("primary");};
  $("perfilOverlay").hidden=false;
}
function abrirPerfilEquipa(teamName,season,escalao,competition){
  const same=(a,b)=>HandballIdentity.sameTeamIdentity(a,b);
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!season||g.season===season)&&
    g.escalao===escalao&&(!competition||g.competition===competition)&&
    (same(g.teamName,teamName)||same(g.oppName,teamName)))
    .sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const sideOf=g=>same(g.teamName,teamName)?"MinhaEquipa":"Adversário";
  const otherOf=g=>sideOf(g)==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  const agg=aggregateEvents(games);
  const tHits=Object.values(agg.teams).filter(x=>same(x.name,teamName));
  const t=tHits.length?{...tHits[0],name:teamName}:null;
  if(t)for(const x of tHits.slice(1))for(const [k,v] of Object.entries(x))if(typeof v==="number")t[k]=(t[k]||0)+v;
  if(t)t.xgPerShot=t.shots?t.xg/t.shots:null;
  const own=[],opp=[];
  games.forEach(g=>(g.events||[]).forEach(e=>{
    if(e.anulado)return;
    if(e.equipa===sideOf(g))own.push({...e,_game:g});
    else if(e.equipa===otherOf(g))opp.push({...e,_game:g});
    const pair=pairInfo(e);
    if(pair&&e.equipa!==sideOf(g)&&pair.victim.equipa===sideOf(g))own.push({...e,_game:g,_pairVictim:true});
    if(pair&&e.equipa!==otherOf(g)&&pair.victim.equipa===otherOf(g))opp.push({...e,_game:g,_pairVictim:true});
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
  const oppXg=opp.reduce((n,e)=>n+(xgOf(e)||0),0);
  const totals=t?[
    ["Jogos",t.games,avg(t.games,2),"jogos terminados registados"],
    ["Vitórias-Empates-Derrotas",`${t.wins}-${t.draws}-${t.losses}`,"—",`${t.games} jogos`],
    ["Golos marcados",t.goals,avg(t.goals),`${t.shots} remates`],
    ["Golos sofridos",t.conceded,avg(t.conceded),`${oppShots} remates sofridos`],
    ["Diferença de golos",t.goals-t.conceded,avg(t.goals-t.conceded),`${t.games} jogos`],
    ["Remates",t.shots,avg(t.shots),`${t.games} jogos`],
    ["Eficácia",pct(t.goals,t.shots),"—",`${t.goals}/${t.shots}`],
    ["xG total",`${fmtPt(t.xg)} (n=${t.shots})`,avg(t.xg,2),`${t.shots} remates`],
    ["xG/remate",fmtPt(t.xgPerShot),"—",`${fmtPt(t.xg)} / ${t.shots}`],
    ["xG sofrido",`${fmtPt(oppXg)} (n=${oppShots})`,avg(oppXg,2),`${oppShots} remates sofridos`],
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
    ["PACE simples",poss.paceSimples,avg(poss.paceSimples),"remates + perdas sem remate"],
    ["PACE completo",poss.paceCompleto,avg(poss.paceCompleto),"registos excepto Time-out/exclusão/desqualificação"],
    ["Minutos-atleta registados",Math.round((t.playerMinutesSec||0)/60),avg((t.playerMinutesSec||0)/60,0),"soma dos minutos em campo das atletas"],
    ["Cobertura de registo",`${t.coverage?Math.round(100*t.coverage.withPlayer/Math.max(1,t.coverage.events)):0}% jogadora`,`${t.coverage?t.coverage.withSituation:0}/${t.coverage?t.coverage.events:0} situação`,`${t.coverage?t.coverage.withTime:0}/${t.coverage?t.coverage.events:0} com tempo · xG ${t.coverage?t.coverage.shotsWithXg:0}/${t.coverage?t.coverage.shots:0} remates`]
  ]:[];
  // Plantel unico: inscricoes app + FAP da mesma epoca/escalao, sem duplicar.
  const rosterMap=new Map();
  const addRoster=(numero,athlete,fotoUrl,origin)=>{
    if(!athlete)return;
    const cipa=athlete.cipa||"";
    let hit=cipa?rosterMap.get("cipa:"+cipa):null;
    if(!hit)hit=[...rosterMap.values()].find(i=>Number(i.numero)===Number(numero)&&
      HandballIdentity.athleteNameKey(i.a.nomeCurto)===HandballIdentity.athleteNameKey(athlete.nomeCurto||athlete.nome));
    if(!hit){hit={numero,a:athlete,fotoUrl:fotoUrl||athlete.fotoUrl||"",origens:new Set()};
      rosterMap.set(cipa?"cipa:"+cipa:"n:"+numero+"|"+HandballIdentity.athleteNameKey(athlete.nomeCurto||athlete.nome),hit);}
    if((hit.numero==null||hit.numero==="")&&numero!=null)hit.numero=numero;
    if(!hit.fotoUrl&&(fotoUrl||athlete.fotoUrl))hit.fotoUrl=fotoUrl||athlete.fotoUrl;
    if(origin)hit.origens.add(origin);
  };
  Object.values(ctx.store.atletas||{}).forEach(a=>{
    if((ctx.store.deletedAtletas||{})[a.cipa])return;
    (a.inscricoes||[]).filter(i=>same(i.equipa,teamName)&&(!season||i.epoca===season)&&i.escalao===escalao)
      .forEach(i=>addRoster(i.numero,a,a.fotoUrl,"app"));
  });
  const fapKey2=fapEscalaoKey(escalao);
  const fapEscRaw=fapKey2&&fapData().escaloes?fapData().escaloes[fapKey2]:null;
  const fapSeason=fapEscRaw?fapCollectionSeason(fapData(),fapEscRaw):"";
  const fapEsc2=fapEscRaw&&(!season||fapSeason===season)?fapEscRaw:null;
  const fapTeam2=fapEsc2&&HandballIdentity.matchTeamIdentity(teamName,fapEsc2.equipas||[]).match;
  (fapTeam2&&fapTeam2.plantel||[]).forEach(pl=>{
    const athlete=(pl.cipa&&ctx.store.atletas[pl.cipa])||
      {cipa:pl.cipa||"",nomeCurto:pl.nomeCurto||pl.nome,posicao:pl.posicao||"",fotoUrl:pl.fotoUrl||""};
    addRoster(pl.numero,athlete,pl.fotoUrl,"FAP");
  });
  const roster=[...rosterMap.values()].sort((x,y)=>(Number(x.numero)||999)-(Number(y.numero)||999)||
    String(x.a.nomeCurto).localeCompare(String(y.a.nomeCurto),"pt"));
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
  const ownLosses=t?t.perdas+t.roubos:count(own,e=>losses.includes(e.resultado));
  const oppLosses=count(opp,e=>losses.includes(e.resultado));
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
    !!e._pairVictim||(pairInfo(e)?.kind==="roubo"&&pairInfo(e).victim.equipa===e.equipa);
  const teamMapSide=evs=>{
    const shots=evs.filter(e=>SHOT_RESULTS.includes(e.resultado));
    const zones={};
    shots.forEach(e=>{
      const z=teamMapZoneKey(e);if(!z)return;
      const row=zones[z]=zones[z]||{shots:0,goals:0,xg:0};
      row.shots++;if(e.resultado==="Golo")row.goals++;row.xg+=xgOf(e)||0;
    });
    return {events:evs.length,shots:shots.length,
      goals:shots.filter(e=>e.resultado==="Golo").length,
      xg:shots.reduce((n,e)=>n+(xgOf(e)||0),0),
      perdas:evs.filter(teamMapIsLoss).length,
      faltas:count(evs,e=>e.resultado==="Falta Sofrida"),
      sete:count(evs,e=>e.resultado==="7m"),
      excl:count(evs,e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)),
      unknown:shots.filter(e=>!teamMapZoneKey(e)).length,zones};
  };
  const teamMapCourt=(side,grMode)=>HandballCourt.shotZoneMapSvg(
    Object.fromEntries(TEAM_MAP_ZONES.map(z=>{
      const row=side.zones[z]||{shots:0,goals:0,saves:0,xg:0};
      const made=grMode?(row.saves||0):row.goals;
      const eff=row.shots?made/row.shots:0;
      return [z,{value:made+"/"+row.shots,
        bg:row.shots?`hsl(${Math.round(eff*125)} 72% 72%)`:"var(--hm-surface-3)",
        title:grMode?z+": "+made+" defesas em "+row.shots+" remates enquadrados enfrentados · "+
            pct(made,row.shots)+" · xG enfrentado "+fmtPt(row.xg)+" (n="+row.shots+")"
          :z+": "+row.goals+" golos em "+row.shots+" remates · "+
            pct(row.goals,row.shots)+" · xG "+fmtPt(row.xg)+" (n="+row.shots+")"}];
    })));
  const teamMapRanking=(side,tone,grMode)=>{
    const rows=Object.entries(side.zones)
      .sort((a,b)=>b[1].shots-a[1].shots||((grMode?b[1].saves:b[1].goals)-(grMode?a[1].saves:a[1].goals)))
      .slice(0,5);
    if(!rows.length)return '<p class="hint">Sem remates nesta fatia.</p>';
    const max=Math.max(1,...rows.map(([,r])=>r.shots));
    return `<div class="liveMapRanking">${rows.map(([z,r])=>{
      const made=grMode?(r.saves||0):r.goals;
      return `<div class="liveMapRankRow"><span><b>${escHtml(z)}</b>
        <small>${made}/${r.shots} · ${pct(made,r.shots)} · xG ${fmtPt(r.xg)} (n=${r.shots})</small></span>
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
          <span><b>${fmtPt(side.xg)}</b><small>xG total (n=${side.shots})</small></span>
          <span><b>${side.shots?fmtPt(side.xg/side.shots):"—"}</b><small>xG/remate</small></span>
        </div>
        <div class="liveMapCourt">${teamMapCourt(side,false)}</div>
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
        const row=zones[z]=zones[z]||{shots:0,goals:0,saves:0,xg:0};
        row.shots++;if(e.resultado==="Defesa")row.saves++;else row.goals++;
        row.xg+=xgOf(e)||0;
      });
      const xg=faced.reduce((n,e)=>n+(xgOf(e)||0),0);
      const conceded=faced.filter(e=>e.resultado==="Golo").length;
      return {shots:faced.length,goals:conceded,
        saves:faced.filter(e=>e.resultado==="Defesa").length,xg,
        points:faced.length?100+10*(xg-conceded):null,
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
          <span><b>${fmtPt(side.xg)}</b><small>xG enfrentado (n=${side.shots})</small></span>
        </div>
        <div class="liveMapCourt">${teamMapCourt(side,true)}</div>
        ${side.unknown?`<p class="hint">Tipo/zona não registado: <b>${side.unknown}</b> enquadrado(s) fora do campo.</p>`:""}
        <div class="tcChipRow teamMapChips"><span>eficácia ${pct(side.saves,side.shots)} · ${side.saves}/${side.shots}</span>
          <span>Pontos GR colectivo ${side.points==null?"—":fmtPt(side.points,1)}</span></div>
        ${teamMapRanking(side,tone,true)}
      </article>`;
    };
    const exactRows=TEAM_MAP_ZONES.map(z=>{
      const a=ownSide.zones[z]||{shots:0,goals:0,xg:0};
      const b=oppSide.zones[z]||{shots:0,goals:0,xg:0};
      const ga=ownGr.zones[z]||{shots:0,saves:0,xg:0};
      const gb=oppGr.zones[z]||{shots:0,saves:0,xg:0};
      if(!a.shots&&!b.shots&&!ga.shots&&!gb.shots)return "";
      return `<tr><td><b>${escHtml(z)}</b></td>
        <td>${a.goals}/${a.shots} · ${pct(a.goals,a.shots)}</td><td>${fmtPt(a.xg)} (n=${a.shots})</td>
        <td>${b.goals}/${b.shots} · ${pct(b.goals,b.shots)}</td><td>${fmtPt(b.xg)} (n=${b.shots})</td>
        <td>${ga.saves}/${ga.shots} · ${pct(ga.saves,ga.shots)}</td>
        <td>${gb.saves}/${gb.shots} · ${pct(gb.saves,gb.shots)}</td></tr>`;
    }).join("");
    box.innerHTML=`
      <div class="teamMapScope" role="group" aria-label="Âmbito dos mapas da equipa">
        <button type="button" data-team-map-scope="acumuladas"
          class="${scopeGame?"":"sel"}" aria-pressed="${!scopeGame}">Acumuladas</button>
        <label><span>Por jogo</span><select id="teamMapGameSelect" aria-label="Escolher jogo dos mapas">
          <option value="">Escolher jogo…</option>${gameOptions}</select></label>
      </div>
      <div class="liveMapsHero teamMapsHero">
        <div><small>${escHtml(teamName)}</small><b>${ownSide.goals}/${ownSide.shots}</b>
          <span>xG total ${fmtPt(ownSide.xg)} (n=${ownSide.shots})</span></div>
        <div class="liveMapsHeroMid"><strong>${escHtml(selected.label)}</strong>
          <span>${escHtml(scopeLabel)}</span><span>${selected.n} remate(s) na fatia</span>
          <small>Campo normal: Esq à esquerda · Dir à direita</small></div>
        <div><small>${escHtml(oppName)}</small><b>${oppSide.goals}/${oppSide.shots}</b>
          <span>xG total ${fmtPt(oppSide.xg)} (n=${oppSide.shots})</span></div>
      </div>
      <div class="liveMapDims" role="group" aria-label="Dimensão dos mapas da equipa">
        ${TEAM_MAP_DIMS.map(([d,label])=>`<button type="button" data-team-map-dim="${d}"
          class="${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
      </div>
      <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas da equipa">
        ${options.map(o=>`<button type="button" data-team-map-value="${escHtml(o.key)}"
          class="${o.key===selected.key?"sel":""}${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">
          ${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
      </div>
      <p class="hint tcNote">${dim==="sistema"
        ?"Sistema defensivo registado no evento: remates da equipa são contra esse sistema; remates adversários são sofridos com o sistema usado registado."
        :"Uma fatia de cada vez. Denominadores são remates da fatia; xG total mostra n=remates. Sem remates não é zero de desempenho."}</p>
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
        </table></div></details>`;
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
  $("perfilOverlay").innerHTML=`<div class="perfilCard teamCollective" data-team-collective="${escHtml(teamName)}">
    <div class="tcTopActions">
      <button type="button" data-action="voltar-equipas">← Voltar a Equipas</button>
      <button type="button" data-action="fechar-perfil">Fechar</button>
    </div>
    <header class="perfilTopo tcHero">${logo}
      <div class="tcHeroMain">
        <span class="screenEyebrow">Acumuladas gerais colectivas</span>
        <h2>${escHtml(teamName)}</h2>
        <div class="tcHeroChips">
          <span>${escHtml(escalao)}</span><span>${escHtml(seasonLabel)}</span>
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
    <p class="tcReportRow"><button id="teamReportBtn">Relatórios / scouting desta equipa</button></p>
    <section class="teamCollectiveSection teamObtained tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Leitura rápida</span>
      <h3>Dados obtidos — acumuladas colectivas</h3></div>
      ${t?`<span class="tcSectionTotal"><b>${t.games}</b><small>jogos</small></span>`:""}</div>
    ${t?`<div class="tcKpiGrid">
      ${kpiCard(t.games,"Jogos",`${t.wins}-${t.draws}-${t.losses} V-E-D`,"blue")}
      ${kpiCard(`${t.goals}-${t.conceded}`,"Golos marcados-sofridos",`${avg(t.goals)} marcados · ${avg(t.conceded)} sofridos/jogo`,"green")}
      ${kpiCard(pct(t.goals,t.shots),"Eficácia",`${t.goals}/${t.shots} remates`,"violet")}
      ${kpiCard(fmtPt(t.xg),"xG total",`n=${t.shots} remates`,"violet")}
      ${kpiCard(fmtPt(t.xgPerShot),"xG/remate",`${fmtPt(t.xg)} / ${t.shots}`,"amber")}
      ${kpiCard(ownLosses,"Perdas sem remate",`${avg(ownLosses)}/jogo`,"red")}
    </div>
    <div class="tcAttackDefence">
      <div class="tcSubHead"><span>Ataque</span><b>contra</b><span>Defesa</span></div>
      ${compareBar("Golos",t.goals,oppGoals,"Marcados","Sofridos")}
      ${compareBar("Remates",t.shots,oppShots,"Feitos","Sofridos")}
      ${compareBar("xG total",t.xg,oppXg,"Criado","Concedido",v=>fmtPt(v),`n=${t.shots} remates feitos · n=${oppShots} remates sofridos`)}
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
        <article class="tcPaceCard"><span>PACE simples</span><b>${poss.paceSimples}</b>
          <small>${avg(poss.paceSimples)}/jogo · remates + perdas sem remate</small>
          <div class="tcPaceTrack"><i style="width:${poss.paceCompleto?Math.max(4,Math.round(100*poss.paceSimples/poss.paceCompleto)):0}%"></i></div>
        </article>
        <article class="tcPaceCard tcPaceComplete"><span>PACE completo</span><b>${poss.paceCompleto}</b>
          <small>${avg(poss.paceCompleto)}/jogo · registos excepto Time-out, exclusões e desqualificação</small>
          <div class="tcPaceTrack"><i style="width:100%"></i></div>
        </article>
      </div>
      <div class="tcOutcomeCard"><div class="tcSubHead"><span>Desfechos das posses</span>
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
    <section class="teamCollectiveSection tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">App + FAP, sem duplicar</span>
      <h3>Plantel único</h3></div>
      <span class="tcSectionTotal"><b>${roster.length}</b><small>atletas</small></span></div>
      <p class="hint tcNote">Toca numa atleta para o perfil individual.</p>
      <div class="tcDepthGrid">${["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(pos=>{
        const n=roster.filter(i=>ctx.HandballZerozero.effectivePosition(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,
          {nome:i.a.nomeCurto,numero:i.numero,equipa:teamName}).posicao===pos).length;
        return `<span class="${n?"":"tcDepthEmpty"}"><b>${n}</b><small>${escHtml(pos)}</small></span>`;}).join("")}
        <span class="tcDepthEmpty"><b>${roster.filter(i=>!ctx.HandballZerozero.effectivePosition(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,{nome:i.a.nomeCurto,numero:i.numero,equipa:teamName}).posicao).length}</b><small>Sem posição</small></span>
      </div>
    ${roster.length?`<div class="rosterGrid teamRosterGrid">${roster.map(i=>{
      const clickable=i.a.cipa&&ctx.store.atletas[i.a.cipa];
      const pos=ctx.HandballZerozero.positionLabel(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,{nome:i.a.nomeCurto,numero:i.numero,equipa:teamName});
      return `<div class="rosterCard${clickable?" nomeClicavel":""}"${clickable?` data-action="perfil-jogadora" data-cipa="${escHtml(i.a.cipa)}" data-team="${escHtml(teamName)}" data-season="${escHtml(season||fapSeason||"")}" data-escalao="${escHtml(escalao)}" role="button" tabindex="0" title="Abrir perfil individual de ${escHtml(i.a.nomeCurto)}"`:""}>
        ${fotoHtml(i.a.cipa,i.a.nomeCurto,false,escalao,i.fotoUrl)}<b>${escHtml(i.numero??"—")}</b>
        <span class="rosterName">${escHtml(nomeCurto(i.a.nomeCurto))}</span>
        <span class="rosterPosition">${escHtml(pos)}${i.origens.size?" · "+escHtml([...i.origens].join(" + ")):""}</span></div>`;}).join("")}</div>`
      :'<p class="hint">Plantel por carregar na base.</p>'}</section>
    <section class="teamCollectiveSection tcVisualSection">
      <div class="tcSectionHead"><div><span class="tcEyebrow">Dados obtidos</span>
      <h3>Jogos registados</h3></div>
      <span class="tcSectionTotal"><b>${games.length}</b><small>jogos</small></span></div>
      ${games.length?`<div class="tcGamesGrid">${games.map(g=>`<article class="tcGameCard nomeClicavel"
        data-action="abrir-jogo" data-id="${escHtml(g.id)}" role="button" tabindex="0"
        title="Abrir ${escHtml(g.teamName)} x ${escHtml(g.oppName)}">
        <span class="tcGameMeta">${escHtml(g.date)} · ${escHtml(g.jornada||"")}</span>
        <span class="tcGameTeams"><b>${escHtml(g.teamName)}</b><strong>${scoreOf(g).join("–")}</strong><b>${escHtml(g.oppName)}</b></span>
        <span class="tcGameEvents">${g.events.length} eventos <i>›</i></span>
      </article>`).join("")}</div>`:'<p class="hint">Sem jogos.</p>'}
    </section>
  </div>`;
  const trb=$("teamReportBtn"); if(trb)trb.onclick=()=>abrirRelatorios("",teamName,escalao,season);
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;renderTeamMaps();
}
function ratingOf(pts){return Math.max(4,Math.min(10,6.5+(pts-100)/18));} // legado: converter indice, nao e o rating ajustado
function ratingHtml(rating){const r=Number.isFinite(Number(rating))?Number(rating):6.5;const col=r>=8?"#15803d":r>=7?"#65a30d":r>=6?"#f59e0b":"#b91c1c";
  return `<span style="background:${col};color:#fff;font-weight:900;border-radius:8px;padding:3px 8px">${r.toFixed(1).replace(".",",")}</span>`;}
function vsBarHtml(label,a,b){
  const total=a+b||1,pa=Math.round(100*a/total);
  const fmt=v=>Number.isInteger(v)?v:fmtPt(v);
  return `<div class="vsBar"><div class="labels"><span>${fmt(a)}</span><span>${escHtml(label)}</span><span>${fmt(b)}</span></div>
  <div class="vsTrack"><div class="vsL" style="width:${pa}%">${pa}%</div><div class="vsA" style="width:${100-pa}%">${100-pa}%</div></div></div>`;
}

function finishedMinutesLabel(pl,hasMinutesData){
  if(!hasMinutesData)return "sem registo";
  const sec=Math.max(0,Math.round((pl.minutes||0)*60));
  return Math.floor(sec/60)+"'"+String(sec%60).padStart(2,"0");
}
function finishedIndividualHtml(g,agg,pmByPlayer){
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
        exposureEstimated:true,goalsPer60:null,shotsPer60:null,xgPer60:null,perdasPer60:null});
    });
  });
  const rows=[...rowsByKey.values()].sort((a,b)=>
    (b.rating-a.rating)||((b.confidence||0)-(a.confidence||0))||
    ((b.ptsAbsolute||100)-(a.ptsAbsolute||100))||((b.minutes||0)-(a.minutes||0)));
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
        :"Este jogo antigo não tem minutos registados. Os minutos aparecem como <b>sem registo</b>, nunca inventados; rating e confiança ficam assinalados como exposição estimada."}</p></div>
    <div class="finishedIndividualHeroStats">
      <span><b>${rows.length}</b><small>atletas</small></span>
      <span><b>${hasMinutesData?Math.round(totalMinutes)+" min":"sem registo"}</b><small>minutos-jogadora somados</small></span>
      <span><b>${topMinutes&&hasMinutesData?escHtml(topMinutes.numero+" "+topMinutes.name):"—"}</b><small>mais minutos${topMinutes&&hasMinutesData?" · "+finishedMinutesLabel(topMinutes,true):""}</small></span>
      <span><b>${topRating?fmtPt(topRating.rating||6.5,1):"—"}</b><small>melhor rating${topRating?" · "+escHtml(topRating.numero+" "+topRating.name):""}</small></span>
    </div></section>`;
  if(!rows.length)return {html:hero+'<div class="liveEmptyVisual"><b>Sem estatística individual</b><span>Sem plantel, minutos nem eventos de jogadora neste jogo.</span></div>',
    rows,hasMinutesData,pmOf};
  const cards=rows.map((pl,i)=>{
    const side=pl.team===g.teamName?"MinhaEquipa":"Adversário";
    const tone=side==="MinhaEquipa"?"home":"away";
    const eff=pl.shots?Math.round(100*pl.goals/pl.shots):null;
    const pm=pmOf(pl);
    const pos=ctx.HandballZerozero.positionLabel(
      pl.cipa&&ctx.store.atletas[pl.cipa],ctx.store.posicoesZerozero,pl.cipa,g.escalao,
      {nome:pl.name,numero:pl.numero,equipa:pl.team});
    const clickable=!!(pl.cipa&&ctx.store.atletas&&ctx.store.atletas[pl.cipa]);
    const initials=semAcentos(pl.name||"").split(/\s+/).filter(Boolean)
      .slice(0,2).map(x=>x[0]).join("")||"?";
    const photo=fotoHtml(pl.cipa,pl.name,false,g.escalao);
    return `<article class="finishedPlayerCard ${tone}${clickable?" nomeClicavel":""}" data-finished-player data-team="${escHtml(pl.team)}"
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
        <span><b>${pl.confidencePct||0}%</b><small>confiança · ${escHtml(pl.confidenceLabel||"sem amostra")}${pl.exposureEstimated?" · exposição estimada":""}</small></span>
        <span><b>${rate(pl.deltaPer60)}</b><small>contribuição / 60</small></span>
      </div>
      <div class="liveMiniTrack ${tone} finishedConfidenceTrack"><i style="width:${Math.max(0,Math.min(100,pl.confidencePct||0))}%"></i></div>
      <div class="livePlayerStatKpis finishedPlayerKpis">
        <span><strong>${pl.goals||0}/${pl.shots||0}</strong><small>golos / remates</small></span>
        <span><strong>${eff==null?"—":eff+"%"}</strong><small>eficácia</small></span>
        <span><strong>${fmtPt(pl.xg||0,2)}</strong><small>xG (n=${pl.shots||0})</small></span>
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
    (b.rating-a.rating)||((b.minutes||0)-(a.minutes||0)));
  const grHtml=goalkeepers.length?`<section class="finishedGrSection">
    <div class="tcSectionHead"><div><span class="tcEyebrow">Guarda-redes</span>
    <h3>GR — minutos, defesas e rating próprio</h3></div>
    <span class="tcSectionTotal"><b>${goalkeepers.length}</b><small>GR</small></span></div>
    <div class="finishedGrGrid">${goalkeepers.map(gr=>{
      const tone=gr.team===g.teamName?"home":"away";
      const eff=gr.faced?Math.round(100*gr.saves/gr.faced):null;
      return `<article class="finishedGrCard ${tone}" data-finished-player data-team="${escHtml(gr.team)}">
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
        <p class="livePlayerStatMeta">xG enfrentado ${fmtPt(gr.xgFaced||0,2)} (n=${gr.faced||0}) ·
          ${fmtPt(gr.ptsAbsolute||100,1)} pontos GR absolutos · defesas/60 ${rate(gr.savesPer60,1)} ·
          enfrentados/60 ${rate(gr.facedPer60,1)}</p></article>`;
    }).join("")}</div></section>`:"";
  return {html:hero+`<div class="livePlayerStatGrid finishedPlayerGrid">${cards}</div>`+grHtml,
    rows,hasMinutesData,pmOf};
}
function abrirJogo(id,backCipa){
  const g=ctx.store.games.find(x=>x.id===id); if(!g)return;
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
    <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2).replace(".",",")} (n=${t.shots})</td>
    <td>${t.perdas+t.roubos}</td><td>${t.blocosFeitos||0}/${t.blocosSofridos||0}</td><td>${t.roubosFeitos||0}/${t.roubosSofridos||0}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td>
    <td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
  const players=finishedIndividual.rows.map(pl=>
    `<tr data-team="${escHtml(pl.team)}"><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(pl.cipa)}" data-escalao="${escHtml(g.escalao)}">${fotoHtml(pl.cipa,pl.name,false,g.escalao)}${escHtml(pl.team)} · ${escHtml(pl.numero)} ${escHtml(pl.name)}</span></td>
     <td>${escHtml(ctx.HandballZerozero.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa],ctx.store.posicoesZerozero,pl.cipa,g.escalao,{nome:pl.name,numero:pl.numero,equipa:pl.team}))}</td><td>${ratingHtml(pl.rating)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2).replace(".",",")} (n=${pl.shots})</td><td>${pl.perdas}</td><td>${pl.blocosFeitos||0}/${pl.blocosSofridos||0}</td><td>${pl.roubosFeitos||0}/${pl.roubosSofridos||0}</td><td><b>${escHtml(finishedMinutesLabel(pl,finishedIndividual.hasMinutesData))}</b></td><td>${pl.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${pl.deltaPer60==null?"—":pl.deltaPer60.toFixed(1).replace(".",",")}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.plusMinus)+" ("+HandballPlusMinus.signed(r.plusMinusPer60,1)+"/60)":"—";})()}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.xgPlusMinus,2):"—";})()}</td><td>${pl.confidencePct}%</td></tr>`).join("");
  const timeline=[...g.events].map((e,i)=>({e,i})).sort((a,b)=>(a.e.parte||1)-(b.e.parte||1)||a.e.t-b.e.t).map(({e,i})=>
    `<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${escHtml(e.numero??"")} ${escHtml(e.jogadora??"")} · <b>${escHtml(resultLabel(e.resultado))}</b>${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${e.zonaBaliza?" · baliza "+escHtml(e.zonaBaliza):""}${e.jogada?" · jogada "+escHtml(e.jogada):""}${e.situacao?" · "+escHtml(e.situacao):""}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""}${videoLinkHtml(g,e)}</span><button class="chip" data-finished-edit="${i}">Editar</button></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    ${backCipa?`<p><button data-action="perfil-jogadora" data-cipa="${escHtml(backCipa)}" style="font-weight:800">← Retroceder para a jogadora</button></p>`:""}
    <div class="perfilTopo"><div style="flex:1"><span class="screenEyebrow" style="color:var(--hm-muted)">Jogo terminado</span><h2 style="margin:0">Porque acabou assim?</h2></div>
    <button data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <div class="gameScoreHero"><div class="teams">${escHtml(g.teamName)} <span class="hint">x</span> ${escHtml(g.oppName)}</div>
    <div class="scoreBig"><span style="color:var(--lus)">${scoreOf(g)[0]}</span>–<span style="color:var(--adv)">${scoreOf(g)[1]}</span></div>
    <div class="metaChips"><span>${escHtml(g.date)}</span><span>${escHtml(g.jornada||"sem jornada")}</span><span>${escHtml(g.escalao)}</span><span>${escHtml(g.competition)}</span><span>${g.events.length} eventos</span></div></div>
    <p class="row"><button id="gameReportBtn" style="flex:1;padding:14px;font-weight:800">Relatório deste jogo</button></p>
    <div class="innerTabs" role="tablist" aria-label="Secções do jogo">
      <button class="primary" data-game-tab="resumo">Resumo</button>
      <button data-game-tab="jogadoras">Jogadoras</button>
      <button data-game-tab="mapas">Mapas</button>
      <button data-game-tab="plusminus">Plus / Minus</button>
      <button data-game-tab="eventos">Eventos</button>
      <button data-game-tab="video">Vídeo</button>
      <button data-game-tab="fap">FAP</button>
    </div>
    <section data-game-section="resumo"><h3>Confronto visual</h3>
    ${(()=>{const ts=Object.values(agg.teams);const A=ts[0]||{},B=ts[1]||{};
      const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
      const shotMapHtml=(teamKey,teamName)=>{
        const zc=z=>g.events.filter(e=>e.equipa===teamKey&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        const zg=z=>g.events.filter(e=>e.equipa===teamKey&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        return `<div><h3>Mapa de remates ${escHtml(teamName)} (golos/remates)</h3>${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=zc(z),gl=zg(z);const eff=n?gl/n:0;
          return [z,{value:gl+"/"+n,bg:n?`hsl(${Math.round(eff*120)} 70% 72%)`:"var(--border)",title:z+": "+gl+" golos em "+n+" remates"}];})))}</div>`;};
      const goalHeatHtml=(teamKey,teamName)=>{
        const oppKey=teamKey==="MinhaEquipa"?"Adversário":"MinhaEquipa";
        const faced=g.events.filter(e=>e.equipa===oppKey&&["Golo","Defesa"].includes(e.resultado));
        const withZone=faced.filter(e=>e.zonaBaliza);
        const gz=["Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir","Baixo Esq","Baixo Centro","Baixo Dir"];
        return `<div><h3>Baliza ${escHtml(teamName)} — golos sofridos / defesas por zona</h3>
          ${withZone.length?HandballCourt.goalSvg(Object.fromEntries(gz.map(z=>{const gl=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Golo").length;
            const df=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Defesa").length;
            const bg=(gl+df)?`hsl(${Math.round((df/(gl+df))*120)} 70% 72%)`:"var(--border)";
            return [z,{value:gl+"/"+df,bg,title:z+": "+gl+" golos sofridos / "+df+" defesas"}];})))
          :'<p class="hint">Sem zona da baliza registada neste jogo.</p>'}
          <p class="hint">Zona da baliza em ${withZone.length} de ${faced.length} remates enquadrados sofridos${faced.length-withZone.length?" · "+(faced.length-withZone.length)+" sem zona registada (dados antigos ou saltado, não inventado)":""}.</p></div>`;};
      const playSummaryHtml=()=>{
        const rows={};
        g.events.filter(e=>e.jogada).forEach(e=>{rows[e.jogada]=rows[e.jogada]||{ev:0,g:0,rem:0,perd:0};
          rows[e.jogada].ev++; if(e.resultado==="Golo")rows[e.jogada].g++;
          if(SHOT_RESULTS.includes(e.resultado))rows[e.jogada].rem++;
          if(["Perda Bola","Falha Técnica"].includes(e.resultado)||pairInfo(e)?.kind==="roubo")rows[e.jogada].perd++;});
        const ks=Object.keys(rows);
        return ks.length?`<h3>Jogadas ofensivas registadas</h3>${ks.map(k=>`<div class="gameRow"><span><b>${escHtml(k)}</b></span><span>${rows[k].g} golos · ${rows[k].rem} remates · ${rows[k].perd} perdas · ${rows[k].ev} eventos</span></div>`).join("")}`:"";};
      const blocks=Array.from({length:12},(_,i)=>{const lo=i*300,hi=lo+300;
        return [g.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length,
                g.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length];});
      const maxB=Math.max(1,...blocks.flat());
      return vsBarHtml("Golos",A.goals||0,B.goals||0)+vsBarHtml("Remates",A.shots||0,B.shots||0)
        +vsBarHtml("xG",A.xg||0,B.xg||0)
        +vsBarHtml("Perdas (menos é melhor)",A.perdas+A.roubos||0,B.perdas+B.roubos||0)
        +`</section><section data-game-section="mapas" hidden><h3>Golos por bloco de 5 minutos</h3><div class="blocksChart">${blocks.map((bl,i)=>`<div class="blockCol"><span class="hint">${bl[0]}-${bl[1]}</span><div class="blockBarL" style="height:${Math.round(70*bl[0]/maxB)}px"></div><div class="blockBarA" style="height:${Math.round(70*bl[1]/maxB)}px"></div><span class="hint">${i*5}'</span></div>`).join("")}</div>`
        +(()=>{let gd=0,xd=0;const pts=blocks.map((bl,i)=>{gd+=bl[0]-bl[1];
        const lo=i*300,hi=lo+300;
        xd+=g.events.filter(e=>e.t>=lo&&e.t<hi&&SHOT_RESULTS.includes(e.resultado))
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
      <polyline points="${line("xd")}" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="7 4"/>
      ${pts.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x.gd)}" r="5" fill="var(--lus)"><title>${i*5}' dif. golos ${x.gd}</title></circle>`).join("")}
      <text x="34" y="164" fill="var(--muted)" font-size="13">0'</text>
      <text x="288" y="164" fill="var(--muted)" font-size="13">intervalo</text>
      <text x="545" y="164" fill="var(--muted)" font-size="13">60'</text></svg>
      <p class="hint"><span style="color:var(--lus);font-weight:900">—</span> diferença de golos · <span style="color:#7c3aed;font-weight:900">- -</span> diferença de xG acumulado. Acima da linha, ${escHtml(g.teamName)} por cima.</p>`;})()
      +`<div class="mapsGrid">${shotMapHtml("MinhaEquipa",g.teamName)}${shotMapHtml("Adversário",g.oppName)}</div>`
      +`<div class="mapsGrid">${goalHeatHtml("MinhaEquipa",g.teamName)}${goalHeatHtml("Adversário",g.oppName)}</div>`
      +playSummaryHtml()+fase4MapasHtml()+fase5Html(g);
    })()}</section>
    <section data-game-section="resumo"><details class="detailBox"><summary>Confronto — tabela completa</summary><div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>Bloco F/S</th><th>Roubo F/S</th><th>7m</th><th>Excl.</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div></details>
    ${possessionHtml(g)}</section>
    <section data-game-section="plusminus" hidden><div id="finishedPlusMinus"></div></section>
    <section data-game-section="jogadoras" hidden>
    <div class="row" style="margin:8px 0">
      <button class="primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button data-player-tab="${escHtml(g.teamName)}" style="flex:1;padding:12px">${escHtml(g.teamName)}</button>
      <button data-player-tab="${escHtml(g.oppName)}" style="flex:1;padding:12px">${escHtml(g.oppName)}</button>
    </div>
    ${finishedIndividual.html}
    <details class="detailBox"><summary>Como é calculado o rating</summary><p class="hint">${escHtml(RATING_FORMULA_PT)}</p></details>
    <details class="detailBox"><summary>Tabela completa das jogadoras</summary><div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Posição</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Minutos jogados</th><th>Pontos absolutos</th><th>Contrib./60</th><th>Plus/Minus</th><th>xG Plus/Minus</th><th>Confiança</th></tr>${players}</table></div></details></section>
    <section data-game-section="eventos" hidden><h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}${sessionSectionHtml(g)}</section>
    <section data-game-section="video" hidden>${ctx.lazyLoaded&&ctx.lazyLoaded.posjogo
      ? videoSectionHtml(g)+defensiveReviewHtml(g)
      : '<div class="detailBox"><h3>Vídeo pós-jogo</h3><p class="hint">Os módulos de cortes, revisão, exportação e análise só carregam ao abrir esta aba, para não pesar o arranque e o registo ao vivo no iPad.</p><p id="posjogoLazyStatus" class="hint">A carregar quando abrires Vídeo…</p></div>'}</section>
    <section data-game-section="fap" hidden>${reconciliationHtml(g)}${fapHistoricoHtml(g.teamName,g.escalao,g.season)}${fapHistoricoHtml(g.oppName,g.escalao,g.season)}</section>
  </div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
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
    document.querySelectorAll("[data-game-tab]").forEach(b=>b.classList.toggle("primary",b===btn));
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
      if(status)status.innerHTML='Não foi possível carregar o pós-jogo (sem ligação ou cache incompleta). Nada foi apagado. <button type="button" id="posjogoLazyRetry">Tentar outra vez</button>';
      const retry=document.getElementById("posjogoLazyRetry");
      if(retry)retry.onclick=()=>btn.click();
    }); else done();
  });
  document.querySelectorAll("[data-player-tab]").forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll("[data-player-tab]").forEach(b=>b.classList.toggle("primary",b===btn));
    document.querySelectorAll("#gamePlayersTable tr[data-team], [data-finished-player]").forEach(tr=>{
      tr.style.display=(btn.dataset.playerTab==="geral"||tr.dataset.team===btn.dataset.playerTab)?"":"none";});
  });
}
export const api = registerModule("04-jogos-equipas-perfis.mjs", { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo });
export { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo };
