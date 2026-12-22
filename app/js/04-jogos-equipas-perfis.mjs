// handball_muse modulo 04-jogos-equipas-perfis.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, ensureLazy } from "./contexto.mjs?v=v8.80.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, RATING_FORMULA_PT, fapCollectionSeason, fapEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf, isAnnulledEvent, isLossEventForTeam, SAMPLE_RULES, compareRatingRows, compareGoalkeeperRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.80.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.80.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.80.0";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.80.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.80.0";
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
  // Edicao nao guardada nao morre num render; trocar de jogo forca valores novos.
  const gameFields={season:ctx.game.season,escalao:ctx.game.escalao,teamName:ctx.game.teamName,
    competition:ctx.game.competition,jornada:ctx.game.jornada,gameDate:ctx.game.date,fpaGame:ctx.game.fpaGame,
    oppName:ctx.game.oppName,homeName:ctx.game.homeName||"MinhaEquipa",
    rosterLus:ctx.game.rosters.MinhaEquipa.map(p=>p[0]+" "+p[1]).join("\n"),
    rosterAdv:ctx.game.rosters["Adversário"].map(p=>p[0]+" "+p[1]).join("\n")};
  Object.entries(gameFields).forEach(([id,value])=>{
    const el=$(id); if(!el)return;
    if(!el.dataset.dirtyBound){el.dataset.dirtyBound="1";
      el.addEventListener("input",()=>{el.dataset.dirty="1";el.dataset.dirtyGameId=String(ctx.game&&ctx.game.id||"");});}
    if(el.dataset.dirty==="1"&&el.dataset.dirtyGameId===String(ctx.game.id))return;
    el.value=value; delete el.dataset.dirty; delete el.dataset.dirtyGameId;
  });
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
let perfilOpener=null;
function abrirOverlayPerfil(){
  const overlay=$("perfilOverlay");
  const active=document.activeElement;
  if(active&&active!==document.body&&!overlay.contains(active))perfilOpener=active;
  overlay.hidden=false;overlay.scrollTop=0;
  const card=overlay.querySelector(".perfilCard,.relVisual");
  if(card){card.setAttribute("tabindex","-1");card.focus({preventScroll:true});}
}
function fecharPerfil(){
  const overlay=$("perfilOverlay");
  overlay.hidden=true;overlay.innerHTML="";
  const destino=perfilOpener&&perfilOpener.isConnected?perfilOpener:
    document.querySelector(".tabBtn.sel")||document.querySelector(".tabBtn");
  if(destino&&typeof destino.focus==="function")destino.focus({preventScroll:true});
  perfilOpener=null;
}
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
  let renderAthleteMaps=null;
  const sections=escSet.map(esc=>{
    const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===esc&&g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa));
    const agg=aggregateEvents(games);
    const pRows=Object.values(agg.players||{}).filter(row=>String(row.cipa||"")===String(cipa));
    const p=pRows.length?pRows.reduce((acc,row)=>{
      ["goals","shots","xg","xgShots","perdas","faltas","sete","excl","blocosFeitos","blocosSofridos","roubosFeitos","roubosSofridos","minutes","ptsDelta"].forEach(k=>acc[k]=(acc[k]||0)+(row[k]||0));
      (row.games||[]).forEach(id=>acc.games.add(id));return acc;
    },{games:new Set()}):null;
    if(p){const rb=p.minutes?{rating:Math.max(4,Math.min(10,6.5+((p.ptsDelta*60/(p.minutes+30))/18)))}:{rating:null};p.rating=rb.rating;}
    const hist=games.sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(g=>{
      const ev=g.events.filter(e=>!isAnnulledEvent(e)&&e.cipa===cipa);
      const golos=ev.filter(e=>e.resultado==="Golo").length;
      const rem=ev.filter(e=>SHOT_RESULTS.includes(e.resultado)).length;
      const mins=Math.floor(minutosAtletaJogo(g,cipa,a.nomeCurto)/60);
      return `<div class="gameRow nomeClicavel" data-action="abrir-jogo" data-id="${escHtml(g.id)}" data-back="${escHtml(cipa)}" role="button" tabindex="0" aria-label="Abrir jogo ${escHtml(g.date)} ${escHtml(g.teamName)} contra ${escHtml(g.oppName)}"><span>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</span><span><b>${golos} G</b> · ${rem} rem.${mins?" · "+mins+"'":""} ›</span></div>`;
    }).join("");
    return (typeof ctx.trainingHistoryHtml==="function"?trainingHistoryHtml(cipa,a.nomeCurto,esc):"")+
      `<h3>${escHtml(esc)} — acumulado (todas as épocas)</h3>`+(p?`<details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table>
      <tr><th>Jogos</th><th>Golos</th><th>Remates</th><th>Efic.</th><th>xG/rem.</th><th>Perdas</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas sofr.</th><th>7m ganhos</th><th>Excl.</th><th>Rating</th></tr>
      <tr><td>${p.games.size}</td><td>${p.goals}</td><td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
      <td>${p.xgShots?(p.xg/p.xgShots).toFixed(3).replace(".",","):"—"}</td><td>${p.perdas}</td><td>${p.blocosFeitos||0}/${p.blocosSofridos||0}</td><td>${p.roubosFeitos||0}/${p.roubosSofridos||0}</td><td>${p.faltas}</td><td>${p.sete}</td><td>${p.excl}</td><td>${p.rating==null?"— sem minutos":ratingHtml(p.rating,p.ratingKnown)}</td></tr></table></div></details>
      <h3>Histórico de jogos</h3>${hist||'<p class="hint">Sem jogos registados.</p>'}`:'<p class="hint">Sem eventos registados neste escalão.</p>');
  }).join("");
  const equipasHist=[...new Map(insc.map(i=>[i.epoca+"|"+i.escalao+"|"+i.equipa,i])).values()]
    .sort((x,y)=>String(y.epoca).localeCompare(String(x.epoca)))
    .map(i=>`<div class="gameRow"><span><b>${escHtml(i.equipa)}</b></span><span class="hint">${escHtml(i.escalao)} · ${escHtml(i.epoca)} · nº ${escHtml(i.numero)}</span></div>`).join("");
  const posEf=ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(a,ctx.store.posicoesZerozero,cipa,escSel,{nome:a.nomeCurto,numero:inscSel&&inscSel.numero,equipa:inscSel&&inscSel.equipa}):{posicao:a.posicao||""};
  $("perfilOverlay").innerHTML=`<div class="perfilCard athletePremium" data-athlete-profile="premium">
    ${backTeam?`<p><button data-action="perfil-equipa" data-team="${escHtml(backTeam.team)}" data-season="${escHtml(backTeam.season)}" data-escalao="${escHtml(backTeam.escalao)}" style="font-weight:800">← Retroceder para a equipa</button></p>`:""}
    <header class="perfilTopo athleteHero">
      <div class="athletePhotoBox">${fotoHtml(cipa,a.nomeCurto,true,escSel)||`<div class="perfilFoto athleteInitials" aria-hidden="true">${escHtml(a.nomeCurto.split(" ").map(w=>w[0]).join(""))}</div>`}</div>
      <div class="athleteIdentity">
        <span class="screenEyebrow">Perfil da atleta · Dados obtidos</span>
        <h2 id="perfilTitulo">${escHtml(a.nomeCurto)}</h2>
        <div class="athleteChips">
          <span>${escHtml((inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"Equipa por definir")}</span>
          <span>nº ${escHtml(inscSel&&inscSel.numero!=null?inscSel.numero:"—")}</span>
          <span>${escHtml(posEf.posicao||"Posição por definir")}</span>
          <span>${escHtml(escSel||"Escalão por definir")}</span><span>${escHtml(seasonSel)}</span>
          ${a.anoNascimento?`<span>Ano ${escHtml(a.anoNascimento)}</span>`:""}
        </div>
        <p class="hint">${insc.map(i=>escHtml(i.equipa)+" · "+escHtml(i.escalao)+" · nº "+escHtml(i.numero)+" · "+escHtml(i.epoca)).join("<br>")}</p>
        <details class="athleteEdit"><summary>Editar posição e objectivos</summary>
          <label>Posição principal <select id="perfilPosicao" style="font-size:16px;padding:8px">
          ${["","GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(x=>`<option ${posEf.posicao===x?"selected":""}>${x}</option>`).join("")}
          </select></label>
          ${posEf.origem==="zerozero"?'<p class="hint">Posição sugerida zerozero (fonte externa, não oficial): '+escHtml(posEf.sugestao.posicaoZerozero||posEf.posicao)+'. Editar acima passa a manual e nunca é sobrescrito.</p>':posEf.sugestao?'<p class="hint">Sugestão zerozero sem lado definido: '+escHtml(posEf.sugestao.posicaoZerozero||"")+' (não preenche posição principal).</p>':""}
          <div class="athleteObjectives"><label>Objectivo golos ${escHtml(seasonSel)} <input id="perfilObjGolos" type="number" min="0" value="${escHtml(objectivo.golos||"")}" style="width:80px;font-size:16px;padding:8px"></label>
          <label>Objectivo rating ${escHtml(seasonSel)} <input id="perfilObjRating" type="number" min="4" max="10" step="0.1" value="${escHtml(objectivo.rating||"")}" style="width:80px;font-size:16px;padding:8px"></label></div>
        </details>
      </div>
      <button data-action="fechar-perfil" style="font-weight:800">Fechar</button>
    </header>
    <p class="row"><button id="athleteReportBtn" style="flex:1;padding:14px;font-weight:800">Relatórios</button>
    <button id="athleteDeleteBtn" style="flex:1;padding:14px;font-weight:800;color:var(--adv)">Apagar atleta</button></p>
    <details class="detailBox"><summary>Apagar atleta — o que acontece</summary><p class="hint">Apagar atleta remove identidade, foto e objectivos e limpa nome/CIPA de eventos, plantéis e treinos. Resultados e totais de equipa ficam. Tombstone sincroniza para não regressar; backups antigos e fonte oficial FAP fora da app não são apagados por este botão.</p></details>
    ${escSet.length>1?`<div class="row" style="margin:8px 0">${escSet.map(esc=>`<button data-perfil-esc="${escHtml(esc)}" class="${esc===escSel?"primary":""}" aria-pressed="${esc===escSel?"true":"false"}" style="flex:1;padding:12px">${escHtml(esc)}</button>`).join("")}</div>`:""}
    <p class="hint">KPIs, objectivos, forma e zonas: <b>${escHtml(escSel||"sem escalão")} · ${escHtml(seasonSel)}</b> (histórico abaixo separado por escalão, todas as épocas).</p>
    ${(()=>{const scopeGames=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===escSel&&g.season===seasonSel);
      const grNameEarly=value=>{const raw=semAcentos(String(value||"")).trim().toLowerCase();
        const name=semAcentos(a.nomeCurto).trim().toLowerCase();const num=inscSel&&inscSel.numero;
        return raw===name||(num!=null&&raw===(num+" "+name));};
      const games=scopeGames.filter(g=>g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa||
        (["Golo","Defesa"].includes(e.resultado)&&(grNameEarly(e.gr)||grNameEarly(e.grAdv))))||
        minutosAtletaJogo(g,cipa,a.nomeCurto)>0)
        .sort((x,y)=>String(x.date).localeCompare(String(y.date)));
      // Rankings/percentis: uma so competicao dentro de epoca+escalao.
      // KPIs do perfil continuam epoca+escalao (todas as competicoes) e
      // dizem-no; ranking nunca mistura liga/taca nem se apresenta como
      // oficial da competicao, porque so ve atletas registadas na app.
      const competitionKey=v=>semAcentos(String(v||"")).toLowerCase().trim();
      const competitionScores=new Map();
      games.forEach(g=>{const key=competitionKey(g.competition);
        const o=competitionScores.get(key)||{key,label:g.competition||"Competição não registada",score:0,last:""};
        o.score+=1+Math.min(2,minutosAtletaJogo(g,cipa,a.nomeCurto)/3600);
        if(String(g.date||"")>o.last)o.last=String(g.date||"");competitionScores.set(key,o);});
      const backCompetition=backTeam&&competitionScores.get(competitionKey(backTeam.competition));
      const competitionSel=backCompetition||[...competitionScores.values()]
        .sort((x,y)=>y.score-x.score||String(y.last).localeCompare(String(x.last)))[0]||
        {key:"",label:"Competição não registada"};
      const rankingGames=scopeGames.filter(g=>competitionKey(g.competition)===competitionSel.key);
      const athleteRankingGames=games.filter(g=>competitionKey(g.competition)===competitionSel.key);
      const aggAll=aggregateEvents(scopeGames);
      const aggRank=aggregateEvents(rankingGames);
      const blank={goals:0,shots:0,xg:0,xgShots:0,perdas:0,faltas:0,sete:0,seteShots:0,seteGoals:0,excl:0,
        blocosFeitos:0,blocosSofridos:0,roubosFeitos:0,roubosSofridos:0,minutes:0,gamesCount:games.length,
        rating:6.5,ptsAbsolute:100,deltaPer60:null,confidencePct:0,confidenceLabel:"sem amostra",exposureEstimated:false,ratingKnown:false};
      const pl=aggAll.players[cipa]||blank;
      const plRank=aggRank.players[cipa]||{...blank,gamesCount:athleteRankingGames.length};
      const teamName=(inscSel&&inscSel.equipa)||pl.team||(backTeam&&backTeam.team)||"";
      const position=posEf.posicao||"";
      const positionOf=row=>{
        const ath=row.cipa&&ctx.store.atletas[row.cipa];
        if(!ath)return "";
        const ins=(ath.inscricoes||[]).find(i=>i.escalao===escSel&&i.epoca===seasonSel)||{};
        return ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(ath,ctx.store.posicoesZerozero,row.cipa,escSel,
          {nome:row.name,numero:row.numero,equipa:row.team||ins.equipa}).posicao:(ath.posicao||"");
      };
      const allPlayers=Object.values(aggRank.players).filter(row=>row.cipa&&!(ctx.store.deletedAtletas||{})[row.cipa]);
      const positionKnown=allPlayers.filter(row=>positionOf(row)).length;
      const positionCoverage=allPlayers.length?positionKnown/allPlayers.length:0;
      const teamPlayers=allPlayers.filter(row=>(row.teams&&row.teams.length?row.teams:[row.team]).some(t=>HandballIdentity.sameTeamIdentity(t,teamName)));
      const positionPlayers=position?allPlayers.filter(row=>positionOf(row)===position):[];
      const rankOf=(rows,value,eligible,desc=true,isCurrent=null)=>{
        const pool=rows.filter(eligible);
        const current=pool.find(isCurrent||(row=>String(row.cipa)===String(cipa)));
        if(!current||pool.length<SAMPLE_RULES.rankingPoolMin)
          return {rank:null,total:pool.length,poolTotal:rows.length,currentEligible:!!current};
        const currentValue=value(current);
        const rank=1+pool.filter(row=>desc?value(row)>currentValue:value(row)<currentValue).length;
        return {rank,total:pool.length,poolTotal:rows.length,currentEligible:true,
          tied:pool.filter(row=>value(row)===currentValue).length};
      };
      const rankText=(r,need)=>!r?"sem ranking":r.reason?`sem ranking · ${r.reason}`:r.rank?`${r.rank}.º${r.tied>1?" (empatado)":""} de ${r.total} elegíveis registadas na app`:
        r.total<SAMPLE_RULES.rankingPoolMin?`sem ranking · universo elegível ${r.total}/${SAMPLE_RULES.rankingPoolMin}`:
        `sem ranking · ${need}`;
      const ratingEligible=row=>row.ratingKnown!==false&&!row.ratingPartial&&row.minutes>=SAMPLE_RULES.rankingMinutes;
      const teamRatingRank=rankOf(teamPlayers,row=>row.rating,ratingEligible);
      let posRatingRank=rankOf(positionPlayers,row=>row.rating,ratingEligible);
      const teamGoalsRank=rankOf(teamPlayers,row=>row.goals,ratingEligible);
      let posGoalsRank=rankOf(positionPlayers,row=>row.goals,ratingEligible);
      if(position&&positionCoverage<0.6){
        const reason=`posição conhecida em ${positionKnown}/${allPlayers.length} registadas`;
        posRatingRank={...posRatingRank,rank:null,reason};
        posGoalsRank={...posGoalsRank,rank:null,reason};
      }
      const eff=pl.shots?Math.round(100*pl.goals/pl.shots):null;
      // Plus/Minus de todas para percentil de impacto, so com sete real.
      const pmByCipa={};let pmCovered=0;
      rankingGames.forEach(g=>{const pm=HandballPlusMinus.plusMinusStats(g,{nowSec:3600,possessions:HandballPossessions.stats(g).possessions});
        if(!pm.coverage.available)return;pmCovered++;
        ["MinhaEquipa","Adversário"].forEach(team=>(pm.individual[team]||[]).forEach(row=>{
          if(!row.cipa)return;const o=pmByCipa[row.cipa]=pmByCipa[row.cipa]||{sec:0,gf:0,ga:0,xgf:0,xga:0};
          o.sec+=row.seconds;o.gf+=row.goalsFor;o.ga+=row.goalsAgainst;o.xgf+=row.xgFor;o.xga+=row.xgAgainst;}));});
      const pm=pmByCipa[cipa]||null;
      const pmPer60=pm&&pm.sec?(pm.gf-pm.ga)*3600/pm.sec:null;
      const percentile=(value,eligible,desc=true)=>{
        const candidates=[
          ...(position&&positionCoverage>=0.6?[{rows:positionPlayers,label:`posição registada ${position}`}]:[]),
          {rows:teamPlayers,label:"equipa"}];
        let best=null;
        for(const cand of candidates){
          const pool=cand.rows.filter(row=>eligible(row)&&Number.isFinite(value(row)));
          const current=pool.find(row=>String(row.cipa)===String(cipa));
          const info={score:null,total:pool.length,universe:cand.label,currentEligible:!!current};
          if(!best||info.total>best.total)best=info;
          if(!current||pool.length<SAMPLE_RULES.percentilePoolMin)continue;
          const v=value(current);
          const below=pool.filter(row=>desc?value(row)<v:value(row)>v).length;
          const equal=pool.filter(row=>value(row)===v).length;
          return {...info,score:Math.round(100*(below+(equal-1)/2)/Math.max(1,pool.length-1))};
        }
        return best||{score:null,total:0,universe:"equipa",currentEligible:false};
      };
      const per60=(row,n)=>row.minutes?n*60/row.minutes:null;
      const gradeBar=(label,raw,result,detail)=>{
        const pctScore=result&&result.score!=null?Math.max(0,Math.min(100,result.score)):null;
        const universe=result?result.universe:"equipa";
        const total=result?result.total:0;
        return `<article class="athleteGrade"><div><span>${escHtml(label)}</span><b>${escHtml(raw)}</b></div>
          <div class="athleteGradeTrack" role="img" aria-label="${escHtml(label)} ${escHtml(raw)}${pctScore==null?", sem percentil":", percentil "+pctScore}">
          ${pctScore==null?"":`<i style="width:${pctScore}%"></i>`}</div>
          <small>${pctScore==null?`sem percentil · universo elegível ${total}/${SAMPLE_RULES.percentilePoolMin} (${escHtml(universe)})`:`percentil ${pctScore} · ${escHtml(universe)} · n=${total} elegíveis`} · ${escHtml(detail)}</small></article>`;
      };
      const rankEff=plRank.shots?Math.round(100*plRank.goals/plRank.shots):null;
      const grades=[
        gradeBar("Finalização",rankEff==null?"—":rankEff+"%",
          percentile(row=>row.shots?row.goals/row.shots:null,row=>row.shots>=SAMPLE_RULES.finishingShots),
          `${plRank.goals}/${plRank.shots} remates na competição · mínimo ${SAMPLE_RULES.finishingShots}`),
        gradeBar("Criação xG/60",plRank.minutes?fmtPt(plRank.xg*60/plRank.minutes):"—",
          percentile(row=>per60(row,row.xg),ratingEligible),
          `xG total ${fmtPt(plRank.xg)} (n=${plRank.xgShots}) · ${Math.round(plRank.minutes)} min na competição`),
        gradeBar("Segurança perdas/60",plRank.minutes?fmtPt(plRank.perdas*60/plRank.minutes,1):"—",
          percentile(row=>per60(row,row.perdas),ratingEligible,false),
          `${plRank.perdas} perdas · mínimo ${SAMPLE_RULES.rankingMinutes} min · menos é melhor`),
        gradeBar("Defesa roubos+blocos/60",plRank.minutes?fmtPt(((plRank.roubosFeitos||0)+(plRank.blocosFeitos||0))*60/plRank.minutes,1):"—",
          percentile(row=>per60(row,(row.roubosFeitos||0)+(row.blocosFeitos||0)),ratingEligible),
          `${plRank.roubosFeitos||0} roubos feitos · ${plRank.blocosFeitos||0} blocos feitos`),
        gradeBar("Disciplina exclusões/60",plRank.minutes?fmtPt(plRank.excl*60/plRank.minutes,1):"—",
          percentile(row=>per60(row,row.excl),ratingEligible,false),
          `${plRank.excl} exclusões/desqualificações · menos é melhor`),
        gradeBar("Impacto Plus/Minus/60",pmPer60==null?"sem cobertura":HandballPlusMinus.signed(pmPer60,1),
          percentile(row=>{const o=pmByCipa[row.cipa];return o&&o.sec>=SAMPLE_RULES.plusMinusSeconds?(o.gf-o.ga)*3600/o.sec:null;},
            row=>{const o=pmByCipa[row.cipa];return !!(o&&o.sec>=SAMPLE_RULES.plusMinusSeconds);}),
          pm?`${pm.gf}–${pm.ga} golos · ${Math.floor(pm.sec/60)} min com sete · cobertura ${pmCovered}/${rankingGames.length} jogos · mínimo ${SAMPLE_RULES.plusMinusSeconds/60} min`:"sem histórico de sete")
      ].join("");
      const gameRows=games.map(g=>{
        const gp=aggregateEvents([g]).players[cipa];
        const mins=minutosAtletaJogo(g,cipa,a.nomeCurto)/60;
        return {g,rating:gp&&mins>0?gp.rating:null,minutes:mins,goals:gp?gp.goals:0,shots:gp?gp.shots:0};
      });
      const chart=(()=>{
        if(!gameRows.length)return '<p class="hint">Sem jogos registados para gráfico.</p>';
        const W=720,H=230,L=42,R=18,T=24,B=42,iw=W-L-R,ih=H-T-B;
        const maxMin=Math.max(60,...gameRows.map(r=>r.minutes));
        const x=i=>gameRows.length===1?L+iw/2:L+iw*i/(gameRows.length-1);
        const yRating=v=>T+ih*(10-Math.max(4,Math.min(10,v)))/6;
        const bw=Math.max(10,Math.min(42,iw/Math.max(1,gameRows.length)*0.48));
        const segments=[];let segment=[];
        gameRows.forEach((r,i)=>{if(r.rating==null){if(segment.length>1)segments.push(segment);segment=[];}
          else segment.push(`${x(i).toFixed(1)},${yRating(r.rating).toFixed(1)}`);});
        if(segment.length>1)segments.push(segment);
        return `<div class="athleteChartWrap"><svg class="athleteChart" viewBox="0 0 ${W} ${H}" role="img"
          aria-label="Rating ajustado e minutos por jogo">
          ${[4,6,8,10].map(v=>`<line x1="${L}" x2="${W-R}" y1="${yRating(v)}" y2="${yRating(v)}" class="athleteChartGrid"/><text x="6" y="${yRating(v)+4}">${v}</text>`).join("")}
          ${gameRows.map((r,i)=>{const bh=ih*r.minutes/maxMin;return `<rect x="${(x(i)-bw/2).toFixed(1)}" y="${(T+ih-bh).toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="5" class="athleteChartMinutes"><title>${escHtml(r.g.date)} · ${Math.round(r.minutes)} min</title></rect>`;}).join("")}
          ${segments.map(points=>`<polyline points="${points.join(" ")}" class="athleteChartLine"/>`).join("")}
          ${gameRows.map((r,i)=>r.rating==null?`<text x="${x(i)}" y="${T+14}" text-anchor="middle" class="athleteChartValue">sem min</text>`:`<circle cx="${x(i)}" cy="${yRating(r.rating)}" r="6" class="athleteChartPoint"><title>${escHtml(r.g.date)} · rating ${fmtPt(r.rating,1)} · ${Math.round(r.minutes)} min · ${r.goals}/${r.shots}</title></circle>
            <text x="${x(i)}" y="${Math.max(14,yRating(r.rating)-11)}" text-anchor="middle" class="athleteChartValue">${fmtPt(r.rating,1)}</text>`).join("")}
          ${gameRows.map((r,i)=>`
            <text x="${x(i)}" y="${H-18}" text-anchor="middle">${escHtml(String(r.g.date||"").slice(5))}</text>
            <text x="${x(i)}" y="${H-4}" text-anchor="middle" class="athleteChartMin">${Math.round(r.minutes)}'</text>`).join("")}
        </svg><p class="hint">Linha: rating ajustado por jogo. Barras: minutos jogados. Sem minutos registados não há ponto de rating nem linha a inventar leitura; barra fica a zero.</p></div>`;
      })();
      const grRows=Object.values(aggAll.goalkeepers||{}).filter(row=>!row.cipa||!(ctx.store.deletedAtletas||{})[row.cipa]);
      const gr=grRows.find(row=>String(row.cipa||"")===String(cipa)||
        (HandballIdentity.sameTeamIdentity(row.team,teamName)&&grNameEarly(row.name)))||null;
      const isGr=position==="GR"||!!gr;
      const grRankAll=Object.values(aggRank.goalkeepers||{}).filter(row=>!row.cipa||!(ctx.store.deletedAtletas||{})[row.cipa]);
      const grUnidentified=grRankAll.filter(row=>row.identified===false||row.name==="GR não identificada").length;
      const grRankRows=grRankAll.filter(row=>row.identified!==false&&row.name!=="GR não identificada");
      const grCurrent=row=>String(row.cipa||"")===String(cipa)||
        (HandballIdentity.sameTeamIdentity(row.team,teamName)&&grNameEarly(row.name));
      const grRankCurrent=grRankRows.find(grCurrent)||null;
      const grEligible=row=>row.ratingKnown!==false&&!row.ratingPartial&&(row.minutes||0)>0&&row.faced>=SAMPLE_RULES.goalkeeperFaced;
      const grTeamRank=gr?rankOf(grRankRows.filter(row=>HandballIdentity.sameTeamIdentity(row.team,teamName)),
        row=>row.rating,grEligible,true,grCurrent):null;
      const grPosRank=gr?rankOf(grRankRows,row=>row.rating,grEligible,true,grCurrent):null;
      const grHtml=isGr?`<section class="athleteSection athleteGrSection">
        <div class="athleteSectionHead"><div><span>Guarda-redes</span><h3>Leitura GR própria</h3></div>
        <strong>${gr&&gr.faced?Math.round(100*gr.saves/gr.faced)+"%":"—"}</strong></div>
        ${gr?`<div class="athleteKpiGrid">
          ${[["Enfrentados",gr.faced,"Golo/Defesa apenas"],["Defesas",gr.saves,`${gr.saves}/${gr.faced}`],
             ["Sofridos",gr.conceded,`${gr.conceded}/${gr.faced}`],
             ["xG enfrentado",fmtPt(gr.xgFaced),`n=${gr.xgShots}`],
             ["Rating GR",fmtPt(gr.rating,1),`confiança ${gr.confidencePct}%`],
             ["Contribuição/60",gr.deltaPer60==null?"— sem minutos":fmtPt(gr.deltaPer60,1),`${Math.round(gr.minutes||0)} min`],
             ["Pontos GR",fmtPt(gr.ptsAbsolute??gr.absolutePoints,1),"100 + delta GR"],
             ["Ranking GR equipa",rankText(grTeamRank,`mínimo ${SAMPLE_RULES.goalkeeperFaced} enfrentados e minutos`),`${grRankCurrent?grRankCurrent.faced:0} enfrentados na competição · mínimo ${SAMPLE_RULES.goalkeeperFaced} enfrentados e minutos · ${competitionSel.label}`],
             ["Ranking GR posição",rankText(grPosRank,`mínimo ${SAMPLE_RULES.goalkeeperFaced} enfrentados e minutos`),`GR registadas na app nesta competição${grUnidentified?` · ${grUnidentified} linha(s) não identificada(s) fora do denominador`:""}`]]
             .map(([label,value,detail])=>`<article class="athleteKpi"><span>${escHtml(label)}</span><b>${escHtml(value)}</b><small>${escHtml(detail)}</small></article>`).join("")}
        </div>`:'<p class="hint">Posição GR sem remates enquadrados atribuídos nos dados obtidos; nada inventado.</p>'}
      </section>`:"";
      // Mapas atleta: acumuladas/por jogo e dimensoes iguais a Equipas.
      const MAP_DIMS=[["bloco","Bloco 5 min"],["parte","Parte"],["sistema","Sistema defensivo"],
        ["situacao","Situação numérica"],["tipo","Tipo"]];
      const MAP_ZONES=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir",
        "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir",
        "9m Esq","9m Centro","9m Dir","CA","7m","BA"];
      const mapKey=[cipa,escSel,seasonSel].join("|");
      ctx.athleteMapStateByKey=ctx.athleteMapStateByKey||{};
      const mapState=ctx.athleteMapStateByKey[mapKey]=ctx.athleteMapStateByKey[mapKey]||{scope:"acumuladas",dim:"bloco",valueByDim:{}};
      if(mapState.scope!=="acumuladas"&&!games.some(g=>String(g.id)===String(mapState.scope)))mapState.scope="acumuladas";
      if(!MAP_DIMS.some(([d])=>d===mapState.dim))mapState.dim="bloco";
      mapState.valueByDim=mapState.valueByDim||{};
      const zoneKey=e=>{if(!e.tipo)return null;if(String(e.tipo).startsWith("CA"))return "CA";
        if(e.tipo==="7m"||e.tipo==="BA")return e.tipo;
        const z=(e.tipo+" "+(e.zona||"")).trim();return MAP_ZONES.includes(z)?z:null;};
      const dimValue=(e,dim)=>{
        if(dim==="bloco"){if(e.t==null||!isFinite(Number(e.t)))return ["sem-tempo","Sem tempo registado"];
          const b=Math.min(11,Math.floor(Number(e.t)/300));return [String(b),(b*5)+"-"+(b*5+5)+"'"];}
        if(dim==="parte"){const part=e.parte||(e.t!=null&&Number(e.t)>=1800?2:e.t!=null?1:null);
          return part?[String(part),part+".ª parte"]:["sem-parte","Parte desconhecida"];}
        if(dim==="sistema")return e.sistemaDefensivo?[e.sistemaDefensivo,"Sistema "+e.sistemaDefensivo]:["sem-sistema","Sistema não registado"];
        if(dim==="situacao")return e.situacao?[e.situacao,e.situacao]:["sem-situacao","Situação desconhecida"];
        if(!e.tipo)return ["sem-tipo","Tipo não registado"];
        return String(e.tipo).startsWith("CA")?["CA","CA (1ª/2ª/3ª)"]:[e.tipo,e.tipo];
      };
      const athleteSide=g=>HandballIdentity.sameTeamIdentity(g.teamName,teamName)?"MinhaEquipa":
        HandballIdentity.sameTeamIdentity(g.oppName,teamName)?"Adversário":"";
      const grNameMatches=value=>{
        const raw=semAcentos(String(value||"")).trim().toLowerCase();
        const name=semAcentos(a.nomeCurto).trim().toLowerCase();
        const num=inscSel&&inscSel.numero;
        return raw===name||(num!=null&&raw===(num+" "+name));
      };
      const attackEvents=[],facedEvents=[];
      games.forEach(g=>(g.events||[]).forEach(e=>{
        if(isAnnulledEvent(e))return;
        if(e.cipa===cipa)attackEvents.push({...e,_game:g});
        if(["Golo","Defesa"].includes(e.resultado)){
          const side=athleteSide(g);
          const field=side==="MinhaEquipa"?"gr":side==="Adversário"?"grAdv":"";
          if((field&&grNameMatches(e[field]))||(!field&&(grNameMatches(e.gr)||grNameMatches(e.grAdv))))
            facedEvents.push({...e,_game:g});
        }
      }));
      const mapSide=(evs,grMode)=>{
        const zones={};evs.forEach(e=>{const z=zoneKey(e);if(!z)return;
          const row=zones[z]=zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
          row.shots++;if(e.resultado==="Golo")row.goals++;if(e.resultado==="Defesa")row.saves++;row.xg+=xgOf(e)||0;if(xgOf(e)!=null)row.xgShots=(row.xgShots||0)+1;});
        return {shots:evs.length,goals:evs.filter(e=>e.resultado==="Golo").length,
          saves:evs.filter(e=>e.resultado==="Defesa").length,
          xg:evs.reduce((n,e)=>n+(xgOf(e)||0),0),xgShots:evs.filter(e=>xgOf(e)!=null).length,
          unknown:evs.filter(e=>!zoneKey(e)).length,zones};
      };
      const mapCourt=(side,grMode)=>HandballCourt.shotZoneMapSvg(Object.fromEntries(MAP_ZONES.map(z=>{
        const row=side.zones[z]||{shots:0,goals:0,saves:0,xg:0,xgShots:0};
        const made=grMode?row.saves:row.goals;
        const style=zoneRateStyle(made,row.shots,{priorRate:grMode?0.35:0.5});
        return [z,{value:made+"/"+row.shots,bg:style.bg,
          title:z+": "+made+(grMode?" defesas":" golos")+" em "+row.shots+" remates · "+
            (row.shots?Math.round(100*made/row.shots)+"%":"—")+" · "+style.sample+
            " · cor encolhida pela amostra · xG "+fmtPt(row.xg)+" (n="+row.xgShots+")"}];
      })));
      renderAthleteMaps=()=>{
        const box=document.getElementById("athleteMapsBox");if(!box)return;
        const scopeGame=mapState.scope==="acumuladas"?null:games.find(g=>String(g.id)===String(mapState.scope))||null;
        const scopedAttack=scopeGame?attackEvents.filter(e=>String(e._game.id)===String(scopeGame.id)):attackEvents;
        const scopedFaced=scopeGame?facedEvents.filter(e=>String(e._game.id)===String(scopeGame.id)):facedEvents;
        const dim=mapState.dim,counts=new Map();
        [...scopedAttack.filter(e=>SHOT_RESULTS.includes(e.resultado)),...scopedFaced].forEach(e=>{
          const [key,label]=dimValue(e,dim),o=counts.get(key)||{key,label,n:0};o.n++;counts.set(key,o);});
        let slices;
        if(dim==="bloco"){slices=Array.from({length:12},(_,b)=>counts.get(String(b))||{key:String(b),label:(b*5)+"-"+(b*5+5)+"'",n:0});
          if(counts.has("sem-tempo"))slices.push(counts.get("sem-tempo"));}
        else if(dim==="parte"){slices=[1,2].map(part=>counts.get(String(part))||{key:String(part),label:part+".ª parte",n:0});
          if(counts.has("sem-parte"))slices.push(counts.get("sem-parte"));}
        else if(dim==="situacao"){const order=["Igualdade","Superioridade","Inferioridade","7x6","sem-situacao"];
          slices=[...counts.values()].sort((x,y)=>(order.indexOf(x.key)<0?99:order.indexOf(x.key))-(order.indexOf(y.key)<0?99:order.indexOf(y.key))||y.n-x.n);}
        else slices=[...counts.values()].sort((x,y)=>y.n-x.n||x.label.localeCompare(y.label,"pt"));
        const options=[{key:"__todos",label:"Todos",n:slices.reduce((n,o)=>n+o.n,0)},...slices];
        const selected=options.find(o=>o.key===mapState.valueByDim[dim])||options[0];
        mapState.valueByDim[dim]=selected.key;
        const inSlice=e=>selected.key==="__todos"||dimValue(e,dim)[0]===selected.key;
        const attack=scopedAttack.filter(e=>SHOT_RESULTS.includes(e.resultado)&&inSlice(e));
        const faced=scopedFaced.filter(inSlice);
        const aSide=mapSide(attack,false),gSide=mapSide(faced,true);
        const scopeLabel=scopeGame?`${scopeGame.date} · ${scopeGame.jornada||"sem jornada"} · ${scopeGame.teamName} ${scoreOf(scopeGame).join("–")} ${scopeGame.oppName}`
          :`Acumuladas · ${games.length} jogo(s) com registo/minutos`;
        const card=(side,title,small,grMode)=>`<article class="liveMapTeam ${grMode?"liveMapGrTeam away":"home"}">
          <div class="liveMapTeamHead"><div><small>${escHtml(small)}</small><h3>${escHtml(title)}</h3></div>
          <strong>${grMode?(side.shots?Math.round(100*side.saves/side.shots)+"%":"—"):side.goals+"<small>/"+side.shots+"</small>"}</strong></div>
          <div class="liveMapKpis">
            <span><b>${side.shots?(Math.round(100*(grMode?side.saves:side.goals)/side.shots))+"%":"—"}</b><small>eficácia · ${grMode?side.saves:side.goals}/${side.shots}</small></span>
            <span><b>${fmtPt(side.xg)}</b><small>${grMode?"xG enfrentado":"xG total"} (n=${side.xgShots})</small></span>
            <span><b>${side.xgShots?fmtPt(side.xg/side.xgShots):"—"}</b><small>xG/remate</small></span>
          </div><div class="liveMapCourt athleteZoneMap">${mapCourt(side,grMode)}</div>
          ${side.unknown?`<p class="hint">Tipo/zona não registado: <b>${side.unknown}</b> remate(s) fora do campo.</p>`:""}
        </article>`;
        box.innerHTML=`
          <div class="teamMapScope athleteMapScope" role="group" aria-label="Âmbito dos mapas da atleta">
            <button type="button" data-athlete-map-scope="acumuladas" class="${scopeGame?"":"sel"}" aria-pressed="${!scopeGame}">Acumuladas</button>
            <label><span>Por jogo</span><select id="athleteMapGameSelect" aria-label="Escolher jogo dos mapas da atleta">
              <option value="">Escolher jogo…</option>
              ${games.map(g=>`<option value="${escHtml(g.id)}" ${scopeGame&&String(g.id)===String(scopeGame.id)?"selected":""}>${escHtml(g.date)} · ${escHtml(g.jornada||"sem jornada")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</option>`).join("")}
            </select></label>
          </div>
          <p class="hint"><b>${escHtml(scopeLabel)}</b> · ${escHtml(selected.label)} · campo normal: Esq à esquerda, Dir à direita.</p>
          <div class="liveMapDims" role="group" aria-label="Dimensão dos mapas da atleta">
            ${MAP_DIMS.map(([d,label])=>`<button type="button" data-athlete-map-dim="${d}" class="${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
          </div>
          <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas da atleta">
            ${options.map(o=>`<button type="button" data-athlete-map-value="${escHtml(o.key)}" class="${o.key===selected.key?"sel":""}${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
          </div>
          ${selected.n?"":'<p class="hint">Sem remates registados nesta fatia. Não ler como zero de desempenho.</p>'}
          <div class="liveMapsGrid athleteMapsGrid">
            ${card(aSide,"Ataque da atleta","Remates registados",false)}
            ${isGr?card(gSide,"GR — zonas enfrentadas","Só Golo/Defesa no denominador",true):""}
          </div>`;
        box.querySelectorAll("[data-athlete-map-scope]").forEach(btn=>btn.onclick=()=>{mapState.scope="acumuladas";renderAthleteMaps();});
        const select=box.querySelector("#athleteMapGameSelect");
        if(select)select.onchange=()=>{if(select.value)mapState.scope=select.value;renderAthleteMaps();};
        box.querySelectorAll("[data-athlete-map-dim]").forEach(btn=>btn.onclick=()=>{mapState.dim=btn.dataset.athleteMapDim;renderAthleteMaps();});
        box.querySelectorAll("[data-athlete-map-value]").forEach(btn=>btn.onclick=()=>{mapState.valueByDim[dim]=btn.dataset.athleteMapValue;renderAthleteMaps();});
      };
      const clips=[];
      games.forEach(g=>{
        const meta=ctx.store.posjogo&&ctx.store.posjogo.games&&ctx.store.posjogo.games[g.id];
        Object.values(meta&&meta.clips||{}).forEach(clip=>{
          if(!clip||clip.status==="rejeitado"||clip.supported===false)return;
          const person=clip.athlete||{},counter=clip.counterpart||{};
          const mine=String(person.cipa||"")===String(cipa)||String(counter.cipa||"")===String(cipa)||
            (!person.cipa&&semAcentos(person.nome||"")===semAcentos(a.nomeCurto));
          if(mine)clips.push({g,meta,clip});
        });
      });
      clips.sort((x,y)=>String(y.g.date).localeCompare(String(x.g.date))||(x.clip.startSeconds||0)-(y.clip.startSeconds||0));
      const clipTime=sec=>{sec=Math.max(0,Math.round(Number(sec)||0));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");};
      const clipsHtml=`<section class="athleteSection athleteClipsSection">
        <div class="athleteSectionHead"><div><span>Vídeo pós-jogo</span><h3>Cortes da atleta</h3></div>
        <strong>${clips.length}</strong></div>
        ${clips.length?`<div class="athleteClipGrid">${clips.slice(0,12).map(({g,meta,clip})=>{
          const url=meta&&meta.videoId?`https://www.youtube.com/watch?v=${encodeURIComponent(meta.videoId)}&t=${Math.max(0,Math.round(clip.startSeconds||0))}s`:"";
          const label=clip.label||[clip.result,clip.type,clip.zone].filter(Boolean).join(" · ")||"Corte";
          const inner=`<span>${escHtml(g.date)} · ${escHtml(g.jornada||"")}</span><b>${escHtml(label)}</b>
            <small>${escHtml(clip.teamName||teamName)} · ${escHtml(clip.situation||"situação por registar")} · ${escHtml(clip.status||"proposto")} · ${clipTime(clip.startSeconds)}–${clipTime(clip.endSeconds)}</small>`;
          return url?`<a class="athleteClipCard" href="${escHtml(url)}" target="_blank" rel="noopener">${inner}<em>Abrir no YouTube ›</em></a>`
            :`<article class="athleteClipCard">${inner}<em>Sem YouTube ligado neste jogo</em></article>`;
        }).join("")}</div>${clips.length>12?`<p class="hint">Mostrados 12 de ${clips.length} cortes; lista completa na aba Vídeo de cada jogo.</p>`:""}`
        :'<p class="hint">Sem cortes guardados desta atleta. Gerar/rever cortes no Mac, na aba Vídeo do jogo terminado.</p>'}
      </section>`;
      const fapKey=fapEscalaoKey(escSel);
      const fapEsc=fapKey&&fapData().escaloes?fapData().escaloes[fapKey]:null;
      const fapSeason=fapEsc?fapCollectionSeason(fapData(),fapEsc):"";
      const fapCoverage=fapEsc&&fapSeason===seasonSel?
        `${(fapEsc.equipas||[]).length} equipas · ${(fapEsc.equipas||[]).reduce((n,t)=>n+(t.plantel||[]).length,0)} atletas em plantéis acumulados · ${(fapEsc.jogos||[]).length} jogos/boletins recolhidos`:
        "sem colecção FAP desta época/escalão";
      const coverageHtml=`<p class="hint"><b>Cobertura do ranking (Dados obtidos):</b> ${escHtml(competitionSel.label)} · ${escHtml(escSel)} · ${escHtml(seasonSel)} · ${rankingGames.length} jogo(s) registado(s) na competição de ${scopeGames.length} na época/escalão · atleta em ${athleteRankingGames.length} · ${allPlayers.length} atletas com CIPA registadas na app · posição conhecida em ${positionKnown}/${allPlayers.length}. <b>Dados FAP separados:</b> ${escHtml(fapCoverage)}; FAP não entra no ranking/percentil e posição FAP não existe na colecção.</p>`;
      return `<section class="athleteSection athleteOverview">
        <div class="athleteSectionHead"><div><span>Dados obtidos · app</span><h3>Resumo premium</h3></div>
        <strong>${fmtPt(pl.rating,1)}</strong></div>
        <div class="athleteKpiGrid">
          ${[["Rating ajustado",pl.ratingKnown===false?"— sem minutos":fmtPt(pl.rating,1),`confiança ${pl.confidencePct}% · ${pl.confidenceLabel}${pl.ratingPartial?` · parcial: minutos em ${pl.gamesWithMinutes}/${pl.gamesWithEvents} jogos com eventos`:""}`],
             ["Minutos jogados",Math.round(pl.minutes),pl.minutes?"minutos registados":"sem registo de minutos"],
             ["Contribuição/60",pl.deltaPer60==null?"— sem minutos":fmtPt(pl.deltaPer60,1),`${fmtPt(pl.ptsAbsolute,1)} pontos absolutos`],
             ["Jogos",pl.gamesCount,`${games.length} com registo/minutos`],
             ["Golos",pl.goals,`${pl.goals}/${pl.shots} remates`],
             ["Eficácia",eff==null?"—":eff+"%",`${pl.goals}/${pl.shots}`],
             ["xG total",fmtPt(pl.xg),`n=${pl.xgShots} com xG · ${pl.shots} remates`],
             ["xG/remate",pl.xgShots?fmtPt(pl.xg/pl.xgShots):"—",`${fmtPt(pl.xg)} / ${pl.xgShots}`],
             ["Perdas",pl.perdas,pl.minutes?fmtPt(pl.perdas*60/pl.minutes,1)+"/60":"sem minutos"],
             ["Roubos feitos/sofridos",`${pl.roubosFeitos||0}/${pl.roubosSofridos||0}`,"par canónico"],
             ["Blocos feitos/sofridos",`${pl.blocosFeitos||0}/${pl.blocosSofridos||0}`,"par canónico"],
             ["Faltas sofridas",pl.faltas,"registadas"],
             ["7m ganhos",pl.sete,`${pl.seteGoals}/${pl.seteShots} remates de 7m`],
             ["Exclusões",pl.excl,"exclusões/desqualificações"],
             ["Plus/Minus",pm?HandballPlusMinus.signed(pm.gf-pm.ga):"sem cobertura",
               pm?`${pm.gf}–${pm.ga} · xG ${HandballPlusMinus.signed(pm.xgf-pm.xga,2)} · ${Math.floor(pm.sec/60)} min`:"sem histórico de sete"]]
            .map(([label,value,detail])=>`<article class="athleteKpi"><span>${escHtml(label)}</span><b>${escHtml(value)}</b><small>${escHtml(detail)}</small></article>`).join("")}
        </div>
        <div class="athleteRankGrid">
          <article><span>Ranking rating · equipa</span><b>${escHtml(rankText(teamRatingRank,`mínimo ${SAMPLE_RULES.rankingMinutes} min`))}</b><small>${Math.round(plRank.minutes)} min na competição · denominador ${teamRatingRank.total} elegíveis de ${teamRatingRank.poolTotal} registadas</small></article>
          <article><span>Ranking rating · posição registada</span><b>${escHtml(position?rankText(posRatingRank,`mínimo ${SAMPLE_RULES.rankingMinutes} min`):"sem ranking · posição por definir")}</b><small>${escHtml(position||"sem posição")} · denominador ${posRatingRank.total} elegíveis de ${posRatingRank.poolTotal} registadas</small></article>
          <article><span>Ranking golos · equipa</span><b>${escHtml(rankText(teamGoalsRank,`mínimo ${SAMPLE_RULES.rankingMinutes} min`))}</b><small>${plRank.goals} golos na competição · denominador ${teamGoalsRank.total} elegíveis de ${teamGoalsRank.poolTotal} registadas</small></article>
          <article><span>Ranking golos · posição registada</span><b>${escHtml(position?rankText(posGoalsRank,`mínimo ${SAMPLE_RULES.rankingMinutes} min`):"sem ranking · posição por definir")}</b><small>${plRank.goals} golos na competição · denominador ${posGoalsRank.total} elegíveis de ${posGoalsRank.poolTotal} registadas</small></article>
        </div>
        ${coverageHtml}
        <p class="hint">KPIs acima: época/escalão, todas as competições. Rankings e percentis: só ${escHtml(competitionSel.label)}, mínimo ${SAMPLE_RULES.rankingMinutes} min e ${SAMPLE_RULES.rankingPoolMin} elegíveis para ranking; percentil exige ${SAMPLE_RULES.percentilePoolMin} elegíveis. Posição é a registada na app (manual/zerozero), não ranking oficial da competição. Sem amostra séria, o valor bruto fica visível e o ranking/percentil não é inventado.</p>
        ${objectivo.golos?`<p class="hint">Objectivo golos ${escHtml(seasonSel)}: ${pl.goals}/${escHtml(objectivo.golos)}</p><div class="athleteObjective"><i style="width:${Math.min(100,Math.round(100*pl.goals/objectivo.golos))}%"></i></div>`:""}
        ${objectivo.rating?(pl.ratingKnown===false||pl.ratingPartial?`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: sem rating completo para comparar com ${escHtml(String(objectivo.rating).replace(".",","))}.</p>`:`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: ${fmtPt(pl.rating,1)} / ${escHtml(String(objectivo.rating).replace(".",","))}</p><div class="athleteObjective rating"><i style="width:${Math.min(100,Math.round(100*pl.rating/objectivo.rating))}%"></i></div>`):""}
        <details class="detailBox"><summary>Como é calculado o rating</summary><p class="hint">${escHtml(RATING_FORMULA_PT)}</p></details>
      </section>
      <section class="athleteSection"><div class="athleteSectionHead"><div><span>Notas por percentil</span><h3>Barras de desempenho</h3></div></div>
        <div class="athleteGradeGrid">${grades}</div></section>
      ${grHtml}
      <section class="athleteSection"><div class="athleteSectionHead"><div><span>Forma</span><h3>Rating e minutos por jogo</h3></div></div>${chart}</section>
      <section class="athleteSection athleteMapsSection"><div class="athleteSectionHead"><div><span>Dados obtidos · filtros</span><h3>Mapas — acumuladas e por jogo</h3></div>
        <strong>${games.length}</strong></div>
        <p class="hint">Ataque${isGr?" e GR":""} filtrados por bloco, parte, sistema, situação e tipo. Denominadores são remates da fatia; cor encolhida pela amostra, 1/1 não parece 18/20.</p>
        <div id="athleteMapsBox" aria-live="polite"></div></section>
      ${clipsHtml}`;
    })()}
    <div class="row" style="margin:12px 0">
      <button id="perfilTabJogos" class="primary" aria-pressed="true" style="flex:1;padding:14px">Histórico de jogos</button>
      <button id="perfilTabEquipas" aria-pressed="false" style="flex:1;padding:14px">Histórico de equipas</button>
    </div>
    <div id="perfilHistJogos">${sections}</div>
    <h3>Dados FAP · oficial, separados — ${escHtml(escSel)} · ${escHtml(seasonSel)}</h3><p class="hint">${(()=>{const key=fapEscalaoKey(escSel);
      const escF=key&&fapData().escaloes?fapData().escaloes[key]:null;
      const fapSeason=escF?fapCollectionSeason(fapData(),escF):"";
      if(!escF||fapSeason!==seasonSel)
        return "Sem dados FAP recolhidos para "+escHtml(seasonSel)+
          (fapSeason?" (a colecção FAP guardada é de "+escHtml(fapSeason)+", não é apresentada como desta época). ":". ");
      const entries=(escF.equipas||[]).flatMap(t=>(t.plantel||[]).map(x=>({...x,equipa:t.nome})));
      const mine=entries.filter(x=>String(x.cipa)===String(cipa));
      const scope=[escF.competicao,escF.fase,escF.zona].filter(Boolean).join(" · ")||"prova recolhida";
      const updated=fapData().actualizado||escF.actualizado||"data por registar";
      const bulletins=(escF.jogos||[]).length;
      if(!mine.length)return `Sem registo FAP desta atleta em ${escHtml(scope)} · actualizado ${escHtml(updated)} · ${bulletins} jogos/boletins recolhidos. `;
      const known=mine.filter(x=>x.golosFAP!=null);
      if(!known.length)return `Golos FAP por recolher (${mine.map(x=>escHtml(x.equipa)+" nº "+escHtml(x.numero)).join(" · ")}) · ${escHtml(scope)} · actualizado ${escHtml(updated)} · ${bulletins} jogos/boletins. `;
      const goals=known.reduce((n,x)=>n+(Number(x.golosFAP)||0),0);
      const gamesFap=mine.reduce((n,x)=>n+(Number(x.jogosFAP)||0),0);
      const byCipa=new Map();
      entries.filter(x=>x.golosFAP!=null).forEach(x=>{const o=byCipa.get(String(x.cipa))||{goals:0,teams:new Set()};
        o.goals+=Number(x.golosFAP)||0;o.teams.add(x.equipa);byCipa.set(String(x.cipa),o);});
      const zoneRank=1+[...byCipa.values()].filter(x=>x.goals>goals).length;
      const teamPools=mine.map(m=>{
        const pool=(escF.equipas.find(t=>t.nome===m.equipa)?.plantel||[]).filter(x=>x.golosFAP!=null);
        const rank=1+pool.filter(x=>(Number(x.golosFAP)||0)>(Number(m.golosFAP)||0)).length;
        return `${m.equipa}: ${rank}.º de ${pool.length}`;}).join(" · ");
      return `Golos oficiais FAP: <b>${goals}</b> em ${gamesFap} presença(s) em boletim (${mine.map(x=>escHtml(x.equipa)+" nº "+escHtml(x.numero)).join(" · ")}). `+
        `Ranking FAP golos · equipa ${escHtml(teamPools)} · zona recolhida ${zoneRank}.º de ${byCipa.size} atletas com golos conhecidos. `+
        `${escHtml(scope)} · actualizado ${escHtml(updated)} · ${bulletins} jogos/boletins recolhidos; plantel acumulado de boletins, não plantel inscrito nem competição nacional completa. `;})()}Os números acima são dados obtidos na app, só de ${escHtml(escSel)} · ${escHtml(seasonSel)}; ranking obtido e ranking FAP nunca se misturam.</p>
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
  tabJogos.onclick=()=>{$("perfilHistJogos").hidden=false;$("perfilHistEquipas").hidden=true;tabJogos.classList.add("primary");tabEquipas.classList.remove("primary");tabJogos.setAttribute("aria-pressed","true");tabEquipas.setAttribute("aria-pressed","false");};
  tabEquipas.onclick=()=>{$("perfilHistJogos").hidden=true;$("perfilHistEquipas").hidden=false;tabEquipas.classList.add("primary");tabJogos.classList.remove("primary");tabJogos.setAttribute("aria-pressed","false");tabEquipas.setAttribute("aria-pressed","true");};
  abrirOverlayPerfil();if(renderAthleteMaps)renderAthleteMaps();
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
        <div class="liveMapCourt">${teamMapCourt(side,true)}</div>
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
          class="${scopeGame?"":"sel"}" aria-pressed="${!scopeGame}">Acumuladas</button>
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
          class="${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
      </div>
      <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas da equipa">
        ${options.map(o=>`<button type="button" data-team-map-value="${escHtml(o.key)}"
          class="${o.key===selected.key?"sel":""}${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">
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
        <h2 id="perfilTitulo">${escHtml(teamName)}</h2>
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
        <article class="tcPaceCard"><span>PACE simples</span><b>${poss.paceSimples}</b>
          <small>${avg(poss.paceSimples)}/jogo · remates + perdas sem remate + blocos sofridos</small>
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
  abrirOverlayPerfil();renderTeamMaps();
}
function ratingOf(pts){return Math.max(4,Math.min(10,6.5+(pts-100)/18));} // legado: converter indice, nao e o rating ajustado
function ratingHtml(rating,known=true){if(known===false||rating==null)return `<span style="background:#64748b;color:#fff;font-weight:900;border-radius:8px;padding:3px 8px">— sem minutos</span>`;
  const r=Number.isFinite(Number(rating))?Number(rating):6.5;const col=r>=8?"#15803d":r>=7?"#65a30d":r>=6?"#f59e0b":"#b91c1c";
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
        <p class="livePlayerStatMeta">xG enfrentado ${fmtPt(gr.xgFaced||0,2)} (n=${gr.xgShots||0} com xG) ·
          ${fmtPt(gr.ptsAbsolute||100,1)} pontos GR absolutos · defesas/60 ${rate(gr.savesPer60,1)} ·
          enfrentados/60 ${rate(gr.facedPer60,1)}</p></article>`;
    }).join("")}</div></section>`:"";
  return {html:hero+`<div class="livePlayerStatGrid finishedPlayerGrid">${cards}</div>`+grHtml,
    rows,hasMinutesData,pmOf};
}
function abrirJogo(id,backCipa){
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
     <td>${escHtml(ctx.HandballZerozero.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa],ctx.store.posicoesZerozero,pl.cipa,g.escalao,{nome:pl.name,numero:pl.numero,equipa:pl.team}))}</td><td>${ratingHtml(pl.rating,pl.ratingKnown)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2).replace(".",",")} (n=${pl.xgShots} com xG)</td><td>${pl.perdas}</td><td>${pl.blocosFeitos||0}/${pl.blocosSofridos||0}</td><td>${pl.roubosFeitos||0}/${pl.roubosSofridos||0}</td><td><b>${escHtml(finishedMinutesLabel(pl,finishedIndividual.hasMinutesData))}</b></td><td>${pl.ptsAbsolute.toFixed(1).replace(".",",")}</td><td>${pl.deltaPer60==null?"—":pl.deltaPer60.toFixed(1).replace(".",",")}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.plusMinus)+" ("+HandballPlusMinus.signed(r.plusMinusPer60,1)+"/60)":"—";})()}</td><td>${(()=>{const r=pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.cipa]||pmByPlayer[(pl.team===g.teamName?"MinhaEquipa":"Adversário")+"|"+pl.numero+" "+pl.name];return r&&r.seconds?HandballPlusMinus.signed(r.xgPlusMinus,2):"—";})()}</td><td>${pl.confidencePct}%</td></tr>`).join("");
  const timeline=[...g.events].map((e,i)=>({e,i})).sort((a,b)=>(a.e.parte||1)-(b.e.parte||1)||a.e.t-b.e.t).map(({e,i})=>
    `<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${escHtml(e.numero??"")} ${escHtml(e.jogadora??"")} · <b>${escHtml(resultLabel(e.resultado))}</b>${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${e.zonaBaliza?" · baliza "+escHtml(e.zonaBaliza):""}${e.jogada?" · jogada "+escHtml(e.jogada):""}${e.situacao?" · "+escHtml(e.situacao):""}${pairLabel(e)?" · "+escHtml(pairLabel(e)):""}${videoLinkHtml(g,e)}</span><button class="chip" data-finished-edit="${i}">Editar</button></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    ${backCipa?`<p><button data-action="perfil-jogadora" data-cipa="${escHtml(backCipa)}" style="font-weight:800">← Retroceder para a jogadora</button></p>`:""}
    <div class="perfilTopo"><div style="flex:1"><span class="screenEyebrow" style="color:var(--hm-muted)">Jogo terminado</span><h2 id="perfilTitulo" style="margin:0">Porque acabou assim?</h2></div>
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
export const api = registerModule("04-jogos-equipas-perfis.mjs", { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo });
export { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo };
