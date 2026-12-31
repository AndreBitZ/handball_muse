// handball_muse dominio perfil: 04b-perfil-atleta.mjs (etapa 4, extraido de 04-jogos-equipas-perfis.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.160.0";
import { SHOT_RESULTS, escHtml, pairLabel, pairInfo, resultLabel, RATING_FORMULA_PT, officialCollectionSeason, officialEscalaoKey, fmtPt, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf, isAnnulledEvent, isLossEventForTeam, SAMPLE_RULES, compareRatingRows, compareGoalkeeperRows, zoneRateStyle , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.160.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.160.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.160.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.160.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.160.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.160.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.160.0";
import { gestaoAthleteHtml, athleteVisualDashboardHtml } from "./04e-perfil-gestao.mjs?v=v8.160.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.160.0";
const possessionHtml = HandballPossessions.html;
const $ = (...args) => callModule("$", ...args);
const abrirRelatorios = (...args) => callModule("abrirRelatorios", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const fase4MapasHtml = () => ctx.fase4MapasHtml ? ctx.fase4MapasHtml() : "";
const bindFase4 = g => { if(ctx.bindFase4) ctx.bindFase4(g); };
const officialData = (...args) => callModule("officialData", ...args);
const save = (...args) => callModule("save", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const trainingHistoryHtml = (...args) => callModule("trainingHistoryHtml", ...args);
const deleteAthleteWithTombstone = (...args) => callModule("deleteAthleteWithTombstone", ...args);
// handball_muse modulo 04-jogos-equipas-perfis.js - Lista de jogos, perfis de atleta/equipa e pagina do jogo.
import { fotoHtml, nomeCurto } from "./04a-jogos.mjs?v=v8.160.0";
import { ratingHtml } from "./04d-jogo-terminado.mjs?v=v8.160.0";
// __HM_BODY__
export let perfilOpener=null;
export function abrirOverlayPerfil(){
  const overlay=$("perfilOverlay");
  const active=document.activeElement;
  if(active&&active!==document.body&&!overlay.contains(active))perfilOpener=active;
  overlay.hidden=false;overlay.scrollTop=0;
  const card=overlay.querySelector(".perfilCard,.relVisual");
  if(card){card.setAttribute("tabindex","-1");card.focus({preventScroll:true});}
}
export function fecharPerfil(){
  const overlay=$("perfilOverlay");
  overlay.hidden=true;overlay.innerHTML="";
  const openerOk=perfilOpener&&perfilOpener.isConnected&&!perfilOpener.disabled&&
    !(perfilOpener.closest&&perfilOpener.closest("[hidden]"));
  const destino=openerOk?perfilOpener:
    document.querySelector(".hm-tab-nav.sel")||document.querySelector(".hm-tab-nav");
  if(destino&&typeof destino.focus==="function")destino.focus({preventScroll:true});
  if(document.activeElement===document.body){
    const fallback=document.querySelector(".hm-tab-nav.sel")||document.querySelector(".hm-tab-nav");
    if(fallback&&fallback!==destino)fallback.focus({preventScroll:true});
  }
  perfilOpener=null;
}
export function minutosAtletaJogo(g,cipa,nome){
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
export function abrirPerfilJogadora(cipa,backTeam,selectedEsc){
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
    ctx.mutateStore(ctx.domainActions.ATHLETE_UPDATED,store=>{
      const athlete=store.atletas[cipa];
      athlete.objectivos=athlete.objectivos||{};
      athlete.objectivos[objKey]=Object.assign({},
        athlete.objectivos[objKey]||objectivo,{[field]:value});
      if(seasonSel===seasonOf()){
        delete athlete.objectivoGolos; delete athlete.objectivoRating;
      }
      athlete.updatedAt=new Date().toISOString();
    },{validate:"athlete",focus:{athleteKey:cipa},
      snapshotKeys:["atletas"]});
    save();
    abrirPerfilJogadora(cipa,backTeam,escSel);
  };
  const memberships=HandballOrganization.membershipsForAthlete(
    ctx.store.organizacao,cipa).slice().sort((x,y)=>
      String(y.season).localeCompare(String(x.season))||
      x.teamEntityName.localeCompare(y.teamEntityName,"pt"));
  const physical=HandballOrganization.physicalLoad(ctx.store,{cipa,days:14});
  const physicalRow=physical.rows[0]||null;
  const chronologicalGames=ctx.store.games.filter(g=>g.finished&&!g.teste&&
    g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa))
    .sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  let renderAthleteMaps=null;
  const sections=escSet.map(esc=>{
    const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===esc&&g.events.some(e=>e.cipa===cipa||e.contraparteCipa===cipa));
    const agg=aggregateEvents(games);
    const pRows=Object.values(agg.players||{}).filter(row=>String(row.cipa||"")===String(cipa));
    // Rendimento separado por equipa: mesma CIPA em duas equipas do mesmo
    // escalao gera duas linhas, nunca uma soma escondida.
    const p=pRows[0]||null;
    const hist=games.sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(g=>{
      const ev=g.events.filter(e=>!isAnnulledEvent(e)&&e.cipa===cipa);
      const golos=ev.filter(e=>e.resultado==="Golo").length;
      const rem=ev.filter(e=>SHOT_RESULTS.includes(e.resultado)).length;
      const mins=Math.floor(minutosAtletaJogo(g,cipa,a.nomeCurto)/60);
      return `<div class="gameRow nomeClicavel" data-action="abrir-jogo" data-id="${escHtml(g.id)}" data-back="${escHtml(cipa)}" role="button" tabindex="0" aria-label="Abrir jogo ${escHtml(g.date)} ${escHtml(g.teamName)} contra ${escHtml(g.oppName)}"><span>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</span><span><b>${golos} G</b> · ${rem} rem.${mins?" · "+mins+"'":""} ›</span></div>`;
    }).join("");
    const teamTables=pRows.map(row=>`<h4>${escHtml(row.teamEntityName||row.team)} · ${escHtml(row.clubName||"")} · escalão ${escHtml(esc)}</h4>
      <div class="tableWrap"><table><tr><th>Jogos</th><th>Golos</th><th>Remates</th><th>xG total</th><th>Min.</th><th>Rating</th></tr>
      <tr><td>${row.games.size||row.gamesCount||0}</td><td>${row.goals}</td><td>${row.shots}</td><td>${fmtPt(row.xg)} (n=${row.xgShots})</td><td>${Math.floor(row.minutes||0)}'</td><td>${row.rating==null?"— sem minutos":ratingHtml(row.rating,row.ratingKnown)}</td></tr></table></div>`).join("");
    return (typeof ctx.trainingHistoryHtml==="function"?trainingHistoryHtml(cipa,a.nomeCurto,esc):"")+
      `<h3>${escHtml(esc)} — rendimento por equipa (todas as épocas)</h3>${teamTables}`+(p?`<details class="detailBox"><summary>Tabela acumulada completa · ${escHtml(p.teamEntityName||p.team)}</summary><div class="tableWrap"><table>
      <tr><th>Jogos</th><th>Golos</th><th>Remates</th><th>Efic.</th><th>xG/rem.</th><th>Perdas</th><th>Bloco F/S</th><th>Roubo F/S</th><th>Faltas sofr.</th><th>7m ganhos</th><th>Excl.</th><th>Rating</th></tr>
      <tr><td>${p.games.size}</td><td>${p.goals}</td><td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
      <td>${p.xgShots?(p.xg/p.xgShots).toFixed(3).replace(".",","):"—"}</td><td>${p.perdas}</td><td>${p.blocosFeitos||0}/${p.blocosSofridos||0}</td><td>${p.roubosFeitos||0}/${p.roubosSofridos||0}</td><td>${p.faltas}</td><td>${p.sete}</td><td>${p.excl}</td><td>${p.rating==null?"— sem minutos":ratingHtml(p.rating,p.ratingKnown)}</td></tr></table></div></details>
      <h3>Histórico de jogos</h3>${hist||'<p class="hint">Sem jogos registados.</p>'}`:'<p class="hint">Sem eventos registados neste escalão.</p>');
  }).join("");
  const equipasHist=(memberships.length?memberships.map(m=>({equipa:m.teamEntityName,
      clube:m.clubName,escalao:m.escalao,epoca:m.season,numero:m.numero}))
    :[...new Map(insc.map(i=>[i.epoca+"|"+i.escalao+"|"+i.equipa,i])).values()])
    .sort((x,y)=>String(y.epoca).localeCompare(String(x.epoca))||
      String(x.equipa).localeCompare(String(y.equipa),"pt"))
    .map(i=>`<div class="gameRow"><span><b>${escHtml(i.equipa)}</b></span><span class="hint">${escHtml(i.clube||"")} · escalão ${escHtml(i.escalao)} · ${escHtml(i.epoca)} · nº ${escHtml(i.numero??"—")}</span></div>`).join("");
  const posEf=HandballIdentity.effectivePosition(a);
  $("perfilOverlay").innerHTML=`<div class="hm-card perfilCard athletePremium" data-athlete-profile="premium">
    ${backTeam?`<p><button class="hm-btn" data-action="perfil-equipa" data-team="${escHtml(backTeam.team)}" data-season="${escHtml(backTeam.season)}" data-escalao="${escHtml(backTeam.escalao)}" style="font-weight:800">← Retroceder para a equipa</button></p>`:""}
    <header class="perfilTopo athleteHero">
      <div class="athletePhotoBox">${fotoHtml(cipa,a.nomeCurto,true,escSel)||`<div class="perfilFoto athleteInitials" aria-hidden="true">${escHtml(a.nomeCurto.split(" ").map(w=>w[0]).join(""))}</div>`}</div>
      <div class="athleteIdentity">
        <span class="screenEyebrow">Perfil da atleta · Dados obtidos</span>
        <h2 id="perfilTitulo">${escHtml(a.nomeCurto)}</h2>
        <div class="athleteChips">
          ${(memberships.filter(m=>m.season===seasonSel).length?
            memberships.filter(m=>m.season===seasonSel):
            memberships.slice(0,1)).map(m=>`<span>${escHtml(m.teamEntityName)} · ${escHtml(m.escalao)} · nº ${escHtml(m.numero??"—")}</span>`).join("")||
            `<span>${escHtml((inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"Equipa por definir")} · ${escHtml(escSel||"Escalão por definir")} · nº ${escHtml(inscSel&&inscSel.numero!=null?inscSel.numero:"—")}</span>`}
          <span>${escHtml(posEf.posicao||"Posição por definir")}</span>
          <span>${escHtml(seasonSel)}</span>
          ${a.anoNascimento?`<span>Ano ${escHtml(a.anoNascimento)}</span>`:""}
        </div>
        <p class="hint">Atleta global por CIPA · ${memberships.length} ligação(ões) a equipas. Rendimento separado por equipa; carga física soma.</p>
        <details class="athleteEdit"><summary>Editar posição e objectivos</summary>
          <label>Posição principal <select id="perfilPosicao" style="font-size:16px;padding:8px">
          ${["","GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(x=>`<option ${posEf.posicao===x?"selected":""}>${x}</option>`).join("")}
          </select></label>
          <p class="hint">Posição manual manda e nunca é sobrescrita; sem manual, só a FAP preenche quando tem posição.</p>
          <div class="athleteObjectives"><label>Objectivo golos ${escHtml(seasonSel)} <input id="perfilObjGolos" type="number" min="0" value="${escHtml(objectivo.golos||"")}" style="width:80px;font-size:16px;padding:8px"></label>
          <label>Objectivo rating ${escHtml(seasonSel)} <input id="perfilObjRating" type="number" min="4" max="10" step="0.1" value="${escHtml(objectivo.rating||"")}" style="width:80px;font-size:16px;padding:8px"></label></div>
        </details>
      </div>
      <button class="hm-btn" data-action="fechar-perfil" style="font-weight:800">Fechar</button>
    </header>
    <section class="athleteSection athleteOrganization"><div class="athleteSectionHead"><div><span>Clube → equipas</span><h3>Ligações da atleta</h3></div><strong>${memberships.length}</strong></div>
      ${memberships.length?memberships.map(m=>`<div class="gameRow"><span><b>${escHtml(m.teamEntityName)}</b></span><span class="hint">${escHtml(m.clubName)} · escalão ${escHtml(m.escalao)} · ${escHtml(m.season||"época por definir")} · nº ${escHtml(m.numero??"—")}</span></div>`).join(""):'<p class="hint">Sem membership registada; sincroniza plantéis/FAP.</p>'}
      <h4>Carga física total · 14 dias</h4>
      ${physicalRow?`<p><b>${physicalRow.totalMinutes}' total</b> · ${physicalRow.gameMinutes}' jogo · ${physicalRow.trainMinutes}' treino · RPE×min ${physicalRow.rpeLoad}</p>
        <p class="hint">${Object.values(physicalRow.byTeam).map(b=>escHtml(b.teamEntityName)+" "+b.totalMinutes+"'").join(" · ")}</p>`
        :'<p class="hint">Sem minutos registados nos últimos 14 dias.</p>'}
      <p class="hint">Minutos somam entre equipas porque o corpo é um. Golos, xG, rating e Plus/Minus continuam separados por equipa/escalão.</p>
      <details class="detailBox"><summary>Histórico cronológico (${chronologicalGames.length} jogo(s))</summary>
      ${chronologicalGames.map(g=>`<div class="gameRow"><span>${escHtml(g.date)} · ${escHtml(g.teamEntityName||g.teamName)} x ${escHtml(g.oppTeamEntityName||g.oppName)}</span><span class="hint">escalão ${escHtml(g.escalao)} · ${escHtml(g.season||"")}</span></div>`).join("")||'<p class="hint">Sem jogos registados.</p>'}</details>
    </section>
    <p class="row"><button class="hm-btn" id="athleteReportBtn" style="flex:1;padding:14px;font-weight:800">Relatórios</button>
    <button class="hm-btn" id="athleteDeleteBtn" style="flex:1;padding:14px;font-weight:800;color:var(--adv)">Apagar atleta</button></p>
    <details class="detailBox"><summary>Apagar atleta — o que acontece</summary><p class="hint">Apagar atleta remove identidade, foto e objectivos e limpa nome/CIPA de eventos, plantéis e treinos. Resultados e totais de equipa ficam. Tombstone sincroniza para não regressar; backups antigos e fonte oficial FAP fora da app não são apagados por este botão.</p></details>
    ${escSet.length>1?`<div class="row" style="margin:8px 0">${escSet.map(esc=>`<button data-perfil-esc="${escHtml(esc)}" class="hm-btn ${esc===escSel?"hm-btn-primary":""}" aria-pressed="${esc===escSel?"true":"false"}" style="flex:1;padding:12px">${escHtml(esc)}</button>`).join("")}</div>`:""}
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
        return HandballIdentity.effectivePosition(ath).posicao;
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
            <text x="${x(i)}" y="${H-18}" text-anchor="middle">${escHtml(r.g.jornada||String(r.g.date||"").slice(5))}</text>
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
      })),{interactive:true});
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
          </div><div class="hm-map liveMapCourt athleteZoneMap">${mapCourt(side,grMode)}</div>
          ${side.unknown?`<p class="hint">Tipo/zona não registado: <b>${side.unknown}</b> remate(s) fora do campo.</p>`:""}
        </article>`;
        box.innerHTML=`
          <div class="teamMapScope athleteMapScope" role="group" aria-label="Âmbito dos mapas da atleta">
            <button type="button" data-athlete-map-scope="acumuladas" class="hm-btn ${scopeGame?"":"sel"}" aria-pressed="${!scopeGame}">Acumuladas</button>
            <label><span>Por jogo</span><select id="athleteMapGameSelect" aria-label="Escolher jogo dos mapas da atleta">
              <option value="">Escolher jogo…</option>
              ${games.map(g=>`<option value="${escHtml(g.id)}" ${scopeGame&&String(g.id)===String(scopeGame.id)?"selected":""}>${escHtml(g.date)} · ${escHtml(g.jornada||"sem jornada")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</option>`).join("")}
            </select></label>
          </div>
          <p class="hint"><b>${escHtml(scopeLabel)}</b> · ${escHtml(selected.label)} · campo normal: Esq à esquerda, Dir à direita.</p>
          <div class="liveMapDims" role="group" aria-label="Dimensão dos mapas da atleta">
            ${MAP_DIMS.map(([d,label])=>`<button type="button" data-athlete-map-dim="${d}" class="hm-btn ${d===dim?"sel":""}" aria-pressed="${d===dim}">${label}</button>`).join("")}
          </div>
          <div class="liveMapChips" role="group" aria-label="Filtrar valor dos mapas da atleta">
            ${options.map(o=>`<button type="button" data-athlete-map-value="${escHtml(o.key)}" class="hm-btn ${o.key===selected.key?"sel":""} ${o.n?"":" empty"}" aria-pressed="${o.key===selected.key}">${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}
          </div>
          ${selected.n?"":'<p class="hint">Sem remates registados nesta fatia. Não ler como zero de desempenho.</p>'}
          <div class="liveMapsGrid athleteMapsGrid">
            ${card(aSide,"Ataque da atleta","Remates registados",false)}
            ${isGr?card(gSide,"GR — zonas enfrentadas","Só Golo/Defesa no denominador",true):""}
          </div>
          <p class="hint">Toca numa zona de campo acima para filtrar o destino na baliza dessa zona.</p>
          <div id="athleteGoalConsult"></div>`;
        HandballCourt.mountGoalConsult(box.querySelector("#athleteGoalConsult"),"athlete",
          [...attack.map(e=>({...e,_equipaLabel:teamName+" · ataque da atleta"})),
           ...(isGr?faced.map(e=>({...e,_equipaLabel:"GR · enfrentados (só Golo/Defesa)"})):[])],
          {title:"Destino na baliza — "+scopeLabel+" · "+selected.label},box);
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
          const url=meta&&meta.videoId?HostedVideoAdapter.watchUrl(meta.videoId,clip.startSeconds):"";
          const label=clip.label||[clip.result,clip.type,clip.zone].filter(Boolean).join(" · ")||"Corte";
          const inner=`<span>${escHtml(g.date)} · ${escHtml(g.jornada||"")}</span><b>${escHtml(label)}</b>
            <small>${escHtml(clip.teamName||teamName)} · ${escHtml(clip.situation||"situação por registar")} · ${escHtml(clip.status||"proposto")} · ${clipTime(clip.startSeconds)}–${clipTime(clip.endSeconds)}</small>`;
          return url?`<a class="hm-card athleteClipCard" href="${escHtml(url)}" target="_blank" rel="noopener">${inner}<em>Abrir no YouTube ›</em></a>`
            :`<article class="hm-card athleteClipCard">${inner}<em>Sem YouTube ligado neste jogo</em></article>`;
        }).join("")}</div>${clips.length>12?`<p class="hint">Mostrados 12 de ${clips.length} cortes; lista completa na aba Vídeo de cada jogo.</p>`:""}`
        :'<p class="hint">Sem cortes guardados desta atleta. Gerar/rever cortes no Mac, na aba Vídeo do jogo terminado.</p>'}
      </section>`;
      const fapKey=officialEscalaoKey(escSel);
      const fapEsc=fapKey&&officialData().escaloes?officialData().escaloes[fapKey]:null;
      const fapSeason=fapEsc?officialCollectionSeason(officialData(),fapEsc):"";
      const fapCoverage=fapEsc&&fapSeason===seasonSel?
        `${(fapEsc.equipas||[]).length} equipas · ${(fapEsc.equipas||[]).reduce((n,t)=>n+(t.plantel||[]).length,0)} atletas em plantéis acumulados · ${(fapEsc.jogos||[]).length} jogos/boletins recolhidos`:
        "sem colecção FAP desta época/escalão";
      const coverageHtml=`<p class="hint"><b>Cobertura do ranking (Dados obtidos):</b> ${escHtml(competitionSel.label)} · ${escHtml(escSel)} · ${escHtml(seasonSel)} · ${rankingGames.length} jogo(s) registado(s) na competição de ${scopeGames.length} na época/escalão · atleta em ${athleteRankingGames.length} · ${allPlayers.length} atletas com CIPA registadas na app · posição conhecida em ${positionKnown}/${allPlayers.length}. <b>Dados FAP separados:</b> ${escHtml(fapCoverage)}; FAP não entra no ranking/percentil e posição FAP não existe na colecção.</p>`;
      const visualDashboard=athleteVisualDashboardHtml({cipa,a,escSel,seasonSel,teamName,numero:inscSel?inscSel.numero:null,pl,eff,gamesCount:games.length});
      return `${visualDashboard}<section class="athleteSection athleteOverview">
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
        <p class="hint">KPIs acima: época/escalão, todas as competições. Rankings e percentis: só ${escHtml(competitionSel.label)}, mínimo ${SAMPLE_RULES.rankingMinutes} min e ${SAMPLE_RULES.rankingPoolMin} elegíveis para ranking; percentil exige ${SAMPLE_RULES.percentilePoolMin} elegíveis. Posição é a registada na app (manual ou FAP quando existe), não ranking oficial da competição. Sem amostra séria, o valor bruto fica visível e o ranking/percentil não é inventado.</p>
        ${objectivo.golos?`<p class="hint">Objectivo golos ${escHtml(seasonSel)}: ${pl.goals}/${escHtml(objectivo.golos)}</p><div class="athleteObjective"><i style="width:${Math.min(100,Math.round(100*pl.goals/objectivo.golos))}%"></i></div>`:""}
        ${objectivo.rating?(pl.ratingKnown===false||pl.ratingPartial?`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: sem rating completo para comparar com ${escHtml(String(objectivo.rating).replace(".",","))}.</p>`:`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: ${fmtPt(pl.rating,1)} / ${escHtml(String(objectivo.rating).replace(".",","))}</p><div class="athleteObjective rating"><i style="width:${Math.min(100,Math.round(100*pl.rating/objectivo.rating))}%"></i></div>`):""}
        <details class="detailBox"><summary>Como é calculado o rating</summary><p class="hint">${escHtml(RATING_FORMULA_PT)}</p></details>
      </section>
      <section class="athleteSection"><div class="athleteSectionHead"><div><span>Notas por percentil</span><h3>Barras de desempenho</h3></div></div>
        <div class="athleteGradeGrid">${grades}</div></section>
      ${grHtml}
      <section class="athleteSection"><div class="athleteSectionHead"><div><span>Forma</span><h3>Minutos por jornada · rating</h3></div></div>${chart}</section>
      <section class="athleteSection athleteMapsSection"><div class="athleteSectionHead"><div><span>Dados obtidos · filtros</span><h3>Mapas — acumuladas e por jogo</h3></div>
        <strong>${games.length}</strong></div>
        <p class="hint">Ataque${isGr?" e GR":""} filtrados por bloco, parte, sistema, situação e tipo. Denominadores são remates da fatia; cor encolhida pela amostra, 1/1 não parece 18/20.</p>
        <div id="athleteMapsBox" aria-live="polite"></div></section>
      ${clipsHtml}`;
    })()}
    ${gestaoAthleteHtml(cipa,a,escSel,seasonSel,
      (inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"",
      inscSel?inscSel.numero:null)}
    <div class="row" style="margin:12px 0">
      <button id="perfilTabJogos" class="hm-btn hm-btn-primary" aria-pressed="true" style="flex:1;padding:14px">Histórico de jogos</button>
      <button class="hm-btn" id="perfilTabEquipas" aria-pressed="false" style="flex:1;padding:14px">Histórico de equipas</button>
    </div>
    <div id="perfilHistJogos">${sections}</div>
    <h3>Dados FAP · oficial, separados — ${escHtml(escSel)} · ${escHtml(seasonSel)}</h3><p class="hint">${(()=>{const key=officialEscalaoKey(escSel);
      const escF=key&&officialData().escaloes?officialData().escaloes[key]:null;
      const fapSeason=escF?officialCollectionSeason(officialData(),escF):"";
      if(!escF||fapSeason!==seasonSel)
        return "Sem dados FAP recolhidos para "+escHtml(seasonSel)+
          (fapSeason?" (a colecção FAP guardada é de "+escHtml(fapSeason)+", não é apresentada como desta época). ":". ");
      const entries=(escF.equipas||[]).flatMap(t=>(t.plantel||[]).map(x=>({...x,equipa:t.nome})));
      const mine=entries.filter(x=>String(x.cipa)===String(cipa));
      const scope=[escF.competicao,escF.fase,escF.zona].filter(Boolean).join(" · ")||"prova recolhida";
      const updated=officialData().actualizado||escF.actualizado||"data por registar";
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
  // Atalho Gestão: alvo exacto em hmGestaoOpen antes de fechar/lazy/setTab.
  document.querySelectorAll("#perfilOverlay [data-gestao-open-tab]").forEach(btn=>{
    btn.onclick=async()=>{
      const target={tab:btn.dataset.gestaoOpenTab||"semana",
        record:btn.dataset.gestaoOpenRecord||"",occurrence:"",
        escalao:escSel,season:seasonSel,
        team:(inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"",
        athlete:{nome:a.nomeCurto,numero:inscSel?inscSel.numero:null},
        source:"perfil-atleta"};
      try{sessionStorage.setItem("hmGestaoOpen",JSON.stringify(target));}catch{}
      fecharPerfil();
      try{const pending=ensureLazy(["gestao"]);if(pending)await pending;
        callModule("setTab","gestao");
        document.querySelector(`[data-gestao-tab="${target.tab}"]`)?.click();
      }catch(e){mostrarMensagem("Gestão não abriu: "+(e.message||e));}
    };});
  const adb=$("athleteDeleteBtn"); if(adb)adb.onclick=async()=>{
    if(!await confirmarNaApp("Apagar esta atleta da app?\n\nRemove identidade, foto e objectivos e limpa nome/CIPA de eventos, planteis e treinos. Resultados e totais de equipa ficam."))return;
    if(!await confirmarNaApp("Confirmar outra vez: apagar atleta com tombstone sincronizado?"))return;
    const fotoApagar=a.fotoUrl;
    deleteAthleteWithTombstone(cipa);
    clearPhotoCacheUrls([fotoApagar]).catch(()=>{});
    fecharPerfil(); mostrarMensagem("Atleta apagada. Sincroniza com a Drive para propagar o tombstone."); };
  const posSel=$("perfilPosicao"); if(posSel)posSel.onchange=()=>{
    ctx.mutateStore(ctx.domainActions.ATHLETE_UPDATED,store=>{
      const athlete=store.atletas[cipa];
      athlete.posicao=posSel.value;athlete.posicaoOrigem="manual";
      athlete.posicaoEditadaEm=new Date().toISOString();
      athlete.updatedAt=athlete.posicaoEditadaEm;
    },{validate:"athlete",focus:{athleteKey:cipa},
      snapshotKeys:["atletas"]});
    save();};
  const og=$("perfilObjGolos"),or=$("perfilObjRating");
  if(og)og.onchange=()=>saveObjectivo("golos",Number(og.value)||null);
  if(or)or.onchange=()=>saveObjectivo("rating",Number(or.value)||null);
  const notesSave=$("athleteNotesSave");
  if(notesSave)notesSave.onclick=()=>{
    const values={};
    document.querySelectorAll("[data-profile-note]").forEach(el=>{
      values[el.dataset.profileNote]=String(el.value||"").trim().slice(0,1200);});
    ctx.mutateStore(ctx.domainActions.ATHLETE_UPDATED,store=>{
      const athlete=store.atletas[cipa];
      athlete.perfilNotas=athlete.perfilNotas||{};
      athlete.perfilNotas[seasonSel+"|"+escSel]={
        ...values,updatedAt:new Date().toISOString()};
      athlete.updatedAt=new Date().toISOString();
    },{validate:"athlete",focus:{athleteKey:cipa},snapshotKeys:["atletas"]});
    save();mostrarMensagem("Notas do perfil guardadas nesta época/escalão.");};
  document.querySelectorAll("[data-perfil-esc]").forEach(btn=>btn.onclick=()=>abrirPerfilJogadora(cipa,backTeam,btn.dataset.perfilEsc));
  const tabJogos=$("perfilTabJogos"),tabEquipas=$("perfilTabEquipas");
  tabJogos.onclick=()=>{$("perfilHistJogos").hidden=false;$("perfilHistEquipas").hidden=true;tabJogos.classList.add("hm-btn-primary");tabEquipas.classList.remove("hm-btn-primary");tabJogos.setAttribute("aria-pressed","true");tabEquipas.setAttribute("aria-pressed","false");};
  tabEquipas.onclick=()=>{$("perfilHistJogos").hidden=true;$("perfilHistEquipas").hidden=false;tabEquipas.classList.add("hm-btn-primary");tabJogos.classList.remove("hm-btn-primary");tabJogos.setAttribute("aria-pressed","false");tabEquipas.setAttribute("aria-pressed","true");};
  abrirOverlayPerfil();if(renderAthleteMaps)renderAthleteMaps();
}
export const api = registerModule("04b-perfil-atleta.mjs", { fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora }, "perfil");
